"""Eczane durum raporunu Belge Merkezi'nin A4 şablonuyla üretir."""

from html import escape
from itertools import zip_longest
from zoneinfo import ZoneInfo

from apps.belgeler.render import pdf


def _date(value):
    if not value:
        return "Etkileşim yok"
    return value.astimezone(ZoneInfo("Europe/Istanbul")).strftime("%d.%m.%Y %H:%M")


def _percent(count, total):
    return f"%{(200 * count + total) // (2 * total) if total else 0}"


def _table(headers, rows):
    def row(values, tag):
        cells = "".join(f"<{tag}>{escape(str(v))}</{tag}>" for v in values)
        return f"<tr>{cells}</tr>"

    return "<table>" + row(headers, "th") + "".join(row(r, "td") for r in rows) + "</table>"


def _ranking(columns):
    def entries(items, key):
        return [f"{i}. {item[key]} · {item['sayi']}" for i, item in enumerate(items, 1)] or ["Veri yok"]

    return _table(
        [title for title, _, _ in columns],
        zip_longest(*(entries(items, key) for _, items, key in columns), fillvalue=""),
    )


def _pharmacy(data):
    pharmacy = data["eczane"]
    sessions = data["oturum"]
    sales = data["satis"]
    em = data["em_stats"]
    location = " / ".join(filter(None, [pharmacy["ilce"], pharmacy["il"]]))
    details = [location, pharmacy["eczane_kodu"], pharmacy["sahip_adi"], pharmacy["telefon"]]
    heading = f"<h2>{escape(pharmacy['ad'])}</h2><p>{escape(' · '.join(filter(None, details)))}</p>"
    interactions = [
        ("İlk Etkileşim Tarihi", _date(sessions["ilk_etkilesim_tarihi"])),
        ("Son Etkileşim Tarihi", _date(sessions["son_etkilesim_tarihi"])),
        ("Satış yapılan", sessions["satis_yapilan"]),
        ("Satış yapılmayan", sessions["satis_yapilmayan"]),
        ("Bekleyen / inceleniyor", sessions["bekleyen"]),
        ("Toplam etkileşim", sessions["toplam"]),
        ("Danışma tamamlanan", sessions["danisma_tamamlanan"]),
        ("Günlük ortalama", str(sessions["gunluk_ort"]).replace(".", ",")),
        ("Satışa dönüşüm oranı", _percent(sales["toplam"], sessions["toplam"])),
    ]
    ingredients = [
        ("Önerilenden satılan", em["onerilen_satilan"]),
        ("Eczacı eklediği satış", em["eczaci_eklenen_satilan"]),
        ("Toplam satılan EM", em["toplam_satilan"]),
        ("Toplam önerilen EM", em["onerilen"]),
        ("Günlük ort. satılan EM", str(sales["gunluk_ort"]).replace(".", ",")),
    ]
    if em["onerilen"]:
        ingredients.append(("Öneriden satış oranı", _percent(em["onerilen_satilan"], em["onerilen"])))
    summary = _table(
        ("Etkileşim özeti", "Değer", "Etken madde (EM)", "Değer"),
        (left + right for left, right in zip_longest(interactions, ingredients, fillvalue=("", ""))),
    )
    popular = _ranking([
        ("Popüler kategoriler", data["kategoriler"], "ad"),
        ("En çok önerilen EM", data["en_cok_onerilen_em"], "ad"),
        ("En çok satılan EM", data["etken_maddeler"], "ad"),
    ])
    times = _ranking([
        ("Satışa göre günler", data["en_cok_satis_tarihler"], "tarih"),
        ("Satışa göre saatler", data["en_cok_satis_saatler"], "saat"),
        ("Etkileşime göre saatler", data["en_cok_etkilesim_saatler"], "saat"),
    ])
    return heading + summary + popular + times


def report_pdf(report):
    start, end = report["baslangic_tarihi"], report["bitis_tarihi"]
    period = f"{start or '…'} – {end or '…'}" if start or end else "Tüm zamanlar"
    parts = []
    totals = report["genel_ozet"]
    if totals:
        parts.append(f"<h1>Genel özet — {totals['toplam_eczane']} eczane</h1>" + _table(
            ("Gösterge", "Toplam"),
            [
                ("Etkileşim", totals["toplam_oturum"]),
                ("Satış yapılan", totals["toplam_satis_yapilan"]),
                ("Satış yapılmayan", totals["toplam_satis_yapilmayan"]),
                ("Bekleyen", totals["toplam_bekleyen"]),
                ("Önerilen etken madde", totals["toplam_onerilen_em"]),
                ("Satılan etken madde", totals["toplam_satilan_em"]),
                ("Önerilenden satılan", totals["toplam_onerilen_satilan"]),
                ("Eczacı eklediği", totals["toplam_eczaci_eklenen"]),
            ],
        ))
    parts.extend(_pharmacy(item) for item in report["eczaneler"])
    return pdf({
        "header": "Eczane Durum Raporu",
        "footer": f"Oluşturulma tarihi: {report['rapor_tarihi']}",
        "parts": parts,
    }, ref=period, title="Eczane Durum Raporu")
