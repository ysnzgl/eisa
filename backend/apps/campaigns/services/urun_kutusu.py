"""Ürün kutucuğu sponsorluğu: QR oturumu başına 5 kutu seçimi ve teslimat sayaçları.

Kutular oturum başına bir kez seçilir ve ``OturumSponsorUrun`` olarak saklanır;
aynı QR tekrar açıldığında aynı ürünler döner, sayaçlar artmaz.

Yerleşim sırası (her sponsor en fazla bir kutu alır):
  1. Ürün etken maddesi kiosk önerisiyle eşleşen ve teslimat hızı
     ``ESLESME_HIZ_SINIRI`` altında kalanlar (ESLESME).
  2. Hedefi dolmamış diğerleri (NORMAL).
  3. Kutu boş kalmasın diye hedefi dolmuş olanlar (BONUS, pakete sayılmaz).
Her grupta teslimat hızı en düşük olan öne geçer:
  hız = görünür gösterim / (hedef × geçen süre oranı)
Böylece paket tarih aralığına eşit yayılır, geride kalan sponsor öne alınır ve geç
başlayan sponsor kendi süresine göre ölçüldüğü için diğerlerini ezmez.
"""
from __future__ import annotations

import hashlib
from dataclasses import dataclass

from django.db import IntegrityError, transaction
from django.db.models import F, Prefetch, Q
from django.utils import timezone

from apps.analytics.models import OturumLogu
from apps.analytics.serializers import _recommended_ingredient_identity
from apps.pharmacies.models import Eczane

from ..models import Campaign, OturumSponsorUrun, SponsorUrun, UrunSponsorluk

KUTU_SAYISI = 5
ESLESME_HIZ_SINIRI = 1.2


def _hash(*parts) -> int:
    """Oturuma göre sabit, sponsorlar arasında dengeli eşitlik bozucu."""
    return int(hashlib.sha256("|".join(map(str, parts)).encode()).hexdigest()[:12], 16)


def beklenen_gosterim(ayar: UrunSponsorluk, now=None) -> float:
    campaign = ayar.campaign
    now = now or timezone.now()
    toplam = (campaign.end_date - campaign.start_date).total_seconds()
    if toplam <= 0:
        return float(ayar.hedef_gosterim)
    gecen = min(max((now - campaign.start_date).total_seconds(), 0.0), toplam)
    return ayar.hedef_gosterim * gecen / toplam


def teslimat_hizi(ayar: UrunSponsorluk, now=None) -> float:
    """1.0 = planda; <1 geride (öne alınır); >1 önde."""
    return ayar.gosterim_sayisi / max(beklenen_gosterim(ayar, now), 1.0)


def eczaneyi_kapsar(ayar: UrunSponsorluk, eczane) -> bool:
    tip = ayar.hedef_tipi
    if tip == UrunSponsorluk.HedefTipi.TUMU:
        return True
    if tip == UrunSponsorluk.HedefTipi.ECZANE:
        return any(e.pk == eczane.pk for e in ayar.hedef_eczaneler.all())
    if tip == UrunSponsorluk.HedefTipi.IL_ILCE:
        return (any(il.pk == eczane.il_id for il in ayar.hedef_iller.all())
                or any(ilce.pk == eczane.ilce_id for ilce in ayar.hedef_ilceler.all()))
    bolge = ayar.campaign.bolge
    return bool(bolge) and any(
        k.il_id == eczane.il_id and (k.ilce_id is None or k.ilce_id == eczane.ilce_id)
        for k in bolge.kapsamlar.all()
    )


def hedef_eczane_idleri(*, hedef_tipi, bolge=None, il_ids=(), ilce_ids=(), eczane_ids=()) -> set:
    """Hedeflemenin kapsadığı aktif eczaneler (envanter tahmini ve raporlar için)."""
    qs = Eczane.objects.filter(aktif=True)
    if hedef_tipi == UrunSponsorluk.HedefTipi.ECZANE:
        qs = qs.filter(pk__in=list(eczane_ids))
    elif hedef_tipi == UrunSponsorluk.HedefTipi.IL_ILCE:
        qs = qs.filter(Q(il_id__in=list(il_ids)) | Q(ilce_id__in=list(ilce_ids)))
    elif hedef_tipi == UrunSponsorluk.HedefTipi.BOLGE:
        scope = Q(pk__in=[])
        for k in bolge.kapsamlar.all() if bolge else []:
            item = Q(il_id=k.il_id)
            if k.ilce_id:
                item &= Q(ilce_id=k.ilce_id)
            scope |= item
        qs = qs.filter(scope)
    return set(qs.values_list("pk", flat=True))


def ayar_eczane_idleri(ayar: UrunSponsorluk) -> set:
    return hedef_eczane_idleri(
        hedef_tipi=ayar.hedef_tipi, bolge=ayar.campaign.bolge,
        il_ids=[x.pk for x in ayar.hedef_iller.all()],
        ilce_ids=[x.pk for x in ayar.hedef_ilceler.all()],
        eczane_ids=[x.pk for x in ayar.hedef_eczaneler.all()],
    )


def aktif_ayarlar(now=None):
    now = now or timezone.now()
    return (
        UrunSponsorluk.objects.select_related("campaign__bolge")
        .prefetch_related(
            "hedef_iller", "hedef_ilceler", "hedef_eczaneler", "campaign__bolge__kapsamlar",
            Prefetch(
                "campaign__sponsor_urunleri",
                queryset=SponsorUrun.objects.filter(aktif=True).prefetch_related("etken_maddeler"),
                to_attr="aktif_urunler",
            ),
        )
        .filter(
            campaign__kanal=Campaign.Kanal.URUN_KUTUSU,
            campaign__status=Campaign.Status.ACTIVE,
            campaign__start_date__lte=now,
            campaign__end_date__gte=now,
        )
    )


def _eslesme_sayisi(urun: SponsorUrun, ids: set, names: set) -> int:
    return sum(
        1 for em in urun.etken_maddeler.all()
        if em.pk in ids or em.ad.strip().casefold() in names
    )


@dataclass
class _Aday:
    ayar: UrunSponsorluk
    urun: SponsorUrun
    eslesme: int
    hiz: float
    secilme_hizi: float
    tamamlandi: bool
    esitlik: int


def _adaylar(oturum: OturumLogu, eczane, now) -> list[_Aday]:
    ids, names = _recommended_ingredient_identity(oturum.onerilen_etken_maddeler)
    rows = []
    for ayar in aktif_ayarlar(now):
        urunler = ayar.campaign.aktif_urunler
        if not urunler or not eczaneyi_kapsar(ayar, eczane):
            continue
        # Sponsorun içinden: en iyi eşleşen, yoksa en az seçilen ürün.
        urun = min(urunler, key=lambda u: (
            -_eslesme_sayisi(u, ids, names), u.secilme_sayisi, _hash(oturum.pk, u.pk),
        ))
        beklenen = max(beklenen_gosterim(ayar, now), 1.0)
        rows.append(_Aday(
            ayar=ayar, urun=urun, eslesme=_eslesme_sayisi(urun, ids, names),
            hiz=ayar.gosterim_sayisi / beklenen,
            # Henüz görüntülenmemiş seçimlerin aynı sponsora yığılmasını engeller.
            secilme_hizi=ayar.secilme_sayisi / beklenen,
            tamamlandi=ayar.gosterim_sayisi >= ayar.hedef_gosterim,
            esitlik=_hash(oturum.pk, ayar.pk),
        ))
    return rows


def _yerlestir(adaylar: list[_Aday]) -> list[tuple[_Aday, str]]:
    teslimatta = [a for a in adaylar if not a.tamamlandi]
    eslesen = sorted(
        (a for a in teslimatta if a.eslesme and a.hiz <= ESLESME_HIZ_SINIRI),
        key=lambda a: (a.hiz, a.secilme_hizi, -a.eslesme, a.esitlik),
    )
    secilen_ids = {a.ayar.pk for a in eslesen}
    normal = sorted(
        (a for a in teslimatta if a.ayar.pk not in secilen_ids),
        key=lambda a: (a.hiz, a.secilme_hizi, a.esitlik),
    )
    bonus = sorted(
        (a for a in adaylar if a.tamamlandi),
        key=lambda a: (a.ayar.secilme_sayisi, a.esitlik),
    )
    sirali = ([(a, OturumSponsorUrun.SecimTipi.ESLESME) for a in eslesen]
              + [(a, OturumSponsorUrun.SecimTipi.NORMAL) for a in normal]
              + [(a, OturumSponsorUrun.SecimTipi.BONUS) for a in bonus])
    return sirali[:KUTU_SAYISI]


def _mevcut(oturum_id):
    return list(
        OturumSponsorUrun.objects.filter(oturum_id=oturum_id).select_related("urun").order_by("sira")
    )


def kutulari_getir(oturum: OturumLogu, now=None) -> list[OturumSponsorUrun]:
    """Oturumun kutularını döndürür; ilk çağrıda seçer ve seçilme sayaçlarını artırır."""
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
            secim = _yerlestir(_adaylar(oturum, oturum.eczane, now))
            if not secim:
                return []
            OturumSponsorUrun.objects.bulk_create([
                OturumSponsorUrun(
                    oturum_id=oturum.pk, urun=a.urun, campaign_id=a.ayar.pk,
                    eczane_id=oturum.eczane_id, sira=sira, secim_tipi=tip,
                    eslesen_etken_madde_sayisi=a.eslesme,
                )
                for sira, (a, tip) in enumerate(secim, start=1)
            ])
            UrunSponsorluk.objects.filter(pk__in=[a.ayar.pk for a, _ in secim]).update(
                secilme_sayisi=F("secilme_sayisi") + 1,
            )
            SponsorUrun.objects.filter(pk__in=[a.urun.pk for a, _ in secim]).update(
                secilme_sayisi=F("secilme_sayisi") + 1,
            )
    except IntegrityError:
        pass
    return _mevcut(oturum.pk)


def _say(row: OturumSponsorUrun, now) -> None:
    """Görünür gösterimi bir kez sayar; hedef dolduysa bonus olarak işaretler."""
    if not OturumSponsorUrun.objects.filter(pk=row.pk, gosterim_zamani__isnull=True).update(
        gosterim_zamani=now,
    ):
        return
    pakete = 0
    if row.secim_tipi != OturumSponsorUrun.SecimTipi.BONUS:
        pakete = UrunSponsorluk.objects.filter(
            pk=row.campaign_id, gosterim_sayisi__lt=F("hedef_gosterim"),
        ).update(gosterim_sayisi=F("gosterim_sayisi") + 1)
    if not pakete:
        UrunSponsorluk.objects.filter(pk=row.campaign_id).update(
            bonus_gosterim_sayisi=F("bonus_gosterim_sayisi") + 1,
        )
        OturumSponsorUrun.objects.filter(pk=row.pk).update(secim_tipi=OturumSponsorUrun.SecimTipi.BONUS)


@transaction.atomic
def gosterim_kaydet(*, oturum_id, urun_id, eczane_id) -> bool:
    row = OturumSponsorUrun.objects.select_for_update().filter(
        oturum_id=oturum_id, urun_id=urun_id, eczane_id=eczane_id,
    ).first()
    if row is None:
        raise OturumSponsorUrun.DoesNotExist
    if row.gosterim_zamani:
        return False
    _say(row, timezone.now())
    return True


@transaction.atomic
def tiklama_kaydet(*, oturum_id, urun_id, eczane_id) -> bool:
    row = OturumSponsorUrun.objects.select_for_update().filter(
        oturum_id=oturum_id, urun_id=urun_id, eczane_id=eczane_id,
    ).first()
    if row is None:
        raise OturumSponsorUrun.DoesNotExist
    now = timezone.now()
    if not row.gosterim_zamani:
        _say(row, now)
    if not OturumSponsorUrun.objects.filter(pk=row.pk, tiklama_zamani__isnull=True).update(
        tiklama_zamani=now,
    ):
        return False
    UrunSponsorluk.objects.filter(pk=row.campaign_id).update(tiklama_sayisi=F("tiklama_sayisi") + 1)
    return True

# ─────────────────────────────────────────────────────────────────────────────
# Rapor ve envanter tahmini (admin)
# ─────────────────────────────────────────────────────────────────────────────


def ozet(ayar: UrunSponsorluk, now=None) -> dict:
    now = now or timezone.now()
    beklenen = beklenen_gosterim(ayar, now)
    return {
        "hedef_gosterim": ayar.hedef_gosterim,
        "gosterim": ayar.gosterim_sayisi,
        "bonus_gosterim": ayar.bonus_gosterim_sayisi,
        "secilme": ayar.secilme_sayisi,
        "tiklama": ayar.tiklama_sayisi,
        "beklenen_gosterim": round(beklenen),
        "teslimat_hizi": round(ayar.gosterim_sayisi / max(beklenen, 1.0), 3),
        "ilerleme": round(ayar.gosterim_sayisi / ayar.hedef_gosterim, 4) if ayar.hedef_gosterim else 0,
        "tiklama_orani": round(
            ayar.tiklama_sayisi / (ayar.gosterim_sayisi + ayar.bonus_gosterim_sayisi), 4,
        ) if (ayar.gosterim_sayisi + ayar.bonus_gosterim_sayisi) else 0,
    }


def kampanya_raporu(ayar: UrunSponsorluk) -> dict:
    from django.db.models import Count
    from django.db.models.functions import TruncDate
    import zoneinfo

    tz = zoneinfo.ZoneInfo("Europe/Istanbul")
    rows = OturumSponsorUrun.objects.filter(campaign_id=ayar.pk)
    gorunen = rows.filter(gosterim_zamani__isnull=False)
    pakete = ~Q(secim_tipi=OturumSponsorUrun.SecimTipi.BONUS)
    gunluk = (
        gorunen.annotate(gun=TruncDate("gosterim_zamani", tzinfo=tz)).values("gun")
        .annotate(
            gosterim=Count("id", filter=pakete),
            bonus=Count("id", filter=Q(secim_tipi=OturumSponsorUrun.SecimTipi.BONUS)),
            tiklama=Count("id", filter=Q(tiklama_zamani__isnull=False)),
        ).order_by("gun")
    )
    urunler = (
        rows.values("urun_id", "urun__ad").annotate(
            secilme=Count("id"),
            gosterim=Count("id", filter=Q(gosterim_zamani__isnull=False) & pakete),
            bonus=Count("id", filter=Q(gosterim_zamani__isnull=False, secim_tipi=OturumSponsorUrun.SecimTipi.BONUS)),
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
        "ozet": ozet(ayar),
        "gunluk": [{"gun": str(r["gun"]), "gosterim": r["gosterim"], "bonus": r["bonus"],
                    "tiklama": r["tiklama"]} for r in gunluk],
        "urunler": [{"urun_id": str(r["urun_id"]), "ad": r["urun__ad"], "secilme": r["secilme"],
                     "gosterim": r["gosterim"], "bonus": r["bonus"], "eslesme": r["eslesme"],
                     "tiklama": r["tiklama"]} for r in urunler],
        "kirilim": {tip: kirilim.get(tip, 0) for tip in OturumSponsorUrun.SecimTipi.values},
        "eczaneler": [{"eczane_id": r["eczane_id"], "ad": r["eczane__ad"], "il": r["eczane__il__ad"],
                       "gosterim": r["gosterim"], "tiklama": r["tiklama"]} for r in eczaneler],
    }


def envanter_tahmini(*, eczane_ids: set, start, end, haric_campaign_id=None, now=None) -> dict:
    """Son 30 günün QR açılışlarından hedeflenen eczanelerdeki kutu kapasitesini tahmin eder.

    Diğer ürün sponsorlarının kalan taahhüdü, tarih ve eczane kesişimi oranında düşülür.
    Sonuç tahmindir; kayıt engellenmez.
    """
    import datetime as dt

    now = now or timezone.now()
    gun = max((end - start).total_seconds() / 86400, 1.0)
    son30 = now - dt.timedelta(days=30)
    qr = OturumLogu.objects.filter(
        eczane_id__in=eczane_ids, olusturulma_tarihi__gte=son30, status__gte=OturumLogu.SatisDurumu.INCELENDI,
    ).count() if eczane_ids else 0
    secimler = OturumSponsorUrun.objects.filter(olusturulma_tarihi__gte=son30)
    secilen = secimler.count()
    gorunurluk = secimler.filter(gosterim_zamani__isnull=False).count() / secilen if secilen else 1.0
    kapasite = qr / 30 * gun * KUTU_SAYISI * gorunurluk

    taahhut = 0.0
    digerleri = UrunSponsorluk.objects.select_related("campaign__bolge").prefetch_related(
        "hedef_iller", "hedef_ilceler", "hedef_eczaneler", "campaign__bolge__kapsamlar",
    ).filter(
        campaign__kanal=Campaign.Kanal.URUN_KUTUSU,
        campaign__status__in=(Campaign.Status.ACTIVE, Campaign.Status.PAUSED),
        campaign__end_date__gt=max(start, now), campaign__start_date__lt=end,
    )
    if haric_campaign_id:
        digerleri = digerleri.exclude(pk=haric_campaign_id)
    for ayar in digerleri:
        c = ayar.campaign
        kalan = max(ayar.hedef_gosterim - ayar.gosterim_sayisi, 0)
        donem_bas = max(c.start_date, now)
        donem = (c.end_date - donem_bas).total_seconds()
        kesisim = (min(c.end_date, end) - max(donem_bas, start)).total_seconds()
        if kalan <= 0 or donem <= 0 or kesisim <= 0:
            continue
        onun = ayar_eczane_idleri(ayar)
        if not onun:
            continue
        taahhut += kalan * (kesisim / donem) * (len(onun & eczane_ids) / len(onun))
    return {
        "eczane_sayisi": len(eczane_ids),
        "son_30_gun_qr": qr,
        "gunluk_ortalama_qr": round(qr / 30, 1),
        "gorunurluk_orani": round(gorunurluk, 3),
        "tahmini_kapasite": int(kapasite),
        "diger_taahhut": int(taahhut),
        "satilabilir": max(int(kapasite - taahhut), 0),
    }