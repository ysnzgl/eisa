"""Ücretsiz katılım ayı, öteleme ve sabit aylık fatura takvimi."""
import datetime as dt
from decimal import Decimal

import pytest
from django.utils import timezone

from apps.abonelik import services
from apps.abonelik.contract_docx import contract_preview_html
from apps.abonelik.contract_versions import V2_VERSION
from apps.abonelik.invoice_corrections import preview
from apps.abonelik.models import Fatura, Sozlesme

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


@pytest.mark.parametrize("start, deferred, month", [
    ("2027-01-31", 3, "2027-03"), ("2027-01-01", 4, "2027-04"),
    ("2027-01-15", 4, "2027-04"), ("2027-01-20", 4, "2027-04"),
    ("2027-01-31", 4, "2027-04"), ("2027-01-31", 5, "2027-05"),
    ("2027-12-31", 3, "2028-02"), ("2027-01-31", 6, "2027-06"),
])
def test_deferral_bills_only_first_full_month(admin_client, payload, monkeypatch, start, deferred, month):
    start_of_month = date(month + "-01")
    cut = date(month + "-15")
    monkeypatch.setattr(timezone, "localdate", lambda: date(start))
    data = dict(payload, baslangic_tarihi=start, oteleme_ay=deferred, ilk_fatura_tarihi="2029-12-01")
    quote = admin_client.post(api + "fatura-onizleme/", data, format="json").json()["fatura"]
    assert quote["kesim_tarihi"] == str(cut) and quote["vade_tarihi"] == month + "-25"
    assert quote["fatura_sayisi"] == 1 and quote["matrah"] == "3100.00"
    s = create(admin_client, data)
    assert s.kullanim_bedeli_baslangic == start_of_month
    assert admin_client.get(f"{api}{s.pk}/").data["ilk_fatura_tarihi"] == str(cut)
    assert cut.strftime("%d.%m.%Y") in contract_preview_html(s)[0]
    assert run(s, str(cut - dt.timedelta(days=1))) == 0
    assert run(s, str(cut)) == 1
    first = s.faturalar.get()
    assert first.hizmet_baslangic == start_of_month
    assert first.hizmet_bitis == services.add_months(start_of_month, 1)
    assert (first.kullanim_tam_ay, first.kullanim_ek_gun, first.matrah) == (1, 0, 3100)
    assert first.kesim_tarihi == cut and first.vade_tarihi == cut.replace(day=25)
    assert run(s, str(cut)) == 0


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


def test_old_custom_due_ignored_and_signed_document_preserved(admin_client, payload):
    payload["ilk_fatura_odeme_tarihi"] = "2027-03-25"
    quote = admin_client.post(api + "fatura-onizleme/", payload, format="json").json()["fatura"]
    assert quote["kesim_tarihi"] == "2027-04-15" and quote["matrah"] == "3100.00"
    s = create(admin_client, payload)
    html = contract_preview_html(s)[0]
    assert "25.04.2027" in html and "10 takvim günü" in html
    assert run(s, "2027-04-15") == 1
    first = s.faturalar.get()
    services.ode_fatura(first)
    s.eczaci_onay_tarihi = timezone.now()
    s.save(update_fields=["eczaci_onay_tarihi"])
    original = bytes(s.ek1_docx_snapshot)
    result = admin_client.patch(f"{api}{s.pk}/", {"ilk_fatura_odeme_tarihi": "2027-06-30"}, format="json")
    assert result.status_code == 200, result.data
    s.refresh_from_db()
    first.refresh_from_db()
    assert s.ilk_fatura_odeme_tarihi == date("2027-04-25") and not s.ozel_fatura_takvimi
    assert bytes(s.ek1_docx_snapshot) == original
    assert first.durum == "ODENDI" and first.vade_tarihi == date("2027-04-25")
    assert run(s, "2027-05-15") == 1
    second = s.faturalar.exclude(pk=first.pk).get()
    assert second.hizmet_baslangic == first.hizmet_bitis
    assert second.vade_tarihi == date("2027-05-25")
    assert (second.kullanim_tam_ay, second.kullanim_ek_gun) == (1, 0)


def test_late_job_preserves_15_25_and_skips_last_partial_month(admin_client, payload):
    s = create(admin_client, dict(payload, baslangic_tarihi="2027-01-31"))
    run(s, "2029-03-01")
    rows = list(s.faturalar.order_by("hizmet_baslangic"))
    assert rows[0].hizmet_baslangic == date("2027-02-01")
    assert all(a.hizmet_bitis == b.hizmet_baslangic for a, b in zip(rows, rows[1:]))
    assert rows[-1].hizmet_bitis == s.bitis_tarihi.replace(day=1)
    assert all(f.kesim_tarihi.day == 15 and f.vade_tarihi.day == 25 for f in rows)
    assert all(f.kullanim_ek_gun == 0 and f.matrah == 3100 for f in rows)
    assert run(s, "2029-03-01") == 0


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
    assert s.ilk_fatura_odeme_tarihi == date("2026-11-25")
    invoices = list(s.faturalar.order_by("hizmet_baslangic"))
    assert invoices[0].hizmet_baslangic == date("2026-11-01")
    assert len(invoices) == quote["fatura_sayisi"] > 1
    assert sum(f.tutar for f in invoices) == Decimal(quote["toplam_tutar"])
    assert all(f.kesim_tarihi.day == 15 and f.vade_tarihi.day == 25 for f in invoices)
    assert all(f.kullanim_ek_gun == 0 and f.matrah == 3100 for f in invoices)
    assert run(s, "2027-03-01") == 0


@pytest.mark.parametrize("months", [1, 2, 7])
def test_invalid_deferral_rejected_by_preview_and_contract(admin_client, payload, months):
    for url in (api + "fatura-onizleme/", api):
        response = admin_client.post(url, dict(payload, oteleme_ay=months), format="json")
        assert response.status_code == 400 and "oteleme_ay" in response.data
    s = create(admin_client, payload)
    result = admin_client.patch(f"{api}{s.pk}/", {"oteleme_ay": months}, format="json")
    assert result.status_code == 400 and "oteleme_ay" in result.data


def test_legacy_midmonth_coverage_is_not_billed_twice(admin_client, payload):
    s = create(admin_client, payload)
    s.ozel_fatura_takvimi = True
    s.ilk_fatura_odeme_tarihi = date("2027-03-25")
    s.oteleme_ay = 1
    s.save()
    s.faturalar.create(eczane=s.eczane, tip="KULLANIM_BEDELI", donem="2027-03",
                       hizmet_baslangic=date("2027-03-01"), hizmet_bitis=date("2027-04-15"),
                       tutar=4500, vade_tarihi=date("2027-03-25"))
    assert run(s, "2027-04-15") == 0
    assert run(s, "2027-05-15") == 1
    assert s.faturalar.get(donem="2027-05").matrah == 3100


def test_existing_partial_invoice_can_still_be_corrected(admin_client, payload):
    s = create(admin_client, dict(payload, baslangic_tarihi="2027-01-20", oteleme_ay=4))
    old = s.faturalar.create(
        eczane=s.eczane, tip="KULLANIM_BEDELI", donem="2027-04",
        hizmet_baslangic=date("2027-04-20"), hizmet_bitis=date("2027-05-01"),
        kullanim_tam_ay=0, kullanim_ek_gun=11, kullanim_baz_gun=30,
        tutar=1250, vade_tarihi=date("2027-05-25"),
    )
    assert Decimal(preview(old)["yeni_tutar"]) > 0
    old.durum = Fatura.Durum.IPTAL
    old.save(update_fields=["durum"])
    with pytest.raises(ValueError, match="tam takvim ayına"):
        preview(old)
    assert run(s, "2027-05-15") == 1
    assert s.faturalar.get(donem="2027-05").matrah == 3100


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
