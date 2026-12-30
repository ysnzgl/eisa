"""Abonelik API serializer'ları."""
from __future__ import annotations

import re
from decimal import Decimal

from rest_framework import serializers
from .contract_versions import CURRENT_VERSION, SMS_VERSIONS, FORM_FIELDS

from .models import (
    CihazOdemePlani,
    Fatura,
    FaturaKalemi,
    FaturaIslem,
    FaturaPdf,
    FiyatTanimi,
    Odeme,
    Sozlesme,
    SozlesmeTalebi,
    SozlesmeUzatma,
)


class FiyatTanimiSerializer(serializers.ModelSerializer):
    class Meta:
        model = FiyatTanimi
        fields = (
            "id", "cihaz_fiyatlari", "abonelik_bedeli", "cihaz_kira_bedeli", "acma_kapama_bedeli", "iptal_ceza_orani",
            "gecerlilik_baslangic", "aciklama", "olusturulma_tarihi", "abonelik_kdv_orani", "cihaz_kdv_orani",
        )
        read_only_fields = ("id", "olusturulma_tarihi")

    def validate_cihaz_fiyatlari(self, value):
        from .contract_versions import default_matrix
        matrix = default_matrix()
        if not isinstance(value, dict) or value.keys() != matrix.keys():
            raise serializers.ValidationError("Her ekran boyutu için fiyat girin.")
        amount = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=Decimal("0.01"))
        for size, row in value.items():
            if not isinstance(row, dict) or row.keys() != matrix[size].keys():
                raise serializers.ValidationError("Peşin, 2 ve 4 ay toplam fiyatlarını girin.")
            matrix[size] = {term: str(amount.run_validation(price)) for term, price in row.items()}
        return matrix

    def to_representation(self, instance):
        from .contract_versions import default_matrix
        result = super().to_representation(instance)
        result["cihaz_fiyatlari"] = result["cihaz_fiyatlari"] or default_matrix()
        return result

    def validate_abonelik_bedeli(self, v):
        if v is None or v < 0:
            raise serializers.ValidationError("Abonelik bedeli 0 veya üzeri olmalı.")
        return v

    def validate_cihaz_kira_bedeli(self, v):
        if v is None or v < 0:
            raise serializers.ValidationError("Cihaz kira bedeli 0 veya üzeri olmalı.")
        return v

    def validate_acma_kapama_bedeli(self, v):
        if v is None or v < 0:
            raise serializers.ValidationError("Açma/kapama bedeli 0 veya üzeri olmalı.")
        return v

    def validate_iptal_ceza_orani(self, v):
        if v is None or v < 0:
            raise serializers.ValidationError("Ceza çarpanı 0 veya üzeri olmalı.")
        return v

    def validate_gecerlilik_baslangic(self, value):
        import datetime as _dt
        # Aynı tarihe birden fazla tanım girilemesin.
        qs = FiyatTanimi.objects.filter(gecerlilik_baslangic=value)
        if self.instance:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError(
                "Bu tarih için zaten bir fiyat tanımı mevcut."
            )
        # En yakın önceki tanımdan en az 1 ay sonra olmalı.
        onceki = (
            FiyatTanimi.objects.filter(gecerlilik_baslangic__lt=value)
            .order_by("-gecerlilik_baslangic")
            .first()
        )
        if onceki:
            from apps.abonelik.services import add_months
            en_erken = add_months(onceki.gecerlilik_baslangic, 1)
            if value < en_erken:
                raise serializers.ValidationError(
                    f"Yeni fiyat tanımı, önceki tanımdan en az 1 ay sonra olmalıdır "
                    f"(en erken: {en_erken})."
                )
        return value


class FaturaKalemiSerializer(serializers.ModelSerializer):
    tip_display = serializers.CharField(source="get_tip_display", read_only=True)

    class Meta:
        model = FaturaKalemi
        fields = ("id", "tip", "tip_display", "cihaz_plani", "taksit_no", "tutar",
                  "matrah", "kdv_orani", "kdv_tutari", "tevkifat_orani",
                  "tevkifat_tutari", "aciklama")
        read_only_fields = fields


class CihazOdemePlaniSerializer(serializers.ModelSerializer):
    baslangic_tarihi = serializers.DateField(required=False)
    taksit_sayisi = serializers.IntegerField(required=False, min_value=0, max_value=12)
    toplam_tutar = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    taksit_tutari = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    cihaz_kdv_tutari = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    tevkifat_tutari = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    kdv_dahil_toplam = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    kdv_dahil_taksit = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    odeme_tutari = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    odeme_tipi = serializers.CharField(read_only=True)
    odeme_etiketi = serializers.CharField(read_only=True)
    durum_display = serializers.CharField(source="get_durum_display", read_only=True)

    class Meta:
        model = CihazOdemePlani
        fields = (
            "id", "sozlesme", "tip", "adet", "cihaz_bilgisi", "cihazlar", "cihaz_kdv_orani", "tevkifat_orani",
            "pesin_fiyat", "vade_farki_orani", "taksit_sayisi", "oteleme_ay",
            "birim_satis_bedeli",
            "aylik_kira_bedeli", "tahsis_bedeli", "donanim_degeri",
            "baslangic_tarihi", "durum", "durum_display",
            "ilk_taksit_tarihi", "taksit_gunu",
            "toplam_tutar", "taksit_tutari", "odeme_tipi", "odeme_tutari", "odeme_etiketi",
            "cihaz_kdv_tutari", "tevkifat_tutari", "kdv_dahil_toplam", "kdv_dahil_taksit",
        )
        read_only_fields = ("sozlesme", "birim_satis_bedeli")

    def to_internal_value(self, data):
        data = data.copy()
        for field in ("pesin_fiyat", "aylik_kira_bedeli", "tahsis_bedeli", "donanim_degeri", "ilk_taksit_tarihi", "taksit_gunu"):
            if data.get(field) == "":
                data[field] = None
        return super().to_internal_value(data)

    def validate(self, attrs):
        if attrs.get("taksit_sayisi") == 0:
            attrs["taksit_sayisi"] = 1
        tip = attrs.get("tip") or getattr(self.instance, "tip", CihazOdemePlani.Tip.SATILIK)
        if self.instance is None and "cihaz_kdv_orani" not in attrs:
            from .services import aktif_fiyat
            fiyat = aktif_fiyat(bugun=attrs.get("baslangic_tarihi"))
            if fiyat:
                attrs["cihaz_kdv_orani"] = fiyat.cihaz_kdv_orani
        taksit = attrs.get("taksit_sayisi", getattr(self.instance, "taksit_sayisi", 1))
        if tip == CihazOdemePlani.Tip.SATILIK:
            if attrs.get("pesin_fiyat", getattr(self.instance, "pesin_fiyat", None)) is None:
                raise serializers.ValidationError({"pesin_fiyat": "Satılık cihaz için peşin fiyat zorunludur."})
            if taksit is not None and not (1 <= int(taksit) <= 12):
                raise serializers.ValidationError({"taksit_sayisi": "Taksit sayısı 1–12 arasında olmalıdır."})
        elif tip == CihazOdemePlani.Tip.KIRALIK:
            if self.instance is None or self.instance.tip != tip:
                raise serializers.ValidationError({"tip": "Yeni cihaz planlarında Kiralık yerine Tahsis seçilmelidir."})
            if attrs.get("aylik_kira_bedeli", getattr(self.instance, "aylik_kira_bedeli", None)) is None:
                raise serializers.ValidationError({"aylik_kira_bedeli": "Kiralık cihaz için aylık kira bedeli zorunludur."})
        elif tip == CihazOdemePlani.Tip.TAHSIS:
            attrs["aylik_kira_bedeli"] = None
            attrs["pesin_fiyat"] = None
            attrs["vade_farki_orani"] = 0
            attrs["taksit_sayisi"] = 1
        for field in ("pesin_fiyat", "aylik_kira_bedeli", "tahsis_bedeli", "donanim_degeri", "vade_farki_orani"):
            value = attrs.get(field, getattr(self.instance, field, None))
            if value is not None and value < 0:
                raise serializers.ValidationError({field: "Tutar sıfırdan küçük olamaz."})
        if attrs.get("adet", getattr(self.instance, "adet", 1)) < 1:
            raise serializers.ValidationError({"adet": "Cihaz adedi en az 1 olmalıdır."})
        kdv = attrs.get("cihaz_kdv_orani", getattr(self.instance, "cihaz_kdv_orani", 0))
        if attrs.get("tevkifat_orani", getattr(self.instance, "tevkifat_orani", "")) and not kdv:
            raise serializers.ValidationError({"tevkifat_orani": "Tevkifat için önce KDV oranı seçilmelidir."})
        devices = attrs.get("cihazlar")
        day = attrs.get("taksit_gunu", getattr(self.instance, "taksit_gunu", None))
        if day is not None and not 1 <= day <= 31:
            raise serializers.ValidationError({"taksit_gunu": "Taksit günü 1–31 arasında olmalıdır."})
        if devices and len(devices) != attrs.get("adet", getattr(self.instance, "adet", 1)):
            raise serializers.ValidationError({"cihazlar": "Seçilen seri numarası sayısı cihaz adediyle aynı olmalıdır."})
        if devices and len({device.pk for device in devices}) != len(devices):
            raise serializers.ValidationError({"cihazlar": "Aynı cihaz bir planda tekrar seçilemez."})
        return attrs


def _validate_payment_plan(instance, attrs):
    from copy import copy
    from . import services

    contract = copy(instance) if instance else Sozlesme()
    for field in FaturaPlaniSerializer.Meta.fields:
        if field in attrs:
            setattr(contract, field, attrs[field])
    if attrs.get("tur"):
        contract.tur = attrs["tur"]
    if contract.is_demo:
        if contract.ilk_fatura_odeme_tarihi:
            raise serializers.ValidationError({"ilk_fatura_odeme_tarihi": "Demo için fatura tarihi seçilemez."})
        contract.ozel_fatura_takvimi = attrs["ozel_fatura_takvimi"] = False
        return contract
    if not contract.baslangic_tarihi:
        return contract
    field = "ilk_fatura_odeme_tarihi"
    if instance and field not in attrs and not any(
        key in attrs for key in ("baslangic_tarihi", "oteleme_ay", "tur", "sozlesme_tipi_ay")
    ):
        return contract
    # Varsayılanı yeni başlangıca göre hesapla. Eski kayıtlardaki pasif
    # tarihleri ancak yönetici elle değiştirirse özel takvime geçir.
    contract.ozel_fatura_takvimi = False
    default = services.ilk_kullanim_vadesi(contract)
    due = attrs.get(field, instance.ilk_fatura_odeme_tarihi
                    if instance and instance.ozel_fatura_takvimi else None) or default
    custom = due != default
    contract.ozel_fatura_takvimi = attrs["ozel_fatura_takvimi"] = custom
    contract.ilk_fatura_odeme_tarihi = attrs["ilk_fatura_odeme_tarihi"] = due
    if custom:
        earliest = contract.kullanim_bedeli_baslangic + services.PAYMENT_TERM
        if due < earliest:
            raise serializers.ValidationError({field: f"En erken son ödeme tarihi {earliest:%d.%m.%Y}."})
        if due - services.PAYMENT_TERM >= contract.bitis_tarihi:
            raise serializers.ValidationError({field: "Kesim sözleşme bitiminden önce olmalı."})
        if instance and not instance.is_demo and due != services.ilk_kullanim_vadesi(instance):
            last = services.faturalanan_bitis(instance)
            if last and (last >= contract.bitis_tarihi or services.add_months(due, 1) - services.PAYMENT_TERM <= last):
                raise serializers.ValidationError({field:
                    f"Bu dönem zaten faturalanmış. {last:%d.%m.%Y} ve sonrasını kapsayan bir dönem seçin."})
    return contract


class FaturaPlaniSerializer(serializers.ModelSerializer):
    class Meta:
        model = Sozlesme
        fields = ("baslangic_tarihi", "oteleme_ay", "sozlesme_tipi_ay", "ilk_fatura_odeme_tarihi",
                  "aylik_kullanim_bedeli", "kdv_orani", "tevkifat_orani")

    def validate(self, attrs):
        if not attrs.get("sozlesme_tipi_ay") or attrs.get("oteleme_ay", 0) > 36:
            raise serializers.ValidationError({"detail": "Süre ve öteleme değerlerini kontrol edin."})
        self.contract = _validate_payment_plan(self.instance, attrs)
        return attrs


class SozlesmeSerializer(serializers.ModelSerializer):
    teslim_surumu = serializers.IntegerField(read_only=True, allow_null=True)
    def to_representation(self, instance):
        from .services import ilk_kullanim_vadesi
        data = super().to_representation(instance)
        data["ilk_fatura_odeme_tarihi"] = None if instance.is_demo else str(ilk_kullanim_vadesi(instance))
        return data

    onay_gerekli = serializers.BooleanField(read_only=True)
    eczane_ad = serializers.CharField(source="eczane.ad", read_only=True)
    toplam_ay = serializers.IntegerField(read_only=True)
    toplam_gun = serializers.IntegerField(read_only=True)
    kalan_gun = serializers.IntegerField(read_only=True)
    suresi_doldu = serializers.BooleanField(read_only=True)
    etkin_durum = serializers.CharField(read_only=True)
    kullanim_bedeli_baslangic = serializers.DateField(read_only=True)
    bitis_tarihi = serializers.DateField(read_only=True)
    tur_display = serializers.CharField(source="get_tur_display", read_only=True)
    tip_display = serializers.CharField(source="get_sozlesme_tipi_ay_display", read_only=True)
    durum_display = serializers.CharField(source="get_durum_display", read_only=True)
    cihaz_planlari = CihazOdemePlaniSerializer(many=True, read_only=True)
    # Vergi / ceza hesapları (salt okunur, modelden türetilir)
    kdv_tutari = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    kdv_dahil_aylik = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    tevkifat_tutari = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    net_odeme = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)

    class Meta:
        model = Sozlesme
        fields = (
            "id", "eczane", "eczane_ad", "tur", "tur_display",
            "silinme_tarihi", "silen",
            "sozlesme_tipi_ay", "tip_display", "demo_gun",
            "baslangic_tarihi", "oteleme_ay", "aylik_kullanim_bedeli",
            "kdv_orani", "tevkifat_orani", "iptal_ceza_orani",
            "eczaci_onay_tarihi", "imza_tipi", "islak_imza_url", "onay_gerekli",
            "cihaz_fiyatlari_snapshot", "ek2_imza_tipi", "teslim_surumu", "ek2_islak_imza_url", "islak_yukleme_tarihi", "ek2_islak_yukleme_tarihi",
            "gercek_imza_tarihi", "sozlesme_surumu", "bolge_snapshot",
            "metin_tarihi", "belge_hash", "eczaci_onay_ip", "eczaci_onay_cihaz",
            "eczaci_onay_surumu", "onay_kayit_no", "onemli_hukumler_onay_tarihi",
            "sponsorluk_tarifeleri_snapshot",
            "cihaz_durumu", "cihaz_kira_bedeli",
            "ek_ay_toplam", "ek_gun_toplam", "onceki_sozlesme",
            "durum", "durum_display", "notlar",
            "toplam_ay", "toplam_gun", "kalan_gun", "suresi_doldu", "etkin_durum",
            "kullanim_bedeli_baslangic", "bitis_tarihi",
            "cihaz_planlari",
            "kdv_tutari", "kdv_dahil_aylik", "tevkifat_tutari", "net_odeme", "iptal_ceza_tutari",
        ) + FORM_FIELDS
        read_only_fields = ("cihaz_fiyatlari_snapshot", "ek2_imza_tipi", "ek_ay_toplam", "ek_gun_toplam", "eczaci_onay_tarihi",
                            "silinme_tarihi", "silen",
                            "metin_tarihi", "belge_hash", "eczaci_onay_ip", "eczaci_onay_cihaz",
                            "eczaci_onay_surumu", "onay_kayit_no", "onemli_hukumler_onay_tarihi",
                            "islak_yukleme_tarihi", "ek2_islak_yukleme_tarihi",
                            "bolge_snapshot", "sponsorluk_tarifeleri_snapshot", "sozlesme_surumu",
                            "islak_imza_url", "ek2_islak_imza_url")

    def validate(self, attrs):
        from apps.abonelik import services

        version = getattr(self.instance, "sozlesme_surumu", CURRENT_VERSION)
        if self.instance and (self.instance.eczaci_onay_tarihi or self.instance.islak_imza_url) and version in SMS_VERSIONS:
            changed = [field for field, value in attrs.items()
                       if field not in ("notlar", "ilk_fatura_odeme_tarihi") and value != getattr(self.instance, field)]
            if changed:
                raise serializers.ValidationError({"detail": "Onaylanmış sözleşme değiştirilemez. Yeni sözleşme oluşturun."})
        if self.instance and (self.instance.eczaci_onay_tarihi or self.instance.islak_imza_url):
            if attrs.get("imza_tipi", self.instance.imza_tipi) != self.instance.imza_tipi:
                raise serializers.ValidationError({"imza_tipi": "İmzalanmış belgenin yöntemi değiştirilemez."})
        if version=="LEGACY-ISLAK" and attrs.get("imza_tipi","ISLAK")!="ISLAK":
            raise serializers.ValidationError({"imza_tipi":"Bu revizyon ıslak imzalıdır."})
        if version in SMS_VERSIONS:
            attrs.setdefault("imza_tipi", getattr(self.instance, "imza_tipi", "DIJITAL"))
            grace = attrs.get("oteleme_ay", getattr(self.instance, "oteleme_ay", 0))
            if not 0 <= grace <= 6:
                raise serializers.ValidationError({"oteleme_ay": "Kullanım bedeli en fazla 6 ay ötelenebilir."})
            if attrs.get("depozito", getattr(self.instance, "depozito", 0)) < 0:
                raise serializers.ValidationError({"depozito": "Depozito sıfırdan küçük olamaz."})
            activation = attrs.get("baslangic_tarihi", getattr(self.instance, "baslangic_tarihi", None))
            if attrs.get("gercek_imza_tarihi") and attrs["gercek_imza_tarihi"] != activation:
                raise serializers.ValidationError({"gercek_imza_tarihi": "Ek-2 imza tarihi Aktivasyon Tarihi ile aynı olmalıdır."})
            attrs["gercek_imza_tarihi"] = activation
            if attrs.get("tur", getattr(self.instance, "tur", "STANDART")) == "STANDART" and attrs.get("sozlesme_tipi_ay", getattr(self.instance, "sozlesme_tipi_ay", 24)) != 24:
                raise serializers.ValidationError({"sozlesme_tipi_ay": "Ek-1 v2 sözleşme süresi 24 ay + ötelemedir."})
            if attrs["imza_tipi"] == "DIJITAL" and attrs.get("eczaci_sms_telefon"):
                from .contract_approval import normalize_mobile
                attrs["eczaci_sms_telefon"] = normalize_mobile(attrs["eczaci_sms_telefon"])
            if attrs.get("odeme_iban"):
                import re
                iban = re.sub(r"\s", "", attrs["odeme_iban"]).upper()
                if not re.fullmatch(r"TR\d{24}", iban):
                    raise serializers.ValidationError({"odeme_iban": "TR ile başlayan 26 karakterli IBAN girin."})
                attrs["odeme_iban"] = iban
        if version == "2026-EK1" and attrs.get("imza_tipi", getattr(self.instance, "imza_tipi", "ISLAK")) == "DIJITAL":
            raise serializers.ValidationError({"imza_tipi": "Yeni belge seti şu anda ıslak imzayla kullanılır; dijital imza entegrasyonu henüz devrede değildir."})

        tur = attrs.get("tur") or getattr(self.instance, "tur", Sozlesme.Tur.STANDART)
        if self.instance is None and tur == Sozlesme.Tur.STANDART:
            fiyat = services.aktif_fiyat(bugun=attrs.get("baslangic_tarihi"))
            if fiyat:
                attrs.setdefault("aylik_kullanim_bedeli", fiyat.abonelik_bedeli)
                attrs.setdefault("kdv_orani", fiyat.abonelik_kdv_orani)
                attrs.setdefault("iptal_ceza_orani", fiyat.iptal_ceza_orani)
        tip = attrs.get("sozlesme_tipi_ay", getattr(self.instance, "sozlesme_tipi_ay", None))
        demo_gun = attrs.get("demo_gun", getattr(self.instance, "demo_gun", None))
        eczane_id = attrs.get("eczane", getattr(self.instance, "eczane", None))
        if hasattr(eczane_id, "pk"):
            eczane_id = eczane_id.pk
        baslangic_tarihi = attrs.get("baslangic_tarihi", getattr(self.instance, "baslangic_tarihi", None))
        oteleme_ay = attrs.get("oteleme_ay", getattr(self.instance, "oteleme_ay", 0))
        ek_ay_toplam = attrs.get("ek_ay_toplam", getattr(self.instance, "ek_ay_toplam", 0))
        ek_gun_toplam = attrs.get("ek_gun_toplam", getattr(self.instance, "ek_gun_toplam", 0))
        cihaz_durumu = attrs.get("cihaz_durumu", getattr(self.instance, "cihaz_durumu", Sozlesme.CihazDurum.TAHSIS))
        cihaz_kira_bedeli = attrs.get("cihaz_kira_bedeli", getattr(self.instance, "cihaz_kira_bedeli", None))
        kdv_orani = attrs.get("kdv_orani", getattr(self.instance, "kdv_orani", 0))
        tevkifat_orani = attrs.get("tevkifat_orani", getattr(self.instance, "tevkifat_orani", ""))
        if kdv_orani not in (0, 1, 10, 20):
            raise serializers.ValidationError({"kdv_orani": "Geçerli KDV oranları: 0, 1, 10, 20."})
        if tevkifat_orani and tevkifat_orani not in dict(Sozlesme.TEVKIFAT_SECENEKLER):
            raise serializers.ValidationError({"tevkifat_orani": "Geçersiz tevkifat oranı."})
        if tevkifat_orani and not kdv_orani:
            raise serializers.ValidationError({"tevkifat_orani": "Tevkifat için önce KDV oranı seçilmelidir."})

        if tur == Sozlesme.Tur.DEMO:
            if not demo_gun or int(demo_gun) < 1 or int(demo_gun) > Sozlesme.DEMO_MAKS_GUN:
                raise serializers.ValidationError({
                    "demo_gun": f"Demo süresi 1–{Sozlesme.DEMO_MAKS_GUN} gün olmalıdır."
                })
            attrs["sozlesme_tipi_ay"] = None
        else:
            if tip not in (12, 24, 36):
                raise serializers.ValidationError({
                    "sozlesme_tipi_ay": "Standart sözleşmede süre 12, 24 veya 36 ay olmalıdır."
                })
            attrs["demo_gun"] = None

        if attrs.get("aylik_kullanim_bedeli", getattr(self.instance, "aylik_kullanim_bedeli", 0)) < 0:
            raise serializers.ValidationError({"aylik_kullanim_bedeli": "Bedel sıfırdan küçük olamaz."})
        _validate_payment_plan(self.instance, attrs)
        if cihaz_durumu == Sozlesme.CihazDurum.KIRALIK and (
            self.instance is None or self.instance.cihaz_durumu != cihaz_durumu
        ):
            raise serializers.ValidationError({
                "cihaz_durumu": "Yeni sözleşmelerde Kiralık yerine Tahsis seçilmelidir."
            })
        elif cihaz_durumu != Sozlesme.CihazDurum.KIRALIK:
            attrs["cihaz_kira_bedeli"] = "0.00"

        # Aynı eczane için AKTIF sözleşme tarih aralığı çakışması engeli.
        if eczane_id and baslangic_tarihi and attrs.get("durum", getattr(self.instance, "durum", Sozlesme.Durum.AKTIF)) == Sozlesme.Durum.AKTIF:
            cakisan = services.cakisan_aktif_sozlesme(
                eczane_id=eczane_id,
                tur=tur,
                baslangic_tarihi=baslangic_tarihi,
                sozlesme_tipi_ay=tip,
                demo_gun=demo_gun,
                oteleme_ay=oteleme_ay or 0,
                ek_ay_toplam=ek_ay_toplam or 0,
                ek_gun_toplam=ek_gun_toplam or 0,
                exclude_id=self.instance.pk if self.instance else None,
            )
            if cakisan is not None:
                raise serializers.ValidationError({
                    "baslangic_tarihi": (
                        "Bu eczane için seçilen tarih aralığında aktif sözleşme zaten var "
                        f"(#{cakisan.pk}: {cakisan.baslangic_tarihi} - {cakisan.bitis_tarihi})."
                    )
                })
        return attrs


class SozlesmeUzatmaSerializer(serializers.ModelSerializer):
    olusturan_adi = serializers.CharField(source="olusturan.username", read_only=True, default="")

    class Meta:
        model = SozlesmeUzatma
        fields = ("id", "sozlesme", "ek_ay", "ek_gun", "is_iptal",
                  "neden", "iptal_nedeni", "olusturan_adi", "olusturulma_tarihi")
        read_only_fields = fields


class SozlesmeUzatSerializer(serializers.Serializer):
    """Sözleşme uzatma isteği gövdesi."""

    ek_ay = serializers.IntegerField(required=False, min_value=1, allow_null=True)
    ek_gun = serializers.IntegerField(required=False, min_value=1, allow_null=True)
    neden = serializers.CharField(required=False, allow_blank=True, default="")



class FaturaIslemSerializer(serializers.ModelSerializer):
    yapan = serializers.CharField(source="olusturan.username", read_only=True, default="")
    islem_display = serializers.CharField(source="get_islem_display", read_only=True)

    class Meta:
        model = FaturaIslem
        fields = ("id", "islem", "islem_display", "neden", "yapan", "olusturulma_tarihi", "onceki", "sonraki")
        read_only_fields = fields


class ManuelKalemSerializer(serializers.Serializer):
    matrah = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=Decimal("0.01"))
    kdv_orani = serializers.ChoiceField(choices=Sozlesme.KdvOrani.choices, required=False)
    tevkifat_orani = serializers.ChoiceField(choices=Sozlesme.TEVKIFAT_SECENEKLER, required=False)


class ManuelFaturaSerializer(serializers.Serializer):
    sozlesme = serializers.IntegerField(min_value=1)
    kaynak_fatura = serializers.IntegerField(min_value=1, required=False)
    donem = serializers.RegexField(r"^[1-9]\d{3}-(0[1-9]|1[0-2])$",
                                   error_messages={"invalid": "Dönemi YYYY-AA biçiminde girin."})
    kesim_tarihi = serializers.DateField()
    vade_tarihi = serializers.DateField()
    aciklama = serializers.CharField(max_length=255, required=False, allow_blank=True, default="")
    abonelik = ManuelKalemSerializer(required=False)
    cihaz = ManuelKalemSerializer(required=False)
    cihaz_plani = serializers.IntegerField(min_value=1, required=False)

    def validate(self, attrs):
        if "abonelik" not in attrs and "cihaz" not in attrs:
            raise serializers.ValidationError("Abonelik veya cihaz bedeli girin.")
        if "cihaz_plani" in attrs and "cihaz" not in attrs:
            raise serializers.ValidationError("Cihaz planı için cihaz bedeli girin.")
        if attrs["vade_tarihi"] < attrs["kesim_tarihi"]:
            raise serializers.ValidationError("Son ödeme tarihi kesim tarihinden önce olamaz.")
        return attrs


class FaturaDuzeltSerializer(serializers.Serializer):
    neden = serializers.CharField(max_length=500, allow_blank=False, trim_whitespace=True)
    surum = serializers.IntegerField(min_value=1)
    onizleme_anahtari = serializers.CharField(required=False, default="", max_length=64)


class FaturaPdfYukleSerializer(serializers.Serializer):
    belge = serializers.FileField(max_length=255)
    surum = serializers.IntegerField(min_value=1)

    def validate_belge(self, belge):
        if not belge.name.lower().endswith(".pdf"):
            raise serializers.ValidationError("Lütfen bir PDF dosyası seçin.")
        if belge.size > 10 * 1024 * 1024:
            raise serializers.ValidationError("PDF boyutu 10 MB'ı aşamaz.")
        header = belge.read(8)
        belge.seek(max(0, belge.size - 1024))
        tail = belge.read()
        belge.seek(0)
        if not re.fullmatch(rb"%PDF-[12]\.\d", header) or not tail.rstrip().endswith(b"%%EOF"):
            raise serializers.ValidationError("PDF dosyası geçersiz veya eksik.")
        belge.content_type = "application/pdf"
        return belge


class FaturaPdfSerializer(serializers.ModelSerializer):
    class Meta:
        model = FaturaPdf
        fields = ("olusturulma_tarihi", "boyut")
        read_only_fields = fields


class FaturaSerializer(serializers.ModelSerializer):
    eczane_ad = serializers.CharField(source="eczane.ad", read_only=True)
    tip_display = serializers.CharField(source="get_tip_display", read_only=True)
    durum_display = serializers.CharField(source="get_durum_display", read_only=True)
    kalemler = FaturaKalemiSerializer(many=True, read_only=True)
    islemler = FaturaIslemSerializer(many=True, read_only=True)
    orijinal_pdf = FaturaPdfSerializer(read_only=True)
    aktif_tahsilat_var = serializers.SerializerMethodField()

    def get_aktif_tahsilat_var(self, obj):
        return any(o.geri_alinma_tarihi is None for o in obj.odemeler.all())

    class Meta:
        model = Fatura
        fields = (
            "id", "eczane", "eczane_ad", "sozlesme", "cihaz_plani",
            "tip", "tip_display", "donem", "taksit_no", "tutar",
            "kesim_tarihi", "hizmet_baslangic", "hizmet_bitis",
            "kullanim_tam_ay", "kullanim_ek_gun", "kullanim_baz_gun",
            "matrah", "kdv_tutari", "tevkifat_tutari", "vade_tarihi",
            "durum", "durum_display", "odenme_tarihi", "aciklama",
            "orijinal_pdf", "manuel", "silinme_tarihi",
            "kalemler", "surum", "iptal_nedeni", "iptal_tarihi", "islemler", "aktif_tahsilat_var",
        )
        read_only_fields = fields


class OdemeSerializer(serializers.ModelSerializer):
    yontem_display = serializers.CharField(source="get_yontem_display", read_only=True)
    fatura_donem = serializers.CharField(source="fatura.donem", read_only=True)
    fatura_tip = serializers.CharField(source="fatura.get_tip_display", read_only=True)
    eczane_ad = serializers.CharField(source="fatura.eczane.ad", read_only=True)

    class Meta:
        model = Odeme
        fields = ("id", "fatura", "fatura_donem", "fatura_tip", "eczane_ad",
                  "tutar", "yontem", "yontem_display", "aciklama", "odeme_tarihi",
                  "geri_alinma_tarihi", "geri_alma_nedeni")
        read_only_fields = ("id", "tutar", "odeme_tarihi")


class OdemeYapSerializer(serializers.Serializer):
    """'Ödeme Yap' isteği gövdesi."""

    yontem = serializers.ChoiceField(
        choices=Odeme.Yontem.choices, default=Odeme.Yontem.KREDI_KARTI
    )
    aciklama = serializers.CharField(required=False, allow_blank=True, default="")

    def validate(self, attrs):
        # Manuel ödemelerde açıklama zorunlu.
        if attrs.get("yontem") == Odeme.Yontem.MANUEL and not attrs.get("aciklama", "").strip():
            raise serializers.ValidationError({"aciklama": "Manuel ödemede açıklama zorunludur."})
        return attrs


class SozlesmeTalebiSerializer(serializers.ModelSerializer):
    eczane_ad = serializers.CharField(source="eczane.ad", read_only=True)
    tip_display = serializers.CharField(source="get_talep_tipi_display", read_only=True)
    durum_display = serializers.CharField(source="get_durum_display", read_only=True)

    class Meta:
        model = SozlesmeTalebi
        fields = (
            "id", "eczane", "eczane_ad", "talep_tipi", "tip_display",
            "durum", "durum_display", "hedef_sozlesme",
            "istenen_tur", "istenen_tip_ay", "istenen_demo_gun", "ek_ay", "ek_gun",
            "aciklama", "red_nedeni", "karar_tarihi", "olusan_sozlesme",
            "olusturulma_tarihi",
        )
        read_only_fields = fields


class SozlesmeTalebiCreateSerializer(serializers.ModelSerializer):
    """Eczacının talep oluşturma gövdesi."""

    class Meta:
        model = SozlesmeTalebi
        fields = (
            "talep_tipi", "hedef_sozlesme",
            "istenen_tur", "istenen_tip_ay", "istenen_demo_gun", "ek_ay", "ek_gun",
            "aciklama",
        )

    def validate(self, attrs):
        tip = attrs.get("talep_tipi")
        if tip == SozlesmeTalebi.Tip.YENI:
            if attrs.get("istenen_tur") == Sozlesme.Tur.DEMO:
                g = attrs.get("istenen_demo_gun")
                if not g or g < 1 or g > Sozlesme.DEMO_MAKS_GUN:
                    raise serializers.ValidationError(
                        {"istenen_demo_gun": f"Demo 1–{Sozlesme.DEMO_MAKS_GUN} gün olmalı."})
            elif attrs.get("istenen_tur") == Sozlesme.Tur.STANDART:
                if attrs.get("istenen_tip_ay") not in (12, 24, 36):
                    raise serializers.ValidationError(
                        {"istenen_tip_ay": "Süre 12, 24 veya 36 ay olmalı."})
            else:
                raise serializers.ValidationError({"istenen_tur": "Sözleşme türü seçin."})
        elif tip == SozlesmeTalebi.Tip.UZATMA:
            if not attrs.get("hedef_sozlesme"):
                raise serializers.ValidationError({"hedef_sozlesme": "Uzatılacak sözleşme gerekli."})
            if not (attrs.get("ek_ay") or attrs.get("ek_gun")):
                raise serializers.ValidationError({"ek_ay": "Ek süre (ay/gün) gerekli."})
        elif tip == SozlesmeTalebi.Tip.IPTAL:
            if not attrs.get("hedef_sozlesme"):
                raise serializers.ValidationError({"hedef_sozlesme": "İptal edilecek sözleşme gerekli."})
        return attrs


class TalepKararSerializer(serializers.Serializer):
    """Admin talep kararı (YENI onayında tam sözleşme detayı girilebilir)."""

    imza_tipi = serializers.ChoiceField(choices=Sozlesme.ImzaTipi.choices, required=False)
    onayla = serializers.BooleanField()
    ilk_fatura_odeme_tarihi = serializers.DateField(required=False, allow_null=True)
    eczane_unvani = serializers.CharField(required=False, allow_blank=True, max_length=255)
    eczane_adresi = serializers.CharField(required=False, allow_blank=True)
    eczaci_adi = serializers.CharField(required=False, allow_blank=True, max_length=128)
    eczaci_sms_telefon = serializers.CharField(required=False, allow_blank=True, max_length=20)
    odeme_iban = serializers.CharField(required=False, allow_blank=True, max_length=34)
    odeme_banka = serializers.CharField(required=False, allow_blank=True, max_length=128)
    depozito = serializers.DecimalField(required=False, max_digits=12, decimal_places=2, min_value=0)
    teslim_eden = serializers.CharField(required=False, allow_blank=True, max_length=128)
    teslim_eden_gorev = serializers.CharField(required=False, allow_blank=True, max_length=128)
    teslim_eden_telefon = serializers.CharField(required=False, allow_blank=True, max_length=20)
    teslim_saati = serializers.TimeField(required=False, allow_null=True)
    red_nedeni = serializers.CharField(required=False, allow_blank=True, default="")
    istenen_tur = serializers.ChoiceField(choices=Sozlesme.Tur.choices, required=False, allow_blank=True)
    istenen_tip_ay = serializers.IntegerField(required=False, allow_null=True)
    istenen_demo_gun = serializers.IntegerField(required=False, allow_null=True)
    ek_ay = serializers.IntegerField(required=False, allow_null=True)
    ek_gun = serializers.IntegerField(required=False, allow_null=True)
    aciklama = serializers.CharField(required=False, allow_blank=True, default="")
    baslangic_tarihi = serializers.DateField(required=False, allow_null=True)
    oteleme_ay = serializers.IntegerField(required=False, allow_null=True)
    aylik_kullanim_bedeli = serializers.DecimalField(
        max_digits=12, decimal_places=2, required=False, allow_null=True)
    cihaz_durumu = serializers.ChoiceField(
        choices=Sozlesme.CihazDurum.choices, required=False, allow_blank=True)
    cihaz_kira_bedeli = serializers.DecimalField(
        max_digits=12, decimal_places=2, required=False, allow_null=True)
    pesin_fiyat = serializers.DecimalField(
        max_digits=12, decimal_places=2, required=False, allow_null=True)
    vade_farki_orani = serializers.DecimalField(
        max_digits=6, decimal_places=2, required=False, allow_null=True)
    taksit_sayisi = serializers.IntegerField(required=False, allow_null=True)
    cihaz_baslangic_tarihi = serializers.DateField(required=False, allow_null=True)
    notlar = serializers.CharField(required=False, allow_blank=True, default="")
    kdv_orani = serializers.IntegerField(required=False, allow_null=True)
    tevkifat_orani = serializers.CharField(required=False, allow_blank=True, default="")
    iptal_ceza_orani = serializers.DecimalField(
        max_digits=5, decimal_places=2, required=False, allow_null=True)
    cihaz_planlari = serializers.ListField(
        child=serializers.DictField(), required=False, allow_null=True, default=list
    )

