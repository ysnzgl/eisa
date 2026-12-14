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


def eczane_panel_kampanyalari(eczane, now=None):
    """Eczaneyi hedefleyen yayındaki Eczacı Ekran Sponsorluk kampanyaları (feed kuralı)."""
    now = now or timezone.now()
    return (
        PharmacyCampaign.objects.filter(is_active=True, start_at__lte=now, end_at__gte=now)
        .filter(
            Q(target_pharmacies__id=eczane.pk) | Q(target_iller__id=eczane.il_id)
            | Q(target_ilceler__id=eczane.ilce_id)
        )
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