import uuid
from datetime import date, timedelta

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.lookups.models import Cinsiyet, Il, Ilce, YasAraligi
from apps.lookups.seed import seed_lookups
from apps.pharmacies.models import Eczane, Kiosk, KioskEczaneAtama
from apps.products.models import EtkenMadde
from apps.users.models import Kullanici

from ..models import OturumLogu, OturumOnerilenEtkenMadde

pytestmark = pytest.mark.django_db


@pytest.fixture
def context():
    seed_lookups()
    il = Il.objects.create(ad="Status İl")
    ilce = Ilce.objects.create(il=il, ad="Status İlçe")
    pharmacies = [Eczane.objects.create(ad=f"Eczane {i}", il=il, ilce=ilce) for i in range(2)]
    kiosks = [Kiosk.objects.create(
        eczane=p, ad=f"Kiosk {i}", mac_adresi=f"10:20:30:40:50:5{i}",
        device_id=str(uuid.uuid4()), uygulama_anahtari=f"key-{i}", eczane_kiosk_no=1,
    ) for i, p in enumerate(pharmacies)]
    users = [Kullanici.objects.create_user(username=f"eczaci-status-{i}", rol="pharmacist", eczane=p) for i,p in enumerate(pharmacies)]
    admin = Kullanici.objects.create_user(username="admin-status", rol="superadmin")
    def session(index=0):
        return OturumLogu.objects.create(
            kiosk=kiosks[index], eczane=pharmacies[index], yas_araligi=YasAraligi.objects.first(),
            cinsiyet=Cinsiyet.objects.first(), qr_kodu=uuid.uuid4().hex[:8].upper(),
        )
    return pharmacies, kiosks, users, admin, session


def client(user):
    value = APIClient(); value.force_authenticate(user); return value


def test_new_session_waiting_and_review_is_idempotent(context):
    _, _, users, _, make_session = context
    row = make_session()
    assert row.status == OturumLogu.SatisDurumu.BEKLIYOR
    url = f"/api/analytics/sessions/{row.id}/mark-reviewed/"
    response = client(users[0]).post(url)
    assert response.status_code == 200
    assert response.data["status"] == OturumLogu.SatisDurumu.INCELENDI
    assert response.data["status_label"] == "Okutuldu"
    assert client(users[0]).post(url).status_code == 200
    row.refresh_from_db()
    assert row.status == OturumLogu.SatisDurumu.INCELENDI
    assert row.result_at is None


def test_review_and_complete_are_historical_pharmacy_scoped(context):
    _, _, users, _, make_session = context
    row = make_session()
    assert client(users[1]).post(f"/api/analytics/sessions/{row.id}/mark-reviewed/").status_code == 404
    assert client(users[1]).post(f"/api/analytics/sessions/{row.id}/complete/", {"sale_result":"not_sold"}, format="json").status_code == 404


def test_sale_transitions_result_time_and_does_not_regress(context):
    _, _, users, _, make_session = context
    row = make_session()
    response = client(users[0]).post(
        f"/api/analytics/sessions/{row.id}/complete/",
        {"sale_result":"sold", "note":"Danışıldı"}, format="json",
    )
    assert response.status_code == 200
    row.refresh_from_db()
    assert row.status == OturumLogu.SatisDurumu.SATIS_YAPILDI and row.result_at is not None
    client(users[0]).post(f"/api/analytics/sessions/{row.id}/mark-reviewed/")
    row.refresh_from_db(); assert row.status == OturumLogu.SatisDurumu.SATIS_YAPILDI


def test_ingredient_validation_duplicate_and_not_sold_conflict(context):
    _, _, users, _, make_session = context
    ingredient = EtkenMadde.objects.create(ad="Status Etken", aktif=True)
    row = make_session()
    response = client(users[0]).post(
        f"/api/analytics/sessions/{row.id}/complete/",
        {"sale_result":"sold", "ingredient_ids":[ingredient.id, ingredient.id]}, format="json",
    )
    assert response.status_code == 200
    assert OturumOnerilenEtkenMadde.objects.filter(oturum=row, etken_madde=ingredient).count() == 1
    other = make_session()
    assert client(users[0]).post(
        f"/api/analytics/sessions/{other.id}/complete/",
        {"sale_result":"not_sold", "ingredient_ids":[ingredient.id]}, format="json",
    ).status_code == 400
    invalid = make_session()
    assert client(users[0]).post(
        f"/api/analytics/sessions/{invalid.id}/complete/",
        {"sale_result":"sold", "ingredient_ids":[999999]}, format="json",
    ).status_code == 400


def test_not_sold_can_be_updated_to_sold_and_retries_are_idempotent(context):
    _, _, users, _, make_session = context
    ingredient = EtkenMadde.objects.create(ad="Sonradan Satılan Etken", aktif=True)
    row = make_session()
    OturumOnerilenEtkenMadde.objects.create(
        oturum=row, etken_madde=ingredient, etken_madde_adi_snapshot=ingredient.ad,
    )
    url = f"/api/analytics/sessions/{row.id}/complete/"
    api = client(users[0])
    assert api.post(url, {"sale_result": "not_sold", "note": "İlk görüşme"}, format="json").status_code == 200
    old_result_at = timezone.now() - timedelta(days=1)
    OturumLogu.objects.filter(pk=row.pk).update(result_at=old_result_at)

    assert api.post(url, {"sale_result": "not_sold", "note": "Tekrar"}, format="json").status_code == 200
    row.refresh_from_db()
    assert row.result_at == old_result_at and row.danisma_notu == "İlk görüşme"
    assert client(users[1]).post(url, {"sale_result": "sold", "ingredient_ids": [ingredient.id]}, format="json").status_code == 404
    for payload in (
        {"sale_result": "sold"},
        {"sale_result": "sold", "ingredient_ids": [999999]},
    ):
        assert api.post(url, payload, format="json").status_code == 400
    row.refresh_from_db()
    assert row.status == OturumLogu.SatisDurumu.SATIS_YAPILMADI
    assert row.result_at == old_result_at
    assert not row.onerilen_etken_madde_detaylari.get().satildi

    payload = {"sale_result": "sold", "ingredient_ids": [ingredient.id], "note": "Satış tamamlandı"}
    response = api.post(url, payload, format="json")
    assert response.status_code == 200 and response.data["sold"] is True
    row.refresh_from_db()
    assert row.status == OturumLogu.SatisDurumu.SATIS_YAPILDI
    assert row.result_at > old_result_at
    assert row.danisma_tamamlanma_tarihi == row.result_at
    assert row.danisma_tamamlayan_eczaci == users[0]
    assert row.danisma_notu == "Satış tamamlandı"
    assert row.onerilen_etken_madde_detaylari.get().satildi
    result_at = row.result_at

    for retry in (payload, {"sale_result": "not_sold", "note": "Tekrar"}):
        assert api.post(url, retry, format="json").status_code == 200
        row.refresh_from_db()
        assert row.status == OturumLogu.SatisDurumu.SATIS_YAPILDI
        assert row.result_at == result_at and row.danisma_notu == "Satış tamamlandı"
    assert row.onerilen_etken_madde_detaylari.count() == 1
    data = api.get("/api/analytics/dashboard-series/").data
    assert sum(x["sold"] for x in data["monthly_interactions"]) == 1
    assert sum(x["not_sold"] for x in data["monthly_interactions"]) == 0
    assert data["totals"]["monthly_sold"] == 1


def test_ingredient_response_distinguishes_recommended_and_pharmacist_added(context):
    _, _, users, admin, make_session = context
    recommended = EtkenMadde.objects.create(ad="Önerilen Etken", aktif=True)
    added = EtkenMadde.objects.create(ad="Eczacı Etkeni", aktif=True)
    row = make_session()
    row.onerilen_etken_maddeler = [recommended.id, recommended.id]
    row.save(update_fields=["onerilen_etken_maddeler"])
    OturumOnerilenEtkenMadde.objects.create(
        oturum=row, etken_madde=recommended,
        etken_madde_adi_snapshot=recommended.ad, satildi=True,
    )
    OturumOnerilenEtkenMadde.objects.create(
        oturum=row, etken_madde=added,
        etken_madde_adi_snapshot=added.ad, satildi=True,
    )

    pharmacist_response = client(users[0]).get(
        "/api/analytics/sessions/", {"qr_kodu": row.qr_kodu}
    )
    admin_response = client(admin).get(
        "/api/analytics/sessions/", {"qr_kodu": row.qr_kodu}
    )
    assert pharmacist_response.status_code == admin_response.status_code == 200
    for response in (pharmacist_response, admin_response):
        details = response.data["onerilen_etken_madde_detaylari"]
        assert [(item["ad"], item["source"]) for item in details] == [
            (recommended.ad, "RECOMMENDED"),
            (added.ad, "PHARMACIST_ADDED"),
        ]
        assert len(details) == 2


def test_dashboard_series_full_period_and_scope(context):
    _, _, users, admin, make_session = context
    one = make_session(0); two = make_session(1)
    now = timezone.now()
    OturumLogu.objects.filter(pk=one.pk).update(status=2, result_at=now)
    recommended = EtkenMadde.objects.create(ad="Dashboard Önerilen", aktif=True)
    added = EtkenMadde.objects.create(ad="Dashboard Eklenen", aktif=True)
    OturumOnerilenEtkenMadde.objects.create(
        oturum=one, etken_madde=recommended,
        etken_madde_adi_snapshot=recommended.ad, satildi=True,
    )
    OturumOnerilenEtkenMadde.objects.create(
        oturum=one, etken_madde=added,
        etken_madde_adi_snapshot=added.ad, satildi=False,
    )
    pending_ingredient = EtkenMadde.objects.create(ad="Bekleyen Etken", aktif=True)
    OturumOnerilenEtkenMadde.objects.create(
        oturum=two, etken_madde=pending_ingredient,
        etken_madde_adi_snapshot=pending_ingredient.ad, satildi=False,
    )
    response = client(users[0]).get("/api/analytics/dashboard-series/")
    assert response.status_code == 200
    assert len(response.data["monthly_interactions"]) in (28,29,30,31)
    assert len(response.data["weekly_interactions"]) == 7
    assert sum(x["value"] for x in response.data["monthly_interactions"]) == 1
    assert sum(x["recommended"] for x in response.data["monthly_sales"]) == 2
    assert sum(x["sold"] for x in response.data["monthly_sales"]) == 1
    assert response.data["totals"]["monthly_recommended"] == 2
    assert response.data["totals"]["monthly_sold"] == 1
    admin_data = client(admin).get("/api/analytics/dashboard-series/").data
    assert sum(x["value"] for x in admin_data["monthly_interactions"]) == 2
    assert sum(x["pending"] for x in admin_data["monthly_interactions"]) == 1
    assert sum(x["sold"] for x in admin_data["monthly_interactions"]) == 1
    assert sum(x["recommended"] for x in admin_data["monthly_sales"]) == 2


def test_kiosk_transfer_keeps_identity_and_historical_sessions(context):
    pharmacies, kiosks, _, admin, make_session = context
    kiosk = kiosks[0]; old = make_session(0)
    KioskEczaneAtama.objects.create(kiosk=kiosk, eczane=pharmacies[0], baslangic_zamani=kiosk.olusturulma_tarihi)
    identity = (kiosk.mac_adresi, kiosk.device_id, kiosk.uygulama_anahtari)
    response = client(admin).post(f"/api/pharmacies/kiosks/{kiosk.id}/transfer/", {"eczane_id":pharmacies[1].id}, format="json")
    assert response.status_code == 200
    kiosk.refresh_from_db(); old.refresh_from_db()
    assert (kiosk.mac_adresi, kiosk.device_id, kiosk.uygulama_anahtari) == identity
    assert old.eczane_id == pharmacies[0].id
    assert KioskEczaneAtama.objects.filter(kiosk=kiosk, bitis_zamani__isnull=True, eczane=pharmacies[1]).count() == 1
    assert client(admin).post(f"/api/pharmacies/kiosks/{kiosk.id}/transfer/", {"eczane_id":pharmacies[1].id}, format="json").status_code == 409
