"""Sözleşme geçişi incelemesinde bulunan mali akış regresyonları."""
import datetime as dt
from decimal import Decimal

import pytest
from django.utils import timezone

from apps.abonelik import services
from apps.abonelik.invoice_corrections import correct, preview
from apps.abonelik.models import CihazOdemePlani, Fatura, Sozlesme, SozlesmeTalebi
from apps.campaigns.models import Bolge, BolgeKapsam, SponsorlukTarifesi


pytestmark = pytest.mark.django_db


def test_ay_sonu_gunu_oteleme_ve_kisa_ay_sonrasi_korunur(eczane):
    contract = Sozlesme.objects.create(eczane=eczane, sozlesme_tipi_ay=12,
        baslangic_tarihi=dt.date(2026, 1, 31), oteleme_ay=3)
    plan = CihazOdemePlani.objects.create(sozlesme=contract, pesin_fiyat=Decimal("100"),
        taksit_sayisi=3, oteleme_ay=1, baslangic_tarihi=dt.date(2026, 2, 28))
    assert services.faturala_ayri(bugun=dt.date(2026, 3, 14), sozlesme_id=contract.pk) == 0
    assert services.faturala_ayri(bugun=dt.date(2026, 3, 15), sozlesme_id=contract.pk) == 2
    assert contract.faturalar.filter(tip=Fatura.Tip.KULLANIM_BEDELI).get().donem == "2026-03"
    assert services.faturala_ayri(bugun=dt.date(2026, 4, 15), sozlesme_id=contract.pk) == 2
    assert Fatura.objects.get(cihaz_plani=plan, taksit_no=2).hizmet_baslangic == dt.date(2026, 3, 31)
    services.faturala_ayri(bugun=dt.date(2026, 5, 15), sozlesme_id=contract.pk)
    assert sum(Fatura.objects.filter(cihaz_plani=plan).values_list("matrah", flat=True)) == Decimal("100.00")
    assert all(f.kesim_tarihi.day == 15 and f.vade_tarihi.day == 25 for f in Fatura.objects.filter(sozlesme=contract))


def test_gecmis_donemde_kesim_15_vade_25_kalir(eczane):
    contract = Sozlesme.objects.create(eczane=eczane, sozlesme_tipi_ay=12, baslangic_tarihi=dt.date(2026, 1, 8))
    services.faturala_ayri(bugun=dt.date(2026, 3, 10), sozlesme_id=contract.pk)
    invoices = Fatura.objects.filter(sozlesme=contract)
    assert invoices.count() == 1
    assert set(invoices.values_list("kesim_tarihi", flat=True)) == {dt.date(2026, 2, 15)}
    assert set(invoices.values_list("vade_tarihi", flat=True)) == {dt.date(2026, 2, 25)}


def test_yeniden_hesaplamada_vergi_ve_tevkifat_kaybolmaz(eczane):
    contract = Sozlesme.objects.create(eczane=eczane, sozlesme_tipi_ay=12,
        baslangic_tarihi=dt.date(2026, 1, 8), aylik_kullanim_bedeli=Decimal("1000"),
        kdv_orani=20, tevkifat_orani="5/10")
    services.faturala_ayri(bugun=dt.date(2026, 2, 15), sozlesme_id=contract.pk)
    invoice = Fatura.objects.get(sozlesme=contract)
    data = preview(invoice)
    assert data["yeni_tutar"] == "1100.00"
    correct(invoice.pk, islem="YENIDEN_OLUSTUR", neden="Tutar kontrolü", surum=invoice.surum,
            user=None, onizleme_anahtari=data["onizleme_anahtari"])
    invoice.refresh_from_db()
    line = invoice.kalemler.get()
    assert (invoice.matrah, invoice.kdv_tutari, invoice.tevkifat_tutari) == (Decimal("1000"), Decimal("200"), Decimal("100"))
    assert line.kdv_orani == 20 and line.tevkifat_orani == "5/10"
    assert invoice.tutar == line.tutar == Decimal("1100")
    assert invoice.islemler.get().sonraki["kdv_tutari"] == "200.00"


@pytest.mark.parametrize("entry", ["direct", "nested", "request"])
def test_tum_olusturma_yollarinda_tahsis_snapshot_ve_ilk_fatura(admin_client, eczane, eczane_kimlik, entry):
    today = timezone.localdate()
    region = Bolge.objects.create(kod="TR", ad="Test", gecerlilik_baslangic=today)
    BolgeKapsam.objects.create(bolge=region, il=eczane.il)
    SponsorlukTarifesi.objects.create(kod="TR", ad="Test", tur="ECZANE", brut_bedel=100,
        gecerlilik_baslangic=today)
    from apps.pharmacies.models import FizikselCihaz
    device = FizikselCihaz.objects.create(seri_no="TAHSIS-01", model="K21")
    plan = {"tip": "TAHSIS", "cihazlar": [device.pk], "pesin_fiyat": "", "tahsis_bedeli": "",
            "donanim_degeri": "", "aylik_kira_bedeli": ""}
    payload = {"tur": "STANDART", "sozlesme_tipi_ay": 24, "baslangic_tarihi": str(today),
               "cihaz_planlari": [plan]}
    if entry == "direct":
        r = admin_client.post("/api/abonelik/sozlesmeler/", {**payload, "eczane": eczane.pk}, format="json")
        assert r.status_code == 201, r.content
        contract = Sozlesme.objects.get(pk=r.data["id"])
    elif entry == "nested":
        r = admin_client.post("/api/pharmacies/", {**eczane_kimlik, "ad": "Yeni", "il": eczane.il_id,
            "ilce": eczane.ilce_id, "sozlesme": payload}, format="json")
        assert r.status_code == 201, r.content
        contract = Sozlesme.objects.get(eczane_id=r.data["id"])
    else:
        request = SozlesmeTalebi.objects.create(eczane=eczane, talep_tipi="YENI", istenen_tur="STANDART", istenen_tip_ay=24)
        services.karar_ver_talep(request, onayla=True, detail_data=payload)
        contract = Sozlesme.objects.get(eczane=eczane)
    assert contract.bolge_snapshot["id"] == region.pk
    assert contract.sponsorluk_tarifeleri_snapshot == []  # V2 sözleşmesine sponsor fiyatı taşınmaz.
    assert contract.cihaz_planlari.get().tip == "TAHSIS"
    assert not contract.faturalar.exists()
    services.faturala_ayri(sozlesme_id=contract.pk, bugun=services.ilk_kullanim_vadesi(contract).replace(day=15))
    assert contract.faturalar.get().tip == Fatura.Tip.KULLANIM_BEDELI


def test_hatali_cihaz_guncellemesinde_sozlesme_degisikligi_geri_alinir(admin_client, eczane):
    contract = Sozlesme.objects.create(eczane=eczane, sozlesme_tipi_ay=24, baslangic_tarihi=timezone.localdate())
    r = admin_client.patch(f"/api/abonelik/sozlesmeler/{contract.pk}/", {
        "notlar": "Kaydedilmemeli", "cihaz_planlari": [{"id": 999999, "tip": "TAHSIS"}],
    }, format="json")
    assert r.status_code == 400
    contract.refresh_from_db()
    assert contract.notlar == ""


def test_yeni_dijital_onay_eski_metinle_yapilamaz(admin_client, eczane):
    r = admin_client.post("/api/abonelik/sozlesmeler/", {"eczane": eczane.pk,
        "sozlesme_tipi_ay": 24, "baslangic_tarihi": str(timezone.localdate()),
        "imza_tipi": "DIJITAL", "sozlesme_surumu": "LEGACY"}, format="json")
    assert r.status_code == 201
    assert r.data["sozlesme_surumu"] == "2026-12-31-v3"  # İstemci LEGACY seçerek SMS'i atlayamaz.
    assert r.data["onay_gerekli"] is True


def test_eski_sozlesmede_ceza_katsayisi_korunur(eczane, monkeypatch):
    monkeypatch.setattr(timezone, "localdate", lambda: dt.date(2026, 1, 1))
    contract = Sozlesme.objects.create(eczane=eczane, sozlesme_tipi_ay=12,
        baslangic_tarihi=dt.date(2026, 1, 1), aylik_kullanim_bedeli=Decimal("100"),
        sozlesme_surumu="LEGACY", iptal_ceza_orani=Decimal("2"))
    assert contract.iptal_ceza_tutari == Decimal("2433.33")


@pytest.mark.parametrize("taksit", range(8))
def test_cihaz_satisinda_birden_altiya_taksit(admin_client, eczane, taksit):
    from apps.abonelik.contract_docx import contract_preview_html
    from apps.abonelik.contract_versions import default_matrix
    from apps.belgeler.services import context
    from apps.pharmacies.models import FizikselCihaz
    matrix = default_matrix()
    matrix["15.6"].update({"3": "42400.00", "5": "45880.01", "6": "47700.02"})
    today = timezone.localdate()
    price = admin_client.post("/api/abonelik/fiyatlar/", {
        "gecerlilik_baslangic": str(today), "cihaz_fiyatlari": matrix,
    }, format="json")
    assert price.status_code == 201, price.data
    device = FizikselCihaz.objects.create(seri_no="PC-01", model="FHD kiosk", ekran_boyutu="15.6")
    r = admin_client.post("/api/abonelik/sozlesmeler/", {"eczane": eczane.pk,
        "sozlesme_tipi_ay": 24, "baslangic_tarihi": str(timezone.localdate()),
        "cihaz_planlari": [{"tip": "SATILIK", "cihazlar": [device.pk], "taksit_sayisi": taksit}]}, format="json")
    if taksit in (0, 7):
        assert r.status_code == 400 and "taksit_sayisi" in r.data
        return
    assert r.status_code == 201, r.content
    contract = Sozlesme.objects.get(pk=r.data["id"])
    plan = contract.cihaz_planlari.get()
    assert plan.taksit_sayisi == taksit
    assert plan.toplam_tutar == Decimal(matrix["15.6"][str(taksit)])
    text = contract_preview_html(contract)[0]
    assert ("Peşin satış" if taksit == 1 else f"{taksit} taksit") in text
    assert "47.700,02 TL" in text and "47.700,02 TL" in context(contract)["tablo.cihaz_fiyatlari"]
    through = services.add_months(today, 8)
    services.faturala_ayri(sozlesme_id=contract.pk, bugun=through)
    invoices = Fatura.objects.filter(cihaz_plani=plan).order_by("taksit_no")
    assert list(invoices.values_list("taksit_no", flat=True)) == list(range(1, taksit + 1))
    assert sum(f.matrah for f in invoices) == plan.toplam_tutar
    assert services.faturala_ayri(sozlesme_id=contract.pk, bugun=through) == 0


def test_eski_tarifede_eksik_taksit_fiyatiyla_satis_yapilmaz(admin_client, eczane):
    from apps.pharmacies.models import FizikselCihaz
    device = FizikselCihaz.objects.create(seri_no="PC-NO-PRICE", model="FHD kiosk", ekran_boyutu="15.6")
    result = admin_client.post("/api/abonelik/sozlesmeler/", {"eczane": eczane.pk,
        "sozlesme_tipi_ay": 24, "baslangic_tarihi": str(timezone.localdate()),
        "cihaz_planlari": [{"tip": "SATILIK", "cihazlar": [device.pk], "taksit_sayisi": 5,
                            "birim_satis_bedeli": "1.00"}]}, format="json")
    assert result.status_code == 400 and "taksit_sayisi" in result.data
    assert not Sozlesme.objects.filter(eczane=eczane).exists()


@pytest.mark.parametrize("kind", ["SOZLESME_EK1", "EK2"])
def test_eczaci_yalniz_kendi_imzali_belgesini_indirebilir(eczaci_client, eczaci, monkeypatch, kind):
    import io
    from unittest.mock import MagicMock
    contract = Sozlesme.objects.get(eczane=eczaci.eczane)
    contract.islak_imza_url = "sozlesmeler/ek1.pdf"
    contract.ek2_islak_imza_url = "sozlesmeler/ek2.pdf"
    contract.save()
    storage = MagicMock()
    storage.client.get_object.return_value = io.BytesIO(b"%PDF-test")
    monkeypatch.setattr("apps.core.services.storage_service.StorageService", lambda: storage)
    r = eczaci_client.get(f"/api/abonelik/sozlesmeler/{contract.pk}/islak-imza-indir/?belge_turu={kind}")
    assert r.status_code == 200
    assert b"".join(r.streaming_content) == b"%PDF-test"
    storage.client.get_object.assert_called_once_with(storage.bucket_name,
        "sozlesmeler/ek2.pdf" if kind == "EK2" else "sozlesmeler/ek1.pdf")
    other_pharmacy = type(eczaci.eczane).objects.create(ad="Diğer", il=eczaci.eczane.il, ilce=eczaci.eczane.ilce)
    other = Sozlesme.objects.create(eczane=other_pharmacy, sozlesme_tipi_ay=24,
        baslangic_tarihi=timezone.localdate(), islak_imza_url="secret.pdf")
    r = eczaci_client.get(f"/api/abonelik/sozlesmeler/{other.pk}/islak-imza-indir/")
    assert r.status_code == 404
