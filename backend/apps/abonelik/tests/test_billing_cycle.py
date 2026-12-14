"""Peşin kullanım, ara günler ve gerçek kesimden başlayan vade."""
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
                ilk_fatura_odeme_tarihi="2027-03-25", aylik_kullanim_bedeli="3100.00",
                kdv_orani=20, tevkifat_orani="5/10")


def create(client, payload):
    response = client.post(api, payload, format="json")
    assert response.status_code == 201, response.data
    return Sozlesme.objects.get(pk=response.data["id"])


def run(contract, day):
    return services.faturala_ayri(sozlesme_id=contract.pk, bugun=date(day))


def test_selected_due_one_prepaid_invoice_with_days_and_tax(admin_client, payload):
    quote = admin_client.post(api + "fatura-onizleme/", payload, format="json")
    assert quote.status_code == 200, quote.data
    assert quote.json()["fatura"]["vade_tarihi"] == "2027-03-25"
    assert quote.data["fatura"]["tutar"] == "4950.00"
    assert not Sozlesme.objects.exists()
    s = create(admin_client, payload)
    html = contract_preview_html(s)[0]
    assert "10 takvim günü" in html and "25.03.2027" in html
    assert "fatura kesim tarihini takip eden 7 iş günü" not in html
    assert not s.faturalar.exists() and run(s, "2027-03-14") == 0
    assert run(s, "2027-03-15") == 1
    f = s.faturalar.get()
    assert f.hizmet_baslangic == date("2027-03-01") and f.hizmet_bitis == date("2027-04-15")
    assert f.kesim_tarihi == date("2027-03-15") and f.vade_tarihi == date("2027-03-25")
    assert f.matrah == Decimal("4500") and f.tutar == Decimal("4950")
    assert f.kdv_tutari == 900 and f.tevkifat_tutari == 450
    assert "14 günlük" in f.aciklama and preview(f)["yeni_tutar"] == "4950.00"
    assert run(s, "2027-04-14") == 0
    assert run(s, "2027-04-15") == 1
    assert s.faturalar.get(hizmet_baslangic=f.hizmet_bitis).matrah == 3100
    assert run(s, "2027-04-15") == 0


@pytest.mark.parametrize("due, end, amount", [
    ("2027-04-30", "2027-05-20", "3616.67"),
    ("2027-04-20", "2027-05-10", "2583.33"),
])
def test_reschedule_after_approval_preserves_paid_invoice_and_accepted_text(admin_client, payload, due, end, amount):
    s = create(admin_client, payload)
    run(s, "2027-03-15")
    first = s.faturalar.get()
    services.ode_fatura(first)
    s.eczaci_onay_tarihi = timezone.now()
    s.save(update_fields=["eczaci_onay_tarihi"])
    original = bytes(s.ek1_docx_snapshot)
    result = admin_client.patch(f"{api}{s.pk}/", {"ilk_fatura_odeme_tarihi": due}, format="json")
    assert result.status_code == 200, result.data
    s.refresh_from_db()
    assert bytes(s.ek1_docx_snapshot) == original
    assert run(s, str(date(due) - dt.timedelta(days=10))) == 1
    f = s.faturalar.exclude(pk=first.pk).get()
    assert f.hizmet_baslangic == first.hizmet_bitis and f.hizmet_bitis == date(end)
    assert f.matrah == Decimal(amount) and f.vade_tarihi == date(due)
    first.refresh_from_db()
    assert first.durum == "ODENDI" and first.vade_tarihi == date("2027-03-25") and first.tutar == 4950


def test_31st_recovers_and_contract_end_prorated_without_gaps(admin_client, payload):
    s = create(admin_client, dict(payload, baslangic_tarihi="2027-01-01", oteleme_ay=2,
                                  ilk_fatura_odeme_tarihi="2027-03-31"))
    assert run(s, "2027-03-21") == 1
    assert run(s, "2027-04-20") == 1
    assert run(s, "2027-05-21") == 1
    assert set(s.faturalar.values_list("vade_tarihi", flat=True)) == {
        date("2027-03-31"), date("2027-04-30"), date("2027-05-31")}
    run(s, "2029-04-01")
    rows = list(s.faturalar.order_by("hizmet_baslangic"))
    assert rows[0].hizmet_baslangic == date("2027-03-01")
    assert all(a.hizmet_bitis == b.hizmet_baslangic for a, b in zip(rows, rows[1:]))
    assert rows[-1].hizmet_bitis == s.bitis_tarihi and 0 < rows[-1].matrah < 3100
    assert run(s, "2029-04-01") == 0


def test_change_before_first_cut_and_late_scheduler(admin_client, payload):
    s = create(admin_client, payload)
    r = admin_client.patch(f"{api}{s.pk}/", {"ilk_fatura_odeme_tarihi": "2027-03-28"}, format="json")
    assert r.status_code == 200
    assert run(s, "2027-03-15") == 0
    assert run(s, "2027-03-20") == 1
    f = s.faturalar.get()
    assert f.vade_tarihi == date("2027-03-30") and f.matrah == 4800


@pytest.mark.parametrize("due", ["2027-03-10", "2029-03-11"])
def test_invalid_cut_rejected(admin_client, payload, due):
    r = admin_client.post(api, dict(payload, ilk_fatura_odeme_tarihi=due), format="json")
    assert r.status_code == 400 and "ilk_fatura_odeme_tarihi" in r.data
    assert not Fatura.objects.exists()


def test_unchanged_old_template_uses_original_terms(admin_client, payload):
    s = create(admin_client, payload)
    s.sozlesme_surumu = V2_VERSION
    s.ek1_docx_snapshot = None
    assert "fatura kesim tarihini takip eden 7 iş günü" in contract_preview_html(s)[0]


@pytest.mark.parametrize("due", [None, "2026-12-15"])
def test_past_pharmacy_contract_uses_historical_schedule_and_actual_invoice_dates(
        admin_client, payload, eczane, eczane_kimlik, due):
    payload.pop("eczane")
    payload.update(baslangic_tarihi="2026-10-31", oteleme_ay=1, ilk_fatura_odeme_tarihi=due)
    quote = admin_client.post(api + "fatura-onizleme/", payload, format="json").json()["fatura"]
    result = admin_client.post("/api/pharmacies/", {
        **eczane_kimlik, "ad": "Geçmiş", "il": eczane.il_id, "ilce": eczane.ilce_id, "sozlesme": payload,
    }, format="json")
    assert result.status_code == 201, result.data
    s = Sozlesme.objects.get(eczane_id=result.data["id"])
    assert s.ilk_fatura_odeme_tarihi == date(due or "2026-12-10")
    invoices = list(s.faturalar.order_by("hizmet_baslangic"))
    assert invoices[0].hizmet_baslangic == date("2026-11-30")
    assert len(invoices) == quote["fatura_sayisi"] > 1
    assert sum(f.tutar for f in invoices) == Decimal(quote["toplam_tutar"])
    assert all(f.kesim_tarihi == date("2027-03-01") and f.vade_tarihi == date("2027-03-11") for f in invoices)
    assert run(s, "2027-03-01") == 0

