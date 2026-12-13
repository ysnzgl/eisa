"""Ürün kutucuğu sponsorluğu: seçim, adil dağıtım, sayaçlar ve izolasyon."""
import datetime as dt
import uuid
from collections import Counter
from decimal import Decimal

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.analytics.models import OturumLogu
from apps.campaigns.models import (
    Campaign, Creative, OturumSponsorUrun, SponsorTahsilat, SponsorUrun, SponsorlukTarifesi, UrunSponsorluk,
)
from apps.campaigns.services import urun_kutusu
from apps.campaigns.services.contributions import hesapla_ve_kaydet
from apps.lookups.models import Cinsiyet, Il, Ilce, YasAraligi
from apps.pharmacies.models import Eczane, Kiosk
from apps.products.models import EtkenMadde
from apps.users.models import Kullanici

pytestmark = pytest.mark.django_db

NOW = timezone.now()


def client_for(user):
    c = APIClient()
    c.force_authenticate(user)
    return c


@pytest.fixture
def tarife():
    return SponsorlukTarifesi.objects.create(
        kod="URUN-CPM", ad="Ürün Kutucuğu CPM", tur=SponsorlukTarifesi.Tur.URUN_KUTUSU,
        brut_bedel=Decimal("250.00"), kdv_orani=20, gecerlilik_baslangic=dt.date(2020, 1, 1),
    )


@pytest.fixture
def em():
    return {ad: EtkenMadde.objects.create(ad=ad) for ad in ("Magnezyum", "B12", "Demir")}


def kampanya(name, *, hedef=1000, gosterim=0, secilme=0, etken=(), start=-10, end=20,
             hedef_tipi=UrunSponsorluk.HedefTipi.TUMU, status=Campaign.Status.ACTIVE, urun_sayisi=1, tarife=None):
    c = Campaign.objects.create(
        name=name, kanal=Campaign.Kanal.URUN_KUTUSU, status=status, sponsorluk_tarifesi=tarife,
        start_date=NOW + dt.timedelta(days=start), end_date=NOW + dt.timedelta(days=end),
    )
    UrunSponsorluk.objects.create(
        campaign=c, hedef_gosterim=hedef, hedef_tipi=hedef_tipi,
        gosterim_sayisi=gosterim, secilme_sayisi=secilme,
    )
    for i in range(urun_sayisi):
        u = SponsorUrun.objects.create(campaign=c, ad=f"{name} ürün {i}", gorsel_url="https://cdn.test/u.png", sira=i)
        u.etken_maddeler.set(etken)
    return c


def oturum(eczane, kiosk, oneriler=()):
    return OturumLogu.objects.create(
        kiosk=kiosk, eczane=eczane, yas_araligi=YasAraligi.objects.first(), cinsiyet=Cinsiyet.objects.first(),
        qr_kodu=uuid.uuid4().hex[:8].upper(),
        onerilen_etken_maddeler=[{"id": e.pk, "ad": e.ad} for e in oneriler],
    )


# ── Seçim ────────────────────────────────────────────────────────────────────


def test_sponsor_yoksa_kutu_yok(eczane, kiosk):
    assert urun_kutusu.kutulari_getir(oturum(eczane, kiosk)) == []


def test_eslesen_once_gelir_bos_kutular_digerleriyle_dolar(eczane, kiosk, em):
    eslesen = [kampanya(f"E{i}", etken=[em["Magnezyum"]]) for i in range(2)]
    for i in range(6):
        kampanya(f"N{i}", etken=[em["Demir"]])
    rows = urun_kutusu.kutulari_getir(oturum(eczane, kiosk, [em["Magnezyum"]]))
    assert len(rows) == 5
    assert {r.campaign_id for r in rows[:2]} == {c.pk for c in eslesen}
    assert [r.secim_tipi for r in rows] == ["ESLESME"] * 2 + ["NORMAL"] * 3
    assert len({r.campaign_id for r in rows}) == 5


def test_ozel_danismanlikta_etken_madde_yoksa_bes_kutu_dolgudan(eczane, kiosk, em):
    for i in range(5):
        kampanya(f"N{i}", etken=[em["B12"]])
    rows = urun_kutusu.kutulari_getir(oturum(eczane, kiosk))
    assert [r.secim_tipi for r in rows] == ["NORMAL"] * 5


def test_ayni_qr_tekrar_acilinca_ayni_urunler_ve_sayac_artmaz(eczane, kiosk):
    c = kampanya("A")
    o = oturum(eczane, kiosk)
    ilk = urun_kutusu.kutulari_getir(o)
    ikinci = urun_kutusu.kutulari_getir(o)
    assert [r.pk for r in ilk] == [r.pk for r in ikinci]
    assert UrunSponsorluk.objects.get(pk=c.pk).secilme_sayisi == 1


def test_sponsorun_en_iyi_eslesen_urunu_secilir(eczane, kiosk, em):
    c = kampanya("A", urun_sayisi=0)
    SponsorUrun.objects.create(campaign=c, ad="Genel", gorsel_url="https://cdn.test/a.png", sira=0)
    hedefli = SponsorUrun.objects.create(campaign=c, ad="Magnezyumlu", gorsel_url="https://cdn.test/b.png", sira=1)
    hedefli.etken_maddeler.set([em["Magnezyum"]])
    rows = urun_kutusu.kutulari_getir(oturum(eczane, kiosk, [em["Magnezyum"]]))
    assert rows[0].urun_id == hedefli.pk and rows[0].secim_tipi == "ESLESME"


def test_hedefleme_disindaki_eczane_kutu_almaz(eczane, kiosk):
    il = Il.objects.create(ad="Başka İl")
    c = kampanya("A", hedef_tipi=UrunSponsorluk.HedefTipi.IL_ILCE)
    c.urun_sponsorluk.hedef_iller.set([il])
    assert urun_kutusu.kutulari_getir(oturum(eczane, kiosk)) == []
    c.urun_sponsorluk.hedef_iller.set([eczane.il])
    assert len(urun_kutusu.kutulari_getir(oturum(eczane, kiosk))) == 1


def test_pasif_veya_suresi_gecmis_kampanya_gosterilmez(eczane, kiosk):
    kampanya("Duraklatıldı", status=Campaign.Status.PAUSED)
    kampanya("Bitti", start=-20, end=-1)
    kampanya("Başlamadı", start=2, end=20)
    assert urun_kutusu.kutulari_getir(oturum(eczane, kiosk)) == []


# ── Adil dağıtım ─────────────────────────────────────────────────────────────


def test_geride_kalan_sponsor_one_alinir_onde_olan_geri_cekilir(eczane, kiosk):
    # 10/30 gün geçti → beklenen ~333.
    normal = [kampanya(f"P{i}", gosterim=333, secilme=333) for i in range(4)]
    geride = kampanya("Geride", gosterim=100, secilme=100)
    onde = kampanya("Önde", gosterim=600, secilme=600)
    secilen = {r.campaign_id for r in urun_kutusu.kutulari_getir(oturum(eczane, kiosk))}
    assert geride.pk in secilen and onde.pk not in secilen
    assert secilen == {c.pk for c in normal} | {geride.pk}


def test_on_sponsor_bes_kutuda_esit_paylasilir(eczane, kiosk):
    kampanyalar = [kampanya(f"S{i}", hedef=10_000) for i in range(10)]
    for _ in range(200):
        for row in urun_kutusu.kutulari_getir(oturum(eczane, kiosk)):
            urun_kutusu.gosterim_kaydet(oturum_id=row.oturum_id, urun_id=row.urun_id, eczane_id=eczane.pk)
    sayilar = [UrunSponsorluk.objects.get(pk=c.pk).gosterim_sayisi for c in kampanyalar]
    assert sum(sayilar) == 1000
    assert max(sayilar) - min(sayilar) <= 2, sayilar


def test_buyuk_paket_orantili_daha_sik_gorunur(eczane, kiosk):
    buyuk = kampanya("Büyük", hedef=20_000)
    kucukler = [kampanya(f"K{i}", hedef=10_000) for i in range(9)]
    for _ in range(200):
        for row in urun_kutusu.kutulari_getir(oturum(eczane, kiosk)):
            urun_kutusu.gosterim_kaydet(oturum_id=row.oturum_id, urun_id=row.urun_id, eczane_id=eczane.pk)
    b = UrunSponsorluk.objects.get(pk=buyuk.pk).gosterim_sayisi
    k = [UrunSponsorluk.objects.get(pk=c.pk).gosterim_sayisi for c in kucukler]
    assert b > max(k) * 1.6


def test_hedefi_dolan_bonus_olarak_yalniz_bos_kutuyu_doldurur(eczane, kiosk):
    dolan = kampanya("Dolan", hedef=10, gosterim=10)
    aktifler = [kampanya(f"A{i}") for i in range(5)]
    rows = urun_kutusu.kutulari_getir(oturum(eczane, kiosk))
    assert dolan.pk not in {r.campaign_id for r in rows}
    aktifler[0].status = Campaign.Status.PAUSED
    aktifler[0].save()
    rows = urun_kutusu.kutulari_getir(oturum(eczane, kiosk))
    bonus = [r for r in rows if r.campaign_id == dolan.pk]
    assert len(bonus) == 1 and bonus[0].secim_tipi == "BONUS" and bonus[0].sira == 5
    urun_kutusu.gosterim_kaydet(oturum_id=bonus[0].oturum_id, urun_id=bonus[0].urun_id, eczane_id=eczane.pk)
    ayar = UrunSponsorluk.objects.get(pk=dolan.pk)
    assert (ayar.gosterim_sayisi, ayar.bonus_gosterim_sayisi) == (10, 1)


def test_paket_hedefi_asilmaz_fazlasi_bonusa_yazilir(eczane, kiosk):
    c = kampanya("A", hedef=1)
    satirlar = [urun_kutusu.kutulari_getir(oturum(eczane, kiosk))[0] for _ in range(2)]
    for row in satirlar:
        urun_kutusu.gosterim_kaydet(oturum_id=row.oturum_id, urun_id=row.urun_id, eczane_id=eczane.pk)
    ayar = UrunSponsorluk.objects.get(pk=c.pk)
    assert (ayar.gosterim_sayisi, ayar.bonus_gosterim_sayisi) == (1, 1)
    assert Counter(OturumSponsorUrun.objects.values_list("secim_tipi", flat=True)) == {"NORMAL": 1, "BONUS": 1}


# ── Eczacı API ───────────────────────────────────────────────────────────────


def test_eczaci_api_secim_gosterim_tiklama_tekil_sayilir(eczaci, eczane, kiosk):
    c = kampanya("Gizli Sponsor A.Ş.")
    c.advertiser_name = "Gizli Sponsor A.Ş."
    c.save()
    SponsorUrun.objects.filter(campaign=c).update(ad="Magnezyum 30 Tablet")
    o = oturum(eczane, kiosk)
    api = client_for(eczaci)
    res = api.post(f"/api/campaigns/v2/urun-kutulari/oturumlar/{o.pk}/")
    assert res.status_code == 200
    urun = res.data["urunler"][0]
    assert set(urun) == {"id", "ad", "gorsel_url", "sira"}
    assert "Gizli Sponsor" not in str(res.data)
    base = f"/api/campaigns/v2/urun-kutulari/oturumlar/{o.pk}"
    assert api.post(f"{base}/gosterim/", {"urun": urun["id"]}, format="json").data == {"kaydedildi": True}
    assert api.post(f"{base}/gosterim/", {"urun": urun["id"]}, format="json").data == {"kaydedildi": False}
    assert api.post(f"{base}/tiklama/", {"urun": urun["id"]}, format="json").data == {"kaydedildi": True}
    assert api.post(f"{base}/tiklama/", {"urun": urun["id"]}, format="json").data == {"kaydedildi": False}
    ayar = UrunSponsorluk.objects.get(pk=c.pk)
    assert (ayar.secilme_sayisi, ayar.gosterim_sayisi, ayar.tiklama_sayisi) == (1, 1, 1)


def test_tiklama_gosterimi_de_kaydeder(eczaci, eczane, kiosk):
    c = kampanya("A")
    o = oturum(eczane, kiosk)
    api = client_for(eczaci)
    urun = api.post(f"/api/campaigns/v2/urun-kutulari/oturumlar/{o.pk}/").data["urunler"][0]
    api.post(f"/api/campaigns/v2/urun-kutulari/oturumlar/{o.pk}/tiklama/", {"urun": urun["id"]}, format="json")
    ayar = UrunSponsorluk.objects.get(pk=c.pk)
    assert (ayar.gosterim_sayisi, ayar.tiklama_sayisi) == (1, 1)


def test_baska_eczanenin_oturumu_ve_admin_erisemez(eczaci, eczane, kiosk, superadmin):
    kampanya("A")
    diger = Eczane.objects.create(ad="Diğer", il=eczane.il, ilce=eczane.ilce)
    diger_kiosk = Kiosk.objects.create(eczane=diger, ad="K2", mac_adresi="AA:BB:CC:DD:EE:01", uygulama_anahtari="k2")
    o = oturum(diger, diger_kiosk)
    assert client_for(eczaci).post(f"/api/campaigns/v2/urun-kutulari/oturumlar/{o.pk}/").status_code == 404
    assert client_for(superadmin).post(f"/api/campaigns/v2/urun-kutulari/oturumlar/{o.pk}/").status_code == 403
    assert OturumSponsorUrun.objects.count() == 0


def test_secilmemis_urun_icin_gosterim_404(eczaci, eczane, kiosk):
    kampanya("A")
    o = oturum(eczane, kiosk)
    res = client_for(eczaci).post(
        f"/api/campaigns/v2/urun-kutulari/oturumlar/{o.pk}/gosterim/", {"urun": str(uuid.uuid4())}, format="json",
    )
    assert res.status_code == 404


# ── Admin API ────────────────────────────────────────────────────────────────


def _payload(tarife, em, **extra):
    data = {
        "advertiser_name": "Sponsor", "name": "Magnezyum Ocak",
        "start_date": (NOW - dt.timedelta(days=1)).isoformat(),
        "end_date": (NOW + dt.timedelta(days=30)).isoformat(),
        "status": "ACTIVE", "sponsorluk_tarifesi": tarife.pk,
        "hedef_gosterim": 20_000, "hedef_tipi": "TUMU",
        "urunler": [{"ad": "Mg 30 tablet", "gorsel_url": "https://cdn.test/mg.png",
                     "etken_maddeler": [em["Magnezyum"].pk], "aktif": True}],
    }
    data.update(extra)
    return data


def test_admin_olusturur_tutar_hesaplanir_kiosk_listesine_girmez(superadmin, tarife, em):
    api = client_for(superadmin)
    res = api.post("/api/campaigns/v2/urun-sponsorluklari/", _payload(tarife, em), format="json")
    assert res.status_code == 201, res.data
    assert res.data["tutar"] == {"bin_gosterim_bedeli": "250.00", "net": "4166.67", "kdv_orani": 20,
                                 "kdv": "833.33", "toplam": "5000.00"}
    assert res.data["urunler"][0]["etken_madde_adlari"] == ["Magnezyum"]
    assert res.data["sayac"]["hedef_gosterim"] == 20_000
    campaign = Campaign.objects.get(pk=res.data["id"])
    assert campaign.kanal == Campaign.Kanal.URUN_KUTUSU
    ids = lambda r: {row["id"] for row in (r.data["results"] if isinstance(r.data, dict) else r.data)}
    assert res.data["id"] not in ids(api.get("/api/campaigns/v2/campaigns/"))
    assert res.data["id"] in ids(api.get("/api/campaigns/v2/campaigns/?kanal=TUMU"))


def test_tarife_turu_kanalla_uyumlu_olmali(superadmin, tarife, em):
    api = client_for(superadmin)
    kiosk_tarife = SponsorlukTarifesi.objects.create(
        kod="E", ad="Eczane", tur="ECZANE", brut_bedel=1, gecerlilik_baslangic=dt.date(2020, 1, 1),
    )
    res = api.post("/api/campaigns/v2/urun-sponsorluklari/",
                   _payload(tarife, em, sponsorluk_tarifesi=kiosk_tarife.pk), format="json")
    assert res.status_code == 400 and "sponsorluk_tarifesi" in res.data
    res = api.post("/api/campaigns/v2/campaigns/", {
        "name": "Kiosk", "start_date": NOW.isoformat(), "end_date": (NOW + dt.timedelta(days=3)).isoformat(),
        "sponsorluk_tarifesi": tarife.pk,
    }, format="json")
    assert res.status_code == 400 and "sponsorluk_tarifesi" in res.data


def test_hedefleme_ve_urun_dogrulamalari(superadmin, tarife, em):
    api = client_for(superadmin)
    url = "/api/campaigns/v2/urun-sponsorluklari/"
    assert "hedef_eczaneler" in api.post(url, _payload(tarife, em, hedef_tipi="ECZANE"), format="json").data
    assert "urunler" in api.post(url, _payload(tarife, em, urunler=[]), format="json").data
    pasif = [{"ad": "x", "gorsel_url": "https://cdn.test/x.png", "aktif": False}]
    assert "urunler" in api.post(url, _payload(tarife, em, urunler=pasif), format="json").data


def test_guncelleme_sayaclari_ezmez_gosterimli_urun_pasife_alinir(superadmin, tarife, em, eczane, kiosk):
    api = client_for(superadmin)
    res = api.post("/api/campaigns/v2/urun-sponsorluklari/", _payload(tarife, em), format="json")
    cid = res.data["id"]
    row = urun_kutusu.kutulari_getir(oturum(eczane, kiosk))[0]
    urun_kutusu.gosterim_kaydet(oturum_id=row.oturum_id, urun_id=row.urun_id, eczane_id=eczane.pk)
    yeni = [{"ad": "Yeni ürün", "gorsel_url": "https://cdn.test/n.png", "aktif": True}]
    res = api.patch(f"/api/campaigns/v2/urun-sponsorluklari/{cid}/",
                    {"hedef_gosterim": 30_000, "urunler": yeni}, format="json")
    assert res.status_code == 200, res.data
    ayar = UrunSponsorluk.objects.get(pk=cid)
    assert (ayar.hedef_gosterim, ayar.gosterim_sayisi, ayar.secilme_sayisi) == (30_000, 1, 1)
    assert SponsorUrun.objects.get(pk=row.urun_id).aktif is False
    assert api.delete(f"/api/campaigns/v2/urun-sponsorluklari/{cid}/").status_code == 400


def test_rapor_ve_envanter(superadmin, tarife, em, eczane, kiosk):
    api = client_for(superadmin)
    cid = api.post("/api/campaigns/v2/urun-sponsorluklari/", _payload(tarife, em), format="json").data["id"]
    o = oturum(eczane, kiosk, [em["Magnezyum"]])
    o.status = OturumLogu.SatisDurumu.INCELENDI
    o.save()
    row = urun_kutusu.kutulari_getir(o)[0]
    urun_kutusu.tiklama_kaydet(oturum_id=row.oturum_id, urun_id=row.urun_id, eczane_id=eczane.pk)
    rapor = api.get(f"/api/campaigns/v2/urun-sponsorluklari/{cid}/rapor/").data
    assert rapor["ozet"]["gosterim"] == 1 and rapor["ozet"]["tiklama"] == 1
    assert rapor["kirilim"]["ESLESME"] == 1
    assert rapor["urunler"][0]["eslesme"] == 1 and rapor["eczaneler"][0]["ad"] == eczane.ad
    assert len(rapor["gunluk"]) == 1
    env = api.post("/api/campaigns/v2/urun-sponsorluklari/envanter/", {
        "hedef_tipi": "ECZANE", "hedef_eczaneler": [eczane.pk],
        "start_date": NOW.isoformat(), "end_date": (NOW + dt.timedelta(days=30)).isoformat(),
        "haric": cid,
    }, format="json").data
    assert env["eczane_sayisi"] == 1 and env["son_30_gun_qr"] == 1
    assert env["tahmini_kapasite"] == 5 and env["diger_taahhut"] == 0


# ── Kiosk akışı ve katkı payı izolasyonu ─────────────────────────────────────


def test_kiosk_medyasi_ve_atamasi_reddedilir(superadmin, kiosk):
    c = kampanya("A")
    api = client_for(superadmin)
    res = api.post("/api/campaigns/v2/creatives/", {
        "campaign": str(c.pk), "media_url": "https://cdn.test/a.png", "duration_seconds": 15,
    }, format="json")
    assert res.status_code == 400
    assert not Creative.objects.filter(campaign=c).exists()
    res = api.put(f"/api/campaigns/v2/sponsorship-kiosks/{kiosk.pk}/sponsorships/", {"items": [{
        "campaign_id": str(c.pk), "window_start": "08:00", "window_end": "19:00", "count": 1,
    }]}, format="json")
    assert res.status_code == 400


def test_katki_payina_dahil_degil(tarife):
    c = kampanya("A", tarife=tarife, start=-40, end=-5)
    tahsilat = SponsorTahsilat.objects.create(
        campaign=c, brut_tutar=Decimal("1000"), tahsilat_tarihi=timezone.localdate() - dt.timedelta(days=1),
        donem_baslangic=timezone.localdate() - dt.timedelta(days=40),
        donem_bitis=timezone.localdate() - dt.timedelta(days=5),
    )
    with pytest.raises(ValueError, match="katkı payına dahil değildir"):
        hesapla_ve_kaydet(tahsilat)