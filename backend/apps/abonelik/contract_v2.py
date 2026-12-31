"""Kullanıcının v2 şablonunda yalnız değişken alanları doldurur."""
from decimal import Decimal

from .contract_docx import (
    NS, W, ContractTemplateError, _cells, _device_rows, _fmt_date, _fmt_money,
    _plan_label, _replace_data_rows, _set_cell,
)


def _text(node):
    return "".join(t.text or "" for t in node.findall(".//w:t", NS))


def _replace(node, value):
    # OOXML w:t içindeki \n Word'de satır sonu değildir. Kaynak paragrafları koru.
    import xml.etree.ElementTree as ET
    lines = str(value).split("\n")
    paragraphs = node.findall("./w:p", NS)
    if len(lines) > 1 and paragraphs:
        for index, paragraph in enumerate(paragraphs):
            text = lines[index] if index < len(lines) else ""
            if index == len(paragraphs) - 1:
                text = "\n".join(lines[index:])
            _replace(paragraph, text)
        return
    _set_cell(node, value)
    if len(lines) > 1:
        first = node.find(".//w:t", NS)
        run = next(r for r in node.findall(".//w:r", NS) if first in list(r))
        first.text = lines[0]
        position = list(run).index(first) + 1
        for line in lines[1:]:
            run.insert(position, ET.Element(f"{{{W}}}br"))
            text = ET.Element(f"{{{W}}}t"); text.text = line
            run.insert(position + 1, text)
            position += 2


def missing_fields(contract, kind):
    missing = []
    for value, label in (
        (contract.eczane_unvani, "Eczane unvanı"),
        (contract.eczane_adresi, "Eczane tam adresi"),
        (contract.eczaci_adi, "Eczacı adı soyadı"),
        (contract.eczaci_sms_telefon, "Eczacının SMS telefonu"),
    ):
        if not value and (label != "Eczacının SMS telefonu" or contract.imza_tipi == "DIJITAL"):
            missing.append(label)
    devices = _device_rows(contract)
    if not devices:
        missing.append("Cihaz ödeme/tahsis planı")
    if any("[CİHAZ MODELİ" in row[0] for row in devices):
        missing.append("Cihaz model bilgisi")
    if any("[SERİ NO" in row[1] for row in devices):
        missing.append("Cihaz seri numaraları")
    if kind == "EK1":
        if not contract.odeme_iban:
            missing.append("Ödeme hesabı / IBAN")
        physical = [d for p in contract.cihaz_planlari.exclude(durum="IPTAL") for d in p.cihazlar.all()]
        if not physical or len(physical) != len(devices) or any(d.garanti_ay is None for d in physical):
            missing.append("Garanti süresi")
    else:
        for field, label in (("teslim_eden", "Teslim eden personel"),
                             ("teslim_eden_gorev", "Teslim eden görevi"),
                             ("teslim_eden_telefon", "Teslim eden telefonu")):
            if not getattr(contract, field):
                missing.append(label)
    return missing


def party_values(c, profile):
    from rest_framework.exceptions import ValidationError
    from .contract_approval import normalize_mobile

    pharmacy = c.eczane
    try:
        mobile = normalize_mobile(c.eczaci_sms_telefon or pharmacy.telefon)
    except ValidationError:
        mobile = "—"
    return {
        **{"sirket." + field: getattr(profile, field, "") for field in
           ("ticari_unvan", "adres", "vergi_dairesi", "vergi_numarasi")},
        "eczane.adi": c.eczane_unvani or pharmacy.ad,
        "eczane.eczaci": c.eczaci_adi or pharmacy.sahip_adi,
        "eczane.adres": c.eczane_adresi or pharmacy.adres,
        "eczane.vergi_no": pharmacy.vergi_no,
        "eczane.vergi_dairesi": getattr(pharmacy.vergi_dairesi, "ad", ""),
        "eczane.cep_telefonu": mobile,
        "eczane.eposta": pharmacy.eposta or "—",
        "eczane.kep_adresi": pharmacy.kep_adresi or "—",
    }


def device_price_rows(matrix):
    """Ek-1 ve Belge Merkezi aynı dört sütunlu fiyat tablosunu kullanır."""
    from .contract_versions import DEVICE_TERMS, default_matrix

    matrix = matrix or default_matrix()
    sizes = sorted(matrix)
    terms = [n for n in DEVICE_TERMS if any(str(n) in row for row in matrix.values())]

    def price(size, term):
        value = matrix[size].get(str(term))
        if value is None:
            return "—"
        total = Decimal(str(value))
        if term == 1:
            return _fmt_money(total)
        regular = (total / term).quantize(Decimal("0.01"))
        last = total - regular * (term - 1)
        parts = (f"{term} × {_fmt_money(regular)}" if last == regular
                 else f"{term - 1} × {_fmt_money(regular)} + {_fmt_money(last)}")
        return f"{_fmt_money(total)} ({parts})"

    if terms == [1, 2, 4]:
        return (["Model", "Peşin", "2 ay vadeli", "4 ay vadeli"],
                [[size + "″ FHD kiosk", *(price(size, n) for n in terms)] for size in sizes])
    return (["Ödeme şekli", *(size + "″ FHD kiosk" for size in sizes)],
            [["Peşin" if n == 1 else f"{n} taksit", *(price(size, n) for size in sizes)] for n in terms])


def fill_ek1(root, contract):
    from .services import cihaz_donem_tarihi
    from .contract_versions import CURRENT_VERSION, V21_VERSION

    tables = root.findall("./w:body/w:tbl", NS)
    if len(tables) != 9:
        raise ContractTemplateError("Ek-1 v2 şablonu beklenen 9 tabloyu içermiyor.")
    devices = _device_rows(contract)
    plans = list(contract.cihaz_planlari.exclude(durum="IPTAL").order_by("id"))

    def cell(table, row, value):
        _replace(_cells(tables[table].findall("./w:tr", NS)[row])[1], value)

    cell(0, 0, f"{contract.eczane_unvani} / {contract.eczaci_adi}")
    cell(0, 1, f"{contract.eczane_unvani} – {contract.eczane_adresi}")
    cell(0, 2, "; ".join(dict.fromkeys(d[0] for d in devices)))
    cell(0, 3, f"{len(devices)} adet / " + ", ".join(d[1] for d in devices))
    cell(0, 4, f"{_fmt_date(contract.olusturulma_tarihi)} / {_fmt_date(contract.baslangic_tarihi)}")
    if contract.sozlesme_surumu == CURRENT_VERSION:
        headers, rows = device_price_rows(contract.cihaz_fiyatlari_snapshot)
        template_rows = tables[1].findall("./w:tr", NS)
        if headers[0] == "Ödeme şekli":
            for target, value in zip(_cells(template_rows[0]), headers):
                _replace(target, value)
            _replace_data_rows(tables[1], rows)
        else:
            for row, values in zip(template_rows[1:], rows):
                for target, value in zip(_cells(row)[1:], values[1:]):
                    _replace(target, value)
    cell(2, 0, f"{_fmt_money(contract.aylik_kullanim_bedeli)} + KDV")
    cell(3, 1, f"☐ Yok     ☒ Var: {contract.oteleme_ay} ay" if contract.oteleme_ay else "☒ Yok     ☐ Var: — ay")
    cell(3, 3, "Kullanım bedeli başlangıcı: " + _fmt_date(contract.kullanim_bedeli_baslangic))
    deferred = [p for p in plans if p.oteleme_ay or (p.ilk_taksit_tarihi and p.ilk_taksit_tarihi > contract.baslangic_tarihi)]
    cell(3, 4, "Yalnızca aylık Kullanım Bedeli. Cihaz taksitleri: " + (
        "☐ ödenir (Bölüm B)   ☒ ötelenir: " + "; ".join(f"{p.cihaz_bilgisi}: {_fmt_date(cihaz_donem_tarihi(p, 0))}" for p in deferred)
        if deferred else "☒ ödenir (Bölüm B)   ☐ ötelenir: —"))
    # Kararlaştırılmamış bir öteleme bedeli uydurulmaz; kaynak alanı korunur.
    cell(4, 5, f"{contract.odeme_iban} / {contract.odeme_banka}")
    if contract.sozlesme_surumu in (V21_VERSION, CURRENT_VERSION):
        payment = _cells(tables[4].findall("./w:tr", NS)[2])[1]
        terms = "Faturalar her ayın 15’inde kesilir; son ödeme tarihi aynı ayın 25’idir (10 takvim günü). Ötelemesiz abonelikte sözleşmenin başladığı ay ücretsizdir; ilk fatura sonraki ayın 15’inde kesilir. Ötelemede katılım ayı birinci ay sayılır; ayrıca ücretsiz ay eklenmez."
        if not contract.is_demo:
            from .services import ilk_kullanim_vadesi
            terms += (f" İlk fatura tarihi {_fmt_date(contract.ilk_fatura_tarihi)}."
                      f" İlk planlanan son ödeme tarihi {_fmt_date(ilk_kullanim_vadesi(contract))}.")
        _replace(payment, terms)
    cell(7, 14, _fmt_money(contract.depozito) if contract.depozito else "Yok")
    physical = [d for p in plans for d in p.cihazlar.all()]
    if physical and len(physical) == len(devices) and all(d.garanti_ay is not None for d in physical):
        durations = {d.garanti_ay for d in physical}
        cell(7, 9, f"Cihaz tesliminden itibaren {next(iter(durations))} ay" if len(durations) == 1
             else "; ".join(f"{d.seri_no}: {d.garanti_ay} ay" for d in physical))
    sign = _cells(tables[8].findall("./w:tr", NS)[1])[0]
    _replace(sign, f"Ad Soyad / Unvan: {contract.eczaci_adi} / {contract.eczane_unvani}\n"
                  f"Onay yöntemi: {contract.get_imza_tipi_display()}\nTarih: Onay bekleniyor")

    from apps.sirket.models import SirketProfili
    values = party_values(contract, SirketProfili.objects.first())
    for paragraph in root.findall("./w:body/w:p", NS):
        for field in paragraph.findall(".//w:t", NS):
            if field.text and field.text.startswith("{{") and field.text.endswith("}}"):
                field.text = values[field.text[2:-2]] or "—"
        text = _text(paragraph)
        if text.startswith("Seçilen model:"):
            selections = []
            for plan in plans:
                selected = _plan_label(plan)
                if plan.tip == "TAHSIS":
                    selected += f" (bedel: {_fmt_money(plan.tahsis_bedeli)})"
                selections.append(f"{plan.cihaz_bilgisi}: {selected}")
            _replace(paragraph, "Seçilen model: " + "; ".join(selections))
        elif "Taksit takvimi bu bölüme eklenir:" in text:
            schedules = [f"{p.cihaz_bilgisi}: " + ", ".join(_fmt_date(cihaz_donem_tarihi(p, i)) for i in range(p.taksit_sayisi))
                         for p in plans if p.tip == "SATILIK"]
            _replace(paragraph, text.split("Taksit takvimi bu bölüme eklenir:")[0] +
                     "Taksit takvimi bu bölüme eklenir: " + ("; ".join(schedules) or "Tahsis; satış taksiti yok."))
        elif "2 nüsha olarak düzenlenmiş ve imza altına alınmıştır" in text:
            _replace(paragraph, text.replace("2 nüsha olarak düzenlenmiş ve imza altına alınmıştır", ""))


def approval_status(contract):
    if contract.eczaci_onay_tarihi:
        return f"SMS onayı / {contract.onay_kayit_no}"
    method = contract.get_imza_tipi_display()
    return f"{method} / belge yüklendi" if contract.islak_imza_url else f"{method} bekleniyor"


def fill_ek2(root, contract):
    tables = root.findall("./w:body/w:tbl", NS)
    if len(tables) != 7:
        raise ContractTemplateError("Ek-2 v2 şablonu beklenen 7 tabloyu içermiyor.")
    devices = _device_rows(contract)
    metadata = tables[0].findall("./w:tr", NS)
    values = [f"EK2-{contract.baslangic_tarihi.year}-{contract.pk:06d}",
              f"{_fmt_date(contract.eczaci_onay_tarihi)} / {contract.onay_kayit_no}" if contract.eczaci_onay_tarihi else approval_status(contract),
              _fmt_date(contract.baslangic_tarihi), "; ".join(dict.fromkeys(d[2] for d in devices))]
    _replace(_cells(metadata[2])[0], "Teslim tarihi")
    tables[0].remove(metadata.pop(3))
    for row, value in zip(metadata, values):
        _replace(_cells(row)[1], value)
    parties = _cells(tables[1].findall("./w:tr", NS)[1])
    _replace(parties[0], f"Yetkili / teknik personel: {contract.teslim_eden}\nGörevi: {contract.teslim_eden_gorev}\nTelefon: {contract.teslim_eden_telefon}")
    _replace(parties[1], f"Eczane unvanı: {contract.eczane_unvani}\nAdı soyadı (Eczacı / yetkili): {contract.eczaci_adi}\nTelefon: {contract.eczaci_sms_telefon}")
    _replace_data_rows(tables[2], [[str(i), d[0], "1", d[1], "☐ Yeni, hasarsız"] for i, d in enumerate(devices, 1)]
                       or [["1", "[MODEL GİRİLMELİ]", "", "[SERİ NO GİRİLMELİ]", "☐ Yeni, hasarsız"]])
    for paragraph in root.findall("./w:body/w:p", NS):
        text = _text(paragraph)
        value = None
        if "Ödeme Başlangıç Tarihi:" in text and "#" in text:
            value = _fmt_date(contract.kullanim_bedeli_baslangic)
        elif text.startswith("Aktivasyon Tarihi:"):
            value = _fmt_date(contract.baslangic_tarihi)
        if value:
            for node in paragraph.findall(".//w:t", NS):
                node.text = (node.text or "").replace("#", value)
    signatures = _cells(tables[6].findall("./w:tr", NS)[1])
    for cell, name in zip(signatures, (contract.teslim_eden, contract.eczaci_adi)):
        # Kaynaktaki boş imza paragraflarını koru; ad/tarih dışında alan değiştirme.
        for paragraph in cell.findall("./w:p", NS):
            text = _text(paragraph)
            if "#" in text:
                _replace(paragraph, text.replace("#", name if "Ad Soyad" in text else _fmt_date(contract.baslangic_tarihi)))
            elif not text.strip():
                import xml.etree.ElementTree as ET
                properties = paragraph.find("./w:pPr", NS)
                if properties is None:
                    properties = ET.SubElement(paragraph, f"{{{W}}}pPr")
                spacing = properties.find("./w:spacing", NS)
                if spacing is None:
                    spacing = ET.SubElement(properties, f"{{{W}}}spacing")
                spacing.set(f"{{{W}}}line", "900")
                spacing.set(f"{{{W}}}lineRule", "exact")
