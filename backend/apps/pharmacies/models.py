"""
Eczane ve Kiosk modelleri.

`Eczane` ve `Kiosk` is-mantigi tablolaridir; `BaseModel`'den turerler
(olusturulma_tarihi, olusturan, guncellenme_tarihi, guncelleyen, surum).

`KioskProvisioningRequest`: Henuz kayitli olmayan kiosk cihazlarinin onay
  bekleyen kayit talepleri. Lifecycle: PENDING → APPROVED/REJECTED.
"""
import uuid

from django.conf import settings
from django.db import models

from apps.core.models import BaseModel


class Eczane(BaseModel):
    """Eczane (kiosk barindiran fiziksel lokasyon)."""

    ad = models.CharField(max_length=255)
    il = models.ForeignKey(
        "lookups.Il", on_delete=models.PROTECT, related_name="eczaneler"
    )
    ilce = models.ForeignKey(
        "lookups.Ilce", on_delete=models.PROTECT, related_name="eczaneler"
    )
    adres = models.TextField(blank=True, default="")
    sahip_adi = models.CharField(max_length=128, blank=True, default="")
    tc_no = models.CharField(
        max_length=11, blank=True, default="",
        help_text="Eczacının T.C. kimlik numarası.",
    )
    vergi_dairesi = models.ForeignKey(
        "lookups.VergiDairesi", on_delete=models.PROTECT, null=True, blank=True,
        related_name="eczaneler",
    )
    vergi_no = models.CharField(
        max_length=20, blank=True, default="",
        help_text="10 haneli vergi kimlik numarası (sözleşmede görünür).",
    )
    telefon = models.CharField(max_length=20, blank=True, default="")
    eczaci_sms_telefon = models.CharField(
        max_length=20, blank=True, default="",
        help_text="Ayrı bir onay numarası yoksa eczanenin cep telefonu kullanılır.",
    )
    banka_adi = models.CharField(max_length=120, blank=True, default="")
    iban = models.CharField(max_length=34, blank=True, default="")
    eposta = models.EmailField(blank=True, default="")
    kep_adresi = models.EmailField(blank=True, default="")
    eczane_kodu = models.CharField(
        max_length=32, unique=True, null=True, blank=True,
        help_text="Elle girilen eczane kodu (opsiyonel).",
    )
    aktif = models.BooleanField(default=True)
    ses_kapali = models.BooleanField(
        default=False, help_text="Yönetici, eczanenin kendi seslerini tümden kapattı.",
    )
    ses_kapatma_nedeni = models.CharField(max_length=250, blank=True, default="")

    class Meta:
        db_table = "eczaneler"
        ordering = ("ad",)
        verbose_name = "Eczane"
        verbose_name_plural = "Eczaneler"

    def __str__(self) -> str:
        return self.ad


class Kiosk(BaseModel):
    """Eczanedeki fiziksel kiosk cihaz. App-Key + MAC eslesmesi ile yetkilenir."""

    eczane = models.ForeignKey(
        Eczane, on_delete=models.CASCADE, related_name="kiosklar"
    )
    ad = models.CharField(max_length=50, unique=False, blank=False, null=False)
    mac_adresi = models.CharField(max_length=17, unique=True)
    device_id = models.CharField(
        max_length=36, unique=True, null=True, blank=True,
        help_text="Kalici cihaz UUID; bootstrap sirasinda kilit (spoofing onlenir)."
    )
    uygulama_anahtari = models.CharField(max_length=128, unique=True)
    aktif = models.BooleanField(default=True)
    son_goruldu = models.DateTimeField(null=True, blank=True)
    is_online = models.BooleanField(default=False)
    last_playlist_version = models.PositiveIntegerField(null=True, blank=True)
    kiosk_build_number = models.CharField(
        max_length=64, blank=True, default="",
        help_text="Kiosk edge'in merkeziye bildirdigi anlasilir build/surum numarasi.",
    )

    # ── Cihaz-bazli davranis ayarlari ───────────────────────────────────────
    # Varsayilanlar mevcut kiosk UI davranisini bire bir korur.
    interaction_timeout_seconds = models.PositiveIntegerField(
        default=20,
        help_text="Etkilesim ekranlarinda islemsizlik sonrasi idle'a donus suresi.",
    )
    idle_content_min_seconds = models.PositiveIntegerField(
        default=10,
        help_text="Idle metin icerigi icin minimum gosterim suresi.",
    )
    idle_content_max_seconds = models.PositiveIntegerField(
        default=12,
        help_text="Idle metin icerigi icin maksimum gosterim suresi.",
    )
    idle_content_refresh_seconds = models.PositiveIntegerField(
        default=300,
        help_text="Lokal UI'nin idle icerik/config yenileme suresi.",
    )
    idle_audio_delay_seconds = models.PositiveIntegerField(
        default=1200,
        help_text="Kesintisiz idle durumunda sesin baslamasi icin beklenecek sure.",
    )
    idle_audio_repeat_seconds = models.PositiveIntegerField(
        default=300,
        help_text="Ilk oynatimdan sonra etkilesime kadar sesler arasinda beklenecek sure.",
    )
    idle_audio_schedule_mode = models.CharField(
        max_length=20,
        choices=(("BUSINESS_HOURS", "Mesai ici (08:00-19:00)"), ("ALL_DAY", "24 saat")),
        default="ALL_DAY",
        help_text="Idle sesin normal gunlerde calacagi zaman araligi.",
    )
    idle_audio_play_on_duty = models.BooleanField(
        default=False,
        help_text="Nobet gunlerinde mesai saati kisitini kaldirir.",
    )
    idle_audio_enabled = models.BooleanField(default=False)
    idle_audio_countdown_visible = models.BooleanField(
        default=False,
        help_text="Idle ses geri sayiminin kiosk ekraninda gorunup gorunmeyecegi.",
    )
    idle_audio_media_url = models.URLField(max_length=1000, blank=True, default="")
    idle_audio_object_key = models.CharField(max_length=500, blank=True, default="")
    idle_audio_checksum = models.CharField(max_length=80, blank=True, default="")
    idle_audio_original_name = models.CharField(max_length=255, blank=True, default="")
    idle_audio_content_type = models.CharField(max_length=100, blank=True, default="")

    # ── Faz 4: V2 fingerprint kaydı ──────────────────────────────────────────
    # {"YYYY-MM-DD": "hex16"} — kiosk+tarih için son başarılı V2 yayın fingerprint'i.
    # Job geçmişi yerine Kiosk satırından okunur; autoritative playlistle tutarlı.
    last_ip = models.GenericIPAddressField(
        null=True, blank=True,
        help_text="Son ping'de tespit edilen kiosk IP adresi.",
    )

    last_v2_fingerprints = models.JSONField(
        default=dict, blank=True,
        help_text="Tarih→fingerprint map. Son başarılı V2 publish'in canonical içerik özeti.",
    )

    # ── Faz 5: ACK / Desired+Applied version ayrımı ───────────────────────────
    applied_playlist_version = models.PositiveIntegerField(
        null=True, blank=True,
        help_text="Kiosk ACK ile raporlanan son başarıyla uygulanan playlist versiyonu.",
    )
    playlist_applied_at = models.DateTimeField(
        null=True, blank=True,
        help_text="Son ACK'in server'a geldiği zaman (server clock).",
    )
    applied_horizon_start = models.DateField(
        null=True, blank=True,
        help_text="Kiosk'un SQLite'a uyguladığı horizon aralığı başlangıcı.",
    )
    applied_horizon_end = models.DateField(
        null=True, blank=True,
        help_text="Kiosk'un SQLite'a uyguladığı horizon aralığı bitişi.",
    )

    # ── Offline-first QR: eczane içi kiosk sıra numarası ─────────────────────
    # Crockford QR kodunun ilk karakteri; 1-31 arası, aynı eczanede benzersiz.
    # Provisioning onayında admin tarafından atanır; kiosk payload'ından alınmaz.
    eczane_kiosk_no = models.PositiveSmallIntegerField(
        null=True, blank=True,
        help_text="Eczane içindeki stabil kiosk sıra numarası (1-31). Crockford QR prefix'i.",
    )

    class Meta:
        db_table = "kiosklar"
        ordering = ("id",)
        verbose_name = "Kiosk"
        verbose_name_plural = "Kiosklar"
        constraints = [
            models.UniqueConstraint(
                fields=["eczane", "eczane_kiosk_no"],
                condition=models.Q(eczane_kiosk_no__isnull=False),
                name="uniq_kiosk_eczane_no",
            ),
            models.CheckConstraint(
                check=(
                    models.Q(eczane_kiosk_no__isnull=True)
                    | (models.Q(eczane_kiosk_no__gte=1) & models.Q(eczane_kiosk_no__lte=31))
                ),
                name="kiosk_eczane_no_range",
            ),
        ]

    def __str__(self) -> str:
        return self.mac_adresi

    # DRF throttle/permission mekanizmasi request.user.is_authenticated cagirir.
    # Kiosk, Django User degildir; bu property 500'u onler.
    @property
    def is_authenticated(self) -> bool:
        return True


class KioskAudioAsset(BaseModel):
    """Merkezi ses kutuphanesinde tekrar kullanilabilen dosya."""

    media_url = models.URLField(max_length=1000, blank=True, default="")
    object_key = models.CharField(max_length=500, unique=True)
    checksum = models.CharField(max_length=80, blank=True, default="")
    original_name = models.CharField(max_length=255)
    content_type = models.CharField(max_length=100)
    aktif = models.BooleanField(default=True)

    class Meta:
        db_table = "kiosk_audio_assets"
        ordering = ("original_name", "id")


class KioskIdleAudio(BaseModel):
    """Bir kioska atanmis, sira ile oynatilacak idle ses dosyasi."""

    kiosk = models.ForeignKey(Kiosk, on_delete=models.CASCADE, related_name="idle_audio_files")
    audio_asset = models.ForeignKey(
        KioskAudioAsset, on_delete=models.PROTECT, related_name="kiosk_atamalari", null=True, blank=True
    )
    media_url = models.URLField(max_length=1000, blank=True, default="")
    object_key = models.CharField(max_length=500)
    checksum = models.CharField(max_length=80, blank=True, default="")
    original_name = models.CharField(max_length=255)
    content_type = models.CharField(max_length=100)
    sira = models.PositiveSmallIntegerField(default=0)

    class Meta:
        db_table = "kiosk_idle_audios"
        ordering = ("sira", "id")
        constraints = [
            models.UniqueConstraint(fields=["kiosk", "sira"], name="uniq_kiosk_idle_audio_sira"),
        ]


class EczaneSesi(BaseModel):
    """Eczacının yüklediği, eczanenin tüm kiosklarında çalan ses.

    Saatli çalma kiosk meşgulse ilk boşta anda yapılır; `GECERLILIK_DAKIKA`
    içinde boşluk oluşmazsa o saat atlanır.
    """

    EN_FAZLA = 5
    EN_FAZLA_ARALIK = 6
    SAATTE_EN_FAZLA = 2
    GECERLILIK_DAKIKA = 30
    # Geciken calma sonrakine yaklassa da saatte en fazla 2 siniri korunur.
    EN_AZ_ARA_DAKIKA = 60 // SAATTE_EN_FAZLA

    class Mod(models.TextChoices):
        SAATLI = "SAATLI", "Seçilen saatlerde"
        DONGU = "DONGU", "Diğer seslerle karışık"
        IKISI = "IKISI", "Hem saatli hem karışık"

    eczane = models.ForeignKey(Eczane, on_delete=models.CASCADE, related_name="sesler")
    ad = models.CharField(max_length=100)
    object_key = models.CharField(max_length=500, unique=True)
    checksum = models.CharField(max_length=80)
    original_name = models.CharField(max_length=255)
    content_type = models.CharField(max_length=100)
    mod = models.CharField(max_length=10, choices=Mod.choices, default=Mod.SAATLI)
    araliklar = models.JSONField(
        default=list, blank=True,
        help_text='İstanbul saati; [{"baslangic": 9, "bitis": 19, "adet": 5}] = 09–19 arası 5 kez.',
    )
    gunler = models.JSONField(default=list, blank=True, help_text="ISO hafta günleri: 1=Pazartesi … 7=Pazar.")
    aktif = models.BooleanField(default=True)
    engellendi = models.BooleanField(default=False, help_text="Yönetici engeli; eczacı kaldıramaz.")
    engel_nedeni = models.CharField(max_length=250, blank=True, default="")

    class Meta:
        db_table = "eczane_sesleri"
        ordering = ("id",)

    def __str__(self) -> str:
        return self.ad

    @property
    def dongude(self) -> bool:
        return self.mod in (self.Mod.DONGU, self.Mod.IKISI)

    @property
    def saatli(self) -> bool:
        return self.mod in (self.Mod.SAATLI, self.Mod.IKISI)

    @property
    def calma_saatleri(self) -> list[str]:
        """Aralıkların başlangıcından itibaren eşit dağıtılmış saatler; bitiş saati hariç."""
        dakikalar = {
            aralik["baslangic"] * 60 + sira * (aralik["bitis"] - aralik["baslangic"]) * 60 // aralik["adet"]
            for aralik in self.araliklar
            for sira in range(aralik["adet"])
        }
        return [f"{dakika // 60:02d}:{dakika % 60:02d}" for dakika in sorted(dakikalar)]


class KioskEczaneAtama(BaseModel):
    """Bir kioskun zaman içindeki eczane sahipliği."""

    kiosk = models.ForeignKey(Kiosk, on_delete=models.CASCADE, related_name="eczane_atamalari")
    eczane = models.ForeignKey(Eczane, on_delete=models.PROTECT, related_name="kiosk_atamalari")
    baslangic_zamani = models.DateTimeField(db_index=True)
    bitis_zamani = models.DateTimeField(null=True, blank=True, db_index=True)
    tasima_nedeni = models.CharField(max_length=250, blank=True, default="")
    tasiyan_admin = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="kiosk_tasimalari"
    )

    class Meta:
        db_table = "kiosk_eczane_atamalari"
        ordering = ("-baslangic_zamani", "-id")
        constraints = [
            models.UniqueConstraint(
                fields=["kiosk"], condition=models.Q(bitis_zamani__isnull=True), name="uniq_kiosk_acik_eczane_atamasi"
            ),
            models.CheckConstraint(
                check=models.Q(bitis_zamani__isnull=True) | models.Q(bitis_zamani__gte=models.F("baslangic_zamani")),
                name="kiosk_atama_bitis_baslangic_sirasi",
            ),
        ]


class FizikselCihaz(BaseModel):
    """Yazılım provizyonundan önce seri numarasıyla kaydedilen fiziksel donanım."""

    seri_no = models.CharField(max_length=128, unique=True)
    sozlesmede_kullanildi = models.BooleanField(default=False, editable=False)
    marka = models.CharField(max_length=100, blank=True, default="")
    model = models.CharField(max_length=150)
    ekran_boyutu = models.CharField(max_length=40, blank=True, default="")
    garanti_ay = models.PositiveSmallIntegerField(null=True, blank=True, default=24)
    donanim_degeri = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    eczane = models.ForeignKey(Eczane, null=True, blank=True, on_delete=models.PROTECT,
                              related_name="fiziksel_cihazlar")
    kiosk = models.OneToOneField(Kiosk, null=True, blank=True, on_delete=models.PROTECT,
                                 related_name="fiziksel_cihaz")
    aktif = models.BooleanField(default=True)
    notlar = models.TextField(blank=True, default="")

    class Meta:
        db_table = "pharmacies_fiziksel_cihazlar"
        ordering = ("seri_no",)

    def __str__(self):
        return f"{self.marka} {self.model} — {self.seri_no}".strip()


class KioskProvisioningRequest(BaseModel):
    """
    Henuz kayitli olmayan kiosk cihazlarinin onay talepleri.

    Lifecycle: PENDING → APPROVED veya REJECTED.
    Ayni cihaz (MAC) tekrar geldiginde mevcut kayit guncellenir; yeni kayit
    olusturulmaz (idempotent). Onaylandiktan sonra Kiosk FK ile gercek kayda
    baglanir.

    Guvenlik kurallari:
    - Raw fleet_key veya provision_secret SAKLANMAZ.
    - device_metadata icine token, secret, credential YAZILMAZ.
    - Hassas alanlar serializer'da READ-ONLY veya exclude edilir.
    """

    class Status(models.TextChoices):
        PENDING = "PENDING", "Onay Bekliyor"
        APPROVED = "APPROVED", "Onaylandi"
        REJECTED = "REJECTED", "Reddedildi"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)

    # Cihaz kimlik bilgileri (istemci tarafindan gonderilir; tek basina guven unsuru sayilmaz)
    mac_adresi = models.CharField(max_length=17, db_index=True)
    device_id = models.CharField(
        max_length=36, blank=True, default="",
        help_text="Kalici cihaz UUID (bootstrap HMAC'e dahil edilir)."
    )
    hostname = models.CharField(max_length=255, blank=True, default="")
    device_metadata = models.JSONField(
        default=dict, blank=True,
        help_text="Guvenli cihaz/env metadata (token/secret icermez).",
    )

    # Lifecycle
    status = models.CharField(
        max_length=16, choices=Status.choices, default=Status.PENDING, db_index=True
    )
    last_seen_at = models.DateTimeField(null=True, blank=True, db_index=True)
    request_count = models.PositiveIntegerField(default=1)

    # Onay
    approved_at = models.DateTimeField(null=True, blank=True)
    approved_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True, blank=True,
        on_delete=models.SET_NULL,
        related_name="approved_provisioning_requests",
    )

    # Red
    rejected_at = models.DateTimeField(null=True, blank=True)
    rejected_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True, blank=True,
        on_delete=models.SET_NULL,
        related_name="rejected_provisioning_requests",
    )
    rejection_reason = models.TextField(blank=True, default="")

    # Onay sonrasi baglanti (SET_NULL: kiosk silinse bile talep korunur)
    kiosk = models.OneToOneField(
        Kiosk,
        null=True, blank=True,
        on_delete=models.SET_NULL,
        related_name="provisioning_request",
    )

    class Meta:
        db_table = "kiosk_provisioning_requests"
        constraints = [
            # Non-empty device_id values must be unique across all provisioning requests.
            # Empty string = legacy device without device_id; multiple allowed.
            # Condition: NOT(device_id='') — valid for VARCHAR in both SQLite and PostgreSQL.
            models.UniqueConstraint(
                condition=~models.Q(device_id=''),
                fields=['device_id'],
                name='uniq_provisioning_device_id_nonempty',
            ),
        ]
        ordering = ("-olusturulma_tarihi",)
        verbose_name = "Kiosk Provision Talebi"
        verbose_name_plural = "Kiosk Provision Talepleri"

    def __str__(self) -> str:
        return f"{self.mac_adresi} — {self.status}"
