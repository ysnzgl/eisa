"""Yayımlanan kaynaklar yerinde değiştirilmez; yeni metin yeni sürüm alır.

Mevcut kayıtların sürümü migration ile değiştirilmez. Tüm yeni kayıt yolları
services.sozlesme_olustur üzerinden bu sürümü seçer.
"""
from datetime import date

V2_VERSION = "2026-12-13-v2"
V21_VERSION = "2026-12-13-v2.1"
CURRENT_VERSION = V21_VERSION
SMS_VERSIONS = {V2_VERSION, V21_VERSION, "LEGACY-SMS"}
VERSION_DATE = date(2026, 12, 13)
DOCUMENT_VERSIONS = {"2026-EK1", "LEGACY-ISLAK", *SMS_VERSIONS}
FORM_FIELDS = (
    "ilk_fatura_odeme_tarihi",
    "eczane_unvani", "eczane_adresi", "eczaci_adi", "eczaci_sms_telefon",
    "odeme_iban", "odeme_banka", "depozito", "teslim_eden",
    "teslim_eden_gorev", "teslim_eden_telefon", "teslim_saati",
)

# Ek-1 Bölüm B'nin değişmeyen fiyat matrisi. Yüzde yuvarlamasıyla yeniden hesaplanmaz.
DEVICE_PRICES = {"15.6": {1: 39500, 2: 41000, 4: 44000},
                 "18.5": {1: 44500, 2: 47000, 4: 50000},
                 "21.5": {1: 47500, 2: 50500, 4: 54000}}


def device_prices(label):
    import re
    match = re.search(r"(?<!\d)(15[.,]6|18[.,]5|21[.,]5)(?!\d)", label or "")
    return DEVICE_PRICES.get(match.group(1).replace(",", ".")) if match else None


def prepare_contract_data(data):
    from apps.sirket.models import BankaHesabi

    pharmacy = data["eczane"]
    data.update(sozlesme_surumu=CURRENT_VERSION, metin_tarihi=VERSION_DATE,
                sponsorluk_tarifeleri_snapshot=[], imza_tipi="DIJITAL")
    data["gercek_imza_tarihi"] = data["baslangic_tarihi"]
    defaults = {"eczane_unvani": pharmacy.ad, "eczane_adresi": pharmacy.adres,
                "eczaci_adi": pharmacy.sahip_adi}
    bank = BankaHesabi.objects.filter(aktif=True).order_by("-varsayilan", "sira", "id").first()
    if bank:
        defaults.update(odeme_iban=bank.iban, odeme_banka=bank.banka_adi)
    for field, value in defaults.items():
        if not data.get(field):
            data[field] = value
    return data


def save_document_snapshots(contract):
    """Taslak düzenlemede yenilenir, SMS ile onaylanan kopyalara dokunulmaz."""
    import hashlib
    from .contract_docx import generate_contract_docx

    wet_revision = contract.sozlesme_surumu in ("2026-EK1", "LEGACY-ISLAK") and bool(contract.ek1_docx_snapshot)
    if wet_revision and contract.islak_imza_url:
        return
    if (contract.sozlesme_surumu not in SMS_VERSIONS and not wet_revision) or contract.eczaci_onay_tarihi:
        return
    from apps.belgeler.services import snapshot
    if not snapshot(contract):
        contract.ek1_docx_snapshot, ek1_missing = generate_contract_docx(contract, "EK1", fresh=True)
        contract.ek2_docx_snapshot, ek2_missing = generate_contract_docx(contract, "EK2", fresh=True)
        contract.belge_eksikleri = {"EK1": ek1_missing, "EK2": ek2_missing}
    contract.belge_hash = hashlib.sha256(contract.ek1_docx_snapshot).hexdigest()
    contract.save(update_fields=["ek1_docx_snapshot", "ek2_docx_snapshot", "belge_hash", "belge_eksikleri"])
