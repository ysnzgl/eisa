import datetime as dt
from decimal import Decimal

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.abonelik import services
from apps.abonelik.models import CihazOdemePlani, Fatura, FaturaPdf, Sozlesme


API = "/api/abonelik/"
INVOICES = API + "faturalar/"
TODAY = dt.date(2027, 3, 15)


@pytest.fixture
def contract(eczane, monkeypatch):
    monkeypatch.setattr(timezone, "localdate", lambda *a, **kw: TODAY)
    return Sozlesme.objects.create(
        eczane=eczane, baslangic_tarihi=dt.date(2027, 2, 1), oteleme_ay=2, sozlesme_tipi_ay=24,
        ilk_fatura_odeme_tarihi=dt.date(2027, 3, 25), aylik_kullanim_bedeli=Decimal("3100.00"),
        kdv_orani=20, tevkifat_orani="5/10",
    )


@pytest.fixture
def plan(contract):
    return CihazOdemePlani.objects.create(
        sozlesme=contract, tip="SATILIK", baslangic_tarihi=dt.date(2027, 3, 1), oteleme_ay=1,
        pesin_fiyat=Decimal("800"), taksit_sayisi=1, cihaz_kdv_orani=10,
    )


@pytest.fixture
def pharmacist(eczaci):
    client = APIClient()
    client.force_authenticate(eczaci)
    return client


def issue(client, contract, **values):
    body = dict(sozlesme=contract.pk, donem="2027-03", kesim_tarihi="2027-03-15",
                vade_tarihi="2027-03-25", aciklama="Tutar düzeltmesi")
    return client.post(INVOICES, {**body, **values}, format="json")


def change(client, invoice, action):
    result = client.post(f"{INVOICES}{invoice.pk}/{action}/",
                         {"neden": "Hatalı bedel", "surum": invoice.surum}, format="json")
    invoice.refresh_from_db()
    return result


def test_replace_separate_invoices_with_combined(admin_client, contract, plan, pharmacist):
    run = lambda: services.faturala_ayri(sozlesme_id=contract.pk, bugun=TODAY)
    assert run() == 2
    usage = contract.faturalar.get(tip="KULLANIM_BEDELI")
    device = contract.faturalar.get(tip="CIHAZ_TAKSIT")
    values = dict(abonelik={"matrah": "100.00"}, cihaz={"matrah": "80.00"}, cihaz_plani=plan.pk)
    assert issue(admin_client, contract, **values).status_code == 400
    assert change(admin_client, usage, "sil").status_code == 400
    assert change(admin_client, usage, "iptal").status_code == 200
    assert change(admin_client, usage, "sil").status_code == 200
    assert usage.silinme_tarihi and usage.islemler.get(islem="SIL").olusturan_id
    assert issue(admin_client, contract, **values).status_code == 400
    assert change(admin_client, device, "iptal").status_code == 200
    assert run() == 0
    assert pharmacist.get(API + "faturalarim/").json() == []
    assert pharmacist.get(API + "hesabim/").data["toplam_borc"] == "0.00"
    response = issue(admin_client, contract, **values)
    assert response.status_code == 201, response.data
    invoice = Fatura.objects.get(pk=response.data["id"])
    assert invoice.manuel and invoice.tip == "BIRLESIK" and invoice.taksit_no == 1
    assert invoice.eczane_id == contract.eczane_id and invoice.sozlesme_id == contract.id
    assert invoice.hizmet_bitis == usage.hizmet_bitis == dt.date(2027, 4, 1)
    assert invoice.kullanim_ek_gun == 0 and invoice.kalemler.count() == 2
    assert (invoice.matrah, invoice.kdv_tutari, invoice.tevkifat_tutari, invoice.tutar) == (180, 28, 10, 198)
    assert run() == 0
    assert issue(admin_client, contract, **values).status_code == 400
    assert issue(admin_client, contract, abonelik=values["abonelik"]).status_code == 400
    assert issue(admin_client, contract, cihaz=values["cihaz"], cihaz_plani=plan.pk).status_code == 400
    assert admin_client.get(f"{INVOICES}{device.id}/yeniden-olustur-onizleme/").status_code == 400
    assert {f["id"] for f in admin_client.get(INVOICES).json()} == {invoice.id, device.id}
    assert [f["id"] for f in pharmacist.get(API + "faturalarim/").json()] == [invoice.id]
    assert pharmacist.get(API + "hesabim/").data["toplam_borc"] == "198.00"
    assert services.faturala_ayri(sozlesme_id=contract.pk, bugun=dt.date(2027, 4, 15)) == 1


@pytest.mark.parametrize("kind", ["KULLANIM_BEDELI", "CIHAZ_TAKSIT"])
def test_same_type_replacement_of_cancelled_automatic_invoice(admin_client, contract, plan, kind):
    services.faturala_ayri(sozlesme_id=contract.pk, bugun=TODAY)
    old = contract.faturalar.get(tip=kind)
    assert change(admin_client, old, "iptal").status_code == 200
    line = {"matrah": "12.34", "kdv_orani": 0, "tevkifat_orani": ""}
    values = dict(abonelik=line) if kind == "KULLANIM_BEDELI" else dict(cihaz=line, cihaz_plani=plan.pk)
    result = issue(admin_client, contract, **values, kesim_tarihi="2027-02-15", vade_tarihi="2027-02-25")
    assert result.status_code == 201, result.data
    assert result.data["id"] != old.id and result.data["tip"] == kind
    assert result.data["durum"] == "GECIKTI" and result.data["tutar"] == "12.34"
    assert admin_client.get(f"{INVOICES}{old.pk}/yeniden-olustur-onizleme/").status_code == 400
    assert services.faturala_ayri(sozlesme_id=contract.pk, bugun=TODAY) == 0


def test_manual_future_period_does_not_skip_earlier_months(contract, admin_client):
    result = issue(admin_client, contract, donem="2027-05", abonelik={"matrah": "150"})
    assert result.status_code == 201, result.data
    assert services.faturala_ayri(sozlesme_id=contract.pk, bugun=dt.date(2027, 6, 15)) == 3
    assert list(contract.faturalar.order_by("donem").values_list("donem", flat=True)) == [
        "2027-03", "2027-04", "2027-05", "2027-06",
    ]


def test_replacement_uses_selected_range_if_two_invoices_start_in_same_month(contract, admin_client):
    cancelled = []
    for start, end in [("2027-03-01", "2027-03-15"), ("2027-03-15", "2027-04-15")]:
        f = contract.faturalar.create(
            eczane=contract.eczane, tip="KULLANIM_BEDELI", donem="2027-03",
            hizmet_baslangic=start, hizmet_bitis=end, tutar=100, vade_tarihi=TODAY,
            durum="IPTAL", silinme_tarihi=timezone.now(),
        )
        cancelled.append(f.pk)
    for pk in cancelled:
        result = issue(admin_client, contract, abonelik={"matrah": "125.00"}, kaynak_fatura=pk)
        assert result.status_code == 201, result.data
        previous = Fatura.objects.get(pk=pk)
        assert result.data["hizmet_baslangic"] == str(previous.hizmet_baslangic)
        assert result.data["hizmet_bitis"] == str(previous.hizmet_bitis)
    assert issue(admin_client, contract, abonelik={"matrah": "120"}, kaynak_fatura=cancelled[0]).status_code == 400


def test_pharmacist_cannot_see_cancelled_or_deleted_invoice_even_with_payment_and_pdf(
        contract, admin_client, pharmacist):
    result = issue(admin_client, contract, cihaz={"matrah": "123.45"})
    assert result.status_code == 201, result.data
    invoice = contract.faturalar.get()
    FaturaPdf.objects.create(fatura=invoice, object_key="sample.pdf", checksum="sample", boyut=5)
    services.ode_fatura(invoice)
    invoice.refresh_from_db()
    assert len(pharmacist.get(API + "odemelerim/").json()) == 1
    for action in ("iptal", "sil"):
        assert change(admin_client, invoice, action).status_code == 200
        for path in ("faturalarim/", "faturalarim/?durum=IPTAL", "odemelerim/"):
            assert pharmacist.get(API + path).json() == []
        assert not any(e["tip"] in ("FATURA", "ODEME") for e in pharmacist.get(API + "hareketlerim/").json())
        url = f"{API}faturalarim/{invoice.id}/"
        assert pharmacist.get(url + "orijinal-pdf/").status_code == 404
        assert pharmacist.post(url + "ode/").status_code == 404
        assert invoice.odemeler.exists() and invoice.pdfler.exists()


def test_invalid_requests_are_atomic_and_admin_only(contract, plan, admin_client, pharmacist):
    values = {"abonelik": {"matrah": "10.00"}}
    assert issue(pharmacist, contract, **values).status_code == 403
    for invalid in [
        {}, {"abonelik": {"matrah": "0"}}, {**values, "donem": "2027-13"},
        {**values, "donem": "2027-01"}, {**values, "vade_tarihi": "2027-03-14"},
        {**values, "kesim_tarihi": "2027-03-14"},
        {**values, "vade_tarihi": "2027-03-26"},
        {**values, "vade_tarihi": "2027-04-25"},
        {**values, "cihaz": {"matrah": "10"}, "cihaz_plani": plan.pk + 99},
        {**values, "cihaz": {"matrah": "10"}, "cihaz_plani": plan.pk, "donem": "2027-05"},
    ]:
        assert issue(admin_client, contract, **invalid).status_code == 400
    contract.silinme_tarihi = timezone.now()
    contract.save()
    assert issue(admin_client, contract, **values).status_code == 400
    assert not Fatura.objects.exists()
