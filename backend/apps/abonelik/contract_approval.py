"""Sözleşme sürümüne ve görüntülenen belgeye bağlı, tek kullanımlık SMS onayı."""
import datetime as dt
import hashlib
import html
import re
import secrets
import uuid

from django.conf import settings
from django.contrib.auth.hashers import check_password, make_password
from django.db import transaction
from django.utils import timezone
from django.utils.module_loading import import_string
from rest_framework.exceptions import ValidationError

from .contract_versions import SMS_VERSIONS
from .models import Sozlesme, SozlesmeSMSDogrulama


def normalize_mobile(value):
    value = re.sub(r"[\s()+-]", "", value or "")
    if value.startswith("00"):
        value = value[2:]
    if value.startswith("0"):
        value = "9" + value
    if re.fullmatch(r"5\d{9}", value):
        value = "90" + value
    if not re.fullmatch(r"905\d{9}", value):
        raise ValidationError({"eczaci_sms_telefon": "Eczacının geçerli cep telefonu numarasını girin (05xx xxx xx xx)."})
    return "+" + value


def delivery_hash(record):
    return hashlib.sha256(f"EK2:{record.pk}:".encode() + bytes(record.pdf)).hexdigest()


def _eligible(contract, user, data):
    if user.rol != "pharmacist" or contract.eczane_id != user.eczane_id:
        raise ValidationError({"detail": "Bu sözleşmeyi onaylama yetkiniz yok."})
    if data.get("belge_turu") == "EK2":
        from apps.belgeler.delivery import latest
        from apps.belgeler.revisions import eligible
        record = latest(contract)
        if (not eligible(contract) or contract.ek2_imza_tipi != "DIJITAL" or not record
                or record.eksikler or contract.ek2_islak_imza_url or contract.ek2_onay_kaniti):
            raise ValidationError({"detail": "Tutanak SMS onayına uygun değil."})
        if data.get("teslim_okundu") is not True or data.get("belge_hash") != delivery_hash(record):
            raise ValidationError({"detail": "Güncel teslim tutanağını okuyup işaretleyin."})
        return record
    if contract.imza_tipi != "DIJITAL" or contract.islak_imza_url or contract.sozlesme_surumu not in SMS_VERSIONS:
        raise ValidationError({"detail": "Bu sözleşme SMS onayı sürümüne ait değil."})
    if contract.durum != "AKTIF" or contract.suresi_doldu:
        raise ValidationError({"detail": "İptal edilmiş veya süresi dolmuş sözleşme onaylanamaz."})
    if data.get("onemli_hukumler_okundu") is not True:
        raise ValidationError({"detail": "Ek-1 Bölüm J'deki önemli hükümleri okuyup işaretleyin."})
    if data.get("belge_hash") != contract.belge_hash or not contract.belge_hash:
        raise ValidationError({"detail": "Sözleşme değişti. Güncel metni açıp yeniden okuyun."})


def send_contract_sms(*, phone, message):
    backend = getattr(settings, "CONTRACT_SMS_BACKEND", "")
    if not backend:
        raise ValidationError({"detail": "SMS sağlayıcısı henüz yapılandırılmadı. Yöneticiyle iletişime geçin."})
    try:
        return str(import_string(backend)(phone=phone, message=message) or "")[:128]
    except ValidationError:
        raise
    except Exception as exc:
        # Sağlayıcı cevabı/anahtar/kod loglara ve API hata mesajına yazılmaz.
        raise ValidationError({"detail": "SMS gönderilemedi. Lütfen daha sonra tekrar deneyin."}) from exc


@transaction.atomic
def request_code(pk, *, user, data):
    contract = Sozlesme.objects.select_for_update().get(pk=pk, eczane_id=user.eczane_id)
    delivery = _eligible(contract, user, data)
    if not delivery and contract.eczaci_onay_tarihi:
        raise ValidationError({"detail": "Sözleşme zaten onaylandı."})
    missing = [] if delivery else contract.belge_eksikleri.get("EK1", [])
    if missing:
        raise ValidationError({"detail": "Sözleşmedeki eksik alanlar tamamlanmalı: " + ", ".join(missing)})
    phone = normalize_mobile(contract.eczaci_sms_telefon)
    now = timezone.now()
    challenge = SozlesmeSMSDogrulama.objects.filter(sozlesme=contract).first()
    if challenge and (now - challenge.gonderildi).total_seconds() < 60:
        raise ValidationError({"detail": "Yeni kod istemeden önce 60 saniye bekleyin."})
    window = challenge.pencere_baslangic if challenge else now
    count = challenge.gonderim_sayisi if challenge else 0
    if now - window >= dt.timedelta(hours=1):
        window, count = now, 0
    if count >= 5:
        raise ValidationError({"detail": "Saatlik SMS sınırına ulaşıldı. Daha sonra tekrar deneyin."})
    code = f"{secrets.randbelow(1000000):06d}"
    subject = f"Ek-2 teslim tutanagi v{delivery.no}" if delivery else "sozlesme"
    provider_id = send_contract_sms(phone=phone, message=(
        f"e-isa {subject} #{contract.pk} ({contract.sozlesme_surumu}) onay kodunuz: {code}. "
        "5 dakika gecerlidir. Kodu kimseyle paylasmayin."))
    SozlesmeSMSDogrulama.objects.update_or_create(sozlesme=contract, defaults={
        "kullanici": user, "telefon": phone, "kod_hash": make_password(code),
        "belge_hash": data["belge_hash"], "gonderildi": now,
        "son_gecerlilik": now + dt.timedelta(minutes=5), "deneme": 0, "kullanildi": None,
        "pencere_baslangic": window, "gonderim_sayisi": count + 1,
        "saglayici_kayit_no": provider_id,
    })
    return {"telefon": phone[:5] + "*****" + phone[-2:], "gecerlilik_saniye": 300, "tekrar_gonder_saniye": 60}


def approve(pk, *, user, data, ip, user_agent):
    # Yanlış kod denemesi de commit edilmeli; hata transaction dışından yükseltilir.
    error = None
    with transaction.atomic():
        contract = Sozlesme.objects.select_for_update().get(pk=pk, eczane_id=user.eczane_id)
        delivery = _eligible(contract, user, data)
        if not delivery and contract.eczaci_onay_tarihi:
            return contract
        challenge = SozlesmeSMSDogrulama.objects.filter(sozlesme=contract).first()
        now = timezone.now()
        if (not challenge or challenge.kullanici_id != user.pk or challenge.kullanildi
                or challenge.son_gecerlilik <= now or challenge.deneme >= 5
                or challenge.telefon != normalize_mobile(contract.eczaci_sms_telefon)
                or challenge.belge_hash != data["belge_hash"]):
            error = "Kod geçersiz veya süresi dolmuş. Yeni SMS kodu isteyin."
        else:
            challenge.deneme += 1
            code = str(data.get("kod", ""))
            if not re.fullmatch(r"\d{6}", code) or not check_password(code, challenge.kod_hash):
                error = "Doğrulama kodu hatalı."
            else:
                challenge.kullanildi = now
                if delivery:
                    from apps.belgeler.delivery import record_state
                    contract.ek2_onay_kaniti = {
                        "yontem": "SMS_OTP", "kullanici_id": user.pk, "telefon": challenge.telefon,
                        "belge_sha256": challenge.belge_hash, "surum": delivery.no,
                        "ip": ip, "cihaz": user_agent[:1000], "zaman": now.isoformat(),
                        "sms_kayit_no": challenge.saglayici_kayit_no, "okundu": True,
                    }
                    challenge.save(update_fields=["deneme", "kullanildi"])
                    contract.save(update_fields=["ek2_onay_kaniti"])
                    record_state(contract, user, "Tamamlandı", delivery.no)
                    return contract
                contract.eczaci_onay_tarihi = now
                contract.onemli_hukumler_onay_tarihi = now
                contract.eczaci_onay_ip = ip
                contract.eczaci_onay_cihaz = user_agent[:1000]
                contract.eczaci_onay_surumu = contract.sozlesme_surumu
                contract.onay_kayit_no = uuid.uuid4()
                contract.onay_kaniti = {
                    "yontem": "SMS_OTP", "kullanici_id": user.pk, "telefon": challenge.telefon,
                    "belge_sha256": contract.belge_hash, "surum": contract.sozlesme_surumu,
                    "metin_tarihi": str(contract.metin_tarihi), "ip": ip,
                    "cihaz": contract.eczaci_onay_cihaz, "zaman": now.isoformat(),
                    "onemli_hukumler": True, "sms_kayit_no": challenge.saglayici_kayit_no,
                }
                from .contract_docx import docx_preview_html
                contract.onaya_sunulan_ek1_docx = bytes(contract.ek1_docx_snapshot)
                _stamp_documents(contract)
                from apps.belgeler.services import current_html
                accepted_html = current_html(contract, "EK1") or docx_preview_html(bytes(contract.ek1_docx_snapshot))
                version = contract.onay_kaniti.get("belge_surumu", contract.sozlesme_surumu)
                contract.onayli_sozlesme_metni = accepted_html + (
                    '<section class="sz-imza sz-imza--onayli"><strong>SMS ile onaylandı</strong>'
                    f'<p>Kayıt: {contract.onay_kayit_no}<br>Sürüm: {html.escape(version)}'
                    f'<br>Tarih: {timezone.localtime(now):%d.%m.%Y %H:%M:%S %z}'
                    f'<br>IP: {html.escape(ip or "")}'
                    f'<br>Cihaz: {html.escape(contract.eczaci_onay_cihaz)}</p></section>')
                contract.save(update_fields=["eczaci_onay_tarihi", "onemli_hukumler_onay_tarihi",
                    "eczaci_onay_ip", "eczaci_onay_cihaz", "eczaci_onay_surumu", "onay_kayit_no",
                    "onay_kaniti", "onayli_sozlesme_metni", "ek1_docx_snapshot", "ek2_docx_snapshot", "onaya_sunulan_ek1_docx"])
            challenge.save(update_fields=["deneme", "kullanildi"])
    if error:
        raise ValidationError({"detail": error})
    return contract


def _stamp_documents(contract):
    """Yalnız onay kayıt alanlarını doldur; dış kayıtlardan tekrar üretme."""
    import io
    from zipfile import ZipFile, ZIP_DEFLATED
    from .contract_docx import NS, _parse_document, _serialize_document, _set_cell, _cells
    from .contract_v2 import _replace

    from apps.belgeler.services import stamp
    if stamp(contract):
        return
    timestamp = timezone.localtime(contract.eczaci_onay_tarihi).strftime("%d.%m.%Y %H:%M:%S %z")
    for kind in ("EK1", "EK2"):
        field = f"{kind.lower()}_docx_snapshot"
        result = io.BytesIO()
        with ZipFile(io.BytesIO(bytes(getattr(contract, field)))) as source, ZipFile(result, "w", ZIP_DEFLATED) as target:
            xml = source.read("word/document.xml")
            root = _parse_document(xml)
            tables = root.findall("./w:body/w:tbl", NS)
            if kind == "EK1":
                cell = _cells(tables[8].findall("./w:tr", NS)[1])[0]
                _replace(cell, f"Ad Soyad / Unvan: {contract.eczaci_adi} / {contract.eczane_unvani}\n"
                          f"Elektronik onay kayıt no: {contract.onay_kayit_no}\nTarih: {timestamp}\n"
                          f"SMS doğrulandı; önemli hükümler okundu.\nSürüm: {contract.sozlesme_surumu}\n"
                          f"IP: {contract.eczaci_onay_ip or ''}\nCihaz: {contract.eczaci_onay_cihaz}")
                for paragraph in root.findall("./w:body/w:p", NS):
                    if "Yukarıdaki hükümler bana ayrıca" in "".join(n.text or "" for n in paragraph.findall(".//w:t", NS)):
                        for node in paragraph.findall(".//w:t", NS):
                            node.text = (node.text or "").replace("☐", "☒")
            else:
                _set_cell(_cells(tables[0].findall("./w:tr", NS)[1])[1], f"{timestamp} / {contract.onay_kayit_no}")
            for info in source.infolist():
                target.writestr(info, _serialize_document(root, xml) if info.filename == "word/document.xml" else source.read(info.filename))
        setattr(contract, field, result.getvalue())
    contract.onay_kaniti["arsiv_ek1_sha256"] = hashlib.sha256(contract.ek1_docx_snapshot).hexdigest()
    contract.onay_kaniti["arsiv_ek2_sha256"] = hashlib.sha256(contract.ek2_docx_snapshot).hexdigest()
