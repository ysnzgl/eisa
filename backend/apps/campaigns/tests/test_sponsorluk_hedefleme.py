"""Tüm sponsorluk türlerinde eczane/il/ilçe/bölge hedeflemesi ve otomatik başlangıç."""
import datetime as dt
from decimal import Decimal

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.barkod_logo.models import BarkodLogo
from apps.campaigns.models import (
    Bolge, BolgeKapsam, Campaign, Creative, KioskSponsorship, OtomatikAtamaSorunu, PharmacyCampaign,
    SponsorUrun, SponsorlukTarifesi, UrunKutusuKampanyasi,
)
from apps.campaigns.services import hedef_atama, hedefleme, urun_kutusu
from apps.campaigns.services.panel_gosterim import eczane_panel_kampanyalari
from apps.lookups.models import Il, Ilce
from apps.pharmacies.models import Eczane, Kiosk

pytestmark = pytest.mark.django_db
NOW = timezone.now()
_mac = iter(range(1, 250))


def api(user):
    c = APIClient()
    c.force_authenticate(user)
    return c


@pytest.fixture
def konum():
    ist = Il.objects.create(ad="İstanbul Test")
    ank = Il.objects.create(ad="Ankara Test")
    return {
        "ist": ist, "ank": ank,
        "kadikoy": Ilce.objects.create(il=ist, ad="Kadıköy T"), "uskudar": Ilce.objects.create(il=ist, ad="Üsküdar T"),
        "cankaya": Ilce.objects.create(il=ank, ad="Çankaya T"),
    }


def eczane_ac(ilce, ad="E"):
    return Eczane.objects.create(ad=ad, il=ilce.il, ilce=ilce)


def kiosk_ac(eczane, aktif=True):
    n = next(_mac)
    return Kiosk.objects.create(eczane=eczane, ad=f"K{n}", mac_adresi=f"02:00:00:00:01:{n:02X}",
                                uygulama_anahtari=f"anahtar-{n}", aktif=aktif)


def bolge_ac(*kapsamlar, aktif=True, bitis=None):
    b = Bolge.objects.create(kod=f"B{next(_mac)}", ad="Bölge", aktif=aktif,
                             gecerlilik_baslangic=dt.date(2020, 1, 1), gecerlilik_bitis=bitis)
    for il, ilce in kapsamlar:
        BolgeKapsam.objects.create(bolge=b, il=il, ilce=ilce)
    return b


# ── Ortak kural ──────────────────────────────────────────────────────────────


def test_bolge_kapsami_il_tamami_ilce_ve_gecerlilik(konum):
    kadikoy, uskudar = eczane_ac(konum["kadikoy"]), eczane_ac(konum["uskudar"])
    il_tamami = bolge_ac((konum["ist"], None))
    yalniz_kadikoy = bolge_ac((konum["ist"], konum["kadikoy"]))
    pasif = bolge_ac((konum["ist"], None), aktif=False)
    bitmis = bolge_ac((konum["ist"], None), bitis=dt.date(2021, 1, 1))
    assert set(hedefleme.eczanenin_bolgeleri(kadikoy)) == {il_tamami.pk, yalniz_kadikoy.pk}
    assert set(hedefleme.eczanenin_bolgeleri(uskudar)) == {il_tamami.pk}
    assert pasif.pk not in hedefleme.eczanenin_bolgeleri(kadikoy) and bitmis.pk not in hedefleme.eczanenin_bolgeleri(kadikoy)


# ── Eczane paneli sponsorlukları ─────────────────────────────────────────────


def test_eczaci_ekran_bolge_hedefi_ve_sonradan_eklenen_eczane(konum):
    bolge = bolge_ac((konum["ist"], konum["kadikoy"]), (konum["ank"], None))
    c = PharmacyCampaign.objects.create(name="P", media_url="https://cdn.test/p.png", duration_seconds=15,
                                        start_at=NOW - dt.timedelta(days=1), end_at=NOW + dt.timedelta(days=9))
    c.target_bolgeler.set([bolge])
    assert list(eczane_panel_kampanyalari(eczane_ac(konum["kadikoy"]))) == [c]
    assert list(eczane_panel_kampanyalari(eczane_ac(konum["uskudar"]))) == []
    # Bölgeye (Ankara'nın tamamı) yeni açılan eczane otomatik alır.
    assert list(eczane_panel_kampanyalari(eczane_ac(konum["cankaya"], "Yeni"))) == [c]


def test_eczaci_ekran_api_bolge_ile_kaydedilir(superadmin, konum):
    bolge = bolge_ac((konum["ist"], None))
    res = api(superadmin).post("/api/campaigns/v2/pharmacy-campaigns/", {
        "name": "P", "media_url": "https://cdn.test/p.png", "duration_seconds": 15,
        "start_at": NOW.isoformat(), "end_at": (NOW + dt.timedelta(days=5)).isoformat(),
        "target_bolgeler": [bolge.pk],
    }, format="json")
    assert res.status_code == 201, res.data
    assert res.data["target_bolgeler"] == [bolge.pk]


def test_urun_kutusu_bolge_hedefi(konum):
    eczane = eczane_ac(konum["uskudar"])
    k = UrunKutusuKampanyasi.objects.create(name="U", start_at=NOW - dt.timedelta(days=1), end_at=NOW + dt.timedelta(days=5))
    k.target_bolgeler.set([bolge_ac((konum["ist"], None))])
    SponsorUrun.objects.create(kampanya=k, ad="Ü", gorsel_url="https://cdn.test/u.png")
    assert list(urun_kutusu.eczane_kampanyalari(eczane)) == [k]
    assert list(urun_kutusu.eczane_kampanyalari(eczane_ac(konum["cankaya"]))) == []


# ── Barkod logo ──────────────────────────────────────────────────────────────


def _katalog_logolari(client, kiosk):
    client.credentials(HTTP_AUTHORIZATION=f"AppKey {kiosk.uygulama_anahtari}", HTTP_X_KIOSK_MAC=kiosk.mac_adresi)
    return {row["ad"] for row in client.get("/api/kiosk/v1/catalog/").json()["barkod_logolar"]}


def test_barkod_logo_il_ilce_bolge_hedefi_ve_hedefsiz_tum_kiosklar(api_client, konum):
    kadikoy_kiosk = kiosk_ac(eczane_ac(konum["kadikoy"]))
    ankara_kiosk = kiosk_ac(eczane_ac(konum["cankaya"]))
    logo = lambda ad: BarkodLogo.objects.create(ad=ad, media_url="http://x/a.png", checksum="sha256:a", aktif=True,
                                                baslangic_zamani=NOW, bitis_zamani=NOW + dt.timedelta(days=5))
    logo("Herkes")
    logo("İstanbul").hedef_iller.set([konum["ist"]])
    logo("Kadıköy").hedef_ilceler.set([konum["kadikoy"]])
    logo("Ankara bölgesi").hedef_bolgeler.set([bolge_ac((konum["ank"], None))])
    assert _katalog_logolari(api_client, kadikoy_kiosk) == {"Herkes", "İstanbul", "Kadıköy"}
    assert _katalog_logolari(api_client, ankara_kiosk) == {"Herkes", "Ankara bölgesi"}


def test_barkod_logo_api_hedef_alanlari(superadmin, konum):
    eczane = eczane_ac(konum["kadikoy"])
    res = api(superadmin).post("/api/barkod-logo/logolar/", {
        "ad": "L", "baslangic_zamani": NOW.isoformat(), "bitis_zamani": (NOW + dt.timedelta(days=5)).isoformat(),
        "aktif": True, "hedef_eczaneler": [eczane.pk], "hedef_ilceler": [konum["uskudar"].pk],
    }, format="json")
    assert res.status_code == 201, res.data
    assert res.data["hedef_eczaneler"] == [eczane.pk]
    assert res.data["hedef_ilce_detaylari"][0]["ad"] == "Üsküdar T"


# ── Kiosk sponsorluğu: otomatik atama ────────────────────────────────────────


@pytest.fixture
def tarife():
    return SponsorlukTarifesi.objects.create(kod="E", ad="Eczane", tur="ECZANE", brut_bedel=Decimal("100"),
                                             gecerlilik_baslangic=dt.date(2020, 1, 1))


def kampanya_payload(tarife, **extra):
    data = {"name": "Kiosk sponsor", "start_date": (NOW - dt.timedelta(hours=1)).isoformat(),
            "end_date": (NOW + dt.timedelta(days=30)).isoformat(), "sponsorluk_tarifesi": tarife.pk,
            "plan_baslangic": "08:00", "plan_bitis": "19:00", "plan_adet": 20}
    data.update(extra)
    return data


def test_hedefli_kampanya_hedefteki_kiosklara_otomatik_atanir(superadmin, tarife, konum):
    hedef = [kiosk_ac(eczane_ac(konum["kadikoy"])), kiosk_ac(eczane_ac(konum["uskudar"]))]
    pasif = kiosk_ac(eczane_ac(konum["kadikoy"]), aktif=False)
    disarida = kiosk_ac(eczane_ac(konum["cankaya"]))
    res = api(superadmin).post("/api/campaigns/v2/campaigns/",
                               kampanya_payload(tarife, hedef_iller=[konum["ist"].pk]), format="json")
    assert res.status_code == 201, res.data
    assert res.data["hedef_atama"]["eklenen"] == 2
    rows = KioskSponsorship.objects.filter(campaign_id=res.data["id"])
    assert {r.kiosk_id for r in rows} == {k.pk for k in hedef}
    r = rows.first()
    assert (r.window_start_minute, r.window_end_minute, r.count, r.otomatik, r.plan_ozel) == (480, 1140, 20, True, False)
    assert not KioskSponsorship.objects.filter(kiosk__in=[pasif, disarida]).exists()


def test_hedef_varsa_plan_adedi_zorunlu(superadmin, tarife, konum):
    res = api(superadmin).post("/api/campaigns/v2/campaigns/",
                               kampanya_payload(tarife, hedef_iller=[konum["ist"].pk], plan_adet=None), format="json")
    assert res.status_code == 400 and "plan_adet" in res.data
    hedefsiz = api(superadmin).post("/api/campaigns/v2/campaigns/", kampanya_payload(tarife, plan_adet=None), format="json")
    assert hedefsiz.status_code == 201
    assert hedefsiz.data["hedef_atama"]["eklenen"] == 0


def test_bolgeye_yeni_gelen_kiosk_otomatik_alir_tasininca_kaldirilir(superadmin, tarife, konum, django_capture_on_commit_callbacks):
    bolge = bolge_ac((konum["ist"], konum["kadikoy"]))
    cid = api(superadmin).post("/api/campaigns/v2/campaigns/",
                               kampanya_payload(tarife, hedef_bolgeler=[bolge.pk]), format="json").data["id"]
    with django_capture_on_commit_callbacks(execute=True):
        yeni = kiosk_ac(eczane_ac(konum["kadikoy"], "Yeni eczane"))
    assert KioskSponsorship.objects.filter(campaign_id=cid, kiosk=yeni, otomatik=True).exists()
    # Kiosk bölge dışına taşınınca otomatik atama kaldırılır.
    yeni.eczane = eczane_ac(konum["cankaya"])
    yeni.save(update_fields=["eczane"])
    hedef_atama.kiosk_hedeflerini_uygula(yeni.pk)
    assert not KioskSponsorship.objects.filter(campaign_id=cid, kiosk=yeni).exists()


def test_bolge_kapsami_genisleyince_yeni_ilin_kiosklari_alir(superadmin, tarife, konum):
    bolge = bolge_ac((konum["ist"], None))
    ankara = kiosk_ac(eczane_ac(konum["cankaya"]))
    cid = api(superadmin).post("/api/campaigns/v2/campaigns/",
                               kampanya_payload(tarife, hedef_bolgeler=[bolge.pk]), format="json").data["id"]
    assert not KioskSponsorship.objects.filter(campaign_id=cid, kiosk=ankara).exists()
    res = api(superadmin).patch(f"/api/campaigns/v2/bolgeler/{bolge.pk}/", {"kapsamlar": [
        {"il": konum["ist"].pk, "ilce": None}, {"il": konum["ank"].pk, "ilce": None},
    ]}, format="json")
    assert res.status_code == 200, res.data
    assert KioskSponsorship.objects.filter(campaign_id=cid, kiosk=ankara, otomatik=True).exists()


def test_bolge_tarifesinin_bolgesi_hedefe_eklenir(superadmin, konum):
    bolge = bolge_ac((konum["ist"], None))
    tarife = SponsorlukTarifesi.objects.create(kod="B", ad="Bölge", tur="BOLGE", brut_bedel=Decimal("100"),
                                               gecerlilik_baslangic=dt.date(2020, 1, 1))
    kiosk = kiosk_ac(eczane_ac(konum["uskudar"]))
    res = api(superadmin).post("/api/campaigns/v2/campaigns/", kampanya_payload(tarife, bolge=bolge.pk), format="json")
    assert res.status_code == 201, res.data
    assert res.data["hedef_bolgeler"] == [bolge.pk]
    assert KioskSponsorship.objects.filter(campaign_id=res.data["id"], kiosk=kiosk, otomatik=True).exists()


def test_kapasite_yetmezse_atama_yapilmaz_sorun_kaydedilir(superadmin, tarife, konum):
    kiosk = kiosk_ac(eczane_ac(konum["kadikoy"]))
    # Saatte en fazla 3600/15 = 240 gösterim sığar.
    res = api(superadmin).post("/api/campaigns/v2/campaigns/", kampanya_payload(
        tarife, hedef_iller=[konum["ist"].pk], plan_baslangic="08:00", plan_bitis="09:00", plan_adet=10,
    ), format="json")
    campaign = Campaign.objects.get(pk=res.data["id"])
    Creative.objects.create(campaign=campaign, media_url="https://cdn.test/c.png", duration_seconds=15)
    rakip = Campaign.objects.create(name="Rakip", start_date=campaign.start_date, end_date=campaign.end_date)
    Creative.objects.create(campaign=rakip, media_url="https://cdn.test/r.png", duration_seconds=15)
    KioskSponsorship.objects.filter(campaign=campaign).delete()
    KioskSponsorship.objects.create(kiosk=kiosk, campaign=rakip, window_start_minute=480, window_end_minute=540, count=240)
    ozet = hedef_atama.kiosk_hedeflerini_uygula(kiosk.pk)
    assert ozet["sorunlu"] == [str(campaign.pk)]
    assert not KioskSponsorship.objects.filter(campaign=campaign, kiosk=kiosk).exists()
    sorunlar = api(superadmin).get(f"/api/campaigns/v2/campaigns/{campaign.pk}/otomatik-atama-sorunlari/").data
    assert sorunlar[0]["kiosk_id"] == kiosk.pk
    # Kapasite açılınca sonraki eşitlemede atanır, sorun silinir.
    KioskSponsorship.objects.filter(campaign=rakip).delete()
    hedef_atama.kiosk_hedeflerini_uygula(kiosk.pk)
    assert KioskSponsorship.objects.filter(campaign=campaign, kiosk=kiosk, otomatik=True).exists()
    assert not OtomatikAtamaSorunu.objects.exists()


def test_kiosk_ekrani_otomatik_atamayi_kaldiramaz_ozel_plan_korunur(superadmin, tarife, konum):
    kiosk = kiosk_ac(eczane_ac(konum["kadikoy"]))
    c = api(superadmin)
    cid = c.post("/api/campaigns/v2/campaigns/", kampanya_payload(tarife, hedef_iller=[konum["ist"].pk]), format="json").data["id"]
    url = f"/api/campaigns/v2/sponsorship-kiosks/{kiosk.pk}/sponsorships/"
    assert c.get(url).data["items"][0]["otomatik"] is True
    assert c.put(url, {"items": []}, format="json").status_code == 400
    res = c.put(url, {"items": [{"campaign_id": cid, "window_start": "10:00", "window_end": "12:00", "count": 5}]}, format="json")
    assert res.status_code == 200, res.data
    row = KioskSponsorship.objects.get(campaign_id=cid, kiosk=kiosk)
    assert (row.otomatik, row.plan_ozel, row.count) == (True, True, 5)
    # Kampanya planı değişse de kioskun özel planı korunur; diğer kiosklar yeni planı alır.
    diger = kiosk_ac(eczane_ac(konum["uskudar"]))
    c.patch(f"/api/campaigns/v2/campaigns/{cid}/", {"plan_adet": 30}, format="json")
    assert KioskSponsorship.objects.get(campaign_id=cid, kiosk=kiosk).count == 5
    assert KioskSponsorship.objects.get(campaign_id=cid, kiosk=diger).count == 30


def test_elle_atama_hedef_disinda_kalsa_da_korunur(superadmin, tarife, konum):
    kiosk = kiosk_ac(eczane_ac(konum["cankaya"]))
    c = api(superadmin)
    cid = c.post("/api/campaigns/v2/campaigns/", kampanya_payload(tarife, hedef_iller=[konum["ist"].pk]), format="json").data["id"]
    c.post(f"/api/campaigns/v2/campaigns/{cid}/assign-kiosks/", {
        "kiosk_ids": [kiosk.pk], "window_start": "08:00", "window_end": "10:00", "count": 3,
    }, format="json")
    hedef_atama.kiosk_hedeflerini_uygula(kiosk.pk)
    row = KioskSponsorship.objects.get(campaign_id=cid, kiosk=kiosk)
    assert row.otomatik is False and row.count == 3


def test_hedef_kaldirilinca_otomatik_atamalar_silinir(superadmin, tarife, konum):
    kiosk = kiosk_ac(eczane_ac(konum["kadikoy"]))
    c = api(superadmin)
    cid = c.post("/api/campaigns/v2/campaigns/", kampanya_payload(tarife, hedef_iller=[konum["ist"].pk]), format="json").data["id"]
    assert KioskSponsorship.objects.filter(campaign_id=cid, kiosk=kiosk).exists()
    res = c.patch(f"/api/campaigns/v2/campaigns/{cid}/", {"hedef_iller": []}, format="json")
    assert res.status_code == 200 and res.data["hedef_atama"]["kaldirilan"] == 1
    assert not KioskSponsorship.objects.filter(campaign_id=cid).exists()


def test_suresi_biten_kampanyanin_atamasina_dokunulmaz(tarife, konum):
    kiosk = kiosk_ac(eczane_ac(konum["kadikoy"]))
    eski = Campaign.objects.create(name="Eski", start_date=NOW - dt.timedelta(days=40), end_date=NOW - dt.timedelta(days=10),
                                   plan_adet=5)
    eski.hedef_iller.set([konum["ist"]])
    KioskSponsorship.objects.create(kiosk=kiosk, campaign=eski, window_start_minute=0, window_end_minute=1440,
                                    count=5, otomatik=True)
    kiosk.eczane = eczane_ac(konum["cankaya"])
    kiosk.save(update_fields=["eczane"])
    hedef_atama.kiosk_hedeflerini_uygula(kiosk.pk)
    assert KioskSponsorship.objects.filter(campaign=eski, kiosk=kiosk).exists()


def test_gece_isi_kacan_kiosklari_esitler(tarife, konum):
    c = Campaign.objects.create(name="C", start_date=NOW - dt.timedelta(hours=1), end_date=NOW + dt.timedelta(days=5),
                                plan_adet=4)
    c.hedef_ilceler.set([konum["kadikoy"]])
    kiosk = kiosk_ac(eczane_ac(konum["kadikoy"]))
    KioskSponsorship.objects.filter(kiosk=kiosk).delete()
    assert hedef_atama.tum_hedefleri_uygula() >= 1
    assert KioskSponsorship.objects.filter(campaign=c, kiosk=kiosk, otomatik=True, count=4).exists()