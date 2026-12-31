"""Test ayarları — SQLite ile, harici servis gerektirmez."""
import os

# S3_PUBLIC_BASE_URL: bucket dahil (format: <endpoint>/<bucket>)
# Test ortamında S3_ENDPOINT=localhost:9000, S3_BUCKET=dev varsayılanları kullanılır.
os.environ.setdefault("S3_PUBLIC_BASE_URL", "http://localhost:9000/dev")

from core_api.settings import *  # noqa: F401, F403

DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.sqlite3",
        "NAME": ":memory:",
    }
}

# Test sırasında parola hashlemeyi hızlandır
PASSWORD_HASHERS = ["django.contrib.auth.hashers.MD5PasswordHasher"]

# Throttle devre dışı — test sonuçlarını etkilemesin
REST_FRAMEWORK["DEFAULT_THROTTLE_CLASSES"] = []
CACHES = {"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}}

# Sentry devre dışı
SENTRY_DSN = ""

# Yerel ortamdan canlı mesajlaşma bilgilerini devralma.
CONTRACT_SMS_BACKEND = ""
NETGSM_API_KEY = NETGSM_SMS_SENDER = ""
NETGSM_OTP_ENTERPRISE = False
NETGSM_WHATSAPP_USER = NETGSM_WHATSAPP_PASSWORD = NETGSM_WHATSAPP_FROM = ""

# Web sitesi: testlerde siteye HTTP revalidate çağrısı yapılmaz, medya lokal diske yazılır.
SITE_REVALIDATE_URLS = []
SITE_REVALIDATE_HEADLESS_HOST = ""
WEBSITE_MEDIA_LOCAL = True
# Testler boş veritabanı bekler; başlangıç içeriği testlerde açıkça yüklenir.
WEBSITE_AUTO_SEED = False
