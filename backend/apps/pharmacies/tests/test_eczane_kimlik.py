"""Eczane kimlik/iletişim alanlarının zorunluluk ve doğrulama testleri."""
import pytest

from apps.abonelik.contract_template import render_sozlesme_html
from apps.abonelik.models import Sozlesme
from apps.pharmacies.models import Eczane
from apps.pharmacies.serializers import tc_kimlik_gecerli

pytestmark = pytest.mark.django_db

ZORUNLU = ("adres", "sahip_adi", "tc_no", "vergi_dairesi", "vergi_no", "telefon", "eposta")


@pytest.fixture
def payload(il_ist, ilce_kad, eczane_kimlik):
    return {**eczane_kimlik, "ad": "Kimlik Eczanesi", "il": il_ist.pk, "ilce": ilce_kad.pk}


def test_eczane_kep_adresi(admin_client, payload):
    response = admin_client.post("/api/pharmacies/", payload, format="json")
    assert response.data["kep_adresi"] == ""
    url = f"/api/pharmacies/{response.data['id']}/"
    assert admin_client.patch(url, {"kep_adresi": "bozuk"}, format="json").status_code == 400
    assert admin_client.patch(url, {"kep_adresi": "test@ornek.kep.tr"}, format="json").status_code == 200
    assert admin_client.get(url).data["kep_adresi"] == "test@ornek.kep.tr"


def test_separate_sms_mobile_is_optional_and_validated(admin_client, payload):
    response = admin_client.post("/api/pharmacies/", {**payload, "telefon": "03121234567"}, format="json")
    assert response.data["eczaci_sms_telefon"] == ""
    url = f"/api/pharmacies/{response.data['id']}/"
    assert admin_client.patch(url, {"eczaci_sms_telefon": "03121234567"}, format="json").status_code == 400
    updated = admin_client.patch(url, {"eczaci_sms_telefon": "0532 111 22 33"}, format="json")
    assert updated.data["eczaci_sms_telefon"] == "+905321112233"
    assert updated.data["telefon"] == "03121234567"
    assert admin_client.patch(url, {"eczaci_sms_telefon": ""}, format="json").data["eczaci_sms_telefon"] == ""


def test_eczane_banka_bilgileri(admin_client, payload):
    payload.update(banka_adi="Banka", iban="tr33 0006 1005 1978 6457 8413 26")
    response = admin_client.post("/api/pharmacies/", payload, format="json")
    assert response.status_code == 201
    assert response.data["iban"] == "TR330006100519786457841326"
    assert response.data["banka_adi"] == "Banka"
    url = f"/api/pharmacies/{response.data['id']}/"
    assert admin_client.patch(url, {"iban": "TR00"}, format="json").status_code == 400
    assert admin_client.patch(url, {"iban": "", "banka_adi": ""}, format="json").status_code == 200
    assert Eczane.objects.get(pk=response.data["id"]).iban == ""


def test_tum_alanlar_dolu_eczane_olusur_ve_normalize_edilir(admin_client, payload, vergi_dairesi):
    r = admin_client.post("/api/pharmacies/", {**payload, "eposta": " Eczane@Example.COM "}, format="json")
    assert r.status_code == 201, r.content
    eczane = Eczane.objects.get(pk=r.data["id"])
    assert eczane.vergi_dairesi == vergi_dairesi
    assert (eczane.telefon, eczane.eposta) == ("05321234567", "eczane@example.com")
    assert r.data["vergi_dairesi_adi"] == vergi_dairesi.ad


@pytest.mark.parametrize("alan", ZORUNLU)
def test_eksik_alan_reddedilir(admin_client, payload, alan):
    payload.pop(alan)
    r = admin_client.post("/api/pharmacies/", payload, format="json")
    assert r.status_code == 400
    assert alan in r.data


@pytest.mark.parametrize("alan", [a for a in ZORUNLU if a != "vergi_dairesi"])
def test_bos_alan_guncellemede_de_reddedilir(admin_client, eczane, alan):
    r = admin_client.patch(f"/api/pharmacies/{eczane.pk}/", {alan: "  "}, format="json")
    assert r.status_code == 400
    assert alan in r.data


@pytest.mark.parametrize("alan,deger", [
    ("tc_no", "12345678901"),
    ("tc_no", "01234567890"),
    ("vergi_no", "123456789"),
    ("telefon", "12345"),
    ("eposta", "gecersiz"),
])
def test_gecersiz_deger_reddedilir(admin_client, payload, alan, deger):
    r = admin_client.post("/api/pharmacies/", {**payload, alan: deger}, format="json")
    assert r.status_code == 400
    assert alan in r.data


def test_tc_kimlik_algoritmasi():
    assert tc_kimlik_gecerli("10000000146")
    assert not tc_kimlik_gecerli("10000000147")


def test_sozlesmede_vergi_dairesi_ve_no_birlikte_gorunur(eczane, vergi_dairesi):
    eczane.vergi_dairesi, eczane.vergi_no = vergi_dairesi, "1234567890"
    eczane.save()
    sozlesme = Sozlesme(eczane=eczane, sozlesme_tipi_ay=24)
    assert f"Vergi Dairesi / No: {vergi_dairesi.ad} / 1234567890" in render_sozlesme_html(sozlesme)


def test_vergi_daireleri_ile_gore_filtrelenir(admin_client, vergi_dairesi):
    r = admin_client.get("/api/lookups/vergi-daireleri/", {"il": vergi_dairesi.il_id})
    assert r.status_code == 200
    assert [row["id"] for row in r.json()] == [vergi_dairesi.pk]
    assert admin_client.get("/api/lookups/vergi-daireleri/", {"il": 999}).json() == []


def test_gib_vergi_dairesi_listesi_idempotent_yuklenir():
    from apps.lookups.models import Il, VergiDairesi
    from apps.lookups.seed import seed_vergi_daireleri

    Il.objects.create(id=38, ad="Kayseri")
    ilk = seed_vergi_daireleri()
    assert ilk["eklenen"] == 14 and ilk["atlanan"] == 846
    assert VergiDairesi.objects.get(kod="038251").ad == "Mimar Sinan Vergi Dairesi Müdürlüğü"
    assert seed_vergi_daireleri()["eklenen"] == 0
