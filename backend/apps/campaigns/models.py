"""DOOH sponsorluk modelleri.

Yeniden tasarim: Sponsorluk = ``Campaign``. Her kiosk atamasi ``KioskSponsorship``
ile tanimlanir (tek zaman penceresi + gunluk toplam gosterim N). Tek yerlesim
motoru (``services/sponsorship_engine.py``) saatlik ``Playlist`` / ``PlaylistItem``
kayitlarini uretir.
"""
import uuid
from decimal import Decimal

from django.core.exceptions import ValidationError
from django.db import models

from apps.core.models import BaseModel


def _https_url_validator(value: str) -> None:
    """Yalnizca http(s) semalarina izin ver — javascript:/file:/data: bloklanir."""
    lower = (value or "").lower()
    if not (lower.startswith("https://") or lower.startswith("http://")):
        raise ValidationError("medya_url yalnizca http veya https olabilir.")


# ─────────────────────────────────────────────────────────────────────────────
# Campaign (Sponsorluk) — basitlestirilmis
# ─────────────────────────────────────────────────────────────────────────────


class Bolge(BaseModel):
    """İl/ilçe kapsamından bağımsız yönetilen sözleşmesel sponsorluk bölgesi."""

    kod = models.CharField(max_length=32, unique=True)
    ad = models.CharField(max_length=128)
    gecerlilik_baslangic = models.DateField()
    gecerlilik_bitis = models.DateField(null=True, blank=True)
    aktif = models.BooleanField(default=True)
    aciklama = models.TextField(blank=True, default="")

    class Meta:
        db_table = "sponsorluk_bolgeleri"
        ordering = ("ad",)

    def __str__(self):  # pragma: no cover
        return self.ad


class BolgeKapsam(BaseModel):
    """Bölgenin il veya daha dar ilçe eşleşmesi."""

    bolge = models.ForeignKey(Bolge, on_delete=models.CASCADE, related_name="kapsamlar")
    il = models.ForeignKey("lookups.Il", on_delete=models.PROTECT, related_name="sponsorluk_bolge_kapsamlari")
    ilce = models.ForeignKey(
        "lookups.Ilce", null=True, blank=True, on_delete=models.PROTECT,
        related_name="sponsorluk_bolge_kapsamlari",
    )

    class Meta:
        db_table = "sponsorluk_bolge_kapsamlari"
        ordering = ("il__ad", "ilce__ad")
        constraints = [
            models.UniqueConstraint(fields=("bolge", "il", "ilce"), name="uniq_bolge_il_ilce"),
        ]

    def clean(self):
        super().clean()
        if self.ilce_id and self.ilce.il_id != self.il_id:
            raise ValidationError({"ilce": "İlçe seçilen ile ait olmalıdır."})


class SponsorlukTarifesi(BaseModel):
    """Kampanyanın bağlanacağı tarihli ve sürümlü sponsorluk tarifesi."""

    class Tur(models.TextChoices):
        ECZANE = "ECZANE", "Eczane Sponsorluğu"
        BOLGE = "BOLGE", "Bölge Sponsorluğu"

    class Ucretlendirme(models.TextChoices):
        SABIT = "SABIT", "Sabit bedel"
        CIHAZ_BASI = "CIHAZ_BASI", "Cihaz başı ücret"

    kod = models.CharField(max_length=40)
    ad = models.CharField(max_length=160)
    tur = models.CharField(max_length=12, choices=Tur.choices)
    min_cihaz = models.PositiveSmallIntegerField(default=1)
    max_cihaz = models.PositiveSmallIntegerField(null=True, blank=True)
    ek_kreatif_bedeli = models.DecimalField(max_digits=12, decimal_places=2, default=1000)
    tavan_cihaz = models.PositiveSmallIntegerField(null=True, blank=True)
    brut_bedel = models.DecimalField(max_digits=14, decimal_places=2)
    ucretlendirme = models.CharField(max_length=12, choices=Ucretlendirme.choices, default=Ucretlendirme.SABIT)
    kdv_orani = models.PositiveSmallIntegerField(default=20)
    gecerlilik_baslangic = models.DateField(db_index=True)
    gecerlilik_bitis = models.DateField(null=True, blank=True, db_index=True)
    aktif = models.BooleanField(default=True)
    aciklama = models.TextField(blank=True, default="")

    class Meta:
        db_table = "sponsorluk_tarifeleri"
        ordering = ("-gecerlilik_baslangic", "tur", "min_cihaz")
        constraints = [
            models.UniqueConstraint(fields=("kod", "gecerlilik_baslangic"), name="uniq_tarife_kod_baslangic"),
        ]

    def clean(self):
        super().clean()
        if self.max_cihaz is not None and self.max_cihaz < self.min_cihaz:
            raise ValidationError({"max_cihaz": "Üst cihaz sınırı alt sınırdan küçük olamaz."})
        if self.gecerlilik_bitis and self.gecerlilik_bitis < self.gecerlilik_baslangic:
            raise ValidationError({"gecerlilik_bitis": "Bitiş başlangıçtan önce olamaz."})

    def __str__(self):  # pragma: no cover
        return self.ad


class Campaign(BaseModel):
    """Sponsorluk kampanyasi. Bir sponsor firma altinda bir veya daha cok creative barindirir.

    Kiosk atamalari ``KioskSponsorship`` ile yapilir; hedefleme/il-ilce/kota yoktur.
    """

    class Status(models.TextChoices):
        ACTIVE = "ACTIVE", "Active"
        PAUSED = "PAUSED", "Paused"
        COMPLETED = "COMPLETED", "Completed"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    advertiser_name = models.CharField(
        max_length=255, blank=True, default="",
        help_text="Sponsor firma adi (admin panel icin serbest metin).",
    )
    name = models.CharField(max_length=255)
    start_date = models.DateTimeField()
    end_date = models.DateTimeField()
    status = models.CharField(max_length=16, choices=Status.choices, default=Status.ACTIVE)
    sponsorluk_tarifesi = models.ForeignKey(
        SponsorlukTarifesi, null=True, blank=True, on_delete=models.PROTECT,
        related_name="kampanyalar",
        help_text="Eski kampanyalarda boş olabilir; yeni kampanyalarda zorunludur.",
    )
    tarife_snapshot = models.JSONField(default=dict, blank=True)
    bolge = models.ForeignKey(
        Bolge, null=True, blank=True, on_delete=models.PROTECT, related_name="kampanyalar"
    )
    # Hedefleme: herhangi biri eşleşen eczanenin aktif kiosklarına varsayılan plan
    # otomatik atanır (``services/hedef_atama.py``). Hedef yoksa atama yalnız elle yapılır.
    hedef_eczaneler = models.ManyToManyField("pharmacies.Eczane", blank=True, related_name="hedef_kiosk_kampanyalari")
    hedef_iller = models.ManyToManyField("lookups.Il", blank=True, related_name="hedef_kiosk_kampanyalari")
    hedef_ilceler = models.ManyToManyField("lookups.Ilce", blank=True, related_name="hedef_kiosk_kampanyalari")
    hedef_bolgeler = models.ManyToManyField(Bolge, blank=True, related_name="hedef_kiosk_kampanyalari")
    # Hedefle atanan kiosklara uygulanan varsayılan yayın planı.
    plan_baslangic_dakika = models.PositiveSmallIntegerField(default=0)
    plan_bitis_dakika = models.PositiveSmallIntegerField(default=1440)
    plan_adet = models.PositiveIntegerField(null=True, blank=True)
    plan_gunleri = models.JSONField(null=True, blank=True)

    class Meta:
        db_table = "dooh_campaigns"
        ordering = ("-olusturulma_tarihi",)
        verbose_name = "Campaign"
        verbose_name_plural = "Campaigns"
        indexes = [
            models.Index(fields=("status", "start_date", "end_date")),
        ]

    def __str__(self) -> str:
        return self.name

    def is_active_on(self, when) -> bool:
        return (
            self.status == self.Status.ACTIVE
            and self.start_date <= when <= self.end_date
        )

    @property
    def effective_state(self) -> str:
        """Turetilmis durum (SCHEDULED = ACTIVE & henuz baslamamis)."""
        from django.utils import timezone
        if self.status == self.Status.ACTIVE and self.start_date > timezone.now():
            return "SCHEDULED"
        return self.status


class SponsorTahsilat(BaseModel):
    """Sponsor faturasından ayrı, fiilen alınan brüt tahsilat kaydı."""

    campaign = models.ForeignKey(Campaign, on_delete=models.PROTECT, related_name="tahsilatlar")
    brut_tutar = models.DecimalField(max_digits=14, decimal_places=2)
    tahsilat_tarihi = models.DateField(db_index=True)
    donem_baslangic = models.DateField()
    donem_bitis = models.DateField()
    yontem = models.CharField(max_length=32, blank=True, default="")
    referans = models.CharField(max_length=128, blank=True, default="")
    aciklama = models.TextField(blank=True, default="")
    hesaplanma_tarihi = models.DateTimeField(null=True, blank=True)
    hesap_ozeti = models.JSONField(default=dict, blank=True)

    class Meta:
        db_table = "sponsor_tahsilatlari"
        ordering = ("-tahsilat_tarihi", "-id")

    def clean(self):
        super().clean()
        if self.brut_tutar <= 0:
            raise ValidationError({"brut_tutar": "Tahsilat sıfırdan büyük olmalıdır."})
        if self.donem_bitis <= self.donem_baslangic:
            raise ValidationError({"donem_bitis": "Dönem bitişi başlangıçtan sonra olmalıdır."})


class KatkiHakedis(BaseModel):
    """Tahsilatın %15'inden oluşan eczane payının değişmez hesap kaydı."""

    class Durum(models.TextChoices):
        HESAPLANDI = "HESAPLANDI", "Hesaplandı"
        BILDIRILDI = "BILDIRILDI", "Bildirildi"
        FATURA_BEKLIYOR = "FATURA_BEKLIYOR", "Eczane faturası bekleniyor"
        ODENDI = "ODENDI", "Ödendi"
        IPTAL = "IPTAL", "İptal"

    tahsilat = models.ForeignKey(SponsorTahsilat, on_delete=models.PROTECT, related_name="hakedisler")
    eczane = models.ForeignKey("pharmacies.Eczane", on_delete=models.PROTECT, related_name="katki_hakedisleri")
    uygun_cihaz_gun = models.DecimalField(max_digits=12, decimal_places=2)
    toplam_uygun_cihaz_gun = models.DecimalField(max_digits=12, decimal_places=2)
    brut_havuz = models.DecimalField(max_digits=14, decimal_places=2)
    brut_pay = models.DecimalField(max_digits=14, decimal_places=2)
    hesap_detayi = models.JSONField(default=dict)
    durum = models.CharField(max_length=20, choices=Durum.choices, default=Durum.HESAPLANDI)
    bildirim_tarihi = models.DateTimeField(null=True, blank=True)
    eczane_fatura_no = models.CharField(max_length=64, blank=True, default="")
    eczane_fatura_teblig_tarihi = models.DateField(null=True, blank=True)
    odeme_son_tarihi = models.DateField(null=True, blank=True)
    odenme_tarihi = models.DateField(null=True, blank=True)

    class Meta:
        db_table = "sponsorluk_katki_hakedisleri"
        ordering = ("-id",)
        constraints = [
            models.UniqueConstraint(fields=("tahsilat", "eczane"), name="uniq_tahsilat_eczane_hakedis"),
        ]

class Creative(BaseModel):
    """Bir sponsorluga ait yayinlanabilir medya (gorsel/video)."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    campaign = models.ForeignKey(
        Campaign, on_delete=models.CASCADE, related_name="creatives"
    )
    media_url = models.URLField(max_length=2048, validators=[_https_url_validator])
    duration_seconds = models.PositiveSmallIntegerField(
        help_text="Yayin suresi (saniye). 1..60."
    )
    name = models.CharField(max_length=255, blank=True, default="")
    checksum = models.CharField(max_length=128, blank=True, default="",
                                help_text="Edge tarafi cache invalidation icin.")
    object_key = models.CharField(
        max_length=512, null=True, blank=True,
        help_text="S3/RustFS obje anahtari (orn. ads/abc123.mp4).",
    )
    active_media_url = models.URLField(
        max_length=2048, blank=True, default="",
        validators=[_https_url_validator],
        help_text="Islem ekrani alt alani icin medya URL'i (~1080x768, yaklasik 7:5).",
    )
    active_object_key = models.CharField(
        max_length=512, null=True, blank=True,
        help_text="active_media_url icin S3/RustFS obje anahtari.",
    )

    _GRID_DURATIONS = frozenset({15, 30, 45, 60})

    @property
    def is_grid_compliant(self) -> bool:
        """duration_seconds 15sn planning grid ile uyumlu mu?"""
        return int(self.duration_seconds) in self._GRID_DURATIONS

    class Meta:
        db_table = "dooh_creatives"
        ordering = ("campaign_id", "olusturulma_tarihi")
        verbose_name = "Creative"
        verbose_name_plural = "Creatives"
        constraints = [
            models.CheckConstraint(
                check=models.Q(duration_seconds__gte=1) & models.Q(duration_seconds__lte=60),
                name="dooh_creative_duration_1_60",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.campaign.name} ({self.duration_seconds}s)"


# ─────────────────────────────────────────────────────────────────────────────
# KioskSponsorship — tek pencere + gunluk toplam N
# ─────────────────────────────────────────────────────────────────────────────


class KioskSponsorship(BaseModel):
    """Bir kiosk'a bir sponsorlugun atanmasi.

    Tek zaman penceresi ``[window_start_minute, window_end_minute)`` icinde
    gunluk toplam ``count`` gosterim. ``active_weekdays`` ISO (1=Pzt..7=Paz);
    null/bos = her gun. ``start_date``/``end_date`` opsiyonel kiosk-seviyesi
    aralik (kampanya araligi ile kesisir).
    """

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    kiosk = models.ForeignKey(
        "pharmacies.Kiosk", on_delete=models.CASCADE, related_name="sponsorships"
    )
    campaign = models.ForeignKey(
        Campaign, on_delete=models.CASCADE, related_name="kiosk_sponsorships"
    )
    window_start_minute = models.PositiveSmallIntegerField(
        help_text="Pencere baslangici (gun ici dakika, 0..1439)."
    )
    window_end_minute = models.PositiveSmallIntegerField(
        help_text="Pencere bitisi (exclusive, 1..1440, > baslangic)."
    )
    count = models.PositiveIntegerField(
        help_text="Pencere icinde gunluk toplam gosterim sayisi (>=1)."
    )
    active_weekdays = models.JSONField(
        null=True, blank=True,
        help_text="Aktif gunler (ISO 1=Pzt..7=Paz). null/bos = her gun.",
    )
    start_date = models.DateField(null=True, blank=True)
    end_date = models.DateField(null=True, blank=True)
    is_active = models.BooleanField(default=True)
    # Kampanya hedeflemesiyle oluşturuldu; kiosk hedeften çıkınca kaldırılır.
    otomatik = models.BooleanField(default=False)
    # Otomatik atamada kampanya planı yerine bu kiosk için özel plan kullanılıyor.
    plan_ozel = models.BooleanField(default=False)

    class Meta:
        db_table = "dooh_kiosk_sponsorships"
        ordering = ("kiosk_id", "campaign_id")
        verbose_name = "Kiosk Sponsorship"
        verbose_name_plural = "Kiosk Sponsorships"
        constraints = [
            models.UniqueConstraint(
                fields=("kiosk", "campaign"),
                name="dooh_kiosk_sponsorship_kiosk_campaign_uniq",
            ),
            models.CheckConstraint(
                check=models.Q(window_start_minute__gte=0)
                & models.Q(window_start_minute__lte=1439),
                name="dooh_ks_window_start_range",
            ),
            models.CheckConstraint(
                check=models.Q(window_end_minute__gte=1)
                & models.Q(window_end_minute__lte=1440),
                name="dooh_ks_window_end_range",
            ),
            models.CheckConstraint(
                check=models.Q(window_end_minute__gt=models.F("window_start_minute")),
                name="dooh_ks_window_end_gt_start",
            ),
            models.CheckConstraint(
                check=models.Q(count__gte=1),
                name="dooh_ks_count_min_1",
            ),
        ]

    def clean(self) -> None:
        super().clean()
        if self.window_end_minute <= self.window_start_minute:
            raise ValidationError(
                {"window_end_minute": "window_end_minute window_start_minute'tan buyuk olmalidir."}
            )
        if self.active_weekdays is not None:
            if not isinstance(self.active_weekdays, list):
                raise ValidationError({"active_weekdays": "Liste olmalidir."})
            for d in self.active_weekdays:
                if not isinstance(d, int) or d < 1 or d > 7:
                    raise ValidationError({"active_weekdays": "1-7 arasi tamsayi (ISO)."})
        if self.start_date and self.end_date and self.start_date > self.end_date:
            raise ValidationError({"end_date": "end_date start_date'ten once olamaz."})

    def __str__(self) -> str:
        return f"KS[kiosk={self.kiosk_id} campaign={self.campaign_id}]"


# ─────────────────────────────────────────────────────────────────────────────
# Playlist / PlaylistItem — saatlik on-hesaplanmis yayin
# ─────────────────────────────────────────────────────────────────────────────


class Playlist(BaseModel):
    """Bir kioskun belirli bir gun + saat icin on-hesaplanmis 60sn loop'u."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    kiosk = models.ForeignKey(
        "pharmacies.Kiosk", on_delete=models.CASCADE, related_name="playlists"
    )
    target_date = models.DateField()
    target_hour = models.PositiveSmallIntegerField()
    loop_duration_seconds = models.PositiveSmallIntegerField(default=60)
    version = models.PositiveIntegerField(
        default=1,
        help_text="Her uretimde artan versiyon numarasi. Kiosk ping ile karsilastirir.",
    )

    class Meta:
        db_table = "dooh_playlists"
        ordering = ("kiosk_id", "target_date", "target_hour")
        verbose_name = "Playlist"
        verbose_name_plural = "Playlists"
        constraints = [
            models.UniqueConstraint(
                fields=("kiosk", "target_date", "target_hour"),
                name="dooh_playlist_kiosk_date_hour_uniq",
            ),
            models.CheckConstraint(
                check=models.Q(target_hour__gte=0) & models.Q(target_hour__lte=23),
                name="dooh_playlist_hour_0_23",
            ),
        ]

    def __str__(self) -> str:
        return f"Playlist[{self.kiosk_id} {self.target_date} h={self.target_hour}]"


class PlaylistItem(BaseModel):
    """Playlist icindeki tek bir slot (creative + saat ici offset)."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    playlist = models.ForeignKey(
        Playlist, on_delete=models.CASCADE, related_name="items"
    )
    creative = models.ForeignKey(
        Creative, on_delete=models.CASCADE, related_name="playlist_items",
        null=True, blank=True,
    )
    playback_order = models.PositiveSmallIntegerField()
    estimated_start_offset_seconds = models.PositiveSmallIntegerField(
        help_text="Saat ici offset (0..3599). Item [offset, offset+duration) araliginda aktif.",
    )

    class Meta:
        db_table = "dooh_playlist_items"
        ordering = ("playlist_id", "playback_order")
        verbose_name = "Playlist Item"
        verbose_name_plural = "Playlist Items"
        indexes = [
            models.Index(fields=("playlist", "playback_order")),
        ]

    def clean(self) -> None:
        super().clean()
        if self.creative_id is None:
            raise ValidationError("PlaylistItem creative alanini icermelidir.")


class PlayLog(BaseModel):
    """Proof of Play — kioskun rapor ettigi gercek yayin olayi."""

    class PlayStatus(models.TextChoices):
        STARTED = "STARTED", "Basladi"
        COMPLETED = "COMPLETED", "Tamamlandi"
        FAILED = "FAILED", "Basarisiz"
        INTERRUPTED = "INTERRUPTED", "Kesildi"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    kiosk = models.ForeignKey(
        "pharmacies.Kiosk", on_delete=models.CASCADE, related_name="play_logs"
    )
    creative = models.ForeignKey(
        Creative, on_delete=models.SET_NULL, null=True, blank=True,
        related_name="play_logs",
    )
    played_at = models.DateTimeField(db_index=True)
    duration_played = models.PositiveSmallIntegerField(
        help_text="Gercekten oynatilan sure (saniye)."
    )
    play_event_id = models.UUIDField(
        null=True, blank=True, db_index=True,
        help_text="Kiosk tarafindan uretilen idempotency anahtari. NULL = eski kiosk surumu.",
    )
    status = models.CharField(
        max_length=16,
        choices=PlayStatus.choices,
        default=PlayStatus.COMPLETED,
        db_index=True,
        help_text="Oynatma durumu. Eski kayitlar COMPLETED varsayilir.",
    )
    expected_duration = models.PositiveSmallIntegerField(
        null=True, blank=True,
        help_text="Beklenen oynatma suresi (saniye).",
    )
    error_code = models.CharField(max_length=64, blank=True, default="")
    error_summary = models.CharField(
        max_length=255, blank=True, default="",
        help_text="FAILED durumunda sanitize edilmis kisa hata ozeti.",
    )
    occurred_at = models.DateTimeField(
        null=True, blank=True, db_index=True,
        help_text="Kiosk cihaz zamani.",
    )
    received_at = models.DateTimeField(
        null=True, blank=True,
        help_text="Sunucu zamani (ingest aninda set edilir).",
    )

    class Meta:
        db_table = "dooh_play_logs"
        ordering = ("-played_at",)
        verbose_name = "Play Log"
        verbose_name_plural = "Play Logs"
        indexes = [
            models.Index(fields=("kiosk", "played_at")),
            models.Index(fields=("creative", "played_at")),
            models.Index(fields=("status", "played_at")),
        ]
        constraints = [
            models.UniqueConstraint(
                fields=["play_event_id"],
                condition=models.Q(play_event_id__isnull=False),
                name="dooh_play_log_play_event_id_unique_non_null",
            ),
        ]


# ─────────────────────────────────────────────────────────────────────────────
# IdleScreenContent — bekleme (idle) ekraninda gosterilen baslik/metin icerigi
# ─────────────────────────────────────────────────────────────────────────────


class IdleScreenContent(BaseModel):
    """Kiosk bekleme (idle) ekraninda gosterilen duz metin icerigi."""

    id = models.BigAutoField(primary_key=True)
    baslik = models.CharField(
        max_length=250,
        help_text="Idle ekrani basligi (duz metin, en fazla 250 karakter).",
    )
    baslik_en = models.CharField(
        max_length=250, blank=True, null=True, default="",
        help_text="Ingilizce idle basligi. Bos = kioskta Turkce basliga geri doner.",
    )
    metin = models.CharField(
        max_length=1000,
        help_text="Idle ekrani metni (duz metin).",
    )
    metin_en = models.CharField(
        max_length=1000, null=True, blank=True, default="",
        help_text="Ingilizce idle metni. Bos = kioskta Turkce metne geri doner.",
    )
    aktif = models.BooleanField(
        default=True,
        help_text="Pasif icerikler kiosk katalogda gorunmez.",
    )
    kategori = models.ForeignKey(
        "products.Kategori",
        on_delete=models.SET_NULL,
        null=True, blank=True,
        related_name="idle_contents",
        help_text="Opsiyonel: bu icerigi iliskilendiren saglik kategorisi.",
    )

    class Meta:
        db_table = "dooh_idle_screen_contents"
        ordering = ("-guncellenme_tarihi",)
        verbose_name = "Idle Screen Content"
        verbose_name_plural = "Idle Screen Contents"

    def __str__(self) -> str:
        return self.baslik


# ─────────────────────────────────────────────────────────────────────────────
# Generation Job — asenkron playlist uretim isi (APScheduler + DB queue)
# ─────────────────────────────────────────────────────────────────────────────


class GenerationJob(BaseModel):
    """Bir playlist uretim isinin durumu (DB-backed queue)."""

    class JobStatus(models.TextChoices):
        PENDING = "PENDING", "Bekliyor"
        RUNNING = "RUNNING", "Calisiyor"
        DONE = "DONE", "Tamamlandi"
        FAILED = "FAILED", "Basarisiz"
        RETRY = "RETRY", "Yeniden Deneniyor"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    target_date = models.DateField(db_index=True)
    kiosk = models.ForeignKey(
        "pharmacies.Kiosk", on_delete=models.SET_NULL,
        null=True, blank=True, related_name="generation_jobs",
        help_text="NULL ise tum aktif kiosklar icin uretim yapilir.",
    )
    status = models.CharField(
        max_length=10, choices=JobStatus.choices, default=JobStatus.PENDING, db_index=True
    )
    total_kiosks = models.PositiveIntegerField(default=0)
    done_kiosks = models.PositiveIntegerField(default=0)
    failed_kiosks = models.PositiveIntegerField(default=0)
    playlists_generated = models.PositiveIntegerField(default=0)
    triggered_by = models.CharField(
        max_length=64, default="manual",
        help_text="'manual' | 'nightly' | 'campaign_change'",
    )
    error_detail = models.TextField(blank=True, default="")
    started_at = models.DateTimeField(null=True, blank=True)
    finished_at = models.DateTimeField(null=True, blank=True)

    # ── DB-backed queue fields ─────────────────────────────────────────────
    payload = models.JSONField(
        default=dict, blank=True,
        help_text="Is yuku: {kiosk_id, date, trigger_reason, ...}.",
    )
    available_at = models.DateTimeField(
        null=True, blank=True, db_index=True,
        help_text="Retry gecikmesi sonrasi bu zamandan itibaren calistirilabilir.",
    )
    attempt_count = models.PositiveSmallIntegerField(
        default=0, help_text="Toplam calistirma denemesi."
    )
    max_attempts = models.PositiveSmallIntegerField(
        default=3, help_text="Maksimum deneme sayisi (asilirsa FAILED)."
    )
    worker_id = models.CharField(
        max_length=64, null=True, blank=True,
        help_text="Isi sahiplenen worker kimligi (lease icin).",
    )
    lock_expires_at = models.DateTimeField(
        null=True, blank=True, db_index=True,
        help_text="Worker lease suresi. Asilirsa RUNNING -> RETRY.",
    )
    dedupe_key = models.CharField(
        max_length=256, null=True, blank=True, db_index=True,
        help_text="Coalescing anahtari. Format: 'kd:{kiosk_id}:{date}'.",
    )

    class Meta:
        db_table = "dooh_generation_jobs"
        ordering = ("-olusturulma_tarihi",)
        verbose_name = "Generation Job"
        verbose_name_plural = "Generation Jobs"

    def __str__(self) -> str:
        return f"GenerationJob[{self.target_date} {self.status} {self.triggered_by}]"

    @property
    def progress_pct(self) -> int:
        if not self.total_kiosks:
            return 0
        return int(100 * self.done_kiosks / self.total_kiosks)


# =============================================================================
# PharmacyCampaign — Eczaci paneli kampanyalari (kiosk sisteminden bagimsiz)
# =============================================================================

class PharmacyCampaign(BaseModel):
    """Eczaci panelinde gosterilen basit kampanya.

    Kiosk playlist, scheduler, offline sync ve PlayLog sisteminden tamamen
    bagimsizdir. Yalnizca eczaci paneli gosterimi icin tasarlanmistir.
    """

    ALLOWED_DURATIONS = frozenset({15, 30, 60})

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=255)
    media_url = models.URLField(
        max_length=2048, validators=[_https_url_validator],
        help_text="Yatay kampanya gorseli (eczaci panelinde serit ve overlay'de gosterilir).",
    )
    object_key = models.CharField(
        max_length=512, null=True, blank=True,
        help_text="S3/RustFS obje anahtari (upload servisinden turetilir).",
    )
    start_at = models.DateTimeField(help_text="Kampanyanin yayin baslangic tarihi ve saati.")
    end_at = models.DateTimeField(help_text="Kampanyanin yayin bitis tarihi ve saati.")
    duration_seconds = models.PositiveSmallIntegerField(
        default=15,
        help_text="Her dongude gosterim suresi (saniye). Izin verilenler: 15, 30, 60.",
    )
    is_active = models.BooleanField(
        default=True,
        help_text="Pasif kampanyalar feed'de gorunmez.",
    )
    target_pharmacies = models.ManyToManyField(
        "pharmacies.Eczane", blank=True, related_name="pharmacy_campaigns",
        help_text="Tekil hedef eczaneler.",
    )
    target_iller = models.ManyToManyField(
        "lookups.Il", blank=True, related_name="pharmacy_campaigns",
        help_text="Hedef iller (bu ile bagli tum eczaneleri kapsar).",
    )
    target_ilceler = models.ManyToManyField(
        "lookups.Ilce", blank=True, related_name="pharmacy_campaigns",
        help_text="Hedef ilceler (bu ilceye bagli tum eczaneleri kapsar).",
    )
    target_bolgeler = models.ManyToManyField(
        Bolge, blank=True, related_name="pharmacy_campaigns",
        help_text="Hedef sponsorluk bölgeleri (bölge kapsamındaki tüm eczaneler).",
    )

    class Meta:
        db_table = "pharmacy_campaigns"
        ordering = ("-olusturulma_tarihi",)
        verbose_name = "Pharmacy Campaign"
        verbose_name_plural = "Pharmacy Campaigns"
        indexes = [
            models.Index(fields=("is_active", "start_at", "end_at")),
        ]

    def __str__(self) -> str:
        return self.name


class PharmacyCampaignGosterim(models.Model):
    """Eczacı Ekran Sponsorluk gösterim sayacı (kampanya × eczane × gün × yer).

    Gösterim sözü verilmez; yalnız kaç kez gösterildiği izlenir. Eczacı paneli
    sayıları toplu bildirir, satır ``F()`` ile artırılır.
    """

    class Yer(models.TextChoices):
        SERIT = "SERIT", "Üst şerit"
        BEKLEME = "BEKLEME", "Bekleme ekranı"

    campaign = models.ForeignKey(PharmacyCampaign, on_delete=models.CASCADE, related_name="gosterimler")
    eczane = models.ForeignKey("pharmacies.Eczane", on_delete=models.CASCADE, related_name="panel_kampanya_gosterimleri")
    gun = models.DateField()
    yer = models.CharField(max_length=8, choices=Yer.choices)
    sayi = models.PositiveIntegerField(default=0)

    class Meta:
        db_table = "pharmacy_campaign_gosterimleri"
        constraints = [
            models.UniqueConstraint(fields=("campaign", "eczane", "gun", "yer"), name="uniq_panel_kampanya_gosterim"),
        ]
        indexes = [models.Index(fields=("campaign", "gun"))]


# =============================================================================
# Ürün Kutucuğu Sponsorluğu — eczacı QR detayındaki 5 "Sponsorlu" ürün kutusu
# =============================================================================


class UrunKutusuKampanyasi(BaseModel):
    """Eczacı paneli sponsorluğu: QR detayında gösterilen sponsor ürünleri.

    Eczacı Ekran Sponsorluk (``PharmacyCampaign``) ile aynı mantık: tarih aralığı,
    aktiflik ve eczane/il/ilçe hedefi. Tarife, paket ve gösterim sözü yoktur; kiosk,
    QR fişi ve eczane katkı payı ile ilişkisi yoktur. Sayaçlar yalnız takip ve
    kutuların sponsorlar arasında eşit dağıtılması içindir.
    """

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=255)
    sponsor_adi = models.CharField(
        max_length=255, blank=True, default="", help_text="Yalnız admin raporu için; eczacıya gösterilmez.",
    )
    start_at = models.DateTimeField()
    end_at = models.DateTimeField()
    is_active = models.BooleanField(default=True)
    target_pharmacies = models.ManyToManyField(
        "pharmacies.Eczane", blank=True, related_name="urun_kutusu_kampanyalari",
    )
    target_iller = models.ManyToManyField("lookups.Il", blank=True, related_name="urun_kutusu_kampanyalari")
    target_ilceler = models.ManyToManyField("lookups.Ilce", blank=True, related_name="urun_kutusu_kampanyalari")
    target_bolgeler = models.ManyToManyField(Bolge, blank=True, related_name="urun_kutusu_kampanyalari")
    # Takip sayaçları (F() ile artırılır)
    uygun_oturum_sayisi = models.PositiveIntegerField(
        default=0, help_text="Kampanyanın aday olduğu QR oturumu sayısı (eşit pay hesabı).",
    )
    secilme_sayisi = models.PositiveIntegerField(default=0)
    gosterim_sayisi = models.PositiveIntegerField(default=0, help_text="Eczacı ekranında görünür gösterim.")
    tiklama_sayisi = models.PositiveIntegerField(default=0)

    class Meta:
        db_table = "urun_kutusu_kampanyalari"
        ordering = ("-olusturulma_tarihi",)
        indexes = [models.Index(fields=("is_active", "start_at", "end_at"))]

    def __str__(self) -> str:  # pragma: no cover
        return self.name


class SponsorUrun(BaseModel):
    """Ürün kutusunda gösterilen sponsor ürünü (3:4 görsel)."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    kampanya = models.ForeignKey(UrunKutusuKampanyasi, on_delete=models.CASCADE, related_name="urunler")
    ad = models.CharField(max_length=160)
    gorsel_url = models.URLField(max_length=2048, validators=[_https_url_validator])
    object_key = models.CharField(max_length=512, null=True, blank=True)
    etken_maddeler = models.ManyToManyField(
        "products.EtkenMadde", blank=True, related_name="sponsor_urunleri",
    )
    sira = models.PositiveSmallIntegerField(default=0)
    aktif = models.BooleanField(default=True)
    secilme_sayisi = models.PositiveIntegerField(
        default=0, help_text="Kampanya içindeki ürünler arası sıralı dönüş için.",
    )

    class Meta:
        db_table = "sponsor_urunleri"
        ordering = ("kampanya_id", "sira", "olusturulma_tarihi")

    def __str__(self) -> str:  # pragma: no cover
        return self.ad


class OturumSponsorUrun(BaseModel):
    """Bir QR oturumu için seçilen kutu; gösterim ve tıklama kaydıdır.

    Seçim oturum başına bir kez yapılır; aynı QR tekrar açıldığında aynı ürünler
    döner ve sayaçlar artmaz.
    """

    class SecimTipi(models.TextChoices):
        ESLESME = "ESLESME", "Etken madde eşleşmesi"
        DAGITIM = "DAGITIM", "Eşit dağıtım"

    oturum = models.ForeignKey(
        "analytics.OturumLogu", on_delete=models.CASCADE, related_name="sponsor_urun_secimleri",
    )
    urun = models.ForeignKey(SponsorUrun, on_delete=models.PROTECT, related_name="oturum_secimleri")
    kampanya = models.ForeignKey(UrunKutusuKampanyasi, on_delete=models.PROTECT, related_name="oturum_secimleri")
    eczane = models.ForeignKey(
        "pharmacies.Eczane", on_delete=models.PROTECT, related_name="sponsor_urun_secimleri",
    )
    sira = models.PositiveSmallIntegerField()
    secim_tipi = models.CharField(max_length=8, choices=SecimTipi.choices)
    eslesen_etken_madde_sayisi = models.PositiveSmallIntegerField(default=0)
    gosterim_zamani = models.DateTimeField(null=True, blank=True, db_index=True)
    tiklama_zamani = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "oturum_sponsor_urunleri"
        ordering = ("oturum_id", "sira")
        constraints = [
            models.UniqueConstraint(fields=("oturum", "kampanya"), name="uniq_oturum_sponsor_kampanya"),
            models.UniqueConstraint(fields=("oturum", "sira"), name="uniq_oturum_sponsor_sira"),
        ]
        indexes = [models.Index(fields=("kampanya", "gosterim_zamani"))]

class OtomatikAtamaSorunu(models.Model):
    """Hedefleme kioska otomatik atanamadı (ör. döngü kapasitesi dolu).

    Eşitleme her çalıştığında yeniden denenir; atama yapılınca veya kiosk hedeften
    çıkınca kayıt silinir.
    """

    campaign = models.ForeignKey(Campaign, on_delete=models.CASCADE, related_name="otomatik_atama_sorunlari")
    kiosk = models.ForeignKey("pharmacies.Kiosk", on_delete=models.CASCADE, related_name="otomatik_atama_sorunlari")
    detay = models.JSONField(default=list, blank=True)
    son_deneme = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "dooh_otomatik_atama_sorunlari"
        constraints = [
            models.UniqueConstraint(fields=("campaign", "kiosk"), name="uniq_otomatik_atama_sorunu"),
        ]
