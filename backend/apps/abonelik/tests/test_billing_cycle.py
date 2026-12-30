"""Ücretsiz katılım ayı, öteleme, varsayılan ve özel fatura takvimi."""
import datetime as dt
from decimal import Decimal

import pytest
from django.utils import timezone

from apps.abonelik import services
from apps.abonelik.contract_docx import contract_preview_html
from apps.abonelik.contract_versions import V2_VERSION
from apps.abonelik.invoice_corrections import preview
from apps.abonelik.models import Fatura, Sozlesme, SozlesmeTalebi

pytestmark = pytest.mark.django_db
api = "/api/abonelik/sozlesmeler/"
date = dt.date.fromisoformat


@pytest.fixture
def payload(monkeypatch, eczane):
    monkeypatch.setattr(timezone, "localdate", lambda *args, **kwargs: date("2027-03-01"))
    return dict(eczane=eczane.pk, baslangic_tarihi="2027-03-01", sozlesme_tipi_ay=24,
                aylik_kullanim_bedeli="3100.00",
                kdv_orani=20, tevkifat_orani="5/10")


def create(client, payload):
    response = client.post(api, payload, format="json")
    assert response.status_code == 201, response.data
    return Sozlesme.objects.get(pk=response.data["id"])


def run(contract, day):
    return services.faturala_ayri(sozlesme_id=contract.pk, bugun=date(day))


@pytest.mark.parametrize("start", ["2027-03-01", "2027-03-15", "2027-03-31"])
def test_signup_month_free_first_invoice_next_15(admin_client, payload, start):
    payload.update(baslangic_tarihi=start)
    quote = admin_client.post(api + "fatura-onizleme/", payload, format="json").json()["fatura"]
    assert quote["kesim_tarihi"] == "2027-04-15"
    assert quote["vade_tarihi"] == "2027-04-25"
    assert quote["matrah"] == "3100.00"
    s = create(admin_client, payload)
    assert s.ilk_fatura_odeme_tarihi == date("2027-04-25")
    assert not s.faturalar.exists()
    assert run(s, "2027-04-14") == 0
    assert run(s, "2027-04-15") == 1
    f = s.faturalar.get()
    assert (f.hizmet_baslangic, f.hizmet_bitis) == (date("2027-04-01"), date("2027-05-01"))
    assert f.matrah == 3100 and f.tutar == 3410
    assert f.kesim_tarihi.day == 15 and f.vade_tarihi.day == 25
    assert run(s, "2027-04-25") == 0
    assert run(s, "2027-05-15") == 1


@pytest.mark.parametrize("start, expected_cut", [("2027-01-01", "2027-02-15"), ("2027-01-20", "2027-03-15")])
def test_deferral_has_no_free_extra_month(admin_client, payload, monkeypatch, start, expected_cut):
    monkeypatch.setattr(timezone, "localdate", lambda: date(start))
    s = create(admin_client, dict(payload, baslangic_tarihi=start, oteleme_ay=2))
    paid_start = services.add_months(date(start), 1)
    assert s.kullanim_bedeli_baslangic == paid_start
    assert run(s, str(date(expected_cut) - dt.timedelta(days=1))) == 0
    assert run(s, expected_cut) >= 1
    first = s.faturalar.order_by("hizmet_baslangic").first()
    assert first.hizmet_baslangic == paid_start
    assert first.kesim_tarihi == date(expected_cut)
    assert first.vade_tarihi == date(expected_cut).replace(day=25)
    assert first.matrah > 0


@pytest.mark.parametrize("defer, expected", [(0, "2027-02-15"), (4, "2027-04-15")])
def test_january_2_first_invoice_matches_form(admin_client, payload, monkeypatch, defer, expected):
    monkeypatch.setattr(timezone, "localdate", lambda: date("2027-01-02"))
    data = dict(payload, baslangic_tarihi="2027-01-02", oteleme_ay=defer)
    quote = admin_client.post(api + "fatura-onizleme/", data, format="json").json()["fatura"]
    assert quote["kesim_tarihi"] == expected
    assert quote["vade_tarihi"] == str(date(expected).replace(day=25))
    s = create(admin_client, data)
    assert s.ilk_fatura_odeme_tarihi == date(expected).replace(day=25)
    assert run(s, str(date(expected) - dt.timedelta(days=1))) == 0
    assert run(s, expected) == 1
    first = s.faturalar.get()
    assert first.kesim_tarihi == date(expected)
    assert first.vade_tarihi == date(expected).replace(day=25)
    assert preview(first)["yeni_tutar"] == str(first.tutar)


def test_custom_due_preserves_paid_invoice_and_signed_document(admin_client, payload):
    s = create(admin_client, payload)
    run(s, "2027-04-15")
    first = s.faturalar.get()
    services.ode_fatura(first)
    s.eczaci_onay_tarihi = timezone.now()
    s.save(update_fields=["eczaci_onay_tarihi"])
    original = bytes(s.ek1_docx_snapshot)
    result = admin_client.patch(f"{api}{s.pk}/", {"ilk_fatura_odeme_tarihi": "2027-06-30"}, format="json")
    assert result.status_code == 200, result.data
    s.refresh_from_db()
    first.refresh_from_db()
    assert s.ilk_fatura_odeme_tarihi == date("2027-06-30")
    assert result.data["ilk_fatura_odeme_tarihi"] == "2027-06-30"
    assert bytes(s.ek1_docx_snapshot) == original
    assert first.durum == "ODENDI" and first.vade_tarihi == date("2027-04-25")
    assert run(s, "2027-06-19") == 0
    assert run(s, "2027-06-20") == 1
    second = s.faturalar.exclude(pk=first.pk).get()
    assert second.hizmet_baslangic == first.hizmet_bitis
    assert second.vade_tarihi == date("2027-06-30")
    assert (second.kullanim_tam_ay, second.kullanim_ek_gun) == (2, 19)


def test_late_job_preserves_15_25_and_covers_all_paid_days(admin_client, payload):
    s = create(admin_client, dict(payload, baslangic_tarihi="2027-01-31"))
    run(s, "2029-03-01")
    rows = list(s.faturalar.order_by("hizmet_baslangic"))
    assert rows[0].hizmet_baslangic == date("2027-02-01")
    assert all(a.hizmet_bitis == b.hizmet_baslangic for a, b in zip(rows, rows[1:]))
    assert rows[-1].hizmet_bitis == s.bitis_tarihi
    assert rows[0].kesim_tarihi == date("2027-03-01") and rows[0].vade_tarihi == date("2027-03-11")
    assert all(f.kesim_tarihi.day == 15 and f.vade_tarihi.day == 25 for f in rows[1:])
    assert run(s, "2029-03-01") == 0


def test_custom_due_single_prepaid_invoice_and_prorated_days(admin_client, payload):
    payload["ilk_fatura_odeme_tarihi"] = "2027-03-25"
    quote = admin_client.post(api + "fatura-onizleme/", payload, format="json").json()["fatura"]
    assert quote["kesim_tarihi"] == "2027-03-15" and quote["matrah"] == "4500.00"
    s = create(admin_client, payload)
    html = contract_preview_html(s)[0]
    assert "25.03.2027" in html and "10 takvim günü" in html
    assert "başladığı ay ücretsizdir" not in html
    assert run(s, "2027-03-14") == 0
    assert run(s, "2027-03-15") == 1
    invoice = s.faturalar.get()
    assert (invoice.kullanim_tam_ay, invoice.kullanim_ek_gun, invoice.kullanim_baz_gun) == (1, 14, 31)
    assert invoice.vade_tarihi == date("2027-03-25") and invoice.matrah == 4500
    assert invoice.hizmet_bitis == date("2027-04-15")
    assert run(s, "2027-03-15") == 0
    assert run(s, "2027-04-15") == 1
    assert s.faturalar.exclude(pk=invoice.pk).get().matrah == 3100


@pytest.mark.parametrize("due", [None, "2026-12-19"])
def test_past_pharmacy_contract(admin_client, payload, eczane, eczane_kimlik, due):
    payload.pop("eczane")
    payload.update(baslangic_tarihi="2026-10-31", ilk_fatura_odeme_tarihi=due)
    quote = admin_client.post(api + "fatura-onizleme/", payload, format="json").json()["fatura"]
    result = admin_client.post("/api/pharmacies/", {
        **eczane_kimlik, "ad": "Geçmiş", "il": eczane.il_id, "ilce": eczane.ilce_id, "sozlesme": payload,
    }, format="json")
    assert result.status_code == 201, result.data
    s = Sozlesme.objects.get(eczane_id=result.data["id"])
    assert s.ilk_fatura_odeme_tarihi == date(due or "2026-11-25")
    invoices = list(s.faturalar.order_by("hizmet_baslangic"))
    assert invoices[0].hizmet_baslangic == date("2026-11-01")
    assert len(invoices) == quote["fatura_sayisi"] > 1
    assert sum(f.tutar for f in invoices) == Decimal(quote["toplam_tutar"])
    assert all(f.kesim_tarihi == date("2027-03-01") and f.vade_tarihi == date("2027-03-11") for f in invoices)
    assert run(s, "2027-03-01") == 0


def test_month_end_custom_due_and_reset(admin_client, payload):
    payload.update(ilk_fatura_odeme_tarihi="2028-01-31")
    s = create(admin_client, payload)
    cycles = services.kalan_kullanim_donemleri(s)
    assert [next(cycles)["kesim_tarihi"] for _ in range(3)] == [
        date("2028-01-21"), date("2028-02-19"), date("2028-03-21")]
    url = f"{api}{s.pk}/"
    assert admin_client.patch(url, {"notlar": "test"}, format="json").data["ilk_fatura_odeme_tarihi"] == "2028-01-31"
    assert admin_client.patch(url, {"ilk_fatura_odeme_tarihi": None}, format="json").data["ilk_fatura_odeme_tarihi"] == "2027-04-25"
    s.refresh_from_db()
    assert not s.ozel_fatura_takvimi


@pytest.mark.parametrize("due", ["2027-03-10", "2029-03-11"])
def test_invalid_cut_rejected_in_preview_and_create(admin_client, payload, due):
    payload["ilk_fatura_odeme_tarihi"] = due
    for url in (api + "fatura-onizleme/", api):
        response = admin_client.post(url, payload, format="json")
        assert response.status_code == 400 and "ilk_fatura_odeme_tarihi" in response.data


def test_unchanged_old_template_uses_original_terms(admin_client, payload):
    s = create(admin_client, payload)
    s.sozlesme_surumu = V2_VERSION
    s.ek1_docx_snapshot = None
    assert "fatura kesim tarihini takip eden 7 iş günü" in contract_preview_html(s)[0]


@pytest.mark.parametrize("day, issue", [("2027-04-01", "2027-04-15"), ("2027-04-15", "2027-04-15"), ("2027-12-26", "2028-01-15")])
def test_reopening_fee_uses_fixed_calendar(admin_client, payload, monkeypatch, day, issue):
    from types import SimpleNamespace

    s = create(admin_client, payload)
    run(s, "2027-04-15")
    invoice = s.faturalar.get()
    monkeypatch.setattr(timezone, "localdate", lambda: date(day))
    monkeypatch.setattr(services, "aktif_fiyat", lambda: SimpleNamespace(acma_kapama_bedeli=Decimal("50")))
    services._olustur_acma_kapama_fatura(invoice)
    services._olustur_acma_kapama_fatura(invoice)
    fee = s.faturalar.get(tip=Fatura.Tip.ACMA_KAPAMA)
    assert fee.kesim_tarihi == date(issue)
    assert fee.vade_tarihi == date(issue).replace(day=25)
