"""Netgsm SMS v3 ve WhatsApp. Gönderim kimliği kabulü gösterir, teslimatı değil."""
import base64
import hashlib
import json
import re
from dataclasses import dataclass
from time import monotonic, sleep

import urllib3
from django.conf import settings
from django.core.cache import cache

_API = "https://ext-api.netgsm.com.tr"
_WHATSAPP = "https://whatsappapi.netgsm.com.tr/v1/netgsm/whatsapp/messages"
_http = urllib3.PoolManager()


class NetgsmError(Exception):
    """Hata metnine sağlayıcı gövdesi, telefon veya kimlik bilgisi eklenmez."""

    def __init__(self, message, *, status=None):
        super().__init__(message)
        self.status = status


@dataclass(frozen=True)
class SmsResult:
    job_id: str
    accepted: int
    rejected: int
    # Girdi dizisindeki sıfır tabanlı konum ve sağlayıcının ret kodu.
    rejected_items: tuple[tuple[int, str], ...]
    truncated: bool


def _post(url, payload, expected, headers=None):
    try:
        response = _http.request(
            "POST", url, json=payload, headers=headers or {},
            timeout=urllib3.Timeout(connect=3, read=8), retries=False, redirect=False,
        )
    except (urllib3.exceptions.HTTPError, OSError):
        raise NetgsmError("Netgsm yanıt vermedi. İşlemin sonucu belirsiz.") from None
    if response.status != expected:
        raise NetgsmError("Netgsm isteği başarısız.", status=response.status)
    try:
        data = json.loads(response.data)
    except (ValueError, UnicodeError):
        data = None
    if not isinstance(data, dict):
        raise NetgsmError("Netgsm yanıtı okunamadı.")
    return data


def _access_token(invalid=None):
    # Her yenileme önceki belirteci iptal eder. Canlıda cache tüm podlarda ortaktır.
    key = settings.NETGSM_API_KEY
    if not key or not settings.NETGSM_SMS_SENDER.strip():
        raise NetgsmError("Netgsm SMS yapılandırması eksik.")
    prefix = "netgsm:" + hashlib.sha256(key.encode()).hexdigest()
    lock = prefix + ":lock"
    deadline = monotonic() + 12
    while True:
        token = cache.get(prefix)
        if token and token != invalid:
            return token
        if cache.add(lock, True, timeout=20):
            break
        if monotonic() >= deadline:
            raise NetgsmError("Netgsm oturumu yenilenemedi.")
        sleep(0.1)
    try:
        token = cache.get(prefix)
        if token and token != invalid:
            return token
        refresh = prefix + ":refresh"
        data = _post(f"{_API}/auth/v3/token/refresh", {"refresh_token": cache.get(refresh, key)}, 200)
        token, next_key, ttl = data.get("access_token"), data.get("refresh_token"), data.get("expires_in")
        if (not isinstance(token, str) or not token or not isinstance(next_key, str)
                or not next_key or type(ttl) is not int or ttl <= 0):
            raise NetgsmError("Netgsm oturum yanıtı eksik.")
        if next_key != key:
            cache.set(refresh, next_key, timeout=None)
        else:
            cache.delete(refresh)
        cache.set(prefix, token, timeout=max(1, ttl - 60))
        return token
    finally:
        cache.delete(lock)


def _sms_request(path, payload, headers=None):
    token = _access_token()
    for attempt in range(2):
        try:
            return _post(f"{_API}/sms/v3/{path}", payload, 202,
                         {**(headers or {}), "Authorization": f"Bearer {token}"})
        except NetgsmError as exc:
            # Yalnız kesin kimlik reddinde tekrarla. Zaman aşımında ikinci SMS gidebilir.
            if attempt or exc.status != 401:
                raise
            token = _access_token(invalid=token)


def _mobile(phone):
    value = re.sub(r"[\s()-]", "", phone) if isinstance(phone, str) else ""
    match = re.fullmatch(r"(?:\+90|0090|90|0)?(5[0-9]{9})", value)
    if not match:
        raise ValueError("Geçerli bir Türkiye cep telefonu girin.")
    return "+90" + match[1]


def _text(value):
    if not isinstance(value, str) or not value.strip():
        raise ValueError("Mesaj alanı boş olamaz.")
    return value


def _identifier(value):
    if not isinstance(value, str) or not re.fullmatch(r"[A-Za-z0-9._-]{1,128}", value):
        raise NetgsmError("Netgsm gönderim kimliği alınamadı.")
    return value


def send_otp(*, phone, message):
    """CONTRACT_SMS_BACKEND ile uyumlu tek kullanımlık kod gönderimi."""
    payload = {"sender": settings.NETGSM_SMS_SENDER, "recipient": _mobile(phone), "text": _text(message)}
    headers = {"x-client": "enterprise"} if settings.NETGSM_OTP_ENTERPRISE else {}
    return _identifier(_sms_request("send/otp", payload, headers).get("jobId"))


def send_sms(*, phone, message, iys_filter="NONE"):
    return send_bulk_sms(messages=[(phone, message)], iys_filter=iys_filter).job_id


def send_bulk_sms(*, messages, iys_filter):
    """(Telefon, metin) çiftlerini tek görevde gönderir. Kısmi retleri sonuçta bildirir."""
    if iys_filter not in ("NONE", "BRAND", "RETAILER", "BRAND_AND_RETAILER"):
        raise ValueError("Geçersiz İYS filtresi.")
    items, seen = [], set()
    for phone, message in messages:
        recipient = _mobile(phone)
        if recipient in seen:
            raise ValueError("Toplu SMS listesinde tekrarlanan numara var.")
        seen.add(recipient)
        items.append({"recipient": recipient, "text": _text(message)})
    if not 1 <= len(items) <= 1_000_000:
        raise ValueError("Toplu SMS için 1 ile 1.000.000 arasında alıcı gerekir.")
    data = _sms_request("send", {
        "sender": settings.NETGSM_SMS_SENDER, "messages": items,
        "encoding": "TURKISH", "iysFilter": iys_filter,
    })
    accepted, rejected = data.get("accepted"), data.get("rejected")
    if (type(accepted) is not int or type(rejected) is not int or accepted < 1
            or rejected < 0 or accepted + rejected != len(items)
            or data.get("status") not in ("QUEUED", "SCHEDULED")):
        raise NetgsmError("Netgsm gönderim sonucu doğrulanamadı.")
    failures = data.get("rejectedItems")
    truncated = data.get("rejectedItemsTruncated")
    if (not isinstance(failures, list) or type(truncated) is not bool
            or len(failures) > rejected or truncated != (len(failures) < rejected)
            or any(not isinstance(row, dict) or type(row.get("index")) is not int
                   or not 0 <= row["index"] < len(items) or not isinstance(row.get("reason"), str)
                   for row in failures)):
        raise NetgsmError("Netgsm ret bilgisi doğrulanamadı.")
    return SmsResult(_identifier(data.get("jobId")), accepted, rejected,
                     tuple((row["index"], row["reason"]) for row in failures), truncated)


def _whatsapp(kind, phone, payload):
    user, password = settings.NETGSM_WHATSAPP_USER, settings.NETGSM_WHATSAPP_PASSWORD
    if not user or not password:
        raise NetgsmError("Netgsm WhatsApp yapılandırması eksik.")
    auth = base64.b64encode(f"{user}:{password}".encode()).decode("ascii")
    payload["to"] = _mobile(phone)[1:]
    if settings.NETGSM_WHATSAPP_FROM:
        payload["from"] = settings.NETGSM_WHATSAPP_FROM
    result = _post(f"{_WHATSAPP}/{kind}", payload, 200, {"Authorization": f"Basic {auth}"})
    if result.get("status") is not True or not isinstance(result.get("data"), dict):
        raise NetgsmError("Netgsm WhatsApp isteğini kabul etmedi.")
    return _identifier(result["data"].get("id"))


def send_whatsapp(*, phone, message):
    """Son 24 saatte işletmeye yazan alıcıya serbest metin gönderir."""
    return _whatsapp("text", phone, {"message": _text(message)})


def send_whatsapp_template(*, phone, template, language="tr", parameters=()):
    """Onaylı şablonun gövdesi için sıralı veya adlandırılmış metin değişkenleri."""
    payload = {"template": _text(template), "language": _text(language)}
    if isinstance(parameters, dict):
        fields = [{"type": "text", "parameter_name": _text(k), "text": _text(v)}
                  for k, v in parameters.items()]
    elif isinstance(parameters, (tuple, list)):
        fields = [{"type": "text", "text": _text(v)} for v in parameters]
    else:
        raise ValueError("Şablon değişkenlerini liste veya sözlük olarak verin.")
    if fields:
        payload["components"] = [{"type": "body", "parameters": fields}]
    return _whatsapp("template", phone, payload)
