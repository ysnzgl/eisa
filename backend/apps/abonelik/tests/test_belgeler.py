import io

import pytest
from pypdf import PdfReader

from apps.belgeler.services import CATALOG, contract_pdf
from apps.sirket.models import SirketProfili

from .test_contract_v2 import _payload, _send
from .test_contract_v2 import pharmacist as pharmacist
from .test_contract_v2 import sms as sms
from .test_contract_v2 import v2 as v2

pytestmark = pytest.mark.django_db
URL = "/api/belgeler/"


@pytest.mark.parametrize("family", list(CATALOG))
def test_template_exports(admin_client, family):
    for fmt in ("pdf", "docx"):
        r = admin_client.post(URL, {**CATALOG[family], "family": family, "action": fmt}, format="json")
        assert r.status_code == 200, getattr(r, "data", None)
        blob = b"".join(r.streaming_content)
        if fmt == "pdf":
            reader = PdfReader(io.BytesIO(blob))
            assert len(reader.pages) >= len(CATALOG[family]["parts"])
            assert "Sayfa 1" in reader.pages[0].extract_text()
        else:
            assert blob.startswith(b"PK")


def test_party_details_and_colors(v2):
    from docx import Document
    from lxml.html import fragment_fromstring
    from apps.abonelik.contract_docx import generate_contract_docx, docx_preview_html
    from apps.belgeler.render import pdf, word
    from apps.belgeler.services import context, fill

    v2.eczane.eposta = "eczane@example.com"
    v2.eczane.kep_adresi = "eczane@ornek.kep.tr"
    v2.eczane.save()
    native, _ = generate_contract_docx(v2, "EK1", fresh=True)
    rendered, _ = fill(CATALOG["eczane"], context(v2))
    for source in (docx_preview_html(native), rendered["parts"][0]):
        assert "color:#B3141B" in source
        tree = fragment_fromstring(source, create_parent="div")
        lines = [p.text_content() for p in tree.xpath(".//p[not(ancestor::table)]")]
        assert "Adres: " + v2.eczane_adresi in lines
        signature_at = max(i for i, text in enumerate(lines) if text == "İŞ ORTAĞI – Eczane")
        assert lines[signature_at + 1:signature_at + 3] == [
            "Eczane unvanı: " + v2.eczane_unvani, "Eczacı ad soyad: " + v2.eczaci_adi,
        ]
        assert lines[signature_at + 3].startswith("İmza / Kaşe:")
        for line in ("Cep telefonu: +905321234567", "E-posta: eczane@example.com", "KEP adresi: eczane@ornek.kep.tr"):
            assert lines.count(line) == 1 and lines.index(line) < signature_at
        assert "Ek-1 örneği için" not in source and "kod onayı için" not in source
    main = rendered["parts"][0]
    data = {**rendered, "parts": [main[:main.index("<h2", main.index("MADDE 1"))]]}
    from zipfile import ZipFile
    exported = word(data)
    with ZipFile(io.BytesIO(native)) as original, ZipFile(io.BytesIO(exported)) as generated:
        assert generated.read("word/media/image1.png") == original.read("word/media/image1.png")
    paragraphs = Document(io.BytesIO(exported)).paragraphs
    assert str(paragraphs[2].runs[0].font.color.rgb) == "B3141B"
    page = PdfReader(io.BytesIO(pdf(data))).pages[0]
    assert b".701961 .078431 .105882 rg" in page.get_contents().get_data()
    assert "eczane@ornek.kep.tr" in page.extract_text()


def test_field_preview(admin_client, v2, pharmacist):
    _, client = pharmacist
    v2.eczane.vergi_no = "1234567890"
    v2.eczane.banka_adi = "Banka"
    v2.eczane.iban = "TR330006100519786457841326"
    v2.eczane.save()
    params = {"fields": 1, "contract": v2.pk}
    assert client.get(URL, params).status_code == 403
    assert "eczane.adi" not in admin_client.get(URL, {"fields": 1}).data
    response = admin_client.get(URL, params)
    assert response.data["eczane.adi"] == v2.eczane_unvani
    assert response.data["eczane.vergi-no"] == response.data["eczane.vergi_no"] == "1234567890"
    assert response.data["eczane.iban"] == v2.eczane.iban
    assert response.data["eczane.banka"] == "Banka"
    assert response.data["sozlesme.no"] == str(v2.pk)
    assert "<table" not in response.data["tablo.cihazlar"]
    assert "_conditions" not in response.data
    assert "no-store" in response["Cache-Control"]


def test_apply_and_archive(admin_client, v2, pharmacist, sms, vergi_dairesi):
    v2.eczane.vergi_dairesi = vergi_dairesi
    v2.eczane.vergi_no = "1234567890"
    v2.eczane.save()
    _, client = pharmacist
    assert client.get(URL).status_code == 403
    assert admin_client.get(URL).status_code == 200
    SirketProfili.objects.update_or_create(
        sabit_anahtar="EISA",
        defaults=dict(
            ticari_unvan="Örnek AŞ", adres="Kayseri", vergi_dairesi="VD", vergi_numarasi="1234567890"
        ),
    )
    payload = {
        **CATALOG["eczane"],
        "family": "eczane",
        "scope": "contract",
        "contract": v2.pk,
        "action": "apply",
        "reason": "Özel",
    }
    old = v2.belge_hash
    r = admin_client.post(URL, payload, format="json")
    assert r.status_code == 200, r.data
    v2.refresh_from_db()
    assert not v2.belge_eksikleri["EK1"] and old != v2.belge_hash
    code = _send(v2, client, sms)
    r = client.post(f"/api/abonelik/sozlesmelerim/{v2.pk}/onayla/", _payload(v2, kod=code), format="json")
    assert r.status_code == 200, r.data
    v2.refresh_from_db()
    assert admin_client.post(URL, payload, format="json").status_code == 400
    reader = PdfReader(io.BytesIO(contract_pdf(v2, "TUM")))
    text = " ".join(p.extract_text() for p in reader.pages)
    assert "SMS onayı" in text and "V2-TEST-001" in text and "Örnek AŞ" in text


def test_versions(admin_client):
    p = {**CATALOG["genel"], "family": "genel", "action": "save"}
    d = admin_client.post(URL, p, format="json").data
    assert admin_client.post(URL, p, format="json").status_code == 400
    r = admin_client.post(
        URL, {**p, "id": d["id"], "version": 1, "reason": "İlk", "action": "publish"}, format="json"
    )
    assert r.status_code == 200 and r.data["published"]
    assert len(admin_client.get(f"{URL}{d['id']}/").data["history"]) == 2


def test_pharmacy_override_and_version_pin(admin_client, v2):
    from apps.belgeler.models import SozlesmeBelgesi
    from apps.belgeler.services import bind_new, selected

    p = {**CATALOG["eczane"], "family": "eczane", "action": "publish", "reason": "Test"}
    standard = admin_client.post(URL, p, format="json")
    assert standard.status_code == 200, standard.data
    assert not SozlesmeBelgesi.objects.filter(sozlesme=v2).exists()
    special = {**p, "scope": "pharmacy", "pharmacy": v2.eczane_id}
    first = admin_client.post(URL, special, format="json").data
    bind_new(v2)
    link = SozlesmeBelgesi.objects.get(sozlesme=v2)
    assert link.surum_id == first["published"]
    second = admin_client.post(
        URL, {**special, "id": first["id"], "version": 1, "header": "Yeni"}, format="json"
    ).data
    link.refresh_from_db()
    assert link.surum_id != second["published"]
    assert selected("eczane", "eczane:000").id == standard.data["published"]
    changes = admin_client.post(URL, {**p, "action": "diff", "other": second["published"]}, format="json")
    assert changes.status_code == 200 and changes.data[0]["old"] == "Yeni"


def test_offer_lock_and_copy(admin_client, v2):
    p = {
        **CATALOG["teklif_kiosk"],
        "family": "teklif_kiosk",
        "action": "accept",
        "scope": "record",
        "contract": v2.id,
        "reason": "Yazılı kabul",
        "terms": "Taksitli satış",
    }
    import json
    from django.core.files.uploadedfile import SimpleUploadedFile
    p["method"] = "ISLAK"
    signed = SimpleUploadedFile("offer.pdf", b"%PDF-test", content_type="application/pdf")
    r = admin_client.post(URL, {"payload": json.dumps(p), "signed": signed}, format="multipart")
    assert r.status_code == 200, r.data
    proof = admin_client.get(f"{URL}{r.data['id']}/?format_name=signed")
    assert b"".join(proof.streaming_content) == b"%PDF-test"
    assert r.data["locked"] and r.data["hash"]
    pk = r.data["id"]
    assert (
        admin_client.post(URL, {**p, "action": "save", "id": pk, "version": 1}, format="json").status_code
        == 400
    )
    blob = b"".join(admin_client.get(f"{URL}{pk}/?format_name=pdf").streaming_content)
    text = " ".join(page.extract_text() for page in PdfReader(io.BytesIO(blob)).pages)
    assert "Taksitli satış" in text and v2.eczane_unvani in text


def test_input_guards(admin_client):
    p = {**CATALOG["teklif_genel"], "family": "teklif_genel", "action": "save"}
    assert admin_client.post(URL, {**p, "parts": ["<p>{{unknown}}</p>"]}, format="json").status_code == 400
    r = admin_client.post(URL, {**p, "parts": ["<p>Örnek<script>alert(1)</script></p>"]}, format="json")
    assert r.status_code == 200
    assert "script" not in admin_client.get(URL + str(r.data["id"]) + "/").data["content"]["parts"][0]


def test_image_conditions_and_word_source(admin_client, v2):
    import base64
    from pathlib import Path

    from apps.belgeler.services import WORD_V2

    logo = base64.b64encode((Path(__file__).parents[2] / "belgeler" / "logo.png").read_bytes()).decode()
    parts = [*WORD_V2, CATALOG["eczane"]["parts"][2]]
    parts[0] += (
        f'<img src="data:image/png;base64,{logo}"><p data-condition="vadeli">Vadeli test</p><p data-condition="pesin">Peşin test</p>'
    )
    r = admin_client.post(
        URL, {"family": "eczane", "action": "pdf", "parts": parts, "contract": v2.pk}, format="json"
    )
    assert r.status_code == 200, getattr(r, "data", None)
    pages = PdfReader(io.BytesIO(b"".join(r.streaming_content))).pages
    text = " ".join(page.extract_text() for page in pages)
    assert "Vadeli test" in text and "Peşin test" not in text and "V2-TEST-001" in text


def test_word_styles_and_lines():
    from docx import Document
    from docx.enum.style import WD_STYLE_TYPE

    from apps.abonelik.contract_docx import docx_preview_html
    from apps.belgeler.render import clean, pdf, word

    data = {"header": "", "footer": "", "parts": ['<p style="border-bottom:2pt solid #ac1234">x</p>']}
    doc = Document(io.BytesIO(word(data)))
    p = doc.paragraphs[0]
    p.clear()
    style = doc.styles.add_style("Custom", WD_STYLE_TYPE.PARAGRAPH)
    style.base_style = doc.styles["Heading 1"]
    p.style = style
    p.add_run("{{eczane.")
    p.add_run("vergi-no}}")
    p.add_run(" normal").bold = False
    p.add_run("alt", style="Strong").underline = True
    buf = io.BytesIO()
    doc.save(buf)
    part = clean(docx_preview_html(buf.getvalue(), template=True)[0])
    assert "<strong>{{eczane.vergi-no}}</strong> normal" in part
    assert "<u><strong>alt</strong></u>" in part
    assert "border-bottom" in part and "#ac1234" in part
    data["parts"] = [part.replace("#ac1234", "rgb(172, 18, 52)")]
    exported = Document(io.BytesIO(word(data))).paragraphs[0]
    assert exported.runs[0].bold and not exported.runs[1].bold
    assert 'w:color="ac1234"' in exported._p.xml
    assert len(PdfReader(io.BytesIO(pdf(data))).pages) == 1


def test_docx_import_and_legacy(admin_client, v2):
    from django.core.files.uploadedfile import SimpleUploadedFile

    from apps.belgeler.render import word

    file = SimpleUploadedFile("ornek.docx", word(CATALOG["genel"]))
    response = admin_client.post(URL, {"action": "import", "file": file}, format="multipart")
    assert "Sponsor Başlangıç Talep Formu" in response.data["html"]
    v2.sozlesme_surumu = "LEGACY"
    v2.save(update_fields=["sozlesme_surumu"])
    response = admin_client.get(f"/api/abonelik/sozlesmeler/{v2.id}/metin/?belge_turu=EK2")
    assert "ayrı bir Ek-2 kaydı yok" in response.data["html"]


def publish_to(client, c, **kwargs):
    row = next(x for x in client.get(URL).data["contracts"] if x["id"] == c.id)
    payload = {
        **CATALOG["eczane"],
        "family": "eczane",
        "action": "publish",
        "reason": "Test",
        "targets": [c.id],
        "expected": {str(c.id): [row["sozlesmebelgesi__surum_id"], row["privateVersion"], row["protected"]]},
        **kwargs,
    }
    return client.post(URL, payload, format="json")


def test_apply_existing_draft(admin_client, v2):
    from apps.belgeler.models import OncekiSozlesme

    old = v2.belge_hash
    response = publish_to(admin_client, v2)
    assert response.status_code == 200 and response.data["distribution"] == {"updated": 1, "staged": 0}
    v2.refresh_from_db()
    assert v2.belge_hash != old
    assert OncekiSozlesme.objects.filter(sozlesme=v2).count() == 1
    assert publish_to(admin_client, v2, id=response.data["id"], version=1).status_code == 400


def test_legacy_archive_before_replacement(admin_client, v2, pharmacist):
    from zipfile import ZipFile

    from django.utils import timezone

    from apps.belgeler.models import Dosya, OncekiSozlesme

    v2.sozlesme_surumu = "LEGACY"
    v2.imza_tipi = "ISLAK"
    v2.eczaci_onay_tarihi = timezone.now()
    v2.onayli_sozlesme_metni = "<p>Onaylanan belge</p>"
    v2.islak_imza_url = "signed/original.pdf"
    v2.ek1_docx_snapshot = v2.ek2_docx_snapshot = None
    v2.save()
    amount = v2.aylik_kullanim_bedeli
    r = publish_to(admin_client, v2)
    assert r.status_code == 200 and r.data["distribution"]["staged"] == 1
    v2.refresh_from_db()
    assert v2.eczaci_onay_tarihi and v2.sozlesme_surumu == "LEGACY"
    d = Dosya.objects.get(kapsam=f"sozlesme:{v2.pk}")
    p = {
        **d.surumler.get().icerik,
        "scope": "contract",
        "family": "eczane",
        "action": "apply",
        "reason": "Yeni metin",
        "id": d.id,
        "version": 1,
    }
    assert admin_client.post(URL, p, format="json").status_code == 400
    r = admin_client.post(URL, {**p, "confirmRevision": True}, format="json")
    assert r.status_code == 200, r.data
    v2.refresh_from_db()
    assert not v2.eczaci_onay_tarihi and not v2.islak_imza_url and v2.aylik_kullanim_bedeli == amount
    assert v2.sozlesme_surumu == "LEGACY-ISLAK" and not v2.onay_gerekli
    a = OncekiSozlesme.objects.get(sozlesme=v2)
    with ZipFile(io.BytesIO(a.arsiv)) as z:
        assert b"Onaylanan belge" in z.read("onayli_metin.html")
        assert b"signed/original.pdf" in z.read("kayit.json")
    assert pharmacist[1].get(f"{URL}arsiv/{a.pk}/").status_code == 403
    assert admin_client.get(f"{URL}arsiv/{a.pk}/").status_code == 200
    assert len(PdfReader(io.BytesIO(contract_pdf(v2, "EK2"))).pages) > 0


def test_cancelled_and_stale_selection_rollback(admin_client, v2):
    from apps.belgeler.models import Dosya

    assert publish_to(admin_client, v2, expected={}).status_code == 400
    v2.durum = "IPTAL"
    v2.save(update_fields=["durum"])
    assert publish_to(admin_client, v2).status_code == 400
    assert not Dosya.objects.exists()


def test_sponsor_publish_keeps_old_document(admin_client):
    from datetime import timedelta

    from django.utils import timezone

    from apps.belgeler.models import Dosya
    from apps.campaigns.models import Campaign

    now = timezone.now()
    c = Campaign.objects.create(
        advertiser_name="Sponsor", name="Test", start_date=now, end_date=now + timedelta(days=5)
    )
    p = {**CATALOG["genel"], "family": "genel", "campaign": str(c.pk), "scope": "record", "action": "save"}
    r = admin_client.post(URL, p, format="json")
    assert r.status_code == 200
    old = r.data["id"]
    assert admin_client.get(URL).data["docs"][0]["campaign"] == str(c.pk)
    r = admin_client.post(
        URL,
        {
            **p,
            "scope": "sponsor",
            "action": "publish",
            "targets": [old],
            "expected": {str(old): 1},
            "reason": "Test",
        },
        format="json",
    )
    assert r.status_code == 200 and r.data["distribution"] == {"staged": 1, "updated": 0}
    assert Dosya.objects.get(pk=old).surumler.count() == 1
    assert Dosya.objects.get(durum="Revizyon taslağı").surumler.get().icerik["campaign"] == str(c.pk)


def test_apply_latest_only_for_different_content(admin_client, v2):
    key = str(v2.pk)

    def updates():
        return admin_client.get(URL, {"updates": 1}).data

    assert not updates()
    sample = admin_client.get(URL, {"fields": 1, "sample": 1}).data
    assert sample["eczane.adi"] == "Örnek Eczanesi"
    template = {**CATALOG["eczane"], "action": "publish", "family": "eczane", "reason": "Test"}
    published = admin_client.post(URL, template, format="json").data
    change = updates()[key]
    request = {"action": "applyLatest", "contract": v2.pk, "update": change}
    assert admin_client.post(URL, request, format="json").data["updated"] == 1
    assert key not in updates()
    assert admin_client.post(URL, request, format="json").status_code == 400
    template.update(id=published["id"], version=1)
    assert admin_client.post(URL, template, format="json").status_code == 200
    assert key not in updates()
    template.update(version=2, parts=[*template["parts"][:2], "<p>Yeni teslim tutanağı</p>"])
    assert admin_client.post(URL, template, format="json").status_code == 200
    assert admin_client.post(URL, request, format="json").status_code == 400
    request.update(update=updates()[key], overwrite=True)
    assert admin_client.post(URL, request, format="json").data["staged"] == 1
    assert updates()[key] == {"review": True}


def test_editable_word_sections_and_borders(admin_client):
    from django.core.files.uploadedfile import SimpleUploadedFile
    from docx import Document

    payload = {
        "family": "ozel_test", "action": "docx", "title": "Test",
        "parts": ['<p>{{eczane.adi}}</p>',
                  '<table data-border="none"><tr><td>{{sirket.ticari_unvan}}</td></tr></table>'],
    }
    r = admin_client.post(URL, payload, format="json")
    assert r.status_code == 200
    blob = b"".join(r.streaming_content)
    doc = Document(io.BytesIO(blob))
    assert doc.paragraphs[0].text == "{{eczane.adi}}"
    assert doc.tables[0].cell(0, 0).text == "{{sirket.ticari_unvan}}"
    assert 'w:val="nil"' in doc.tables[0]._tbl.xml
    p = doc.paragraphs[0]
    p.clear()
    p.add_run("Başlık ").bold = True
    p.add_run("{{ecz").italic = True
    p.add_run("ane.adi}}")
    buf = io.BytesIO()
    doc.save(buf)
    file = SimpleUploadedFile("test.docx", buf.getvalue())
    resp = admin_client.post(URL, {"action": "import", "file": file}, format="multipart")
    first, second = resp.data["parts"]
    assert "<strong>Başlık </strong>{{eczane.adi}}" in first
    assert 'data-border="none"' in second
    payload.update(action="save", parts=resp.data["parts"])
    assert admin_client.post(URL, payload, format="json").status_code == 200
    payload["action"] = "pdf"
    assert admin_client.post(URL, payload, format="json").status_code == 200


@pytest.mark.parametrize("action", ["save", "publish", "apply"])
def test_bad_placeholder_rejected(admin_client, action):
    from apps.belgeler.models import Dosya

    payload = {**CATALOG["eczane"], "family": "eczane", "action": action, "reason": "test"}
    payload["parts"] = [*payload["parts"][:2], "<p>{{şitrkiy.sfi}}</p>"]
    response = admin_client.post(URL, payload, format="json")
    assert response.status_code == 400
    assert "şitrkiy.sfi" in str(response.data)
    assert not Dosya.objects.exists()


def test_separate_handover(admin_client, v2, pharmacist, monkeypatch):
    from django.core.files.uploadedfile import SimpleUploadedFile
    from django.utils import timezone
    from unittest.mock import MagicMock
    from apps.belgeler.models import TeslimTutanagi

    _, owner = pharmacist
    path = f"/api/abonelik/sozlesmeler/{v2.pk}/"
    url = path + "teslim-formu/"
    v2.eczaci_onay_tarihi = timezone.now()
    v2.onay_kaniti = {"original": "keep"}
    v2.save()
    def evidence():
        v2.refresh_from_db()
        return (v2.eczaci_onay_tarihi, v2.onay_kaniti, v2.belge_hash, v2.baslangic_tarihi,
                bytes(v2.ek1_docx_snapshot), bytes(v2.ek2_docx_snapshot))
    before = evidence()
    assert owner.get(url).status_code == 403
    info = admin_client.get(url).data
    assert info["version"] == 0 and info["checks"]
    assert "yer" not in info["form"] and "saat" not in info["form"]
    assert info["form"]["telefon"] == "5551112233"
    for invalid in ("555111223", "05551112233", "555111223a", "55511122 3", "5551112233 "):
        bad = {**info["form"], "version": 0, "telefon": invalid}
        assert "telefon" in admin_client.post(url, bad, format="json").data
    data = {**info["form"], "version": 0, "eden": "Yeni Personel", "tarih": "2026-12-20",
            "kontroller": info["checks"][:1], "hasar": "var", "aciklama": "Ekranda çizik <script>"}
    res = admin_client.post(url, data, format="json")
    assert res.status_code == 200, res.data
    assert res.data["version"] == 1
    assert admin_client.post(url, data, format="json").status_code == 400
    assert evidence() == before
    html = owner.get(f"/api/abonelik/sozlesmelerim/{v2.pk}/metin/?belge_turu=EK2").data["html"]
    assert "Teslim yeri" not in html and "saati" not in html and "5551112233" in html
    assert "Yeni Personel" in html and "20.12.2026" in html and "&lt;script&gt;" in html
    assert "Ekranda çizik" in html and "<script>" not in html
    for fmt in ("pdf", "docx"):
        response = admin_client.get(path + f"belge-olustur/?belge_turu=EK2&dosya_tipi={fmt}")
        assert b"".join(response.streaming_content) == bytes(getattr(TeslimTutanagi.objects.get(), fmt))
    assert admin_client.post(url, {**data, "version": 1}, format="json").data["version"] == 2
    assert admin_client.get(url + "?surum=1").status_code == 200
    storage = MagicMock()
    storage.upload_file.return_value = "delivery.pdf"
    monkeypatch.setattr("apps.core.services.storage_service.StorageService", lambda: storage)
    upload = path + "islak-imza-yukle/"
    def send(version):
        return admin_client.post(upload, {"belge_turu": "EK2", "teslim_surumu": version,
            "belge": SimpleUploadedFile("ek2.pdf", b"%PDF-test", content_type="application/pdf")})
    assert send(1).status_code == 409
    assert send(2).status_code == 200
    assert send(2).status_code == 400
    assert admin_client.post(url, {**data, "version": 2}, format="json").status_code == 400
    assert evidence() == before

    from apps.belgeler.models import Dosya, SozlesmeBelgesi

    frozen = contract_pdf(v2, "EK2")
    assert publish_to(admin_client, v2).data["distribution"]["staged"] == 1
    draft = Dosya.objects.get(kapsam=f"sozlesme:{v2.pk}")
    response = admin_client.post(URL, {
        **draft.surumler.get().icerik, "scope": "contract", "family": "eczane", "action": "apply",
        "reason": "Yeni metin", "id": draft.id, "version": 1, "confirmRevision": True,
    }, format="json")
    assert response.status_code == 200, response.data
    v2.refresh_from_db()
    assert v2.ek2_islak_imza_url == "delivery.pdf" and not v2.eczaci_onay_tarihi
    assert SozlesmeBelgesi.objects.get(sozlesme=v2).teslim == "Tamamlandı"
    assert contract_pdf(v2, "EK2") == frozen


def test_inventory_blocks_device_on_another_contract(admin_client, v2):
    from apps.abonelik.services import kaydet_cihaz_planlari
    from apps.abonelik.models import Sozlesme
    from rest_framework.exceptions import ValidationError

    plan = v2.cihaz_planlari.get()
    device = plan.cihazlar.get()
    url = "/api/pharmacies/cihazlar/?sozlesme_secimi=1"
    def assignments():
        return next(d for d in admin_client.get(url).data if d["id"] == device.id)["sozlesmeler"]
    assert assignments() == [{"id": v2.id, "eczane_ad": v2.eczane.ad}]
    other = Sozlesme.objects.create(eczane=v2.eczane, baslangic_tarihi=v2.baslangic_tarihi, sozlesme_tipi_ay=12)
    data = [{"tip": "TAHSIS", "adet": 1, "cihaz_bilgisi": "K21", "cihazlar": [device.id]}]
    with pytest.raises(ValidationError, match=f"SZ-{v2.pk}"):
        kaydet_cihaz_planlari(other, data)
    assert not other.cihaz_planlari.exists()
    plan.durum = "IPTAL"
    plan.save(update_fields=["durum"])
    assert assignments() == []
    kaydet_cihaz_planlari(other, data)
    assert assignments()[0]["id"] == other.pk


def test_offer_sms_bound_to_content(admin_client, v2, sms):
    import re
    params = {**CATALOG["teklif_kiosk"], "family": "teklif_kiosk", "scope": "record",
              "action": "save", "contract": v2.pk, "terms": "Peşin", "reason": "Kabul"}
    saved = admin_client.post(URL, params, format="json").data
    params.update(id=saved["id"], version=saved["version"], action="accept",
                  phone="05321112233", method="DIJITAL")
    response = admin_client.post(URL, {**params, "sendCode": True}, format="json")
    assert response.status_code == 200, response.data
    assert len(sms[-1]["message"]) <= 155
    assert response.data["reference"] in sms[-1]["message"]
    params["code"] = re.search(r"onay kodunuz: ([0-9]{6})", sms[-1]["message"]).group(1)
    assert admin_client.post(URL, {**params, "terms": "Vadeli"}, format="json").status_code == 400
    response = admin_client.post(URL, params, format="json")
    assert response.status_code == 200 and response.data["locked"]
