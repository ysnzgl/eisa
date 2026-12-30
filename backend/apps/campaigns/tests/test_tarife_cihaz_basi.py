import datetime as dt
from decimal import Decimal

import pytest
from django.utils import timezone

from apps.campaigns.models import Campaign, KioskSponsorship, SponsorlukTarifesi
from apps.campaigns.serializers import CampaignSerializer

pytestmark = pytest.mark.django_db


@pytest.fixture
def priced_campaign(admin_client):
    tariff = admin_client.post('/api/campaigns/v2/tarifeler/', {
        'ad': 'Cihaz başı', 'tur': 'ECZANE', 'ucretlendirme': 'CIHAZ_BASI',
        'brut_bedel': '125.35', 'min_cihaz': 1, 'gecerlilik_baslangic': '2020-01-01',
    }, format='json')
    assert tariff.status_code == 201, tariff.data
    now = timezone.now()
    response = admin_client.post('/api/campaigns/v2/campaigns/', {
        'name': 'Cihaz ücretli kampanya', 'sponsorluk_tarifesi': tariff.data['id'],
        'start_date': now.isoformat(), 'end_date': (now + dt.timedelta(days=30)).isoformat(),
    }, format='json')
    assert response.status_code == 201, response.data
    assert response.data['fiyat_ozeti']['toplam_tutar'] == '0.00'
    return Campaign.objects.get(pk=response.data['id'])


def test_count_changes_total_and_snapshot_preserves_unit_price(priced_campaign, kiosk, admin_client):
    campaign = priced_campaign
    row = KioskSponsorship.objects.create(campaign=campaign, kiosk=kiosk,
        window_start_minute=480, window_end_minute=1140, count=10)
    tariff = campaign.sponsorluk_tarifesi
    tariff.brut_bedel = Decimal('999.99')
    tariff.ucretlendirme = 'SABIT'
    tariff.save()
    url = f'/api/campaigns/v2/campaigns/{campaign.pk}/'
    response = admin_client.get(url)
    assert response.data['fiyat_ozeti'] == {
        'ucretlendirme': 'CIHAZ_BASI', 'cihaz_sayisi': 1,
        'brut_bedel': '125.35', 'toplam_tutar': '125.35', 'kdv_orani': 20,
    }
    # Client totals cannot replace the server calculation or the saved tariff.
    response = admin_client.patch(url, {'fiyat_ozeti': {'toplam_tutar': '0.01'}, 'name': 'Yeni ad'}, format='json')
    assert response.status_code == 200, response.data
    assert response.data['fiyat_ozeti']['toplam_tutar'] == '125.35'
    row.delete()
    assert admin_client.get(url).data['fiyat_ozeti']['toplam_tutar'] == '0.00'


def test_decimal_total_uses_assigned_count(priced_campaign):
    priced_campaign._assigned_kiosk_count = 3
    assert CampaignSerializer(priced_campaign).data['fiyat_ozeti']['toplam_tutar'] == '376.05'


def test_legacy_snapshot_remains_fixed(priced_campaign):
    priced_campaign.tarife_snapshot.pop('ucretlendirme')
    priced_campaign._assigned_kiosk_count = 12
    summary = CampaignSerializer(priced_campaign).data['fiyat_ozeti']
    assert summary['ucretlendirme'] == 'SABIT'
    assert summary['toplam_tutar'] == '125.35'
    assert SponsorlukTarifesi._meta.get_field('ucretlendirme').default == 'SABIT'


def test_invalid_pricing_mode_rejected(admin_client):
    response = admin_client.post('/api/campaigns/v2/tarifeler/', {
        'ad': 'Geçersiz', 'tur': 'ECZANE', 'ucretlendirme': 'OTHER',
        'brut_bedel': '100', 'gecerlilik_baslangic': '2020-01-01',
    }, format='json')
    assert response.status_code == 400
    assert 'ucretlendirme' in response.data


def test_capped_tariff_document_preserves_snapshot(priced_campaign):
    from apps.belgeler.services import campaign_prices
    from apps.campaigns.serializers import tarife_toplam
    pricing = priced_campaign.tarife_snapshot
    pricing.update(tavan_cihaz=10, max_cihaz=15, brut_bedel="4500.00")
    assert tarife_toplam(pricing, 1) == 4500
    assert tarife_toplam(pricing, 15) == 45000
    assert tarife_toplam(pricing, 16) is None
    values = campaign_prices(priced_campaign)
    assert values["kampanya.net_bedel"] == "3.750,00 TL"
    assert "45.000,00 TL" in values["tablo.tarife"]
    assert "67.500,00 TL" not in values["tablo.tarife"]
