import hashlib
import json
import io
import uuid
from zipfile import BadZipFile, ZipFile

from django.db import transaction
from django.http import FileResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from lxml import html
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.abonelik.contract_docx import docx_preview_html
from apps.abonelik.contract_versions import SMS_VERSIONS
from apps.abonelik.models import Sozlesme
from apps.campaigns.models import Campaign
from apps.pharmacies.models import Eczane
from apps.pharmacies.permissions import IsSuperAdmin
from core_api.cookie_jwt import JWTCookieAuthentication

from .approval import commercial_approval
from .models import Dosya, OncekiSozlesme, SozlesmeBelgesi, Surum
from .render import clean, pdf, picture, word
from .revisions import activate, available_updates, distribute, eligible, protected, sponsor_drafts
from .services import CATALOG, FIELDS, TOKEN, context, fill, preview_context

DELIVERY = ["Hazırlandı", "Teslim bekliyor", "Islak imza bekliyor", "SMS onayı bekliyor", "Tamamlandı"]


def check(condition, message):
    if not condition:
        raise ValidationError({"detail": message})


def file(blob, fmt, name):
    mime = (
        "application/pdf"
        if fmt == "pdf"
        else "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    )
    response = FileResponse(io.BytesIO(bytes(blob)), content_type=mime, filename=f"{name}.{fmt}")
    response["Cache-Control"] = "private, no-store"
    return response


def validate(data, family):
    check(family in CATALOG or family.startswith("ozel_"), "Bilinmeyen belge türü.")
    parts = data.get("parts")
    check(
        isinstance(parts, list) and 0 < len(parts) <= 12 and all(isinstance(p, str) for p in parts),
        "Belge içeriği gerekli.",
    )
    if family in CATALOG:
        check(len(parts) == len(CATALOG[family]["parts"]), "Belge setindeki ekleri tamamlayın.")
    check(sum(map(len, parts)) < 1500000, "Belge çok büyük.")
    parts = [clean(p) for p in parts]
    for part in parts:
        tree = html.fragment_fromstring(part, create_parent="div")
        check(tree.text_content().strip(), "Boş bölüm kaydedilemez.")
        check(
            len(tree.xpath("//table")) <= 100 and all(len(row) <= 24 for row in tree.xpath("//tr")),
            "Tablo sınırı aşıldı.",
        )
        check(not tree.xpath("//table//table"), "İç içe tablo desteklenmiyor.")
        for node in tree.xpath(".//img"):
            check(node.getparent() is tree, "Görseli tablo veya metin dışında ekleyin.")
            picture(node)
        for node in tree.xpath(".//*[@data-condition]"):
            check(
                family == "eczane" and node.get("data-condition") in ("tahsis", "vadeli", "pesin", "oteleme"),
                "Geçersiz paragraf koşulu.",
            )
        for table in tree.xpath(".//table"):
            check(table.get("data-border") in (None, "none"), "Geçersiz tablo kenarlığı.")
        for token in TOKEN.findall(part):
            check(token in FIELDS, "Geçersiz alan: " + token)
            if token.startswith("tablo."):
                for node in tree.xpath(".//p"):
                    if token in node.text_content():
                        check(
                            TOKEN.fullmatch(node.text_content())
                            and node.getparent() is tree
                            and len(node) == 0,
                            "Dinamik tabloyu tek başına, biçimsiz bir paragrafa ekleyin.",
                        )
        rest = TOKEN.sub("", part)
        check("{{" not in rest and "}}" not in rest, "Otomatik alanı bölmeden ekleyin.")
    for key in ("header", "footer", "terms"):
        check(not any(mark in str(data.get(key, "")) for mark in ("{{", "}}")),
              "Otomatik alanları belge metninde kullanın.")
    return {
        "parts": parts,
        "header": str(data.get("header", "e-isa"))[:48],
        "footer": str(data.get("footer", ""))[:82],
    }


def info(d):
    no = d.latest if hasattr(d, "latest") else d.surumler.order_by("-no").values_list("no", flat=True).first()
    return dict(
        id=d.pk,
        family=d.aile,
        title=d.baslik,
        scope=d.kapsam,
        status=d.durum,
        locked=d.kilitli,
        version=no or 0,
        published=d.yayin_id,
        origin=d.kaynak_id,
        updated=d.guncelleme,
        hash=d.ozet,
    )


class Admin(APIView):
    authentication_classes = [JWTCookieAuthentication]
    permission_classes = [IsSuperAdmin]


class Center(Admin):
    def get(self, request):
        params = request.query_params
        if params.get("updates") == "1":
            contracts = Sozlesme.objects.filter(durum="AKTIF")
            if params.get("eczane"):
                contracts = contracts.filter(eczane_id=params["eczane"])
            return Response(available_updates(contracts), headers={"Cache-Control": "private, no-store"})
        if params.get("fields") == "1":
            contract = get_object_or_404(Sozlesme, pk=params["contract"]) if params.get("contract") else None
            campaign = get_object_or_404(Campaign, pk=params["campaign"]) if params.get("campaign") else None
            values = preview_context(contract, campaign, params.get("sample") == "1")
            result = {}
            for key in FIELDS:
                value = values.get(key)
                if key.startswith("tablo.") and value:
                    rows = html.fromstring(value).xpath(".//tr")
                    value = "\n".join(" · ".join(c.text_content() for c in row) for row in rows[:5])
                    if len(rows) > 5:
                        value += f"\n… (+{len(rows) - 5} satır)"
                if value is not None:
                    result[key] = str(value)
            return Response(result, headers={"Cache-Control": "private, no-store"})

        from django.db.models import Max

        docs = [
            info(d)
            for d in Dosya.objects.defer("pdf", "word", "imzali_pdf")
            .annotate(latest=Max("surumler__no"))
            .order_by("-guncelleme")
        ]
        from django.db.models import OuterRef, Subquery

        campaigns = dict(
            Dosya.objects.filter(aile__in=["genel", "bolgesel"], kapsam__startswith="kayit:")
            .annotate(
                campaign=Subquery(
                    Surum.objects.filter(dosya_id=OuterRef("pk"))
                    .order_by("-no")
                    .values("icerik__campaign")[:1]
                )
            )
            .values_list("id", "campaign")
        )
        for row in docs:
            row["campaign"] = campaigns.get(row["id"])
        contracts = []
        streams = {d["scope"]: d for d in docs if d["family"] == "eczane"}
        for c in (
            Sozlesme.objects.select_related("eczane", "sozlesmebelgesi__surum__dosya")
            .defer(
                "ek1_docx_snapshot",
                "ek2_docx_snapshot",
                "onaya_sunulan_ek1_docx",
                "sozlesmebelgesi__ek1_pdf",
                "sozlesmebelgesi__ek2_pdf",
                "sozlesmebelgesi__icerik",
                "sozlesmebelgesi__surum__icerik",
            )
            .order_by("-pk")
        ):
            link = getattr(c, "sozlesmebelgesi", None)
            current = link.surum if link else None
            stream = streams.get(f"sozlesme:{c.pk}")
            contracts.append(
                {
                    "id": c.pk,
                    "eczane_id": c.eczane_id,
                    "eczane__ad": c.eczane.ad,
                    "sozlesme_surumu": c.sozlesme_surumu,
                    "baslangic_tarihi": c.baslangic_tarihi,
                    "eczaci_onay_tarihi": c.eczaci_onay_tarihi,
                    "ek2_sms_onay": bool(c.ek2_onay_kaniti),
                    "ek2_islak_imza_url": c.ek2_islak_imza_url,
                    "islak_imza_url": c.islak_imza_url,
                    "imza_tipi": c.imza_tipi,
                    "sozlesmebelgesi__teslim": link.teslim if link else None,
                    "sozlesmebelgesi__gecmis": link.gecmis if link else [],
                    "sozlesmebelgesi__surum_id": current.pk if current else None,
                    "sozlesmebelgesi__surum__dosya_id": current.dosya_id if current else None,
                    "sozlesmebelgesi__surum__no": current.no if current else None,
                    "sourceScope": current.dosya.kapsam if current else None,
                    "eligible": eligible(c),
                    "blocked": "İptal" if c.durum != "AKTIF" else "Süresi doldu",
                    "protected": protected(c),
                    "privateVersion": stream["version"] if stream else 0,
                    "staged": bool(stream and stream["status"] in ("Revizyon taslağı", "Taslak")),
                    "editable": eligible(c)
                    and not protected(c)
                    and c.sozlesme_surumu in (SMS_VERSIONS | {"LEGACY-ISLAK"}),
                }
            )
        return Response(
            dict(
                catalog=CATALOG,
                docs=docs,
                fields=FIELDS,
                delivery=DELIVERY,
                contracts=contracts,
                archives=list(
                    OncekiSozlesme.objects.order_by("-pk").values(
                        "id", "sozlesme_id", "etiket", "tarih", "ozet"
                    )
                ),
                pharmacies=list(Eczane.objects.order_by("ad").values("id", "ad")),
                campaigns=list(Campaign.objects.values("id", "advertiser_name", "name")),
            )
        )

    @transaction.atomic
    def post(self, request):
        p = request.data
        if "signed" in request.FILES:
            try:
                p = json.loads(p["payload"])
            except (ValueError, TypeError, KeyError):
                raise ValidationError({"detail": "Geçersiz belge kaydı."})
            check(isinstance(p, dict), "Geçersiz belge kaydı.")
        action = p.get("action")
        if action == "import":
            upload = request.FILES.get("file")
            check(upload and upload.size < 10000000, "En fazla 10 MB DOCX yükleyin.")
            raw = upload.read()
            try:
                with ZipFile(io.BytesIO(raw)) as z:
                    check(sum(i.file_size for i in z.infolist()) < 25000000, "Word belgesi çok büyük.")
                    check(b"<!DOCTYPE" not in z.read("word/document.xml"), "Geçersiz XML.")
                sections = [clean(part) for part in docx_preview_html(raw, template=True)]
                check(1 <= len(sections) <= 12 and all(sections), "Word dosyasında eksik veya boş bölüm var.")
                return Response({"html": "".join(sections), "parts": sections})
            except (BadZipFile, KeyError, ValueError, SyntaxError) as exc:
                raise ValidationError({"detail": "Geçerli bir DOCX seçin."}) from exc
        contract = (
            get_object_or_404(Sozlesme.objects.select_for_update(), pk=p["contract"])
            if p.get("contract")
            else None
        )
        campaign = get_object_or_404(Campaign, pk=p["campaign"]) if p.get("campaign") else None
        if action == "applyLatest":
            check(contract, "Sözleşme seçin.")
            key = str(contract.pk)
            current = available_updates(Sozlesme.objects.filter(pk=contract.pk)).get(key)
            check(current and current.get("revision") and current == p.get("update"),
                  "Sürüm değişti veya belge zaten güncel. Listeyi yenileyin.")
            source = get_object_or_404(Surum, pk=current["revision"])
            return Response(distribute(
                source, [contract.pk], {key: current["expected"]}, p.get("overwrite"),
                author=request.user.username,
            ))
        if action == "delivery":
            check(contract and p.get("state") in DELIVERY, "Teslim bilgisi eksik.")
            check(p["state"] != "Tamamlandı" or contract.ek2_islak_imza_url or contract.ek2_onay_kaniti, "Önce imzalı Ek-2’yi yükleyin.")
            link, _ = SozlesmeBelgesi.objects.get_or_create(sozlesme=contract)
            link.teslim = p["state"]
            link.gecmis = [
                *link.gecmis,
                dict(at=timezone.now().isoformat(), by=request.user.username, state=link.teslim),
            ]
            link.save()
            return Response({"ok": True})
        family = str(p.get("family", ""))[:64]
        data = validate(p, family)
        data["terms"] = str(p.get("terms", "")).strip()[:3000]
        if family.startswith("teklif_") and data["terms"] and action in ("pdf", "accept"):
            from html import escape

            data["parts"][0] += (
                "<h2>Özel ticari koşullar</h2><p>" + escape(data["terms"]).replace("\n", "<br>") + "</p>"
            )
        if action == "diff":
            from difflib import SequenceMatcher
            from itertools import zip_longest

            old = get_object_or_404(Surum, pk=p.get("other"), dosya__aile=family).icerik

            def lines(source):
                tree = html.fragment_fromstring(source, create_parent="article")
                return [
                    n.text_content().strip()
                    for n in tree.xpath(".//p|.//h1|.//h2|.//h3|.//li")
                    if n.text_content().strip()
                ]

            result = []
            for idx, (left, right) in enumerate(zip_longest(old["parts"], data["parts"], fillvalue="")):
                a, b = lines(left), lines(right)
                for op, i, j, k, l in SequenceMatcher(None, a, b).get_opcodes():
                    if op != "equal":
                        result.append({"part": idx, "old": "\n".join(a[i:j]), "new": "\n".join(b[k:l])})
            for key in ("header", "footer"):
                if old[key] != data[key]:
                    result.append({"part": -1, "old": old[key], "new": data[key]})
            return Response(result)
        if action == "docx":
            return file(word(data, "TASLAK", template=True), "docx", "taslak")
        if action in ("pdf", "check"):
            sample = family == "eczane" and action != "check" and not contract
            rendered, missing = fill(data, preview_context(contract, campaign, sample))
            if action == "check":
                return Response({"missing": missing})
            if p.get("part") is not None:
                check(type(p["part"]) is int and 0 <= p["part"] < len(rendered["parts"]), "Geçersiz bölüm.")
                rendered["parts"] = [rendered["parts"][p["part"]]]
            return file(pdf(rendered, "TASLAK"), "pdf", "taslak")
        check(action in ("save", "publish", "apply", "final", "accept"), "Geçersiz işlem.")
        scope = p.get("scope", "standart")
        if scope == "pharmacy":
            check(family == "eczane" and p.get("pharmacy"), "Eczane seçin.")
            scope = f"eczane:{get_object_or_404(Eczane, pk=p['pharmacy']).pk}"
        elif scope == "sponsor":
            check(campaign and campaign.advertiser_name and family != "eczane", "Sponsor seçin.")
            scope = "sponsor:" + campaign.advertiser_name.strip().casefold()
        elif scope == "contract":
            check(
                family == "eczane" and contract and eligible(contract),
                "Sözleşme aktif olmalıdır.",
            )
            scope = f"sozlesme:{contract.pk}"
        elif scope == "record":
            check(family != "eczane", "Eczane için sözleşme seçin.")
            if family in ("genel", "bolgesel"):
                check(campaign, "Kampanya seçin.")
            scope = (
                get_object_or_404(Dosya, pk=p["id"], kapsam__startswith="kayit:").kapsam
                if p.get("id")
                else "kayit:" + str(uuid.uuid4())
            )
        else:
            check(scope == "standart", "Geçersiz kapsam.")
        single = scope.startswith(("kayit:", "sozlesme:"))
        offer = family.startswith("teklif_")
        check(
            action == "save"
            or action
            == (
                "apply"
                if scope.startswith("sozlesme:")
                else ("accept" if offer else "final")
                if single
                else "publish"
            ),
            "Bu kayıt için işlem geçersiz.",
        )
        title = str(p.get("title", "")).strip()[:180]
        reason = str(p.get("reason", "")).strip()[:500]
        check(title and (action == "save" or reason), "Başlık ve işlem gerekçesi girin.")
        d, _ = Dosya.objects.select_for_update().get_or_create(
            aile=family, kapsam=scope, defaults={"baslik": title}
        )
        check(not d.kilitli, "Arşiv belgesi değiştirilemez.")
        latest = d.surumler.order_by("-no").first()
        check(
            not latest or (p.get("id") == d.pk and p.get("version") == latest.no),
            "Bu kapsamda bir kayıt var veya sürüm değişti. Listeden güncel kaydı açın.",
        )
        if scope.startswith("sozlesme:") and (
            protected(contract) or contract.sozlesme_surumu not in SMS_VERSIONS | {"LEGACY-ISLAK"}
        ):
            check(
                latest and d.durum == "Revizyon taslağı" and d.kaynak_id,
                "Önce Sözleşmeler ekranından yeni sözleşmeyi uygulayın.",
            )
            if action == "apply":
                check(p.get("confirmRevision") is True, "Önceki sürümün arşivlenmesini onaylayın.")
        if p.get("origin"):
            d.kaynak = get_object_or_404(Surum, pk=p["origin"])
        data.update(
            contract=contract.pk if contract else None,
            campaign=str(campaign.pk) if campaign else None,
            pharmacy=p.get("pharmacy"),
            title=title,
        )
        if action in ("final", "accept"):
            if offer:
                check(data.get("terms"), "Kabul edilen ticari koşulları girin.")
            rendered, missing = fill(data, context(contract, campaign))
            check(not any(missing), "Eksik alanlar: " + ", ".join(sum(missing, [])))
            send = p.get("sendCode") is True
            if send:
                check(latest and p.get("id") == d.pk, "SMS için önce taslağı kaydedin.")
            proof, d.imzali_pdf = commercial_approval(request, p, rendered, send=send)
            if send:
                return Response(proof)
            data["approval"] = proof
        d.baslik = title
        d.durum = {
            "save": "Taslak",
            "publish": "Yayında",
            "apply": "Uygulandı",
            "accept": "Kabul edildi",
            "final": "Arşivde",
        }[action]
        if action == "save" and latest and latest.islem == "Revizyon taslağı":
            d.durum = "Revizyon taslağı"
        rev = d.surumler.create(
            no=latest.no + 1 if latest else 1,
            icerik=data,
            yazar=request.user.username,
            gerekce=reason or "Taslak",
            islem=d.durum,
        )
        if action in ("publish", "apply"):
            if family == "eczane":
                check("BÖLÜM J" in data["parts"][1], "SMS onayı için Ek-1 Bölüm J korunmalıdır.")
            d.yayin = rev
        if action == "apply":
            activate(contract, rev)
        distribution = {}
        if action == "publish":
            if family in ("genel", "bolgesel"):
                distribution = sponsor_drafts(rev, p.get("targets", []), p.get("expected", {}))
            else:
                distribution = distribute(
                    rev, p.get("targets", []), p.get("expected", {}), p.get("overwrite")
                )
        if action in ("final", "accept"):
            ref = f"B{d.pk} / v{rev.no}"
            d.pdf, d.word = pdf(rendered, ref), word(rendered, ref)
            d.ozet = hashlib.sha256(d.pdf).hexdigest()
            d.kilitli = True
        d.save()
        return Response({**info(d), "distribution": distribution})


class Detail(Admin):
    def get(self, request, pk):
        d = get_object_or_404(Dosya, pk=pk)
        fmt = request.query_params.get("format_name")
        if fmt:
            if fmt == "signed":
                check(d.kilitli and d.imzali_pdf, "İmzalı PDF bulunamadı.")
                return file(d.imzali_pdf, "pdf", f"imzali-{pk}")
            check(fmt in ("pdf", "docx") and d.kilitli, "Arşiv kopyası yok.")
            return file(d.pdf if fmt == "pdf" else d.word, fmt, f"belge-{pk}")
        history = d.surumler.order_by("-no")
        rev = (
            get_object_or_404(history, pk=request.query_params["rev"])
            if request.query_params.get("rev")
            else history.first()
        )
        return Response(
            {
                **info(d),
                "content": rev.icerik,
                "revision": rev.pk,
                "history": list(history.values("id", "no", "yazar", "tarih", "gerekce", "islem")),
            }
        )


class Archive(Admin):
    def get(self, request, pk):
        old = get_object_or_404(OncekiSozlesme, pk=pk)
        mode = request.query_params.get("download")
        if mode in ("signed", "delivery", "files"):
            import json

            from django.http import StreamingHttpResponse

            from apps.core.services.storage_service import StorageService

            with ZipFile(io.BytesIO(bytes(old.arsiv))) as z:
                record = json.loads(z.read("kayit.json"))
            if mode == "files":
                return Response(
                    [
                        m
                        for m, k in (("signed", "islak_imza_url"), ("delivery", "ek2_islak_imza_url"))
                        if record.get(k)
                    ]
                )
            key = record["islak_imza_url" if mode == "signed" else "ek2_islak_imza_url"]
            if not key:
                return Response({"detail": "Bu sürümde imzalı dosya yok."}, status=404)
            store = StorageService()
            response = StreamingHttpResponse(
                store.client.get_object(store.bucket_name, key), content_type="application/octet-stream"
            )
            from django.utils.http import content_disposition_header

            response["Content-Disposition"] = content_disposition_header(True, key.rsplit("/", 1)[-1])
            response["Cache-Control"] = "private, no-store"
            return response
        if mode == "zip":
            response = FileResponse(
                io.BytesIO(bytes(old.arsiv)),
                as_attachment=True,
                filename=f"SZ-{old.sozlesme_id}-arsiv-{pk}.zip",
                content_type="application/zip",
            )
            response["Cache-Control"] = "private, no-store"
            return response
        return file(old.pdf, "pdf", f"SZ-{old.sozlesme_id}-arsiv-{pk}")
