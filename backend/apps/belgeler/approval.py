"""Commercial document acceptance, bound to the rendered version and counterparty."""
import hashlib
import json
import re
import secrets

from django.contrib.auth.hashers import check_password, make_password
from django.core.cache import cache
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.abonelik import contract_approval


def require(condition, message):
    if not condition:
        raise ValidationError({"detail": message})


def commercial_approval(request, params, rendered, *, send=False):
    method = params.get("method")
    require(method in ("DIJITAL", "ISLAK"), "Onay yöntemi seçin.")
    actor = request.user.pk
    content = json.dumps([params.get("family"), params.get("id"), params.get("version"), rendered],
                         sort_keys=True, ensure_ascii=False).encode()
    digest = hashlib.sha256(content).hexdigest()
    proof = {"method": method, "by": actor, "at": timezone.now().isoformat(), "content_sha256": digest}
    if method == "ISLAK":
        upload = request.FILES.get("signed")
        require(not send and upload and upload.size <= 10_000_000 and upload.name.lower().endswith(".pdf"),
                "En fazla 10 MB imzalı PDF yükleyin.")
        blob = upload.read()
        require(blob.startswith(b"%PDF-"), "PDF dosyası geçersiz.")
        proof["file_sha256"] = hashlib.sha256(blob).hexdigest()
        return proof, blob

    require(not request.FILES, "SMS onayında dosya yüklenmez.")
    phone = contract_approval.normalize_mobile(str(params.get("phone", "")))
    recipient = hashlib.sha256(phone.encode()).hexdigest()
    key = f"belge-otp:{actor}:{recipient}"
    if send:
        require(cache.add(f"belge-send:{recipient}", 1, 60), "Yeni kod için 60 saniye bekleyin.")
        for bucket in (f"actor:{actor}", f"phone:{recipient}"):
            limit = "belge-limit:" + bucket
            cache.add(limit, 0, 3600)
            require(cache.incr(limit) <= 5, "Saatlik SMS sınırına ulaşıldı.")
        code = f"{secrets.randbelow(1000000):06d}"
        # Netgsm OTP sınırı 155 karakter. € sağlayıcıda dört karaktere genişler.
        title = " ".join(rendered["title"].split()).replace("€", "EUR")[:32]
        provider = contract_approval.send_contract_sms(phone=phone, message=(
            f"e-isa {title} ({digest[:10]}) onay kodunuz: {code}. "
            "Belgeyi okuyup kabul ediyorsaniz kodu e-isa yetkilisine iletin. 5 dk gecerlidir."))
        cache.set(key, (digest, make_password(code), provider), 300)
        return {"reference": digest[:10]}, None

    challenge = cache.get(key)
    require(challenge and challenge[0] == digest, "Belge değişti veya kodun süresi doldu. Yeni kod isteyin.")
    attempts = "belge-attempts:" + challenge[1]
    cache.add(attempts, 0, 300)
    require(cache.incr(attempts) <= 5, "Deneme sınırı aşıldı.")
    code = str(params.get("code", ""))
    require(re.fullmatch(r"[0-9]{6}", code) and check_password(code, challenge[1]), "Onay kodu hatalı.")
    require(cache.add("belge-used:" + challenge[1], 1, 300), "Kod kullanılmış.")
    cache.delete(key)
    proof.update(phone=phone, provider=challenge[2])
    return proof, None
