"""Kiosk sponsorluğu hedeflemesi: hedefteki eczanelerin aktif kiosklarına otomatik atama.

Kampanyada eczane/il/ilçe/bölge hedefi varsa, hedefe giren her aktif kioska kampanyanın
varsayılan planıyla (saat aralığı, günlük adet, günler) ``KioskSponsorship(otomatik=True)``
oluşturulur; kiosk hedeften çıkarsa otomatik atama kaldırılır. Elle yapılmış atamalara
dokunulmaz. Kioskta döngü kapasitesi yetmezse atama yapılmaz, ``OtomatikAtamaSorunu``
kaydı tutulur ve sonraki eşitlemede yeniden denenir.

Yayın motoru değişmez; atamalar yine ``KioskSponsorship`` satırlarıdır. Süresi bitmiş
kampanyaların atamalarına dokunulmaz (katkı payı hesabı bu atamaları kullanır).

Tetikleyiciler: kampanya kaydı, kiosk oluşturma/taşıma/aktiflik, eczane il-ilçe
değişikliği, bölge değişikliği, kiosk atama ekranı ve gece işi.
"""
from __future__ import annotations

import logging

from django.db import transaction
from django.db.models import Q
from django.utils import timezone

from apps.pharmacies.models import Eczane, Kiosk

from ..models import Campaign, KioskSponsorship, OtomatikAtamaSorunu
from . import sponsorship_engine as engine
from .hedefleme import eczaneyi_hedefleyen, hedefteki_eczaneler

logger = logging.getLogger(__name__)

HEDEF_ALANLARI = dict(eczane_alani="hedef_eczaneler", il_alani="hedef_iller",
                      ilce_alani="hedef_ilceler", bolge_alani="hedef_bolgeler")
_HEDEFLI = (Q(hedef_eczaneler__isnull=False) | Q(hedef_iller__isnull=False)
            | Q(hedef_ilceler__isnull=False) | Q(hedef_bolgeler__isnull=False))


def plan_degerleri(campaign) -> tuple:
    return (campaign.plan_baslangic_dakika, campaign.plan_bitis_dakika, campaign.plan_adet,
            campaign.plan_gunleri or None)


def atama_degerleri(row) -> tuple:
    return (row.window_start_minute, row.window_end_minute, row.count, row.active_weekdays or None)


def yonetilen_kampanyalar(now=None):
    """Hedefi olan ve süresi bitmemiş kampanyalar (otomatik atama yönetilir)."""
    now = now or timezone.now()
    return Campaign.objects.filter(_HEDEFLI, end_date__gte=now).distinct()


def kampanya_kiosklari(campaign):
    """Kampanya hedefindeki eczanelerin aktif kioskları."""
    eczaneler = Eczane.objects.filter(hedefteki_eczaneler(
        eczane_idleri=campaign.hedef_eczaneler.values_list("pk", flat=True),
        il_idleri=campaign.hedef_iller.values_list("pk", flat=True),
        ilce_idleri=campaign.hedef_ilceler.values_list("pk", flat=True),
        bolge_idleri=campaign.hedef_bolgeler.values_list("pk", flat=True),
    ))
    return Kiosk.objects.filter(aktif=True, eczane__in=eczaneler)


def _taslak(kiosk, campaign) -> KioskSponsorship:
    bas, bit, adet, gunler = plan_degerleri(campaign)
    return KioskSponsorship(
        kiosk=kiosk, campaign=campaign, window_start_minute=bas, window_end_minute=bit,
        count=adet, active_weekdays=gunler, otomatik=True,
    )


def _sorun_kaydet(campaign, kiosk, conflicts) -> None:
    OtomatikAtamaSorunu.objects.update_or_create(
        campaign=campaign, kiosk=kiosk, defaults={"detay": list(conflicts)[:10]},
    )


@transaction.atomic
def kiosk_hedeflerini_uygula(kiosk_id, now=None) -> dict:
    """Bir kioskun otomatik atamalarını hedeflemeye göre eşitler."""
    now = now or timezone.now()
    kiosk = Kiosk.objects.select_for_update().select_related("eczane").filter(pk=kiosk_id).first()
    ozet = {"eklenen": [], "kaldirilan": [], "guncellenen": [], "sorunlu": []}
    if kiosk is None:
        return ozet
    yonetilen = {c.pk: c for c in yonetilen_kampanyalar(now)}
    hedefteki = set()
    if kiosk.aktif and kiosk.eczane_id and yonetilen:
        hedefteki = set(
            Campaign.objects.filter(pk__in=yonetilen).filter(
                eczaneyi_hedefleyen(kiosk.eczane, **HEDEF_ALANLARI)
            ).values_list("pk", flat=True)
        )
    rows = {r.campaign_id: r for r in KioskSponsorship.objects.filter(kiosk=kiosk).select_related("campaign")}

    # Hedeften çıkan (veya hedeflemesi tamamen kaldırılan) süresi bitmemiş kampanyaların
    # otomatik atamaları kaldırılır.
    for cid, row in list(rows.items()):
        if row.otomatik and row.campaign.end_date >= now and cid not in hedefteki:
            row.delete()
            del rows[cid]
            ozet["kaldirilan"].append(str(cid))
    OtomatikAtamaSorunu.objects.filter(kiosk=kiosk).exclude(campaign_id__in=hedefteki).delete()

    for campaign in sorted((yonetilen[cid] for cid in hedefteki), key=lambda c: (c.start_date, str(c.pk))):
        if not campaign.plan_adet:
            continue
        row = rows.get(campaign.pk)
        if row is not None:
            # Elle yapılmış atamaya ve kiosk için özelleştirilmiş plana dokunulmaz.
            if row.otomatik and not row.plan_ozel and atama_degerleri(row) != plan_degerleri(campaign):
                yeni = _taslak(kiosk, campaign)
                yeni.pk = row.pk
                sonuc = engine.validate_kiosk(kiosk.pk, [yeni if r.pk == row.pk else r for r in rows.values()])
                if sonuc.valid:
                    row.window_start_minute, row.window_end_minute, row.count, row.active_weekdays = (
                        plan_degerleri(campaign)
                    )
                    row.save(update_fields=["window_start_minute", "window_end_minute", "count", "active_weekdays"])
                    ozet["guncellenen"].append(str(campaign.pk))
                else:
                    _sorun_kaydet(campaign, kiosk, sonuc.conflicts)
                    ozet["sorunlu"].append(str(campaign.pk))
                    continue
            OtomatikAtamaSorunu.objects.filter(campaign=campaign, kiosk=kiosk).delete()
            continue
        taslak = _taslak(kiosk, campaign)
        sonuc = engine.validate_kiosk(kiosk.pk, list(rows.values()) + [taslak])
        if sonuc.valid:
            taslak.save()
            rows[campaign.pk] = taslak
            OtomatikAtamaSorunu.objects.filter(campaign=campaign, kiosk=kiosk).delete()
            ozet["eklenen"].append(str(campaign.pk))
        else:
            _sorun_kaydet(campaign, kiosk, sonuc.conflicts)
            ozet["sorunlu"].append(str(campaign.pk))
    return ozet


def kampanya_hedeflerini_uygula(campaign) -> dict:
    """Kampanyanın hedefindeki ve daha önce otomatik atandığı kioskları eşitler."""
    kiosk_idleri = set(kampanya_kiosklari(campaign).values_list("pk", flat=True))
    kiosk_idleri |= set(KioskSponsorship.objects.filter(campaign=campaign, otomatik=True).values_list("kiosk_id", flat=True))
    kiosk_idleri |= set(OtomatikAtamaSorunu.objects.filter(campaign=campaign).values_list("kiosk_id", flat=True))
    toplam = {"kiosk": len(kiosk_idleri), "eklenen": 0, "kaldirilan": 0, "guncellenen": 0, "sorunlu": 0}
    for kid in sorted(kiosk_idleri):
        ozet = kiosk_hedeflerini_uygula(kid)
        for anahtar in ("eklenen", "kaldirilan", "guncellenen", "sorunlu"):
            toplam[anahtar] += sum(1 for cid in ozet[anahtar] if cid == str(campaign.pk))
    return toplam


def eczane_hedeflerini_uygula(eczane_id) -> None:
    for kid in Kiosk.objects.filter(eczane_id=eczane_id).values_list("pk", flat=True):
        kiosk_hedeflerini_uygula(kid)


def bolge_hedeflerini_uygula(bolge_id) -> None:
    for campaign in yonetilen_kampanyalar().filter(hedef_bolgeler__id=bolge_id):
        kampanya_hedeflerini_uygula(campaign)


def tum_hedefleri_uygula() -> int:
    """Gece güvenlik ağı: hedefli kampanya veya otomatik ataması olan tüm kiosklar."""
    if not yonetilen_kampanyalar().exists() and not KioskSponsorship.objects.filter(otomatik=True).exists():
        return 0
    sayi = 0
    for kid in Kiosk.objects.values_list("pk", flat=True):
        try:
            kiosk_hedeflerini_uygula(kid)
            sayi += 1
        except Exception:  # pragma: no cover - tek kiosk hatası diğerlerini durdurmaz
            logger.exception("Hedef ataması eşitlenemedi: kiosk=%s", kid)
    return sayi