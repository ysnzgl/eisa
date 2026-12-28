import datetime as dt

import pytest

from apps.analytics.models import OturumLogu
from apps.analytics.views import PharmacyReportView
from apps.lookups.models import Cinsiyet, YasAraligi

pytestmark = pytest.mark.django_db


def test_report_interaction_dates_respect_period_and_pharmacy(eczane, eczane_b, kiosk):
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
