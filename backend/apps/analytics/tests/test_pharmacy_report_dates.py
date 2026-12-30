import datetime as dt

from io import BytesIO

import pytest
from pypdf import PdfReader

from apps.analytics.models import OturumLogu
from apps.analytics.views import PharmacyReportView
from apps.lookups.models import Cinsiyet, YasAraligi

pytestmark = pytest.mark.django_db


def test_report_interaction_dates_respect_period_and_pharmacy(eczaci_client, eczane, eczane_b, kiosk):
    for owner, timestamp in [
        (eczane, '2026-11-01T09:00:00+03:00'),
        (eczane, '2026-12-02T10:30:00+03:00'),
        (eczane, '2026-12-20T17:45:00+03:00'),
        (eczane_b, '2026-12-25T20:00:00+03:00'),
    ]:
        row = OturumLogu.objects.create(kiosk=kiosk, eczane=owner,
            yas_araligi=YasAraligi.objects.first(), cinsiyet=Cinsiyet.objects.first())
        OturumLogu.objects.filter(pk=row.pk).update(olusturulma_tarihi=dt.datetime.fromisoformat(timestamp))
    view = PharmacyReportView()
    data = view._eczane_data(eczane, '2026-12-01', '2026-12-31')['oturum']
    assert data['ilk_etkilesim_tarihi'] == dt.datetime.fromisoformat('2026-12-02T10:30:00+03:00')
    assert data['son_etkilesim_tarihi'] == dt.datetime.fromisoformat('2026-12-20T17:45:00+03:00')
    assert data['toplam'] == 2
    empty = view._eczane_data(eczane, '2027-01-01', None)['oturum']
    assert empty['ilk_etkilesim_tarihi'] is None
    assert empty['son_etkilesim_tarihi'] is None

    response = eczaci_client.get("/api/analytics/pharmacy-report/", {
        "download": "pdf", "eczane_id": eczane_b.pk,
        "start_date": "2026-12-01", "end_date": "2026-12-31",
    })
    assert response["Content-Type"] == "application/pdf"
    document = PdfReader(BytesIO(response.content))
    assert document.metadata.title == "Eczane Durum Raporu"
    page = document.pages[0]
    assert page.images
    text = page.extract_text()
    assert "Eczane Durum Raporu" in text
    assert "://" not in text and "www." not in text
    assert eczane.ad in text and eczane_b.ad not in text
    assert "02.12.2026 10:30" in text
    assert "20.12.2026 17:45" in text


def test_admin_report_pdf_and_default_json(admin_client, eczane, eczane_b):
    path = "/api/analytics/pharmacy-report/"
    assert admin_client.get(path).json()["genel_ozet"]["toplam_eczane"] == 2
    response = admin_client.get(path, {"download": "pdf"})
    pages = PdfReader(BytesIO(response.content)).pages
    assert "Genel özet" in pages[0].extract_text()
    assert len(pages) == 3
    assert all("Etkileşim yok" in page.extract_text() for page in pages[1:])
