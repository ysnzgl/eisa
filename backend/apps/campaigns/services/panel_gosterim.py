"""Eczacı Ekran Sponsorluk gösterim takibi.

Gösterim sözü yoktur; eczacı paneli kampanyanın kaç kez gösterildiğini toplu bildirir
(kampanya × yer × adet). Sayım eczane-gün satırında ``F()`` ile birikir.
"""
from __future__ import annotations

import uuid

from django.db import transaction
from django.db.models import F, Q, Sum
from django.utils import timezone

from ..models import PharmacyCampaign, PharmacyCampaignGosterim

# Panel 5 dakikada bir bildirir; en kısa süre 15 sn → kampanya başına ~20 gösterim.
# Gecikmeli bildirimlere pay bırakılır, anormal değerler kırpılır.
MAX_BILDIRIM_ADEDI = 60

PANEL_HEDEF_ALANLARI = dict(eczane_alani="target_pharmacies", il_alani="target_iller",
                            ilce_alani="target_ilceler", bolge_alani="target_bolgeler")


def eczane_panel_kampanyalari(eczane, now=None):
    """Eczaneyi hedefleyen yayındaki Eczacı Ekran Sponsorluk kampanyaları (feed kuralı)."""
    from .hedefleme import eczaneyi_hedefleyen
    now = now or timezone.now()
    return (
        PharmacyCampaign.objects.filter(is_active=True, start_at__lte=now, end_at__gte=now)
        .filter(eczaneyi_hedefleyen(eczane, **PANEL_HEDEF_ALANLARI))
        .distinct()
    )


@transaction.atomic
def gosterim_bildir(*, eczane, kayitlar) -> int:
    """``[{campaign, yer, sayi}]`` kayıtlarını işler; işlenen gösterim adedini döner.

    Eczaneyi hedeflemeyen veya yayında olmayan kampanya, geçersiz yer/adet yok sayılır.
    """
    uygun = {str(pk) for pk in eczane_panel_kampanyalari(eczane).values_list("pk", flat=True)}
    gun = timezone.localdate()
    toplam = 0
    for kayit in kayitlar if isinstance(kayitlar, list) else []:
        if not isinstance(kayit, dict):
            continue
        try:
            campaign_id = str(uuid.UUID(str(kayit.get("campaign"))))
            sayi = int(kayit.get("sayi") or 0)
        except (TypeError, ValueError):
            continue
        yer = kayit.get("yer")
        if campaign_id not in uygun or yer not in PharmacyCampaignGosterim.Yer.values or sayi < 1:
            continue
        sayi = min(sayi, MAX_BILDIRIM_ADEDI)
        row, _ = PharmacyCampaignGosterim.objects.get_or_create(
            campaign_id=campaign_id, eczane=eczane, gun=gun, yer=yer,
        )
        PharmacyCampaignGosterim.objects.filter(pk=row.pk).update(sayi=F("sayi") + sayi)
        toplam += sayi
    return toplam


def gosterim_ozeti(campaign_ids) -> dict:
    """Kampanya başına toplam, şerit, bekleme ve son 7 gün gösterim sayısı."""
    from datetime import timedelta

    son7 = timezone.localdate() - timedelta(days=6)
    rows = (
        PharmacyCampaignGosterim.objects.filter(campaign_id__in=campaign_ids)
        .values("campaign_id")
        .annotate(
            toplam=Sum("sayi"),
            serit=Sum("sayi", filter=Q(yer=PharmacyCampaignGosterim.Yer.SERIT)),
            bekleme=Sum("sayi", filter=Q(yer=PharmacyCampaignGosterim.Yer.BEKLEME)),
            son_7_gun=Sum("sayi", filter=Q(gun__gte=son7)),
        )
    )
    return {
        str(r["campaign_id"]): {k: r[k] or 0 for k in ("toplam", "serit", "bekleme", "son_7_gun")}
        for r in rows
    }

def panel_raporu(campaign) -> dict:
    """Admin gösterim raporu: özet, günlük (şerit/bekleme) ve en çok gösterim alan 10 eczane."""
    from datetime import timedelta

    rows = PharmacyCampaignGosterim.objects.filter(campaign=campaign)
    serit = Q(yer=PharmacyCampaignGosterim.Yer.SERIT)
    bekleme = Q(yer=PharmacyCampaignGosterim.Yer.BEKLEME)
    toplamlar = rows.aggregate(
        toplam=Sum("sayi"), serit=Sum("sayi", filter=serit), bekleme=Sum("sayi", filter=bekleme),
        son_7_gun=Sum("sayi", filter=Q(gun__gte=timezone.localdate() - timedelta(days=6))),
    )
    gunluk = (
        rows.values("gun").annotate(toplam=Sum("sayi"), serit=Sum("sayi", filter=serit),
                                    bekleme=Sum("sayi", filter=bekleme)).order_by("gun")
    )
    eczaneler = (
        rows.values("eczane_id", "eczane__ad", "eczane__il__ad")
        .annotate(toplam=Sum("sayi"), serit=Sum("sayi", filter=serit), bekleme=Sum("sayi", filter=bekleme))
        .order_by("-toplam", "eczane__ad")
    )
    return {
        "ozet": {
            **{k: v or 0 for k, v in toplamlar.items()},
            "eczane_sayisi": rows.values("eczane_id").distinct().count(),
        },
        "gunluk": [{"gun": str(r["gun"]), "toplam": r["toplam"] or 0, "serit": r["serit"] or 0,
                    "bekleme": r["bekleme"] or 0} for r in gunluk],
        "eczaneler": [{"eczane_id": r["eczane_id"], "ad": r["eczane__ad"], "il": r["eczane__il__ad"],
                       "toplam": r["toplam"] or 0, "serit": r["serit"] or 0, "bekleme": r["bekleme"] or 0}
                      for r in eczaneler[:10]],
    }