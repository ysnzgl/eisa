"""Eczane paneli sponsorlukları: ürün kutusu seçimi/takibi ve Eczacı Ekran gösterim sayacı."""
import datetime as dt
import uuid

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.analytics.models import OturumLogu
from apps.campaigns.models import (
    OturumSponsorUrun, PharmacyCampaign, PharmacyCampaignGosterim, SponsorlukTarifesi, SponsorUrun,
    UrunKutusuKampanyasi,
)
from apps.campaigns.services import urun_kutusu
from apps.lookups.models import Cinsiyet, Il, Ilce, YasAraligi
from apps.pharmacies.models import Eczane, Kiosk
from apps.products.models import EtkenMadde

pytestmark = pytest.mark.django_db

NOW = timezone.now()


def client_for(user):
    c = APIClient()
    c.force_authenticate(user)
    return c


@pytest.fixture
def em():
    return {ad: EtkenMadde.objects.create(ad=ad) for ad in ("Magnezyum", "B12", "Demir")}


def kampanya(name, eczane, *, etken=(), start=-10, end=20, is_active=True, urun_sayisi=1, hedef="eczane"):
    k = UrunKutusuKampanyasi.objects.create(
        name=name, is_active=is_active,
        start_at=NOW + dt.timedelta(days=start), end_at=NOW + dt.timedelta(days=end),
    )
    {"eczane": lambda: k.target_pharmacies.set([eczane]),
     "il": lambda: k.target_iller.set([eczane.il]),
     "ilce": lambda: k.target_ilceler.set([eczane.ilce])}[hedef]()
    for i in range(urun_sayisi):
        u = SponsorUrun.objects.create(kampanya=k, ad=f"{name} ürün {i}", gorsel_url="https://cdn.test/u.png", sira=i)
        u.etken_maddeler.set(etken)
    return k


def oturum(eczane, kiosk, oneriler=()):
    return OturumLogu.objects.create(
        kiosk=kiosk, eczane=eczane, yas_araligi=YasAraligi.objects.first(), cinsiyet=Cinsiyet.objects.first(),
        qr_kodu=uuid.uuid4().hex[:8].upper(),
        onerilen_etken_maddeler=[{"id": e.pk, "ad": e.ad} for e in oneriler],
    )


def goster(eczane, rows):
    for row in rows:
        urun_kutusu.gosterim_kaydet(oturum_id=row.oturum_id, urun_id=row.urun_id, eczane_id=eczane.pk)


# ── Ürün kutusu seçimi ───────────────────────────────────────────────────────


def test_sponsor_yoksa_kutu_yok(eczane, kiosk):
    assert urun_kutusu.kutulari_getir(oturum(eczane, kiosk)) == []


def test_eslesen_once_gelir_bos_kutular_digerleriyle_dolar(eczane, kiosk, em):
    eslesen = [kampanya(f"E{i}", eczane, etken=[em["Magnezyum"]]) for i in range(2)]
    for i in range(6):
        kampanya(f"N{i}", eczane, etken=[em["Demir"]])
    rows = urun_kutusu.kutulari_getir(oturum(eczane, kiosk, [em["Magnezyum"]]))
    assert len(rows) == 5
    assert {r.kampanya_id for r in rows[:2]} == {k.pk for k in eslesen}
    assert [r.secim_tipi for r in rows] == ["ESLESME"] * 2 + ["DAGITIM"] * 3
    assert len({r.kampanya_id for r in rows}) == 5
    # Aday olan 8 sponsorun hepsi eşit pay paydasına yazılır.
    assert set(UrunKutusuKampanyasi.objects.values_list("uygun_oturum_sayisi", flat=True)) == {1}


def test_etken_madde_yoksa_bes_kutu_dagitimdan(eczane, kiosk, em):
    for i in range(5):
        kampanya(f"N{i}", eczane, etken=[em["B12"]])
    rows = urun_kutusu.kutulari_getir(oturum(eczane, kiosk))
    assert [r.secim_tipi for r in rows] == ["DAGITIM"] * 5


def test_ayni_qr_tekrar_acilinca_ayni_urunler_ve_sayac_artmaz(eczane, kiosk):
    k = kampanya("A", eczane)
    o = oturum(eczane, kiosk)
    ilk = urun_kutusu.kutulari_getir(o)
    ikinci = urun_kutusu.kutulari_getir(o)
    assert [r.pk for r in ilk] == [r.pk for r in ikinci]
    k.refresh_from_db()
    assert (k.uygun_oturum_sayisi, k.secilme_sayisi) == (1, 1)


def test_sponsorun_en_iyi_eslesen_urunu_secilir(eczane, kiosk, em):
    k = kampanya("A", eczane, urun_sayisi=0)
    SponsorUrun.objects.create(kampanya=k, ad="Genel", gorsel_url="https://cdn.test/a.png", sira=0)
    hedefli = SponsorUrun.objects.create(kampanya=k, ad="Magnezyumlu", gorsel_url="https://cdn.test/b.png", sira=1)
    hedefli.etken_maddeler.set([em["Magnezyum"]])
    rows = urun_kutusu.kutulari_getir(oturum(eczane, kiosk, [em["Magnezyum"]]))
    assert rows[0].urun_id == hedefli.pk and rows[0].secim_tipi == "ESLESME"


@pytest.mark.parametrize("hedef", ["eczane", "il", "ilce"])
def test_hedefleme_eczacı_ekran_sponsorluguyla_ayni(eczane, kiosk, hedef):
    kampanya("A", eczane, hedef=hedef)
    assert len(urun_kutusu.kutulari_getir(oturum(eczane, kiosk))) == 1
    il = Il.objects.create(ad="Başka İl")
    diger = Eczane.objects.create(ad="Diğer", il=il, ilce=Ilce.objects.create(il=il, ad="Başka İlçe"))
    diger_kiosk = Kiosk.objects.create(eczane=diger, ad="K2", mac_adresi="AA:BB:CC:DD:EE:02", uygulama_anahtari="k2")
    assert urun_kutusu.kutulari_getir(oturum(diger, diger_kiosk)) == []


def test_pasif_veya_tarih_disi_kampanya_gosterilmez(eczane, kiosk):
    kampanya("Pasif", eczane, is_active=False)
    kampanya("Bitti", eczane, start=-20, end=-1)
    kampanya("Başlamadı", eczane, start=2, end=20)
    assert urun_kutusu.kutulari_getir(oturum(eczane, kiosk)) == []


def test_on_sponsor_bes_kutuyu_esit_paylasir(eczane, kiosk):
    kampanyalar = [kampanya(f"S{i}", eczane) for i in range(10)]
    for _ in range(200):
        goster(eczane, urun_kutusu.kutulari_getir(oturum(eczane, kiosk)))
    secilme = [UrunKutusuKampanyasi.objects.get(pk=k.pk).secilme_sayisi for k in kampanyalar]
    assert sum(secilme) == 1000
    assert max(secilme) - min(secilme) <= 2, secilme


def test_sonradan_eklenen_sponsor_diger_sponsorlari_ezmez(eczane, kiosk):
    eskiler = [kampanya(f"S{i}", eczane) for i in range(9)]
    for _ in range(100):
        urun_kutusu.kutulari_getir(oturum(eczane, kiosk))
    yeni = kampanya("Yeni", eczane)
    once = {k.pk: UrunKutusuKampanyasi.objects.get(pk=k.pk).secilme_sayisi for k in eskiler}
    for _ in range(100):
        urun_kutusu.kutulari_getir(oturum(eczane, kiosk))
    yeni.refresh_from_db()
    # 10 sponsor, 5 kutu → yeni sponsor aday olduğu oturumların ~yarısında görünür.
    assert 45 <= yeni.secilme_sayisi <= 55, yeni.secilme_sayisi
    artis = [UrunKutusuKampanyasi.objects.get(pk=k.pk).secilme_sayisi - once[k.pk] for k in eskiler]
    assert min(artis) >= 40, artis


# ── Eczacı API ───────────────────────────────────────────────────────────────


def test_eczaci_api_secim_gosterim_tiklama_tekil_sayilir(eczaci, eczane, kiosk):
    k = kampanya("A", eczane)
    k.sponsor_adi = "Gizli Sponsor A.Ş."
    k.save()
    SponsorUrun.objects.filter(kampanya=k).update(ad="Magnezyum 30 Tablet")
    o = oturum(eczane, kiosk)
    api = client_for(eczaci)
    res = api.post(f"/api/campaigns/v2/urun-kutulari/oturumlar/{o.pk}/")
    assert res.status_code == 200
    urun = res.data["urunler"][0]
    assert set(urun) == {"id", "ad", "gorsel_url", "sira", "etken_maddeler"}
    assert "Gizli Sponsor" not in str(res.data)
    base = f"/api/campaigns/v2/urun-kutulari/oturumlar/{o.pk}"
    assert api.post(f"{base}/gosterim/", {"urun": urun["id"]}, format="json").data == {"kaydedildi": True}
    assert api.post(f"{base}/gosterim/", {"urun": urun["id"]}, format="json").data == {"kaydedildi": False}
    assert api.post(f"{base}/tiklama/", {"urun": urun["id"]}, format="json").data == {"kaydedildi": True}
    assert api.post(f"{base}/tiklama/", {"urun": urun["id"]}, format="json").data == {"kaydedildi": False}
    k.refresh_from_db()
    assert (k.secilme_sayisi, k.gosterim_sayisi, k.tiklama_sayisi) == (1, 1, 1)


def test_eczaciya_etken_maddeler_ve_eslesenler_doner(eczaci, eczane, kiosk, em):
    kampanya("A", eczane, etken=[em["Demir"], em["Magnezyum"], em["B12"]])
    o = oturum(eczane, kiosk, [em["Magnezyum"], em["B12"]])
    urun = client_for(eczaci).post(f"/api/campaigns/v2/urun-kutulari/oturumlar/{o.pk}/").data["urunler"][0]
    assert [(e["ad"], e["eslesti"]) for e in urun["etken_maddeler"]] == [
        ("B12", True), ("Magnezyum", True), ("Demir", False),
    ]


def test_tiklama_gosterimi_de_kaydeder(eczane, kiosk):
    k = kampanya("A", eczane)
    row = urun_kutusu.kutulari_getir(oturum(eczane, kiosk))[0]
    urun_kutusu.tiklama_kaydet(oturum_id=row.oturum_id, urun_id=row.urun_id, eczane_id=eczane.pk)
    k.refresh_from_db()
    assert (k.gosterim_sayisi, k.tiklama_sayisi) == (1, 1)


def test_baska_eczanenin_oturumu_ve_admin_erisemez(eczaci, eczane, kiosk, superadmin):
    diger = Eczane.objects.create(ad="Diğer", il=eczane.il, ilce=eczane.ilce)
    kampanya("A", diger)
    diger_kiosk = Kiosk.objects.create(eczane=diger, ad="K2", mac_adresi="AA:BB:CC:DD:EE:01", uygulama_anahtari="k2")
    o = oturum(diger, diger_kiosk)
    assert client_for(eczaci).post(f"/api/campaigns/v2/urun-kutulari/oturumlar/{o.pk}/").status_code == 404
    assert client_for(superadmin).post(f"/api/campaigns/v2/urun-kutulari/oturumlar/{o.pk}/").status_code == 403
    assert OturumSponsorUrun.objects.count() == 0


def test_secilmemis_urun_icin_gosterim_404(eczaci, eczane, kiosk):
    kampanya("A", eczane)
    o = oturum(eczane, kiosk)
    res = client_for(eczaci).post(
        f"/api/campaigns/v2/urun-kutulari/oturumlar/{o.pk}/gosterim/", {"urun": str(uuid.uuid4())}, format="json",
    )
    assert res.status_code == 404


# ── Admin API ────────────────────────────────────────────────────────────────

URL = "/api/campaigns/v2/urun-kutusu-kampanyalari/"


def _payload(eczane, em, **extra):
    data = {
        "name": "Magnezyum Ocak", "sponsor_adi": "Sponsor", "is_active": True,
        "start_at": (NOW - dt.timedelta(days=1)).isoformat(), "end_at": (NOW + dt.timedelta(days=30)).isoformat(),
        "target_iller": [eczane.il_id],
        "urunler": [{"ad": "Mg 30 tablet", "gorsel_url": "https://cdn.test/mg.png",
                     "etken_maddeler": [em["Magnezyum"].pk], "aktif": True}],
    }
    data.update(extra)
    return data


def test_admin_tarifesiz_olusturur_sayac_doner(superadmin, eczane, em):
    res = client_for(superadmin).post(URL, _payload(eczane, em), format="json")
    assert res.status_code == 201, res.data
    assert res.data["urunler"][0]["etken_madde_adlari"] == ["Magnezyum"]
    assert res.data["sayac"] == {"uygun_oturum": 0, "secilme": 0, "gosterim": 0, "tiklama": 0,
                                 "kutu_payi": 0, "tiklama_orani": 0}
    assert "sponsorluk_tarifesi" not in res.data and "hedef_gosterim" not in res.data


def test_admin_dogrulamalari(superadmin, eczane, em):
    api = client_for(superadmin)
    res = api.post(URL, _payload(eczane, em, target_iller=[]), format="json")
    assert res.status_code == 400 and "En az bir hedef" in str(res.data)
    assert "urunler" in api.post(URL, _payload(eczane, em, urunler=[]), format="json").data
    pasif = [{"ad": "x", "gorsel_url": "https://cdn.test/x.png", "aktif": False}]
    assert "urunler" in api.post(URL, _payload(eczane, em, urunler=pasif), format="json").data
    ters = _payload(eczane, em, end_at=(NOW - dt.timedelta(days=5)).isoformat())
    assert "end_at" in api.post(URL, ters, format="json").data


def test_guncelleme_sayaclari_ezmez_gosterimli_urun_pasife_alinir(superadmin, eczane, em, kiosk):
    api = client_for(superadmin)
    kid = api.post(URL, _payload(eczane, em), format="json").data["id"]
    row = urun_kutusu.kutulari_getir(oturum(eczane, kiosk))[0]
    goster(eczane, [row])
    yeni = [{"ad": "Yeni ürün", "gorsel_url": "https://cdn.test/n.png", "aktif": True}]
    res = api.patch(f"{URL}{kid}/", {"name": "Yeni ad", "urunler": yeni}, format="json")
    assert res.status_code == 200, res.data
    k = UrunKutusuKampanyasi.objects.get(pk=kid)
    assert (k.name, k.gosterim_sayisi, k.secilme_sayisi, k.uygun_oturum_sayisi) == ("Yeni ad", 1, 1, 1)
    assert SponsorUrun.objects.get(pk=row.urun_id).aktif is False
    assert api.delete(f"{URL}{kid}/").status_code == 400
    assert api.patch(f"{URL}{kid}/", {"is_active": False}, format="json").status_code == 200


def test_takip_raporu(superadmin, eczane, em, kiosk):
    api = client_for(superadmin)
    kid = api.post(URL, _payload(eczane, em), format="json").data["id"]
    row = urun_kutusu.kutulari_getir(oturum(eczane, kiosk, [em["Magnezyum"]]))[0]
    urun_kutusu.tiklama_kaydet(oturum_id=row.oturum_id, urun_id=row.urun_id, eczane_id=eczane.pk)
    rapor = api.get(f"{URL}{kid}/rapor/").data
    assert rapor["ozet"]["gosterim"] == 1 and rapor["ozet"]["tiklama"] == 1 and rapor["ozet"]["kutu_payi"] == 1
    assert rapor["kirilim"] == {"ESLESME": 1, "DAGITIM": 0}
    assert rapor["urunler"][0]["eslesme"] == 1 and rapor["eczaneler"][0]["ad"] == eczane.ad
    assert len(rapor["gunluk"]) == 1


def test_kiosk_tarifelerinde_urun_kutusu_turu_yok():
    assert set(SponsorlukTarifesi.Tur.values) == {"ECZANE", "BOLGE"}


# ── Eczacı Ekran Sponsorluk gösterim sayacı ──────────────────────────────────


def panel_kampanyasi(eczane, **extra):
    c = PharmacyCampaign.objects.create(
        name="Panel", media_url="https://cdn.test/p.png", duration_seconds=15,
        start_at=NOW - dt.timedelta(days=1), end_at=NOW + dt.timedelta(days=10), **extra,
    )
    c.target_pharmacies.set([eczane])
    return c


def test_panel_gosterimi_toplanir_uygunsuz_kayit_yok_sayilir(eczaci, eczane, superadmin):
    c = panel_kampanyasi(eczane)
    pasif = panel_kampanyasi(eczane, is_active=False)
    api = client_for(eczaci)
    url = "/api/campaigns/v2/pharmacy-campaigns/gosterim/"
    res = api.post(url, {"kayitlar": [
        {"campaign": str(c.pk), "yer": "SERIT", "sayi": 4},
        {"campaign": str(c.pk), "yer": "BEKLEME", "sayi": 1},
        {"campaign": str(pasif.pk), "yer": "SERIT", "sayi": 3},
        {"campaign": str(c.pk), "yer": "BASKA", "sayi": 3},
        {"campaign": "gecersiz", "yer": "SERIT", "sayi": 3},
    ]}, format="json")
    assert res.data == {"kaydedilen": 5}
    api.post(url, {"kayitlar": [{"campaign": str(c.pk), "yer": "SERIT", "sayi": 9999}]}, format="json")
    assert PharmacyCampaignGosterim.objects.get(campaign=c, yer="SERIT").sayi == 4 + 60
    assert not PharmacyCampaignGosterim.objects.filter(campaign=pasif).exists()
    liste = client_for(superadmin).get("/api/campaigns/v2/pharmacy-campaigns/").data
    satir = next(r for r in (liste["results"] if isinstance(liste, dict) else liste) if r["id"] == str(c.pk))
    assert satir["gosterim"] == {"toplam": 65, "serit": 64, "bekleme": 1, "son_7_gun": 65}


def test_panel_gosterim_raporu(eczaci, eczane, superadmin):
    c = panel_kampanyasi(eczane)
    diger = Eczane.objects.create(ad="Diğer", il=eczane.il, ilce=eczane.ilce)
    c.target_pharmacies.add(diger)
    client_for(eczaci).post("/api/campaigns/v2/pharmacy-campaigns/gosterim/", {"kayitlar": [
        {"campaign": str(c.pk), "yer": "SERIT", "sayi": 7}, {"campaign": str(c.pk), "yer": "BEKLEME", "sayi": 2},
    ]}, format="json")
    PharmacyCampaignGosterim.objects.create(
        campaign=c, eczane=diger, gun=timezone.localdate() - dt.timedelta(days=10), yer="SERIT", sayi=4,
    )
    api = client_for(superadmin)
    rapor = api.get(f"/api/campaigns/v2/pharmacy-campaigns/{c.pk}/rapor/").data
    assert rapor["ozet"] == {"toplam": 13, "serit": 11, "bekleme": 2, "son_7_gun": 9, "eczane_sayisi": 2}
    assert [g["toplam"] for g in rapor["gunluk"]] == [4, 9]
    assert rapor["gunluk"][1] == {"gun": str(timezone.localdate()), "toplam": 9, "serit": 7, "bekleme": 2}
    assert [e["ad"] for e in rapor["eczaneler"]] == [eczane.ad, "Diğer"]
    assert client_for(eczaci).get(f"/api/campaigns/v2/pharmacy-campaigns/{c.pk}/rapor/").status_code == 403


def test_panel_gosterimi_yalniz_eczaci_bildirebilir(superadmin, eczane):
    c = panel_kampanyasi(eczane)
    res = client_for(superadmin).post("/api/campaigns/v2/pharmacy-campaigns/gosterim/",
                                      {"kayitlar": [{"campaign": str(c.pk), "yer": "SERIT", "sayi": 1}]}, format="json")
    assert res.status_code == 403