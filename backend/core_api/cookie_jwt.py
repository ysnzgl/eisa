"""
JWT cookie tabanlı kimlik doğrulama.

Panel'lerin (Vue 3) JWT erişim token'ını `httpOnly + Secure + SameSite=Strict`
çerez olarak saklamasını sağlar. Bu, XSS ile token sızıntısını engeller
(SEC-002).

`Authorization: Bearer ...` başlığı geriye dönük uyumluluk için hâlâ kabul
edilir (örn. otomatik testler / curl). Üretim panel istemcileri çerez yolunu
kullanır.
"""
from __future__ import annotations

from django.conf import settings
from rest_framework_simplejwt.authentication import JWTAuthentication

from .csrf import enforce_csrf


class JWTCookieAuthentication(JWTAuthentication):
    """Bearer başlığını, yoksa CSRF korumalı JWT çerezini doğrular."""

    def authenticate(self, request):
        header = self.get_header(request)
        raw_token = self.get_raw_token(header) if header is not None else None

        # JWT disi Bearer token'lari (ornegin kiosk IoT token'i) bu auth'ta 401'e dusurme.
        if raw_token is not None:
            token_text = raw_token.decode("utf-8", errors="ignore") if isinstance(raw_token, bytes) else str(raw_token)
            if token_text.count(".") != 2:
                return None

        if raw_token is None:
            cookie_name = settings.JWT_AUTH_COOKIE
            raw_cookie = request.COOKIES.get(cookie_name)
            if not raw_cookie:
                return None
            raw_token = raw_cookie.encode("utf-8") if isinstance(raw_cookie, str) else raw_cookie
            enforce_csrf(request)

        validated_token = self.get_validated_token(raw_token)
        return self.get_user(validated_token), validated_token
