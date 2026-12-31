"""Eczane ve kiosk serileştiricileri."""
import re

from rest_framework import serializers

from apps.core.iban import IbanField

from .models import Eczane, FizikselCihaz, Kiosk, KioskAudioAsset, KioskEczaneAtama, KioskIdleAudio, KioskProvisioningRequest


def tc_kimlik_gecerli(value: str) -> bool:
    """T.C. kimlik numarası algoritma kontrolü (11 hane, ilk hane 0 değil, 2 kontrol hanesi)."""
    if not re.fullmatch(r"[1-9]\d{10}", value):
        return False
    d = [int(c) for c in value]
    if ((sum(d[0:9:2]) * 7) - sum(d[1:8:2])) % 10 != d[9]:
        return False
    return sum(d[:10]) % 10 == d[10]


class EczaneSerializer(serializers.ModelSerializer):
    """Eczane CRUD serileştiricisi. Lookup id'lerini direkt alir; isimleri read-only doner.

    Kimlik/iletişim alanları (adres, eczacı, TC, vergi dairesi/no, telefon, e-posta)
    zorunludur; model tarafında eski kayıtlar için boş bırakılabilir durumdadır.
    """

    iban = IbanField(required=False, allow_blank=True, max_length=34)
    il_adi = serializers.CharField(source="il.ad", read_only=True)
    ilce_adi = serializers.CharField(source="ilce.ad", read_only=True)
    vergi_dairesi_adi = serializers.CharField(source="vergi_dairesi.ad", read_only=True, default="")
    kiosk_sayisi = serializers.IntegerField(read_only=True, default=0)
    aktif_sozlesme = serializers.SerializerMethodField()
    odeme_durumu = serializers.SerializerMethodField()
    # Eczane oluştururken birlikte gönderilen sözleşme (atomik oluşturma).
    sozlesme = serializers.DictField(write_only=True, required=False)

    class Meta:
        model = Eczane
        fields = [
            "id",
            "ad",
            "il",
            "il_adi",
            "ilce",
            "ilce_adi",
            "adres",
            "sahip_adi",
            "tc_no",
            "vergi_dairesi",
            "vergi_dairesi_adi",
            "vergi_no",
            "banka_adi",
            "iban",
            "telefon",
            "eczaci_sms_telefon",
            "eposta",
            "kep_adresi",
            "eczane_kodu",
            "aktif",
            "olusturulma_tarihi",
            "guncellenme_tarihi",
            "surum",
            "kiosk_sayisi",
            "aktif_sozlesme",
            "odeme_durumu",
            "sozlesme",
        ]
        read_only_fields = (
            "id",
            "olusturulma_tarihi",
            "guncellenme_tarihi",
            "surum",
            "kiosk_sayisi",
            "il_adi",
            "ilce_adi",
            "vergi_dairesi_adi",
            "aktif_sozlesme",
            "odeme_durumu",
        )
        extra_kwargs = {
            "adres": {"required": True, "allow_blank": False},
            "sahip_adi": {"required": True, "allow_blank": False},
            "tc_no": {"required": True, "allow_blank": False},
            "vergi_dairesi": {"required": True, "allow_null": False},
            "vergi_no": {"required": True, "allow_blank": False},
            "telefon": {"required": True, "allow_blank": False},
            "eposta": {"required": True, "allow_blank": False},
        }

    def validate_adres(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError("Adres zorunludur.")
        return value

    def validate_sahip_adi(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError("Eczacı adı zorunludur.")
        return value

    def validate_tc_no(self, value):
        value = re.sub(r"\s+", "", value or "")
        if not tc_kimlik_gecerli(value):
            raise serializers.ValidationError("Geçerli bir T.C. kimlik numarası girin.")
        return value

    def validate_vergi_no(self, value):
        value = re.sub(r"\s+", "", value or "")
        if not re.fullmatch(r"\d{10}", value):
            raise serializers.ValidationError("Vergi numarası 10 rakamdan oluşmalıdır.")
        return value

    def validate_telefon(self, value):
        digits = re.sub(r"\D", "", value or "")
        if len(digits) == 12 and digits.startswith("90"):
            digits = digits[2:]
        elif len(digits) == 11 and digits.startswith("0"):
            digits = digits[1:]
        if not re.fullmatch(r"[2-5]\d{9}", digits):
            raise serializers.ValidationError("Geçerli bir telefon numarası girin (örn: 0532 123 45 67).")
        return "0" + digits

    def validate_eczaci_sms_telefon(self, value):
        from apps.abonelik.contract_approval import normalize_mobile

        if not value:
            return ""
        try:
            return normalize_mobile(value)
        except serializers.ValidationError as error:
            raise serializers.ValidationError(error.detail["eczaci_sms_telefon"]) from error

    def validate_eposta(self, value):
        return value.strip().lower()

    def get_aktif_sozlesme(self, obj):
        from apps.abonelik.services import eczane_aktif_sozlesme

        s = eczane_aktif_sozlesme(obj.pk)
        if s is None:
            return None
        return {
            "id": s.pk,
            "tur": s.tur,
            "tur_display": s.get_tur_display(),
            "bitis_tarihi": s.bitis_tarihi,
            "kalan_gun": s.kalan_gun,
        }

    def get_odeme_durumu(self, obj):
        from apps.abonelik.services import odeme_durumu

        return odeme_durumu(obj.pk)



class KioskAudioAssetSerializer(serializers.ModelSerializer):
    class Meta:
        model = KioskAudioAsset
        fields = ("id", "original_name", "content_type", "checksum", "aktif", "olusturulma_tarihi")
        read_only_fields = fields


class KioskIdleAudioSerializer(serializers.ModelSerializer):
    asset_id = serializers.IntegerField(source="audio_asset_id", read_only=True)

    class Meta:
        model = KioskIdleAudio
        fields = ("id", "asset_id", "original_name", "content_type", "sira")
        read_only_fields = fields


class CihazOzetSerializer(serializers.ModelSerializer):
    eczane_ad = serializers.CharField(source="eczane.ad", read_only=True)

    class Meta:
        model = FizikselCihaz
        fields = ("id", "seri_no", "marka", "model", "ekran_boyutu", "aktif", "eczane", "eczane_ad")


class KioskSerializer(serializers.ModelSerializer):
    """Kiosk serileştiricisi. uygulama_anahtari salt-okunur (server uretir)."""

    eczane_adi = serializers.CharField(source="eczane.ad", read_only=True)
    il_id      = serializers.IntegerField(source="eczane.il_id", read_only=True)
    il_adi     = serializers.CharField(source="eczane.il.ad", read_only=True)
    ilce_id    = serializers.IntegerField(source="eczane.ilce_id", read_only=True)
    ilce_adi   = serializers.CharField(source="eczane.ilce.ad", read_only=True)
    fiziksel_cihaz = CihazOzetSerializer(read_only=True, allow_null=True)
    fiziksel_cihaz_id = serializers.IntegerField(write_only=True, required=False, min_value=1)
    atama_gecmisi = serializers.SerializerMethodField()
    idle_audio_files = KioskIdleAudioSerializer(many=True, read_only=True)

    def get_atama_gecmisi(self, obj):
        return KioskEczaneAtamaSerializer(
            obj.eczane_atamalari.select_related("eczane", "tasiyan_admin").all(), many=True
        ).data

    def validate(self, attrs):
        if self.instance is None and "fiziksel_cihaz_id" not in attrs:
            raise serializers.ValidationError({"fiziksel_cihaz_id": "Kayıtlı cihaz seçin."})
        if self.instance and "fiziksel_cihaz_id" in attrs:
            raise serializers.ValidationError({"fiziksel_cihaz_id": "Cihaz eşleştirme işlemini kullanın."})
        if self.instance and "eczane" in attrs and attrs["eczane"].pk != self.instance.eczane_id:
            raise serializers.ValidationError({"eczane": "Eczane değişikliği için Başka Eczaneye Taşı işlemini kullanın."})
        values = {
            "interaction_timeout_seconds": getattr(self.instance, "interaction_timeout_seconds", 20),
            "idle_content_min_seconds": getattr(self.instance, "idle_content_min_seconds", 10),
            "idle_content_max_seconds": getattr(self.instance, "idle_content_max_seconds", 12),
            "idle_content_refresh_seconds": getattr(self.instance, "idle_content_refresh_seconds", 300),
            "idle_audio_delay_seconds": getattr(self.instance, "idle_audio_delay_seconds", 1200),
            "idle_audio_repeat_seconds": getattr(self.instance, "idle_audio_repeat_seconds", 300),
            "idle_audio_schedule_mode": getattr(self.instance, "idle_audio_schedule_mode", "ALL_DAY"),
        }
        values.update({key: attrs[key] for key in values if key in attrs})
        ranges = {
            "interaction_timeout_seconds": (5, 3600),
            "idle_content_min_seconds": (5, 300),
            "idle_content_max_seconds": (5, 300),
            "idle_content_refresh_seconds": (30, 3600),
            "idle_audio_delay_seconds": (60, 86400),
            "idle_audio_repeat_seconds": (60, 86400),
        }
        errors = {}
        for field, (minimum, maximum) in ranges.items():
            if not minimum <= values[field] <= maximum:
                errors[field] = f"Değer {minimum} ile {maximum} saniye arasında olmalıdır."
        if values["idle_content_min_seconds"] > values["idle_content_max_seconds"]:
            errors["idle_content_max_seconds"] = "Maksimum süre minimum süreden küçük olamaz."
        if errors:
            raise serializers.ValidationError(errors)
        return attrs

    class Meta:
        model = Kiosk
        fields = [
            "fiziksel_cihaz", "fiziksel_cihaz_id",
            "id",
            "eczane",
            "eczane_adi",
            "il_id",
            "il_adi",
            "ilce_id",
            "ilce_adi",
            "ad",
            "mac_adresi",
            "uygulama_anahtari",
            "aktif",
            "son_goruldu",
            "is_online",
            "last_ip",
            "kiosk_build_number",
            "interaction_timeout_seconds",
            "idle_content_min_seconds",
            "idle_content_max_seconds",
            "idle_content_refresh_seconds",
            "idle_audio_delay_seconds",
            "idle_audio_repeat_seconds",
            "idle_audio_schedule_mode",
            "idle_audio_play_on_duty",
            "idle_audio_enabled",
            "idle_audio_countdown_visible",
            "idle_audio_media_url",
            "idle_audio_original_name",
            "idle_audio_files",
            # Faz 4/5: DOOH playlist version bilgisi (read-only)
            "last_playlist_version",
            "applied_playlist_version",
            "playlist_applied_at",
            "applied_horizon_start",
            "applied_horizon_end",
            "olusturulma_tarihi",
            "guncellenme_tarihi",
            "surum",
            "atama_gecmisi",
        ]
        read_only_fields = (
            "id",
            "uygulama_anahtari",
            "son_goruldu",
            "last_ip",
            "kiosk_build_number",
            "idle_audio_media_url",
            "idle_audio_original_name",
            "idle_audio_files",
            "olusturulma_tarihi",
            "guncellenme_tarihi",
            "surum",
            "eczane_adi",
            "il_id", "il_adi", "ilce_id", "ilce_adi",
            "last_playlist_version",
            "applied_playlist_version",
            "playlist_applied_at",
            "applied_horizon_start",
            "applied_horizon_end",
            "atama_gecmisi",
        )


class KioskEczaneAtamaSerializer(serializers.ModelSerializer):
    eczane_adi = serializers.CharField(source="eczane.ad", read_only=True)
    tasiyan_admin_adi = serializers.CharField(source="tasiyan_admin.get_full_name", read_only=True, default="")

    class Meta:
        model = KioskEczaneAtama
        fields = ["id", "eczane", "eczane_adi", "baslangic_zamani", "bitis_zamani", "tasima_nedeni", "tasiyan_admin_adi"]
        read_only_fields = fields


class KioskTransferSerializer(serializers.Serializer):
    eczane_id = serializers.IntegerField()
    tasima_nedeni = serializers.CharField(max_length=250, required=False, allow_blank=True, default="")


# ── KioskProvisioningRequest Serializer'ları ─────────────────────────────────

class KioskProvisioningRequestSerializer(serializers.ModelSerializer):
    """
    Onay bekleyen cihaz listesi/detay serileştiricisi (SuperAdmin).

    Güvenlik: fleet_key, provision_secret, token veya ham credential
    alanları bu serializer'a EKLENMEZ.
    """

    fiziksel_cihaz = CihazOzetSerializer(source="kiosk.fiziksel_cihaz", read_only=True, allow_null=True)
    bildirilen_seri = serializers.SerializerMethodField()

    def get_bildirilen_seri(self, obj):
        from .device_inventory import bildirilen_seri
        return bildirilen_seri(obj.device_metadata)

    approved_by_username = serializers.CharField(
        source="approved_by.username", read_only=True, default=None
    )
    rejected_by_username = serializers.CharField(
        source="rejected_by.username", read_only=True, default=None
    )
    first_seen_at = serializers.DateTimeField(source="olusturulma_tarihi", read_only=True)
    kiosk_id = serializers.IntegerField(source="kiosk.id", read_only=True, default=None)
    kiosk_ad = serializers.CharField(source="kiosk.ad", read_only=True, default=None)

    class Meta:
        model = KioskProvisioningRequest
        fields = [
            "id",
            "mac_adresi",
            "hostname",
            "device_metadata", "fiziksel_cihaz", "bildirilen_seri",
            "status",
            "first_seen_at",
            "last_seen_at",
            "request_count",
            "approved_at",
            "approved_by_username",
            "rejected_at",
            "rejected_by_username",
            "rejection_reason",
            "kiosk_id",
            "kiosk_ad",
        ]
        read_only_fields = fields


class FizikselCihazSerializer(serializers.ModelSerializer):
    def to_representation(self, instance):
        data = super().to_representation(instance)
        from .device_inventory import silme_engeli
        data["silme_engeli"] = silme_engeli(instance)
        if hasattr(instance, "sozlesme_planlari"):
            from apps.abonelik.services import cihaz_baglantilari

            data["sozlesmeler"] = cihaz_baglantilari(instance.sozlesme_planlari)
        return data

    eczane_ad = serializers.CharField(source="eczane.ad", read_only=True, default="")
    kiosk_ad = serializers.CharField(source="kiosk.ad", read_only=True, default="")
    kiosk_mac = serializers.CharField(source="kiosk.mac_adresi", read_only=True, default="")

    class Meta:
        model = FizikselCihaz
        fields = ("id", "seri_no", "marka", "model", "ekran_boyutu", "garanti_ay",
                  "donanim_degeri", "eczane", "eczane_ad", "kiosk", "kiosk_ad", "kiosk_mac",
                  "aktif", "notlar", "surum")
        read_only_fields = ("kiosk", "surum")

    def validate_seri_no(self, value):
        value = value.strip().upper()
        qs = FizikselCihaz.objects.filter(seri_no__iexact=value)
        if self.instance:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError("Bu seri numarası zaten kayıtlı.")
        return value

    def validate(self, attrs):
        pharmacy = attrs.get("eczane", getattr(self.instance, "eczane", None))
        if self.instance and self.instance.kiosk_id and (
            not pharmacy or self.instance.kiosk.eczane_id != pharmacy.pk
        ):
            raise serializers.ValidationError({"eczane": "Eşleşmiş cihazın eczanesi kiosk taşıma işlemiyle değiştirilmelidir."})
        if attrs.get("donanim_degeri") is not None and attrs["donanim_degeri"] < 0:
            raise serializers.ValidationError({"donanim_degeri": "Donanım değeri negatif olamaz."})
        return attrs


class KioskProvisioningApproveSerializer(serializers.Serializer):
    """Cihaz onaylama isteği — eczane ve kiosk adı zorunlu."""

    eczane_id = serializers.IntegerField()
    ad = serializers.CharField(max_length=50)
    fiziksel_cihaz_id = serializers.IntegerField(required=False, allow_null=True)


class KioskProvisioningRejectSerializer(serializers.Serializer):
    """Cihaz reddetme isteği — red nedeni opsiyonel."""

    rejection_reason = serializers.CharField(max_length=500, allow_blank=True, default="")

