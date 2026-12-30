from decimal import Decimal
import hashlib
import io
import json
import re
from html import escape
from pathlib import Path

from django.utils import timezone
from docx import Document
from rest_framework.exceptions import ValidationError

from apps.abonelik.contract_docx import _device_rows, _fmt_date, _fmt_money, _plan_label
from apps.abonelik.contract_v2 import approval_status, missing_fields, party_values
from apps.sirket.models import BankaHesabi, SirketProfili

from .models import Dosya, SozlesmeBelgesi
from .render import merge, pdf, word

CATALOG = json.loads(Path(__file__).with_name("catalog.json").read_text("utf8"))
COMPANY = "ticari_unvan adres vergi_dairesi vergi_numarasi kep_adresi yetkili_ad_soyad telefon eposta mersis_numarasi".split()
WORD_V2 = json.loads(Path(__file__).with_name("word_v2.json").read_text("utf8"))
FIELDS = (
    ["sirket." + f for f in COMPANY]
    + """
sirket.iban sirket.banka eczane.adi eczane.eczaci eczane.adres eczane.telefon
eczane.vergi-no eczane.vergi_no eczane.vergi_dairesi eczane.eposta eczane.kep_adresi eczane.cep_telefonu eczane.kodu
eczane.il eczane.ilce eczane.banka eczane.iban
sozlesme.no sozlesme.tarih sozlesme.aktivasyon sozlesme.aylik_bedel sozlesme.oteleme
sozlesme.odeme_baslangici sozlesme.depozito sozlesme.kapsam sozlesme.onay
cihaz.model cihaz.garanti cihaz.seriler cihaz.edinim teslim.eden teslim.gorev teslim.telefon
teslim.alan teslim.tarih teslim.hasar
sponsor.unvan kampanya.adi kampanya.baslangic kampanya.bitis kampanya.tarife kampanya.brut_bedel
kampanya.net_bedel kampanya.toplam kampanya.ek_kreatif tablo.tarife tablo.cihaz_fiyatlari sozlesme.imza_yontemi
bolge.adi tablo.cihazlar tablo.taksit_plani tablo.yayin_noktalari
""".split()
)
TOKEN = re.compile(r"{{\s*([^{}<>]+?)\s*}}")


def table(headers, rows):
    return (
        "<table><tbody>"
        + "".join(
            "<tr>" + "".join("<td><p>" + escape(str(c)) + "</p></td>" for c in row) + "</tr>"
            for row in [headers, *rows]
        )
        + "</tbody></table>"
    )


def device_price_table(matrix):
    from apps.abonelik.contract_versions import default_matrix

    rows = []
    for size, prices in sorted((matrix or default_matrix()).items()):
        row = [size + '″ FHD kiosk']
        for term in (1, 2, 4):
            total = Decimal(str(prices[str(term)]))
            row.append(_fmt_money(total) + (f" ({term} × {_fmt_money(total / term)})" if term > 1 else ""))
        rows.append(row)
    return table(["Model", "Peşin", "2 ay vadeli", "4 ay vadeli"], rows)


def campaign_prices(c):
    from apps.campaigns.serializers import tarife_toplam

    pricing = c.tarife_snapshot or {}
    if not pricing and c.sponsorluk_tarifesi:
        pricing = {key: getattr(c.sponsorluk_tarifesi, key) for key in (
            "ad", "brut_bedel", "kdv_orani", "min_cihaz", "max_cihaz", "ucretlendirme",
            "tavan_cihaz", "ek_kreatif_bedeli",
        )}
    if "brut_bedel" not in pricing:
        return {}
    unit = Decimal(str(pricing["brut_bedel"]))
    factor = 1 + Decimal(str(pricing.get("kdv_orani", 20))) / 100
    count = c.kiosk_sponsorships.count()
    amount = tarife_toplam(pricing, count)
    per_device = pricing.get("ucretlendirme") == "CIHAZ_BASI"
    start = pricing.get("min_cihaz") or 1
    stop = pricing.get("max_cihaz")
    cap = pricing.get("tavan_cihaz")
    rows = []
    if per_device and stop and stop - start < 50:
        for number in range(start, stop + 1):
            total = tarife_toplam(pricing, number)
            rows.append([number, _fmt_money(total / factor), _fmt_money(total)])
    else:
        label = "Cihaz başına" if per_device else "Sabit bedel"
        rows.append([label, _fmt_money(unit / factor), _fmt_money(unit)])
        if cap:
            rows.append([f"{cap} cihazdan itibaren tavan", _fmt_money(unit * cap / factor), _fmt_money(unit * cap)])
    if cap and stop:
        rows.append([f"{stop} üzeri", "Yayın günündeki güncel liste fiyatı", ""])
    return {
        "kampanya.tarife": pricing.get("ad", ""),
        "kampanya.brut_bedel": _fmt_money(unit),
        "kampanya.net_bedel": _fmt_money(unit / factor),
        "kampanya.toplam": _fmt_money(amount) if amount is not None and (count or not per_device) else "",
        "kampanya.ek_kreatif": _fmt_money(pricing.get("ek_kreatif_bedeli", 1000)),
        "tablo.tarife": table(["Cihaz sayısı / ücret", "KDV hariç", "KDV dahil"], rows),
    }


def context(contract=None, campaign=None):
    profile = SirketProfili.objects.first()
    bank = BankaHesabi.objects.filter(aktif=True).order_by("-varsayilan", "sira", "id").first()
    values = {"sirket." + f: getattr(profile, f, "") for f in COMPANY}
    if bank:
        values.update({"sirket.iban": bank.iban, "sirket.banka": bank.banka_adi})
    if not contract:
        from apps.abonelik.services import aktif_fiyat
        price = aktif_fiyat()
        values["tablo.cihaz_fiyatlari"] = device_price_table(price and price.cihaz_fiyatlari)
        if price:
            values["sozlesme.aylik_bedel"] = _fmt_money(price.abonelik_bedeli)
    if campaign:
        c = campaign
        values.update(
            {
                "sponsor.unvan": c.advertiser_name,
                "kampanya.adi": c.name,
                "kampanya.baslangic": _fmt_date(timezone.localtime(c.start_date)),
                "kampanya.bitis": _fmt_date(timezone.localtime(c.end_date)),
                "bolge.adi": getattr(c.bolge, "ad", ""),
            }
        )
        values.update(campaign_prices(c))
        points = list(c.kiosk_sponsorships.values_list("kiosk__eczane__ad", "kiosk__ad").distinct())
        if points:
            values["tablo.yayin_noktalari"] = table(["Eczane", "Yayın noktası"], points)
    if contract:
        from apps.abonelik.services import cihaz_donem_tarihi

        c = contract
        devices = _device_rows(c)
        plans = list(c.cihaz_planlari.exclude(durum="IPTAL").order_by("id"))
        values.update(
            {
                **party_values(c, profile),
                "eczane.telefon": c.eczaci_sms_telefon or c.eczane.telefon,
                "eczane.vergi-no": c.eczane.vergi_no,
                "eczane.kodu": c.eczane.eczane_kodu,
                "eczane.il": c.eczane.il.ad,
                "eczane.ilce": c.eczane.ilce.ad,
                "eczane.banka": c.eczane.banka_adi,
                "eczane.iban": c.eczane.iban,
                "sirket.iban": c.odeme_iban,
                "sirket.banka": c.odeme_banka,
                "sozlesme.imza_yontemi": c.get_imza_tipi_display(),
                "tablo.cihaz_fiyatlari": device_price_table(c.cihaz_fiyatlari_snapshot),
                "sozlesme.no": str(c.pk),
                "sozlesme.tarih": _fmt_date(c.olusturulma_tarihi),
                "sozlesme.aktivasyon": _fmt_date(c.baslangic_tarihi),
                "sozlesme.aylik_bedel": _fmt_money(c.aylik_kullanim_bedeli),
                "sozlesme.oteleme": str(c.oteleme_ay),
                "sozlesme.odeme_baslangici": _fmt_date(c.kullanim_bedeli_baslangic),
                "sozlesme.depozito": _fmt_money(c.depozito) if c.depozito else "Yok",
                "sozlesme.kapsam": "Kullanım bedeli. Cihaz ötelemesi: "
                + ", ".join(f"{p.cihaz_bilgisi} {p.oteleme_ay} ay" for p in plans),
                "sozlesme.onay": approval_status(c),
                "cihaz.model": ", ".join(dict.fromkeys(d[0] for d in devices)),
                "cihaz.seriler": f"{len(devices)} adet / " + ", ".join(d[1] for d in devices),
                "cihaz.edinim": ", ".join(dict.fromkeys(d[2] for d in devices)),
                "teslim.alan": c.eczaci_adi,
                "teslim.tarih": _fmt_date(c.baslangic_tarihi),
                "teslim.eden": c.teslim_eden,
                "teslim.gorev": c.teslim_eden_gorev,
                "teslim.telefon": c.teslim_eden_telefon,
            }
        )
        values["cihaz.garanti"] = ", ".join(
            f"{d.seri_no}: {d.garanti_ay} ay"
            for plan in plans
            for d in plan.cihazlar.all()
            if d.garanti_ay is not None
        )
        if devices:
            values["tablo.cihazlar"] = table(
                ["Sıra", "Model", "Adet", "Seri no", "Durum"],
                [[i, d[0], 1, d[1], "☐ Yeni, hasarsız"] for i, d in enumerate(devices, 1)],
            )
        values["_conditions"] = {
            ("tahsis" if p.tip != "SATILIK" else "vadeli" if p.taksit_sayisi > 1 else "pesin") for p in plans
        }
        if c.oteleme_ay:
            values["_conditions"].add("oteleme")
        if plans:
            values["tablo.taksit_plani"] = table(
                ["Cihaz", "Adet", "Edinim", "Birim bedel", "Taksit tarihleri"],
                [
                    [
                        p.cihaz_bilgisi,
                        p.adet,
                        _plan_label(p),
                        _fmt_money(p.birim_satis_bedeli or p.tahsis_bedeli or p.pesin_fiyat or 0),
                        ", ".join(_fmt_date(cihaz_donem_tarihi(p, i)) for i in range(p.taksit_sayisi))
                        if p.tip == "SATILIK"
                        else "—",
                    ]
                    for p in plans
                ],
            )
    return values


def preview_context(contract, campaign, sample):
    values = context(contract, campaign)
    if sample and not contract:
        values.update({
            "eczane.adi": "Örnek Eczanesi", "eczane.eczaci": "Örnek Eczacı",
            "eczane.adres": "Örnek Mahallesi, Örnek Sokak No. 1", "eczane.telefon": "05XX XXX XX XX",
            "eczane.vergi_no": "1234567890", "eczane.vergi-no": "1234567890",
            "eczane.vergi_dairesi": "Örnek Vergi Dairesi", "eczane.eposta": "eczane@example.com",
            "eczane.kep_adresi": "eczane@ornek.kep.tr", "eczane.cep_telefonu": "05XX XXX XX XX",
            "eczane.kodu": "ECZ-001", "eczane.il": "İstanbul", "eczane.ilce": "Kadıköy",
            "eczane.banka": "Örnek Banka", "eczane.iban": "TR00 0000 0000 0000 0000 0000 00",
            "sozlesme.imza_yontemi": "SMS onayı",
            "sozlesme.no": "ÖRNEK-001", "sozlesme.tarih": "01.01.2027",
            "sozlesme.aktivasyon": "01.01.2027", "sozlesme.aylik_bedel": values.get("sozlesme.aylik_bedel", "3.900,00 TL"),
            "sozlesme.oteleme": "0", "sozlesme.odeme_baslangici": "01.01.2027",
            "sozlesme.depozito": "Yok", "sozlesme.kapsam": "Örnek kullanım bedeli",
            "sozlesme.onay": "SMS onayı bekleniyor", "cihaz.model": "Örnek kiosk",
            "cihaz.seriler": "1 adet / ÖRNEK-001", "cihaz.edinim": "Tahsis", "cihaz.garanti": "24 ay",
            "teslim.alan": "Örnek Eczacı", "teslim.tarih": "01.01.2027",
            "teslim.hasar": "Belirtilmedi",
            "teslim.eden": "Örnek Personel", "teslim.gorev": "Teknisyen",
            "teslim.telefon": "5551112233",
            "tablo.cihazlar": table(["Cihaz", "Seri"], [["Örnek kiosk", "ÖRNEK-001"]]),
            "tablo.taksit_plani": table(["Tarih", "Tutar"], [["01.01.2027", "1.000,00 TL"]]),
        })
    return values


def fill(data, values):
    missing = []
    parts = []
    for part in data["parts"]:
        absent = set()
        if "data-condition" in part and "_conditions" in values:
            from lxml import html

            tree = html.fragment_fromstring(part, create_parent="article")
            for node in tree.xpath(".//*[@data-condition]"):
                if node.get("data-condition") not in values["_conditions"]:
                    node.drop_tree()
            part = "".join(html.tostring(n, encoding="unicode") for n in tree)

        def replace(m, absent=absent):
            key = m[1]
            value = values.get(key)
            if value is None or value == "":
                absent.add(key)
                return "[" + escape(key) + "]"
            return value if key.startswith("tablo.") else escape(str(value))

        part = re.sub(r"<p[^>]*>({{\s*tablo\.\w+\s*}})</p>", r"\1", part)
        parts.append(TOKEN.sub(replace, part))
        missing.append(sorted(absent))
    return {**data, "parts": parts}, missing


def selected(family, scope):
    qs = Dosya.objects.filter(aile=family, yayin__isnull=False).select_related("yayin")
    doc = qs.filter(kapsam=scope).first() or qs.filter(kapsam="standart").first()
    return doc.yayin if doc else None


def bind_new(contract):
    rev = selected("eczane", f"eczane:{contract.eczane_id}")
    if rev:
        SozlesmeBelgesi.objects.create(sozlesme=contract, surum=rev)


def snapshot(c):
    link = SozlesmeBelgesi.objects.select_related("surum").filter(sozlesme=c, surum__isnull=False).first()
    if not link:
        return False
    values = context(c)
    data, absent = fill(link.surum.icerik, values)
    link.icerik = data
    if "BÖLÜM J" not in data["parts"][1]:
        raise ValidationError({"detail": "Ek-1 önemli hükümler bölümü bu sözleşmede görünmüyor."})
    c.belge_eksikleri = {}
    for kind, indexes in (("EK1", [0, 1]), ("EK2", [2])):
        subset = {**data, "parts": [data["parts"][i] for i in indexes]}
        setattr(c, kind.lower() + "_docx_snapshot", word(subset, reference(c, link)))
        setattr(link, kind.lower() + "_pdf", pdf(subset, reference(c, link)))
        c.belge_eksikleri[kind] = sorted(set(missing_fields(c, kind) + sum((absent[i] for i in indexes), [])))
    link.save()
    return True


def reference(c, link):
    return f"SZ-{c.pk}   /   B{link.surum.dosya_id} • v{link.surum.no}"


def stamp(c):
    link = SozlesmeBelgesi.objects.select_related("surum").filter(sozlesme=c, surum__isnull=False).first()
    if not link:
        return False
    note = f"SMS onayı • {timezone.localtime(c.eczaci_onay_tarihi):%d.%m.%Y %H:%M:%S %z} • {c.onay_kayit_no}"
    c.onay_kaniti["belge_surumu"] = reference(c, link)
    for kind, indexes in (("ek1", [0, 1]), ("ek2", [2])):
        field = kind + "_docx_snapshot"
        doc = Document(io.BytesIO(bytes(getattr(c, field))))
        if kind == "ek1":
            for paragraph in doc.paragraphs:
                for run in paragraph.runs:
                    if "Yukarıdaki hükümler bana ayrıca" in run.text:
                        run.text = run.text.replace("☐", "☒")
            link.icerik["parts"][1] = link.icerik["parts"][1].replace(
                "☐ Yukarıdaki hükümler", "☒ Yukarıdaki hükümler"
            )
            doc.add_paragraph(note)
            link.icerik["parts"][1] += "<p>" + escape(note) + "</p>"
        else:
            for table_ in doc.tables:
                for row in table_.rows:
                    for cell in row.cells:
                        if "SMS onayı bekleniyor" in cell.text:
                            cell.text = cell.text.replace("SMS onayı bekleniyor", note)
            link.icerik["parts"][2] = link.icerik["parts"][2].replace("SMS onayı bekleniyor", escape(note))
        buf = io.BytesIO()
        doc.save(buf)
        setattr(c, field, buf.getvalue())
        c.onay_kaniti["arsiv_" + kind + "_sha256"] = hashlib.sha256(buf.getvalue()).hexdigest()
        blob = pdf({**link.icerik, "parts": [link.icerik["parts"][i] for i in indexes]}, reference(c, link))
        setattr(link, kind + "_pdf", blob)
        c.onay_kaniti[kind + "_pdf_sha256"] = hashlib.sha256(blob).hexdigest()
    link.save()
    return True


def contract_pdf(c, kind):
    from apps.abonelik.contract_docx import contract_preview_html
    from apps.abonelik.contract_template import onay_blogu_html, render_sozlesme_html
    from apps.abonelik.contract_versions import DOCUMENT_VERSIONS

    if kind not in ("EK1", "EK2", "TUM"):
        raise ValidationError({"detail": "Geçersiz belge türü."})
    if kind == "TUM":
        return merge(contract_pdf(c, "EK1"), contract_pdf(c, "EK2"))
    if kind == "EK2":
        handover = c.teslim_tutanaklari.order_by("-no").values_list("pdf", flat=True).first()
        if handover:
            return bytes(handover)
    link = SozlesmeBelgesi.objects.filter(sozlesme=c).first()
    blob = getattr(link, kind.lower() + "_pdf", None)
    if blob:
        return bytes(blob)
    if kind == "EK1" and c.onayli_sozlesme_metni:
        source = c.onayli_sozlesme_metni
    elif c.sozlesme_surumu in DOCUMENT_VERSIONS:
        source = contract_preview_html(c, kind)[0]
    elif kind == "EK1":
        source = render_sozlesme_html(c) + onay_blogu_html(c)
    else:
        raise ValidationError({"detail": "Bu eski kayıtta Ek-2 yok."})
    return pdf(
        {"header": "e-isa", "footer": "Sözleşme ve ekleri", "parts": [source]},
        f"SZ-{c.pk} / {c.sozlesme_surumu} / {kind}",
    )


def current_html(contract, kind):
    """Render the same frozen inputs as the PDF, including illustrations and breaks."""
    link = SozlesmeBelgesi.objects.filter(sozlesme=contract, surum__isnull=False).only("icerik").first()
    if not link or not link.icerik:
        return None
    parts = link.icerik["parts"]
    source = "<hr>".join(parts[:2]) if kind == "EK1" else parts[2]
    return '<article class="sz-official-document">' + source + "</article>"


def revision_label(contract):
    link = (
        SozlesmeBelgesi.objects.filter(sozlesme=contract, surum__isnull=False)
        .values("surum__dosya_id", "surum__no")
        .first()
    )
    if link:
        return f"B{link['surum__dosya_id']} · v{link['surum__no']}"
    return contract.sozlesme_surumu
