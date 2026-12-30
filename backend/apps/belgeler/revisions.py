"""Opt-in publication to existing subscriptions, with immutable historical evidence."""

import hashlib
import io
import json
from zipfile import ZIP_DEFLATED, ZipFile

from django.core.serializers.json import DjangoJSONEncoder
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.abonelik.contract_versions import (
    DOCUMENT_VERSIONS,
    SMS_VERSIONS,
    save_document_snapshots,
)
from apps.abonelik.models import Sozlesme, SozlesmeSMSDogrulama
from apps.sirket.models import BankaHesabi

from .models import Dosya, OncekiSozlesme, SozlesmeBelgesi
from .services import contract_pdf, revision_label, snapshot


def protected(c):
    return bool(c.eczaci_onay_tarihi or c.islak_imza_url or c.ek2_islak_imza_url or c.ek2_onay_kaniti or c.onayli_sozlesme_metni)


def eligible(c):
    return c.durum == "AKTIF" and not c.suresi_doldu and not c.silinme_tarihi


def archive(c, revision):
    old = SozlesmeBelgesi.objects.filter(sozlesme=c).first()
    pdf = contract_pdf(c, "TUM" if c.sozlesme_surumu in DOCUMENT_VERSIONS else "EK1")
    label = revision_label(c)
    buffer = io.BytesIO()
    with ZipFile(buffer, "w", ZIP_DEFLATED) as out:
        out.writestr("belge.pdf", pdf)
        values = {}
        for name in (
            "sozlesme_surumu",
            "imza_tipi",
            "ek2_imza_tipi",
            "ek2_onay_kaniti",
            "metin_tarihi",
            "belge_hash",
            "belge_eksikleri",
            "eczaci_onay_tarihi",
            "eczaci_onay_ip",
            "eczaci_onay_cihaz",
            "eczaci_onay_surumu",
            "onay_kaniti",
            "onay_kayit_no",
            "onemli_hukumler_onay_tarihi",
            "gercek_imza_tarihi",
            "islak_imza_url",
            "islak_yukleme_tarihi",
            "ek2_islak_imza_url",
            "ek2_islak_yukleme_tarihi",
        ):
            values[name] = getattr(c, name)
        if old:
            values.update(surum=old.surum_id, teslim=old.teslim, gecmis=old.gecmis, icerik=old.icerik)
        out.writestr("kayit.json", json.dumps(values, cls=DjangoJSONEncoder, ensure_ascii=False, indent=2))
        if c.onayli_sozlesme_metni:
            out.writestr("onayli_metin.html", c.onayli_sozlesme_metni)
        for name in ("ek1_docx_snapshot", "ek2_docx_snapshot", "onaya_sunulan_ek1_docx"):
            if getattr(c, name):
                out.writestr(name + ".docx", bytes(getattr(c, name)))
        for name in ("ek1_pdf", "ek2_pdf"):
            if getattr(old, name, None):
                out.writestr(name + ".pdf", bytes(getattr(old, name)))
    blob = buffer.getvalue()
    OncekiSozlesme.objects.create(
        sozlesme=c,
        yeni_surum=revision,
        etiket=label,
        pdf=pdf,
        arsiv=blob,
        ozet=hashlib.sha256(blob).hexdigest(),
    )


def activate(c, rev):
    """Caller holds a row lock and runs inside the publication transaction."""
    if not eligible(c):
        raise ValidationError({"detail": "İptal edilmiş veya süresi dolmuş sözleşme güncellenemez."})
    archive(c, rev)
    if c.sozlesme_surumu == "LEGACY":
        c.sozlesme_surumu = "LEGACY-ISLAK" if c.imza_tipi == "ISLAK" else "LEGACY-SMS"
    if c.sozlesme_surumu == "2026-EK1":
        c.imza_tipi = "ISLAK"
    c.metin_tarihi = timezone.localdate()
    c.eczane_unvani = c.eczane_unvani or c.eczane.ad
    c.eczaci_adi = c.eczaci_adi or c.eczane.sahip_adi or ""
    c.eczane_adresi = c.eczane_adresi or c.eczane.adres or ""
    if not c.odeme_iban:
        bank = BankaHesabi.objects.filter(aktif=True).order_by("-varsayilan", "sira", "pk").first()
        if bank:
            c.odeme_iban, c.odeme_banka = bank.iban, bank.banka_adi
    reset = (
        "eczaci_onay_tarihi",
        "eczaci_onay_ip",
        "eczaci_onay_cihaz",
        "eczaci_onay_surumu",
        "onayli_sozlesme_metni",
        "onay_kayit_no",
        "onaya_sunulan_ek1_docx",
        "onemli_hukumler_onay_tarihi",
        "onay_kaniti",
        "islak_imza_url",
        "islak_yukleme_tarihi",
        "gercek_imza_tarihi",
    )
    for name in reset:
        setattr(c, name, c._meta.get_field(name).get_default())
    c.save(
        update_fields=[
            *reset,
            "sozlesme_surumu",
            "imza_tipi",
            "metin_tarihi",
            "eczane_unvani",
            "eczaci_adi",
            "eczane_adresi",
            "odeme_iban",
            "odeme_banka",
        ]
    )
    SozlesmeSMSDogrulama.objects.filter(sozlesme=c, kullanildi=None).update(son_gecerlilik=timezone.now())
    SozlesmeBelgesi.objects.update_or_create(sozlesme=c, defaults={"surum": rev})
    if c.sozlesme_surumu in SMS_VERSIONS:
        save_document_snapshots(c)
    else:
        snapshot(c)
        c.belge_hash = hashlib.sha256(c.ek1_docx_snapshot).hexdigest()
        c.save(update_fields=["ek1_docx_snapshot", "ek2_docx_snapshot", "belge_hash", "belge_eksikleri"])


def available_updates(contracts):
    """Compare document content, ignoring audit metadata and the publication number."""
    from django.db.models import Max

    docs = Dosya.objects.filter(aile="eczane")
    published = {
        d.kapsam: d.yayin
        for d in docs.filter(yayin__isnull=False).exclude(kapsam__startswith="sozlesme:")
        .select_related("yayin").defer("word", "pdf")
    }
    if not published:
        return {}
    streams = {
        d.kapsam: d for d in docs.filter(kapsam__startswith="sozlesme:")
        .only("kapsam", "durum").annotate(version=Max("surumler__no"))
    }
    result = {}
    for c in contracts.select_related("sozlesmebelgesi__surum__dosya").defer(
        "ek1_docx_snapshot", "ek2_docx_snapshot", "onaya_sunulan_ek1_docx",
        "sozlesmebelgesi__ek1_pdf", "sozlesmebelgesi__ek2_pdf", "sozlesmebelgesi__icerik",
        "sozlesmebelgesi__surum__dosya__pdf", "sozlesmebelgesi__surum__dosya__word",
    ):
        if not eligible(c):
            continue
        scope = f"eczane:{c.eczane_id}"
        if scope not in published:
            scope = "standart"
        source = published.get(scope)
        if not source:
            continue
        stream = streams.get(f"sozlesme:{c.pk}")
        if stream and stream.durum == "Revizyon taslağı":
            result[str(c.pk)] = {"review": True}
            continue
        current = getattr(getattr(c, "sozlesmebelgesi", None), "surum", None)
        if current and all(current.icerik.get(k) == source.icerik.get(k) for k in ("parts", "header", "footer")):
            continue
        custom = bool(stream or (current and current.dosya.kapsam != scope))
        result[str(c.pk)] = {
            "revision": source.pk, "version": source.no, "specific": scope != "standart",
            "custom": custom, "stage": custom or protected(c),
            "expected": [current.pk if current else None, stream.version if stream else 0, protected(c)],
        }
    return result


def distribute(source, ids, expected, overwrite, *, author=None):
    if not isinstance(ids, list) or not all(type(i) is int for i in ids) or len(set(ids)) != len(ids):
        raise ValidationError({"detail": "Geçersiz sözleşme seçimi."})
    if not ids:
        return {}
    scope = source.dosya.kapsam
    if source.dosya.aile != "eczane" or not (scope == "standart" or scope.startswith("eczane:")):
        raise ValidationError({"detail": "Yalnız eczane şablonları sözleşmelere uygulanabilir."})
    contracts = list(Sozlesme.objects.select_for_update().filter(pk__in=ids).order_by("pk"))
    if len(contracts) != len(ids) or not isinstance(expected, dict):
        raise ValidationError({"detail": "Sözleşme listesi değişti. Yenileyin."})
    results = {"updated": 0, "staged": 0}
    for c in contracts:
        if not eligible(c) or scope not in ("standart", f"eczane:{c.eczane_id}"):
            raise ValidationError({"detail": f"SZ-{c.pk} bu yayın kapsamına uygun değil."})
        link = SozlesmeBelgesi.objects.filter(sozlesme=c).select_related("surum__dosya").first()
        stream = Dosya.objects.select_for_update().filter(aile="eczane", kapsam=f"sozlesme:{c.pk}").first()
        version = stream.surumler.order_by("-no").values_list("no", flat=True).first() if stream else 0
        if expected.get(str(c.pk)) != [getattr(link, "surum_id", None), version, protected(c)]:
            raise ValidationError({"detail": f"SZ-{c.pk} değişti. Listeyi yenileyin."})
        custom = stream or (link and link.surum_id and link.surum.dosya.kapsam != scope)
        if custom and overwrite is not True:
            raise ValidationError({"detail": "Özel metinlerin değiştirilmesini ayrıca onaylayın."})
        if not stream:
            stream = Dosya.objects.create(
                aile="eczane", kapsam=f"sozlesme:{c.pk}", baslik=f"SZ-{c.pk} · {c.eczane.ad}"[:180]
            )
        stage = protected(c) or bool(custom)
        stream.kaynak = source
        stream.durum = "Revizyon taslağı" if stage else "Uygulandı"
        rev = stream.surumler.create(
            no=version + 1,
            icerik={
                **source.icerik,
                "contract": c.pk,
                "pharmacy": c.eczane_id,
                "title": stream.baslik,
                "campaign": None,
                "source_revision": source.pk,
            },
            yazar=author or source.yazar,
            gerekce="Sözleşmeler listesinden yeni sürüm uygulandı" if author else source.gerekce,
            islem=stream.durum,
        )
        if not stage:
            activate(c, rev)
            stream.yayin = rev
        stream.save()
        results["staged" if stage else "updated"] += 1
    return results


def sponsor_drafts(source, ids, expected):
    """A new document for each selected campaign. Never unlock an archived record."""
    import uuid

    from apps.campaigns.models import Campaign

    if (
        not isinstance(ids, list)
        or not all(type(i) is int for i in ids)
        or len(set(ids)) != len(ids)
        or not isinstance(expected, dict)
    ):
        raise ValidationError({"detail": "Geçersiz belge seçimi."})
    if not ids:
        return {}
    parent = source.dosya
    records = list(
        Dosya.objects.select_for_update()
        .filter(pk__in=ids, aile=parent.aile, kapsam__startswith="kayit:")
        .order_by("id")
    )
    if len(records) != len(ids):
        raise ValidationError({"detail": "Belge listesi değişti."})
    for record in records:
        last = record.surumler.order_by("-no").first()
        campaign = Campaign.objects.filter(pk=last.icerik.get("campaign")).first()
        if (
            not campaign
            or parent.kapsam not in ("standart", "sponsor:" + campaign.advertiser_name.strip().casefold())
            or expected.get(str(record.id)) != last.no
        ):
            raise ValidationError({"detail": "Kampanyayı ve belge sürümünü yeniden kontrol edin."})
        draft = Dosya.objects.create(
            aile=parent.aile,
            kapsam=f"kayit:{uuid.uuid4()}",
            kaynak=source,
            baslik=f"Revizyon · B{record.pk} · {record.baslik}"[:180],
            durum="Revizyon taslağı",
        )
        draft.surumler.create(
            no=1,
            yazar=source.yazar,
            islem=draft.durum,
            gerekce=source.gerekce,
            icerik={
                **source.icerik,
                "title": draft.baslik,
                "campaign": str(campaign.pk),
                "previous_revision": last.id,
            },
        )
    return {"updated": 0, "staged": len(records)}
