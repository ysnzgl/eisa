"""Contract-linked, separately versioned device handovers."""

from django.utils import timezone
from lxml import etree, html
from rest_framework import serializers
from rest_framework.exceptions import ValidationError

from .models import SozlesmeBelgesi, TeslimTutanagi
from .render import pdf, word
from .revisions import eligible
from .services import CATALOG, context, fill


class DeliveryForm(serializers.Serializer):
    imza_tipi = serializers.ChoiceField(choices=["DIJITAL", "ISLAK"], default="ISLAK")
    version = serializers.IntegerField(min_value=0)
    tarih = serializers.DateField()
    eden = serializers.CharField(max_length=128)
    gorev = serializers.CharField(max_length=128)
    telefon = serializers.RegexField(
        r"\A[0-9]{10}\Z", trim_whitespace=False,
        error_messages={"invalid": "Telefon tam 10 rakam olmalıdır."},
    )
    alan = serializers.CharField(max_length=128)
    kontroller = serializers.ListField(
        child=serializers.CharField(max_length=500), default=list
    )
    hasar = serializers.ChoiceField(
        choices=["belirsiz", "yok", "var"], default="belirsiz"
    )
    aciklama = serializers.CharField(max_length=1000, allow_blank=True, default="")

    def validate(self, attrs):
        if attrs["hasar"] == "var" and not attrs["aciklama"]:
            raise ValidationError({"detail": "Kusur, hasar veya eksikleri açıklayın."})
        return attrs


def latest(contract):
    return (
        contract.teslim_tutanaklari.defer("pdf", "docx", "html").order_by("-no").first()
    )


def template_for(contract, last):
    if last:
        return last.sablon
    link = (
        SozlesmeBelgesi.objects.filter(sozlesme=contract)
        .select_related("surum")
        .defer("ek1_pdf", "ek2_pdf", "icerik")
        .first()
    )
    source = link.surum.icerik if link and link.surum_id else CATALOG["eczane"]
    return {
        "header": source["header"],
        "footer": source["footer"],
        "parts": [source["parts"][2]],
    }


def checks(tree):
    for row in tree.xpath(".//tr"):
        cells = row.xpath("./td|./th")
        if len(cells) >= 2 and cells[1].text_content().strip() == "☐":
            yield cells[0].text_content().strip(), cells[1]


def details(c):
    last = latest(c)
    template = template_for(c, last)
    values = context(c)
    form = (
        last.form
        if last
        else {
            "eden": c.teslim_eden,
            "gorev": c.teslim_eden_gorev,
            "telefon": c.teslim_eden_telefon,
            "tarih": timezone.localdate().isoformat(),
            "alan": c.eczaci_adi or c.eczane.sahip_adi,
            "hasar": "belirsiz",
            "aciklama": "",
            "kontroller": [],
        }
    )
    form = {k: v for k, v in form.items() if k not in ("saat", "yer")}
    if not c.ek2_islak_imza_url:
        digits = "".join(ch for ch in form["telefon"] if ch in "0123456789")
        if len(digits) == 12 and digits.startswith("90"):
            digits = digits[2:]
        if len(digits) == 11 and digits.startswith("0"):
            digits = digits[1:]
        form["telefon"] = digits if len(digits) == 10 else ""
    return {
        "form": form,
        "version": last.no if last else 0,
        "signed": bool(c.ek2_islak_imza_url or c.ek2_onay_kaniti),
        "imza_tipi": c.ek2_imza_tipi,
        "sms_onay": c.ek2_onay_kaniti.get("zaman"),
        "editable": eligible(c) and not (c.ek2_islak_imza_url or c.ek2_onay_kaniti),
        "checks": [
            label
            for label, _ in checks(
                html.fragment_fromstring(template["parts"][0], create_parent=True)
            )
        ],
        "devices": values.get("cihaz.seriler"),
        "missing": last.eksikler if last else [],
        "history": list(
            c.teslim_tutanaklari.order_by("-no").values(
                "no", "olusturan", "olusturuldu"
            )
        ),
    }


def record_state(c, user, state, version):
    link, _ = SozlesmeBelgesi.objects.get_or_create(sozlesme=c)
    link.teslim = state
    link.gecmis = [
        *link.gecmis,
        dict(
            at=timezone.now().isoformat(),
            by=user.username,
            state=state,
            version=version,
        ),
    ]
    link.save(update_fields=["teslim", "gecmis"])


def create(c, payload, user):
    # Caller locks the subscription until the new snapshot and status are both saved.
    if not eligible(c) or c.ek2_islak_imza_url or c.ek2_onay_kaniti:
        raise ValidationError({"detail": "Bu teslim tutanağı değiştirilemez."})
    form = DeliveryForm(data=payload)
    form.is_valid(raise_exception=True)
    data = dict(form.data)
    last = latest(c)
    no = last.no if last else 0
    if data.pop("version") != no:
        raise ValidationError(
            {"detail": "Teslim tutanağı değişti. Formu yeniden açın."}
        )
    template = template_for(c, last)
    source = template["parts"][0]
    # Old templates stay archived. Only the newly generated handover is simplified.
    source = source.replace("{{sozlesme.aktivasyon}} / {{teslim.saat}}", "{{teslim.tarih}}")
    source = source.replace("Teslim tarihi / saati", "Teslim tarihi")
    source = source.replace("Tarih: {{sozlesme.aktivasyon}}", "Tarih: {{teslim.tarih}}")
    tree = html.fragment_fromstring(source, create_parent="article")
    for row in tree.xpath(".//tr"):
        label = row.xpath("./td|./th")
        if label and label[0].text_content().strip().lower().startswith(("teslim yeri", "teslim saati")):
            row.drop_tree()
    controls = list(checks(tree))
    if set(data["kontroller"]) - {label for label, _ in controls}:
        raise ValidationError(
            {"detail": "Kontrol listesi değişti. Formu yeniden açın."}
        )
    for label, cell in controls:
        if label in data["kontroller"]:
            cell.clear()
            cell.text = "X"
    if "{{teslim.hasar}}" not in source and (
        data["hasar"] != "belirsiz" or data["aciklama"]
    ):
        for node in tree.xpath(".//p"):
            if (
                "Var (açıklayınız)" in node.text_content()
                and "Yok" in node.text_content()
            ):
                node.clear()
                node.text = "{{teslim.hasar}}"
                break
        else:
            etree.SubElement(tree, "p").text = "Teslim notu: {{teslim.hasar}}"
    values = context(c)
    values.update(
        {
            "teslim.alan": data["alan"],
            "teslim.eden": data["eden"],
            "teslim.gorev": data["gorev"],
            "teslim.telefon": data["telefon"],
            "teslim.tarih": form.validated_data["tarih"].strftime("%d.%m.%Y"),
            "teslim.hasar": (
                {"yok": "Yok", "var": "Var", "belirsiz": "Belirtilmedi"}[data["hasar"]]
                + (" — " + data["aciklama"] if data["aciklama"] else "")
            ),
            "eczane.eczaci": data["alan"],
            "eczane.adi": c.eczane_unvani or c.eczane.ad,
        }
    )
    if c.eczaci_onay_tarihi:
        values["sozlesme.onay"] = (
            f"{timezone.localtime(c.eczaci_onay_tarihi):%d.%m.%Y} / {c.onay_kayit_no or ''}"
        )
    if c.imza_tipi != "DIJITAL":
        values["sozlesme.onay"] = (
            c.get_imza_tipi_display() + (" / belge yüklendi" if c.islak_imza_url else " bekleniyor")
        )
    source = "".join(html.tostring(n, encoding="unicode") for n in tree)
    rendered, missing = fill({**template, "parts": [source]}, values)
    label = f"SZ-{c.pk} / Ek-2 / v{no + 1}"
    TeslimTutanagi.objects.create(
        sozlesme=c,
        no=no + 1,
        olusturan=user.username,
        form=data,
        sablon=template,
        html=rendered["parts"][0],
        eksikler=missing[0],
        pdf=pdf(rendered, label),
        docx=word(rendered, label),
    )
    c.ek2_imza_tipi = data["imza_tipi"]
    if c.ek2_imza_tipi == "DIJITAL":
        from apps.abonelik.contract_approval import normalize_mobile
        normalize_mobile(c.eczaci_sms_telefon)
    c.save(update_fields=["ek2_imza_tipi"])
    record_state(c, user, c.get_ek2_imza_tipi_display().replace("İmza", "imza") + " bekliyor", no + 1)
