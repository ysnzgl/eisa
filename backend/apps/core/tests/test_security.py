"""Regression tests for tenant isolation, cookie sessions and private media."""
import datetime as dt
from unittest.mock import patch

import pytest
from django.conf import settings
from django.core.cache.backends.db import DatabaseCache
from rest_framework.test import APIClient, APIRequestFactory
from rest_framework.request import Request
from rest_framework.throttling import ScopedRateThrottle
from rest_framework_simplejwt.tokens import RefreshToken

from apps.abonelik.models import Fatura, Odeme
from apps.users.models import Kullanici


def invoice(pharmacy):
    return Fatura.objects.create(
        eczane=pharmacy, tip=Fatura.Tip.KULLANIM_BEDELI, donem="2026-11",
        tutar="123.45", vade_tarihi=dt.date(2026, 11, 30),
    )


def bearer_client(user):
    client = APIClient()
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {RefreshToken.for_user(user).access_token}")
    return client


def test_profile_cannot_switch_pharmacy_or_role(eczaci_client, eczaci, eczane_b):
    original_pharmacy = eczaci.eczane_id
    target = invoice(eczane_b)
    response = eczaci_client.patch(
        "/api/users/me/",
        {"eczane": eczane_b.pk, "rol": "superadmin", "email": "updated@example.test"},
        format="json",
    )
    assert response.status_code == 200
    eczaci.refresh_from_db()
    assert eczaci.eczane_id == original_pharmacy
    assert eczaci.rol == "pharmacist"
    assert eczaci.email == "updated@example.test"
    response = eczaci_client.get("/api/abonelik/faturalarim/")
    assert target.pk not in [row["id"] for row in response.data]
    assert eczaci_client.get("/api/users/").status_code == 403


def test_admin_can_still_assign_pharmacy(admin_client, eczaci, eczane_b):
    response = admin_client.patch(f"/api/users/{eczaci.pk}/", {"eczane": eczane_b.pk}, format="json")
    assert response.status_code == 200
    eczaci.refresh_from_db()
    assert eczaci.eczane_id == eczane_b.pk


def test_pharmacy_list_and_detail_are_tenant_scoped(eczaci, eczane_b, superadmin):
    eczaci_client = bearer_client(eczaci)
    admin_client = bearer_client(superadmin)
    response = eczaci_client.get("/api/pharmacies/")
    assert [row["id"] for row in response.data] == [eczaci.eczane_id]
    assert eczaci_client.get(f"/api/pharmacies/{eczane_b.pk}/").status_code == 404
    assert eczaci_client.get(f"/api/pharmacies/{eczaci.eczane_id}/").status_code == 200
    assert admin_client.get(f"/api/pharmacies/{eczane_b.pk}/").status_code == 200


def test_unassigned_pharmacist_has_no_pharmacy_access(db, eczane):
    user = Kullanici.objects.create_user(username="unassigned", rol="pharmacist")
    response = bearer_client(user).get("/api/pharmacies/")
    assert response.status_code == 200
    assert response.data == []


@pytest.mark.parametrize("payload", [{}, {"yontem": "KREDI_KARTI"}, {"yontem": "EFT_HAVALE"}])
def test_client_cannot_mark_invoice_paid(eczaci_client, eczane, payload):
    target = invoice(eczane)
    response = eczaci_client.post(f"/api/abonelik/faturalarim/{target.pk}/ode/", payload, format="json")
    assert response.status_code == 403
    assert response.data["code"] == "online_payment_unavailable"
    target.refresh_from_db()
    assert target.durum == Fatura.Durum.BEKLIYOR
    assert not Odeme.objects.filter(fatura=target).exists()


def test_admin_verified_payment_still_works(admin_client, eczane):
    target = invoice(eczane)
    response = admin_client.post(
        f"/api/abonelik/faturalar/{target.pk}/ode/",
        {"yontem": "MANUEL", "aciklama": "Banka kaydı doğrulandı"}, format="json",
    )
    assert response.status_code == 201
    target.refresh_from_db()
    assert target.durum == Fatura.Durum.ODENDI
    assert Odeme.objects.filter(fatura=target).count() == 1


@pytest.mark.parametrize("key", [
    "sozlesmeler/1/ek1/private.pdf", "faturalar/1/private.pdf", "is-takip/private.xlsx", "unknown/file.pdf",
    "ads/../sozlesmeler/private.pdf", "ads//file.pdf", "ads/back\\slash.pdf",
])
def test_kiosk_cannot_read_private_storage(kiosk_client, key):
    with patch("apps.core.services.storage_service.StorageService") as storage:
        response = kiosk_client.get(f"/api/kiosk/v1/media/{key}")
    assert response.status_code == 404
    storage.assert_not_called()


@pytest.mark.parametrize("key", ["ads/published.mp4", "barkod-logo/logo.png", "website/image.webp"])
def test_kiosk_public_media_still_streams(kiosk_client, key):
    with patch("apps.core.services.storage_service.StorageService") as storage:
        source = storage.return_value.client.get_object.return_value
        source.stream.return_value = iter([b"public-media"])
        response = kiosk_client.get(f"/api/kiosk/v1/media/{key}")
        assert response.status_code == 200
        assert b"".join(response.streaming_content) == b"public-media"
        source.close.assert_called_once()
        source.release_conn.assert_called_once()


def test_kiosk_audio_owner_check_preserved(kiosk_client, kiosk):
    kiosk.idle_audio_object_key = "kiosk-audio/own.mp3"
    kiosk.save(update_fields=["idle_audio_object_key"])
    with patch("apps.core.services.storage_service.StorageService") as storage:
        assert kiosk_client.get("/api/kiosk/v1/media/kiosk-audio/other.mp3").status_code == 404
        storage.assert_not_called()
        storage.return_value.client.get_object.return_value.stream.return_value = iter([b"audio"])
        response = kiosk_client.get("/api/kiosk/v1/media/kiosk-audio/own.mp3")
        assert response.status_code == 200
        assert b"".join(response.streaming_content) == b"audio"


@pytest.fixture
def browser_settings(settings):
    settings.DEBUG = False
    settings.SECURE_SSL_REDIRECT = True
    settings.CORS_ALLOW_ALL_ORIGINS = False
    settings.CORS_ALLOWED_ORIGINS = ["https://portal.eisa.com.tr"]
    settings.CSRF_TRUSTED_ORIGINS = ["https://portal.eisa.com.tr"]
    settings.JWT_COOKIE_DOMAIN = None
    settings.JWT_COOKIE_SECURE = True
    settings.JWT_COOKIE_SAMESITE = "Strict"
    settings.CSRF_COOKIE_SECURE = True
    settings.JWT_AUTH_COOKIE = "eisa_access_v2"
    settings.JWT_REFRESH_COOKIE = "eisa_refresh_v2"


def browser_login(user):
    client = APIClient(enforce_csrf_checks=True)
    client.credentials(HTTP_ORIGIN="https://portal.eisa.com.tr")
    bootstrap = client.get("/api/auth/csrf/", secure=True)
    assert bootstrap.status_code == 200
    assert bootstrap["Cache-Control"] == "no-store"
    response = client.post("/api/auth/token/", {"username": user.username, "password": "Str0ngPass!"},
                           format="json", secure=True, HTTP_X_CSRFTOKEN=bootstrap.data["csrfToken"])
    assert response.status_code == 200, response.data
    client.credentials(HTTP_ORIGIN="https://portal.eisa.com.tr", HTTP_X_CSRFTOKEN=response.data["csrfToken"])
    return client, response


def test_login_requires_csrf_and_sets_host_only_secure_cookies(browser_settings, eczaci):
    anonymous = APIClient(enforce_csrf_checks=True)
    response = anonymous.post("/api/auth/token/", {"username": eczaci.username, "password": "Str0ngPass!"},
                              format="json", secure=True, HTTP_ORIGIN="https://portal.eisa.com.tr")
    assert response.status_code == 403
    assert response.data["code"] == "csrf_failed"
    client, response = browser_login(eczaci)
    for name in (settings.JWT_AUTH_COOKIE, settings.JWT_REFRESH_COOKIE):
        cookie = response.cookies[name]
        assert cookie["httponly"] and cookie["secure"]
        assert cookie["samesite"] == "Strict"
        assert cookie["domain"] == ""
    assert response.cookies["eisa_access"]["max-age"] == 0
    assert client.get("/api/users/me/", secure=True).status_code == 200


def test_cookie_writes_require_csrf_but_valid_portal_works(browser_settings, eczaci):
    client, login = browser_login(eczaci)
    client.credentials(HTTP_ORIGIN="https://portal.eisa.com.tr")
    assert client.patch("/api/users/me/", {"email": "blocked@example.test"}, format="json", secure=True).status_code == 403
    client.credentials(HTTP_ORIGIN="https://portal.eisa.com.tr", HTTP_X_CSRFTOKEN=login.data["csrfToken"])
    assert client.patch("/api/users/me/", {"email": "allowed@example.test"}, format="json", secure=True).status_code == 200
    eczaci.refresh_from_db()
    assert eczaci.email == "allowed@example.test"


def test_untrusted_same_site_form_cannot_reset_password(browser_settings, superadmin, eczaci):
    client, login = browser_login(superadmin)
    client.credentials(HTTP_ORIGIN="https://untrusted.eisa.com.tr", HTTP_X_CSRFTOKEN=login.data["csrfToken"])
    response = client.post(f"/api/users/{eczaci.pk}/reset-password/", {"password": "Attacker-Password-123"},
                           format="multipart", secure=True)
    assert response.status_code == 403
    assert response.get("Access-Control-Allow-Origin") is None
    eczaci.refresh_from_db()
    assert eczaci.check_password("Str0ngPass!")


@pytest.mark.parametrize("path", ["/api/auth/token/refresh/", "/api/auth/logout/"])
def test_session_endpoints_reject_missing_csrf(browser_settings, eczaci, path):
    client, _ = browser_login(eczaci)
    client.credentials(HTTP_ORIGIN="https://portal.eisa.com.tr")
    assert client.post(path, secure=True).status_code == 403


def test_refresh_rotation_and_logout_still_work(browser_settings, eczaci):
    client, _ = browser_login(eczaci)
    first = client.cookies[settings.JWT_REFRESH_COOKIE].value
    assert client.post("/api/auth/token/refresh/", secure=True).status_code == 204
    second = client.cookies[settings.JWT_REFRESH_COOKIE].value
    assert second != first
    client.cookies[settings.JWT_REFRESH_COOKIE] = first
    assert client.post("/api/auth/token/refresh/", secure=True).status_code == 401
    client.cookies[settings.JWT_REFRESH_COOKIE] = second
    assert client.post("/api/auth/logout/", secure=True).status_code == 204
    assert client.get("/api/users/me/", secure=True).status_code == 401
    client.cookies[settings.JWT_REFRESH_COOKIE] = second
    assert client.post("/api/auth/token/refresh/", secure=True).status_code == 401


def test_password_reset_revokes_access_and_refresh(browser_settings, eczaci, admin_client):
    client, _ = browser_login(eczaci)
    response = admin_client.post(f"/api/users/{eczaci.pk}/reset-password/",
                                 {"password": "New-Secure-Password-456"}, format="json", secure=True)
    assert response.status_code == 200
    assert client.get("/api/users/me/", secure=True).status_code == 401
    assert client.post("/api/auth/token/refresh/", secure=True).status_code == 401


def test_password_change_outside_reset_also_rejects_refresh(browser_settings, eczaci):
    client, _ = browser_login(eczaci)
    eczaci.set_password("New-Password-Other-Path-456")
    eczaci.save(update_fields=["password"])
    assert client.post("/api/auth/token/refresh/", secure=True).status_code == 401


def test_deleted_users_refresh_fails_cleanly(browser_settings, eczaci):
    client, _ = browser_login(eczaci)
    eczaci.delete()
    assert client.post("/api/auth/token/refresh/", secure=True).status_code == 401


def test_explicit_bearer_auth_keeps_nonbrowser_clients_working(browser_settings, eczaci):
    client = bearer_client(eczaci)
    response = client.patch("/api/users/me/", {"email": "bearer@example.test"}, format="json", secure=True)
    assert response.status_code == 200


def test_local_vite_proxy_can_complete_csrf_login(settings, eczaci):
    settings.SECURE_SSL_REDIRECT = False
    settings.ALLOWED_HOSTS = ["localhost"]
    client = APIClient(enforce_csrf_checks=True)
    client.credentials(HTTP_HOST="localhost:8000", HTTP_ORIGIN="http://localhost:5174")
    response = client.get("/api/auth/csrf/")
    assert response.status_code == 200
    response = client.post("/api/auth/token/", {"username": eczaci.username, "password": "Str0ngPass!"},
                           format="json", HTTP_X_CSRFTOKEN=response.data["csrfToken"])
    assert response.status_code == 200


def test_login_limit_shared_between_independent_cache_instances(db):
    # Separate cache objects stand in for separate Gunicorn workers, using the same DB table.
    params = {"OPTIONS": {"MAX_ENTRIES": 100000}}
    cache_a = DatabaseCache("eisa_shared_cache", params)
    cache_b = DatabaseCache("eisa_shared_cache", params)
    view = type("LoginView", (), {"throttle_scope": "login"})()
    request = Request(APIRequestFactory().post("/api/auth/token/", REMOTE_ADDR="192.0.2.10"))
    for attempt in range(6):
        throttle = ScopedRateThrottle()
        throttle.cache = cache_a if attempt % 2 == 0 else cache_b
        throttle.THROTTLE_RATES = {"login": "5/min"}
        assert throttle.allow_request(request, view) is (attempt < 5)
