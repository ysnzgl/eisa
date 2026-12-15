"""Ürün kutusu sponsorluğu: QR oturumu başına en fazla 5 kutu seçimi ve takip sayaçları.

Eczane paneli sponsorluğudur; gösterim sözü yoktur, yalnız kaç kez gösterildiği izlenir.
Kutular oturum başına bir kez seçilir ve ``OturumSponsorUrun`` olarak saklanır; aynı QR
tekrar açıldığında aynı ürünler döner, sayaçlar artmaz.

Yerleşim (her sponsor en fazla bir kutu alır):
  1. Ürün etken maddesi kioskun önerisiyle eşleşen sponsorlar (ESLESME).
  2. Kalan kutular diğer sponsorlarla (DAGITIM).
Her grupta eşit pay sayacı en düşük olan öne geçer:
  pay = seçilme / aday olunan oturum
Sponsor sayısı kutudan fazlaysa kutular zamanla sponsorlar arasında eşit paylaşılır;
yeni eklenen sponsor kendi aday olduğu oturumlarla ölçüldüğü için diğerlerini ezmez.
"""
from __future__ import annotations

import hashlib
from dataclasses import dataclass

from django.db import IntegrityError, transaction
from django.db.models import Count, F, Prefetch, Q
from django.utils import timezone

from apps.analytics.models import OturumLogu
from apps.analytics.serializers import _recommended_ingredient_identity

from ..models import OturumSponsorUrun, SponsorUrun, UrunKutusuKampanyasi

KUTU_SAYISI = 5


def _hash(*parts) -> int:
    """Oturuma göre sabit, sponsorlar arasında dengeli eşitlik bozucu."""
    return int(hashlib.sha256("|".join(map(str, parts)).encode()).hexdigest()[:12], 16)


def eczane_kampanyalari(eczane, now=None):
    """Eczaneyi hedefleyen yayındaki kampanyalar (Eczacı Ekran Sponsorluk ile aynı kural)."""
    from .hedefleme import eczaneyi_hedefleyen
    from .panel_gosterim import PANEL_HEDEF_ALANLARI
    now = now or timezone.now()
    return (
        UrunKutusuKampanyasi.objects.filter(is_active=True, start_at__lte=now, end_at__gte=now)
        .filter(eczaneyi_hedefleyen(eczane, **PANEL_HEDEF_ALANLARI))
        .distinct()
    )


def _pay(kampanya) -> float:
    return kampanya.secilme_sayisi / max(kampanya.uygun_oturum_sayisi, 1)


def _eslesme_sayisi(urun: SponsorUrun, ids: set, names: set) -> int:
    return sum(
        1 for em in urun.etken_maddeler.all()
        if em.pk in ids or em.ad.strip().casefold() in names
    )


@dataclass
class _Aday:
    kampanya: UrunKutusuKampanyasi
    urun: SponsorUrun
    eslesme: int
    esitlik: int


def _adaylar(oturum: OturumLogu, now) -> list[_Aday]:
    ids, names = _recommended_ingredient_identity(oturum.onerilen_etken_maddeler)
    kampanyalar = eczane_kampanyalari(oturum.eczane, now).prefetch_related(
        Prefetch("urunler", queryset=SponsorUrun.objects.filter(aktif=True).prefetch_related("etken_maddeler"),
                 to_attr="aktif_urunler"),
    )
    rows = []
    for k in kampanyalar:
        if not k.aktif_urunler:
            continue
        # Sponsorun içinden: en iyi eşleşen, yoksa en az seçilen ürün.
        urun = min(k.aktif_urunler, key=lambda u: (
            -_eslesme_sayisi(u, ids, names), u.secilme_sayisi, _hash(oturum.pk, u.pk),
        ))
        rows.append(_Aday(kampanya=k, urun=urun, eslesme=_eslesme_sayisi(urun, ids, names),
                          esitlik=_hash(oturum.pk, k.pk)))
    return rows


def _yerlestir(adaylar: list[_Aday]) -> list[tuple[_Aday, str]]:
    eslesen = sorted((a for a in adaylar if a.eslesme), key=lambda a: (_pay(a.kampanya), -a.eslesme, a.esitlik))
    diger = sorted((a for a in adaylar if not a.eslesme), key=lambda a: (_pay(a.kampanya), a.esitlik))
    sirali = ([(a, OturumSponsorUrun.SecimTipi.ESLESME) for a in eslesen]
              + [(a, OturumSponsorUrun.SecimTipi.DAGITIM) for a in diger])
    return sirali[:KUTU_SAYISI]


def _mevcut(oturum_id):
    return list(
        OturumSponsorUrun.objects.filter(oturum_id=oturum_id).select_related("urun")
        .prefetch_related("urun__etken_maddeler").order_by("sira")
    )


def urun_etken_maddeleri(urun: SponsorUrun, oturum: OturumLogu) -> list[dict]:
    """Ürünün etken maddeleri; kioskun bu oturumda önerdikleriyle eşleşenler önce ve işaretli."""
    ids, names = _recommended_ingredient_identity(oturum.onerilen_etken_maddeler)
    items = [
        {"id": em.pk, "ad": em.ad, "eslesti": em.pk in ids or em.ad.strip().casefold() in names}
        for em in urun.etken_maddeler.all()
    ]
    return sorted(items, key=lambda x: (not x["eslesti"], x["ad"].casefold()))


def kutulari_getir(oturum: OturumLogu, now=None) -> list[OturumSponsorUrun]:
    """Oturumun kutularını döndürür; ilk çağrıda seçer ve sayaçları artırır."""
    if not oturum.eczane_id:
        return []
    mevcut = _mevcut(oturum.pk)
    if mevcut:
        return mevcut
    now = now or timezone.now()
    try:
        with transaction.atomic():
            # Aynı QR iki sekmede açılırsa tek seçim oluşur.
            OturumLogu.objects.select_for_update().filter(pk=oturum.pk).first()
            mevcut = _mevcut(oturum.pk)
            if mevcut:
                return mevcut
            adaylar = _adaylar(oturum, now)
            secim = _yerlestir(adaylar)
            if not secim:
                return []
            OturumSponsorUrun.objects.bulk_create([
                OturumSponsorUrun(
                    oturum_id=oturum.pk, urun=a.urun, kampanya=a.kampanya, eczane_id=oturum.eczane_id,
                    sira=sira, secim_tipi=tip, eslesen_etken_madde_sayisi=a.eslesme,
                )
                for sira, (a, tip) in enumerate(secim, start=1)
            ])
            UrunKutusuKampanyasi.objects.filter(pk__in=[a.kampanya.pk for a in adaylar]).update(
                uygun_oturum_sayisi=F("uygun_oturum_sayisi") + 1,
            )
            UrunKutusuKampanyasi.objects.filter(pk__in=[a.kampanya.pk for a, _ in secim]).update(
                secilme_sayisi=F("secilme_sayisi") + 1,
            )
            SponsorUrun.objects.filter(pk__in=[a.urun.pk for a, _ in secim]).update(
                secilme_sayisi=F("secilme_sayisi") + 1,
            )
    except IntegrityError:
        pass
    return _mevcut(oturum.pk)


def _say(row: OturumSponsorUrun, now) -> None:
    """Görünür gösterimi bir kez sayar."""
    if OturumSponsorUrun.objects.filter(pk=row.pk, gosterim_zamani__isnull=True).update(gosterim_zamani=now):
        UrunKutusuKampanyasi.objects.filter(pk=row.kampanya_id).update(gosterim_sayisi=F("gosterim_sayisi") + 1)


def _satir(oturum_id, urun_id, eczane_id) -> OturumSponsorUrun:
    row = OturumSponsorUrun.objects.select_for_update().filter(
        oturum_id=oturum_id, urun_id=urun_id, eczane_id=eczane_id,
    ).first()
    if row is None:
        raise OturumSponsorUrun.DoesNotExist
    return row


@transaction.atomic
def gosterim_kaydet(*, oturum_id, urun_id, eczane_id) -> bool:
    row = _satir(oturum_id, urun_id, eczane_id)
    if row.gosterim_zamani:
        return False
    _say(row, timezone.now())
    return True


@transaction.atomic
def tiklama_kaydet(*, oturum_id, urun_id, eczane_id) -> bool:
    row = _satir(oturum_id, urun_id, eczane_id)
    now = timezone.now()
    if not row.gosterim_zamani:
        _say(row, now)
    if not OturumSponsorUrun.objects.filter(pk=row.pk, tiklama_zamani__isnull=True).update(tiklama_zamani=now):
        return False
    UrunKutusuKampanyasi.objects.filter(pk=row.kampanya_id).update(tiklama_sayisi=F("tiklama_sayisi") + 1)
    return True


# ─────────────────────────────────────────────────────────────────────────────
# Takip raporu (admin)
# ─────────────────────────────────────────────────────────────────────────────


def _oran(pay, payda):
    return round(pay / payda, 4) if payda else 0


def ozet(k: UrunKutusuKampanyasi) -> dict:
    return {
        "uygun_oturum": k.uygun_oturum_sayisi,
        "secilme": k.secilme_sayisi,
        "gosterim": k.gosterim_sayisi,
        "tiklama": k.tiklama_sayisi,
        # Aday olduğu QR oturumlarının ne kadarında kutuya girdi.
        "kutu_payi": _oran(k.secilme_sayisi, k.uygun_oturum_sayisi),
        "tiklama_orani": _oran(k.tiklama_sayisi, k.gosterim_sayisi),
    }


def kampanya_raporu(k: UrunKutusuKampanyasi) -> dict:
    from django.db.models.functions import TruncDate
    import zoneinfo

    tz = zoneinfo.ZoneInfo("Europe/Istanbul")
    rows = OturumSponsorUrun.objects.filter(kampanya_id=k.pk)
    gorunen = rows.filter(gosterim_zamani__isnull=False)
    gunluk = (
        gorunen.annotate(gun=TruncDate("gosterim_zamani", tzinfo=tz)).values("gun")
        .annotate(gosterim=Count("id"), tiklama=Count("id", filter=Q(tiklama_zamani__isnull=False)))
        .order_by("gun")
    )
    urunler = (
        rows.values("urun_id", "urun__ad").annotate(
            secilme=Count("id"),
            gosterim=Count("id", filter=Q(gosterim_zamani__isnull=False)),
            eslesme=Count("id", filter=Q(gosterim_zamani__isnull=False, secim_tipi=OturumSponsorUrun.SecimTipi.ESLESME)),
            tiklama=Count("id", filter=Q(tiklama_zamani__isnull=False)),
        ).order_by("-gosterim", "urun__ad")
    )
    kirilim = dict(
        gorunen.order_by().values("secim_tipi").annotate(n=Count("id")).values_list("secim_tipi", "n")
    )
    eczaneler = (
        gorunen.values("eczane_id", "eczane__ad", "eczane__il__ad")
        .annotate(gosterim=Count("id"), tiklama=Count("id", filter=Q(tiklama_zamani__isnull=False)))
        .order_by("-gosterim", "eczane__ad")[:10]
    )
    return {
        "ozet": ozet(k),
        "gunluk": [{"gun": str(r["gun"]), "gosterim": r["gosterim"], "tiklama": r["tiklama"]} for r in gunluk],
        "urunler": [{"urun_id": str(r["urun_id"]), "ad": r["urun__ad"], "secilme": r["secilme"],
                     "gosterim": r["gosterim"], "eslesme": r["eslesme"], "tiklama": r["tiklama"]} for r in urunler],
        "kirilim": {tip: kirilim.get(tip, 0) for tip in OturumSponsorUrun.SecimTipi.values},
        "eczaneler": [{"eczane_id": r["eczane_id"], "ad": r["eczane__ad"], "il": r["eczane__il__ad"],
                       "gosterim": r["gosterim"], "tiklama": r["tiklama"]} for r in eczaneler],
    }