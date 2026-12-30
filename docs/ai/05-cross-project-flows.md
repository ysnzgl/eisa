# Cross-Project Flows — Backend ↔ web_panels ↔ kiosk_edge

## Yayın ve önceki sözleşmeler (2026-12-28)

Eczane şablonu yayınlandığında mevcut sözleşmeler değişmez. Yönetici Sözleşmeler listesinden **Yeni sözleşmeyi uygula** işlemini başlattığında sunucu kapsamı, sürümü ve belge içeriğini yeniden kontrol eder. İptal edilmiş, silinmiş veya süresi bitmiş sözleşmeler kapsam dışıdır.

- Onaysız standart sözleşmede önceki kopya arşivlenir, bekleyen SMS geçersizleşir ve belge yenilenir.
- Özel metinli veya onaylı kayıtta önce revizyon taslağı hazırlanır. Yönetici uygulamayı onaylayana kadar mevcut belge geçerlidir. Uygulama sonrası yeni SMS onayı veya ıslak imza gerekir.
- Sponsorlukta seçilen her belge için aynı kampanyaya bağlı ayrı taslak oluşturulur.

Bu işlemler faturaları ve ödeme tarihlerini değiştirmez. [Belge Merkezi rehberi](../belge-merkezi.md).

## Silinen sözleşmeler (2026-12-13)

Yönetici sözleşmeyi sildiğinde bekleyen SMS geçersizleşir, eczacı ve faturalama sorguları kaydı dışlar. Önceki faturalar ve tahsilatlar korunur. Yönetici geri alırken tarih çakışması denetlenir. Aktif sözleşmenin eksik dönemleri sonraki faturalama işinde işlenir.

## Muhasebeden portala fatura aktarımı (2026-12-13)

Yönetici muhasebe programından aldığı PDF’yi mevcut portal faturasına elle ekler. Yükleme yeni borç veya tahsilat oluşturmaz. Eczane ödeme durumundan bağımsız olarak kendi belgesini indirebilir. Yönetici PDF’yi değiştirdiğinde ya da faturayı yeniden oluşturduğunda sistem eski PDF’yi arşivler. Yeniden hesaplama sonrası güncel belgenin yüklenmesi gerekir.

## Peşin kullanım takvimi (2026-12-31)

Yönetici otomatik vadeyi değiştirdiğinde ilk kesime kadarki ücretli günler ile izleyen peşin ay aynı faturaya girer. Kesilmiş günler tekrar yazılmaz. Eczacıya gösterilen plan ve yönetici önizlemesi aynı hizmet aralığını kullanır. Onaylı belge ve eski faturalar vade düzenlemesinden etkilenmez. [Takvim kuralları](01-backend.md#kullanım-faturası-2026-12-31).

## Sözleşme ve teslim akışı (2026-12-13)

Mevcut yönetici hesabı → Yeni Sözleşme formu → sürümlü ana metin + doldurulmuş Ek-1/Ek-2 kopyaları → eczacı belge görüntüleme + Bölüm J kabulü → SMS kodu → tek kullanımlık doğrulama + değişmez onay kanıtı. Ek-2 PDF kurulumda ıslak imzalanır; yükleme ana sözleşmenin SMS onayını değiştirmez. Kullanım faturası Aktivasyon Tarihi + ötelemeden başlar. Kiosk/edge API ve şemaları değişmez. [Ayrıntı](../abonelik-sozlesme-v2-2026-12-13.md).

## İş takibi ek dosya akışı (2026-11-07)

SuperAdmin → iş oluştur/düzenle + dosya seç → iş JSON kaydı → dosya başına multipart `/api/is-takip/gorevler/{id}/dosyalar/` → dosya doğrulama → RustFS `is-takip/` nesnesi → UoW GorevDosya metadata → işte dosya listesi. İndir/Önizle → aynı görev altındaki dosya GET endpoint'i → yetki kontrolü → RustFS stream veya DOCX metni → panelde yerel önizleme. Süreli URL ve otomatik dosya expiration yok; bucket lifecycle ayrıca `is-takip/` için expiration içermemelidir. Kiosk/edge/sync etkilenmez.

**Amaç:** Proje bileşenleri arasındaki kritik veri akışlarını kompakt şekilde dokümante etmek.

---

## Fatura iptal/düzeltme akışı (2026-11-03)

SuperAdmin → Abonelik/Faturalar → gerekçeli işlem modalı → `abonelik/faturalar/{id}/iptal|yeniden-olustur|odemeyi-geri-al/` → transaction + fatura kilidi → UoW ile fatura/ödeme güncelleme + `FaturaIslem` snapshot geçmişi → liste/ödemeler yenileme. Yeniden oluşturma önce salt okunur önizleme alır, onayda hash ve sürüm tekrar doğrulanır. İptal borç ve erişim kilidinden düşer; otomatik scheduler aynı faturayı tekrar üretmez. Ödemeyi geri alma iptal dışındaki faturayı yeniden borca açar; banka iadesi yapmaz. Eczacı ödeme geçmişinde geri alma etiketi ve hareketlerde düzeltme gerekçesi görünür.

## When To Read This File

- Yeni sözleşme varsayılanları: Admin fiyat tanımı (abonelik bedeli + abonelik/cihaz KDV) → aktif fiyat API'si → Yeni Sözleşme / Yeni Eczane formuna kopyalama → sözleşme ve cihaz planlarında bağımsız değer saklama. Daha sonraki fiyat değişikliği eski sözleşmeyi değiştirmez. Formda elle değiştirilmiş değerler korunur; API eksik alanları başlangıç tarihindeki fiyatla tamamlar (2026-11-03).
- Proje arası veri akışı sorunlarında
- End-to-end feature geliştirirken
- Senkronizasyon problemlerinde
- Integration test senaryoları için
- Yeni akış eklerken

---

## 7. Barkod Logo Dağıtım ve Rotasyon Akışı *(2026-08-11)*

**Akış:**
```
web_panels (BarkodLogoYonetimi) → POST /api/barkod-logo/upload-gorsel/ (PNG → RustFS)
  → POST /api/barkod-logo/logolar/ (BarkodLogo kaydı, hedef_eczaneler/iller/ilceler/bolgeler; boş = tüm kiosklar)
  → /api/kiosk/v1/catalog/ (aktif+hedefli logolar snapshot)
  → kiosk_edge/api-node barkodLogoService.syncBarkodLogoCache(db, logolar)
  → SQLite barkod_logolar + PNG indir
  → POST /api/oturum/gonder: seciSonrakiLogo() → printReceipt(barkodLogoPath)
    → sponsor logosu üstte, sabit e-isa logosu QR bilgisinin altında basılır
  → başarılıysa: artirGunlukSayi + setLastLogoId + outbox payload.barkod_logo_id güncelle
  → pushOutbox → POST /api/kiosk/v1/sessions/ { items: [{...barkod_logo_id}] }
  → OturumLogu.barkod_logo FK kaydedilir
```

**Offline davranış:** Kiosk son başarılı catalog snapshot ile çalışır; yeni logo için internet bağlantısı gerekir.

**Idempotency:** Aynı outbox kaydı retry edildiğinde `barkod_logo_id` değişmez; backend idempotency_anahtari ile tekrar sayım oluşturmaz.

---

## 6. Teknik Log Akışı *(2026-07-16)*

Uygulama operasyonel logları PostgreSQL'e yazılmaz; standart JSON stdout üzerinden Kubernetes node collector'a (ileride Alloy/Loki) gider.

### 6.1 Kiosk Diagnostic Outbox → Backend
```
kiosk_edge/api-node (WARN/ERROR/CRITICAL event)
  → SQLite diagnostic_outbox (bounded: 5000 satir, 7 gun, FIFO)
  → scheduler.pushDiagnostics (varsayilan 120 sn)
  → POST /api/kiosk/v1/diagnostics/  { items: [{level, event, message, context, correlation_id, occurred_at}] }
    Header: Authorization: AppKey <app_key> + X-Kiosk-MAC + X-Kiosk-Build-Number + X-Correlation-ID
  → Backend: kiosk auth + rate limit + allow-list; sanitize eder; DB'ye YAZMAZ
  → Backend: JSON log stdout (`logger=eisa.kiosk.diagnostic`)
  → Response 202 { accepted, rejected, errors, accepted_keys } → outbox kayitlari silinir
```

### 6.2 Vue Panel Kritik Hata → Backend
```
web_panels (app.config.errorHandler / window.onerror / unhandledrejection)
  → src/lib/logger.js: prod'da WARNING+ islenir
  → POST /api/analytics/client-events/  { items: [{level, event, message, stack, component, route, correlation_id}] }
    JWT httpOnly cookie; rate limit 30/min (scope=client_event); allow-list
  → Backend: sanitize; DB'ye YAZMAZ; JSON log stdout (`logger=eisa.client`)
```

### 6.3 Svelte UI Kritik Hata → Fastify → Backend
```
kiosk_edge/ui (window.onerror / unhandledrejection / operational event)
  → src/lib/logger.js: yalnizca izin verilen event kodlari
  → POST http://127.0.0.1:8765/api/log/client
  → Fastify: JSON log stdout + diagnostic_outbox'a ekler
  → (yukaridaki 6.1 akisiyla merkeze iletir)
```

### Correlation ID
Tum akislarda `X-Correlation-ID` basligi tasinir; backend uretir veya guvenli girisi kabul eder, response'a geri yazar. Panel/kiosk axios/fetch response'daki degeri yakalayip sonraki hata bildirimlerine ekler.

---

## 0. Kiosk Provisioning (Onay) Akışı *(2026-07-14)*

### kiosk_edge → Backend → web_panels → Backend → kiosk_edge

**0.1. Kayıtsız Cihaz Bootstrap İsteği**
```
kiosk_edge/api-node (provisioning.js: resolveRuntimeSettings)
  → POST /api/kiosk/v1/bootstrap/
    Header: X-Kiosk-Key: <fleet_key>
    Body: { "mac_adresi": "AA:BB:CC:DD:EE:FF", "timestamp": "...", "hmac": "..." }
  → Backend: fleet_key + HMAC doğrulama
  → Kiosk bulunamadı → KioskProvisioningRequest PENDING kaydı oluştur
  → Response 202: { "status": "PENDING", "registration_id": "uuid", "retry_after_seconds": 30 }
  → kiosk_edge: provisioning_state = 'PENDING_APPROVAL', registration_id kaydedilir
```

**0.2. Admin Onay Ekranı**
```
SuperAdmin (web_panels/PendingDevices.vue)
  → GET /api/pharmacies/kiosks/provisioning/?status=PENDING
  → Backend: KioskProvisioningRequest listesi
  → Admin eczane + kiosk adı seçer
  → POST /api/pharmacies/kiosks/provisioning/{id}/approve/
    { "eczane_id": 1, "ad": "Kiosk 1" }
  → Backend transaction:
    1. SELECT FOR UPDATE (race condition koruması)
    2. Kiosk oluşturulur (uygulama_anahtari otomatik)
    3. KioskProvisioningRequest → APPROVED, kiosk FK bağlanır
  → Response 200: approved request detayı
```

**0.3. Onaylanmış Cihaz Bootstrap**
```
kiosk_edge/api-node (provisioning.js: resolveRuntimeSettings, açılışta/scheduler döngüsünde)
  → POST /api/kiosk/v1/bootstrap/ (aynı credentials)
  → Backend: MAC ile Kiosk bulunur (artık kayıtlı, aktif, eczaneli)
  → Response 200: { "status": "APPROVED", "kiosk_id": 1, "pharmacy_id": 1, "app_key": "..." }
  → kiosk_edge: app_key + kiosk_id + pharmacy_id SQLite kiosk_meta'ya yazılır, provisioning_state = 'APPROVED'
  → Operasyonel çağrılar Authorization: AppKey + X-Kiosk-MAC ile başlar
```

**0.4. Reddedilen Cihaz**
```
SuperAdmin → POST /api/pharmacies/kiosks/provisioning/{id}/reject/
  → Backend: status = REJECTED
  → Cihaz tekrar bootstrap → 403 { "status": "REJECTED" }
  → kiosk_edge: provisioning_state = 'REJECTED', normal API çağrıları engellenir
```

**0.5. Cihaz Ayarı ve Idle Ses Dağıtımı *(2026-09-11)***
```
SuperAdmin (web_panels/DeviceManagement.vue)
  → PATCH /api/pharmacies/kiosks/{id}/ (cihaz-bazlı iş zamanlayıcıları)
  → GET/POST /api/pharmacies/kiosks/idle-audio-library/ (merkezi çoklu MP3/WAV/OGG kütüphanesi)
  → POST /api/pharmacies/kiosks/{id}/set-idle-audios/ (seçili asset id'leri, çalma sırası)
  → Backend: Kiosk ayarları + KioskAudioAsset referanslı sıralı KioskIdleAudio object key/checksum listesi
  → bootstrap ve GET /api/kiosk/v1/sync/: device_config
  → kiosk_edge/api-node: kiosk_device_config upsert
      + AppKey korumalı medya proxy'sinden indir
      + tüm dosyalarda SHA-256 kontrolü
      + liste snapshot'ını atomik lokal aktivasyon
  → kiosk_edge/ui: GET /api/device-config
  → sonuçtan idle'a geçmeden önce GET /api/oturum/last-qr ile son QR zamanını tazele; eski polling yanıtlarının yeni QR zamanını ezmesini engelle
  → ilk süre dolmadıysa `idle_audio_delay_seconds - geçen süre`; dolduysa `idle_audio_repeat_seconds` bekle → ilk GET /api/device-audio/{id}
  → ses bitince idle_audio_repeat_seconds bekle → sıradaki dosya; liste sonunda başa dön
  → ses zamanı: 24 saat veya İstanbul 08:00–19:00; nöbetlerde çal seçiliyse girilmiş nöbet gününde 24 saat
  → zaman referansı idle'a dönüş değil lokal DB'deki son QR kaydıdır; yeni QR store'u da anında günceller
  → audio.play() başarılı → köşede hoparlör ikonu
  → idle'dan çıkış → sesi ve ikonu anında kapat; idle'da kalınan pointerdown/keydown → çalan sesi keser ama bekleyen timer'ı ve dosya sırasını başa sarmaz
```

**Eczacının kendi sesleri *(2026-12-31)***
```
Eczacı (web_panels/KioskSesleri.vue)
  → POST /api/pharmacies/me/sesler/ (en fazla 5; mod + günler + saat aralığı + kaç kez)
Yönetici (web_panels/EczaneSesleri.vue)
  → /api/pharmacies/eczane-sesleri/ (dinle, eczane adına yükle, engelle, sil, eczaneyi kapat)
  → engellenen / duraklatılan sesler ve kapalı eczane manifestten çıkar
  → GET /api/kiosk/v1/sync/ device_config (kiosk pull aralığı, prod 15 dk)
      DONGU / IKISI  → idle_audio.files içine, yönetici seslerinin arasına
      SAATLI / IKISI → scheduled_audios[] (aralıklar backend'de saatlere açılır)
  → kiosk_edge/api-node: AppKey proxy'sinden indir + SHA-256 → kiosk_scheduled_audio_files
  → kiosk_edge/ui: saat geldi
      idle        → hemen çal (döngü sesi çalıyorsa bitince)
      kullanımda  → ilk idle anında çal; 30 dk içinde olmazsa atla
```

Varsayılanlar: işlem ekranı inaktivitesi 20 sn, idle içerik 10–12 sn, içerik refresh 300 sn, ilk idle ses beklemesi 1200 sn (20 dk), sonraki sesler arası bekleme 300 sn (5 dk). Ses varsayılan olarak kapalıdır. Kampanya ve teknik edge scheduler süreleri bu akışın dışındadır.

İşlem ekranındaki inaktivite süresi sona erdiğinde kiosk önce 5 saniyelik “İşleminiz devam ediyor mu?” popup'ını gösterir. Kullanıcı “Devam Et”e dokunursa idle'a dönmez ve cihaz-bazlı inaktivite sayacı yeniden başlar; geri sayım biterse mevcut terk edilmiş oturum kapatılarak idle ekrana dönülür.

---

## 1. Kategori Akışı

### Backend → web_panels → Backend → kiosk_edge/api-node → kiosk_edge/ui

**1.1. Kategori Tanımlama (SuperAdmin)**
```
SuperAdmin (web_panels)
  → POST /api/products/categories/
    {
      "ad": "Uyku Sorunu",
      "slug": "uyku-sorunu",
      "ikon": "fa-bed",
      "hedef_cinsiyet": null,
      "hedef_yas_araliklari": [2, 3, 4],
      "bagli_kategori": null,
      "sira": 1,
      "aktif": true
    }
  → Backend: Kategori model kaydı
```

**1.2. Soru Tanımlama (SuperAdmin)**
```
SuperAdmin (web_panels)
  → POST /api/products/questions/
    {
      "kategori": 5,
      "metin": "Uykuya dalmakta zorluk çekiyor musunuz?",
      "sira": 1,
      "hedef_cinsiyet_id": null,
      "hedef_yas_araliklari": [],
      "hedef_etken_maddeler": []
    }
  → Backend: Soru model kaydı
```

**1.3. Kiosk Senkronizasyonu**
```
kiosk_edge/api-node (scheduler: pullFromCentral, her 5dk)
  → GET /api/kiosk/v1/catalog/
  → Backend: Kategori.objects.filter(aktif=True) + Soru + Cevap + EtkenMadde
  → Response JSON:
    {
      "kategoriler": [...],
      "sorular": [...],
      "cevaplar": [...],
      "etken_maddeler": [...]
    }
  → kiosk_edge/api-node: SQLite upsert (kategoriler, sorular, cevaplar, etken_maddeler)
```

**1.4. Kiosk UI Gösterimi**
```
kiosk_edge/ui (CategoryScreen)
  → GET http://127.0.0.1:8765/api/kategoriler
  → kiosk_edge/api-node: SQLite query (hedef_cinsiyet + hedef_yas_araliklari filtreleme)
  → Response JSON: [...kategoriler]
  → kiosk_edge/ui: Grid gösterimi
```

---

## 2. Sponsorluk Slot Akışı

### Backend (Kampanya + Playlist) → kiosk_edge → Backend (Proof-of-Play)

**2.1. Sponsorluk Oluşturma (SuperAdmin)**
```
SuperAdmin (web_panels/SponsorshipDefinitions)
  → POST /api/campaigns/v2/campaigns/
    {
      "name": "Vitamin C Sponsorlugu",
      "advertiser_name": "XYZ Pharma",
      "start_date": "2026-06-01T00:00:00Z",
      "end_date": "2026-06-30T23:59:59Z",
      "status": "ACTIVE"
    }
    // NOT (2026-10-16): target_scope/priority/follows/hedefleme alanlari YOK
  → Backend: Campaign (sponsorluk) model kaydi
```

**2.2. Creative Upload (SuperAdmin)**
```
SuperAdmin (web_panels/SponsorshipDefinitions)
  → POST /api/campaigns/upload-media/ (multipart/form-data: file)
  → Backend (DOOH_PERSISTENT_MEDIA_URL=True): kalici URL
    Response: { object_key, media_url, checksum: "sha256:<hex>", url[alias] }
  → POST /api/campaigns/v2/creatives/
    {
      "campaign_id": "uuid",
      "media_url": "https://files.eisa.com.tr/eisa-files/ads/uuid.mp4",  // kalici
      "object_key": "ads/uuid.mp4",
      "checksum": "sha256:...",
      "duration_seconds": 15,  // 1..60 (grid uyumu {15,30,45,60})
      "name": "Vitamin C 15s"
    }
  → Backend: Creative model kaydı (object_key + kalici media_url)

Checksum sozlesmesi:
  - Backend: sha256:<hex> formatinda (upload_file_with_checksum)
  - Kiosk creatives.checksum: sha256:<hex> (source_checksum olarak saklanir)
  - Kiosk media_cache.file_checksum: <hex> (raw, downloadToFile tarafindan hesaplanir)
  - Karsilastirma: source_checksum freshness icin; file_checksum bilgi amacli
```

**2.3. Kiosk Atama (SuperAdmin) — KioskSponsorship**
```
SuperAdmin (web_panels/KioskSponsorship veya SponsorshipDefinitions > Kiosklar)
  → PUT /api/campaigns/v2/sponsorship-kiosks/{kiosk_id}/sponsorships/  (tam set)
     veya POST /api/campaigns/v2/campaigns/{id}/assign-kiosks/         (coklu kiosk)
    {
      "items": [{
        "campaign_id": "uuid",
        "window_start": "08:00", "window_end": "19:00",
        "count": 100,                    // pencere icinde gunluk toplam gosterim
        "active_weekdays": [1,2,3,4,5],   // ISO; null/[]=her gun
        "start_date": null, "end_date": null,
        "is_active": true
      }]
    }
  → Backend: sponsorship_engine.validate_kiosk ile kapasite dogrulanir
    - Asim varsa 400 {code:"capacity_exceeded", conflicts:[{date, campaign_id, requested, placed}]} (kayit YOK)
  → Backend: KioskSponsorship kaydi
```

**2.4. Playlist Üretimi (sinyal → kuyruk → motor)**
```
Atama/sponsorluk/creative/kiosk degisikligi
  → signal (on_commit) → invalidation_service → GenerationJob enqueue (etkilenen kiosklar × horizon)
  → drain_queue (~30sn) → sponsorship_engine.regenerate_kiosk_day
  → plan_day (homojen, deterministik) → persist_day: 24 saatlik Playlist + PlaylistItem
  → Icerik aynisa version artmaz; degistiyse Playlist.version++ ve Kiosk.last_playlist_version
Gece isi (nightly_generate): tum aktif kiosklar × horizon enqueue
```

**2.5. Kiosk Playlist Senkronizasyonu**
```
kiosk_edge/api-node (scheduler: pingAndSyncPlaylist, her 10dk)
  → GET /api/kiosk/v1/ping/
  → Backend: { "playlist_version": 42 }
  → kiosk_edge/api-node: Lokal version kontrolü (SQLite kiosk_meta.playlist_version)
  → Eğer farklıysa:
    → GET /api/kiosk/v1/playlist/?date=2026-06-05
    → Backend: Playlist + PlaylistItem JSON
    → kiosk_edge/api-node: SQLite upsert (playlists, playlist_items)
```

**2.6. Kiosk UI Oynatımı**
```
kiosk_edge/ui (AdStrip component)
  → GET http://127.0.0.1:8765/api/playlist/current?hour=10
  → kiosk_edge/api-node: SQLite query
  → Response JSON:
    {
      "id": "uuid",
      "items": [
        {
          "asset_type": "creative",
          "asset_id": "uuid",
          "media_url": "https://cdn.example.com/creative.mp4",
          "duration_seconds": 15,
          "playback_order": 1
        },
        ...
      ]
    }
  → kiosk_edge/ui: 60sn döngü oynatımı (yalnız creative; playlist boşsa kiosk idle/bekleme ekranını gösterir — filler YOK)
```

---

## 3. Sponsorluk Impression / Play Log Akışı

### kiosk_edge/ui → kiosk_edge/api-node → Backend

**3.1. Impression Kaydı (Kiosk UI)**
```
kiosk_edge/ui (AdStrip)
  → Sponsorluk slotu gösterilir → shownAt = ISO timestamp
  → Slot değişince → duration_played = (now - shownAt) saniye
  → POST http://127.0.0.1:8765/api/reklam-gosterim
    {
      "asset_id": "uuid",
      "asset_type": "creative",
      "played_at": "2026-06-05T10:30:00.000Z",
      "duration_played": 15
    }
  → kiosk_edge/api-node: SQLite insert (reklam_gosterim_outbox)
```

**3.2. Outbox Push (Kiosk Edge Scheduler)**
```
kiosk_edge/api-node (scheduler: pushToCentral, her ~5dk)
  → SQLite query: SELECT * FROM reklam_gosterim_outbox WHERE gonderilme_tarihi IS NULL
  → Batch payload (creative_id; house_ad_id backend'de yok sayılır):
    {
      "logs": [
        {
          "creative_id": "uuid",
          "played_at": "2026-06-05T10:30:00.000Z",
          "duration_played": 15
        }
      ]
    }
  → POST /api/kiosk/v1/proof-of-play/
  → Backend: PlayLog bulk insert
  → kiosk_edge/api-node: UPDATE reklam_gosterim_outbox SET gonderilme_tarihi = NOW() WHERE id IN (...)
```

**3.3. Raporlama (SuperAdmin)**
```
SuperAdmin (web_panels/Dashboard)
  → GET /api/analytics/campaign-impressions/?campaign_id={id}&start_date=2026-06-01&end_date=2026-06-30
  → Backend: CampaignImpressionView (PlayLog)
```

---

## 4. Kullanıcı Interaction / Session Log Akışı

### kiosk_edge/ui → kiosk_edge/api-node → Backend → web_panels

**4.1. Session Başlangıcı (Kiosk UI)**
```
kiosk_edge/ui (App.svelte)
  → Kategori seçimi → sessionId = uuid() (lokal state)
  → Inactivity timer başlat (cihaz ayarı, varsayılan 20 sn)
```

**4.2. Session Tamamlanma (Kiosk UI) — offline-first**
```
kiosk_edge/ui (App.svelte)
  → Kullanıcı tüm soruları cevapladı
  → POST http://127.0.0.1:8765/api/oturum/gonder
    {
      "idempotency_anahtari": "uuid",   ← UI sessionId; yoksa edge üretir
      "oturum_tipi": "SIKAYET" | "OZEL_DANISMANLIK",
      "yas_araligi_kod": "26-35",
      "cinsiyet_kod": "M",
      "kategori_slug": "uyku",          ← SIKAYET için
      "danisma_kategorisi_slug": null,  ← OZEL_DANISMANLIK için
      "hassas_akis": false,
      "cevaplar": {...},
      "onerilen_etken_maddeler": ["Melatonin"],
      "tamamlandi": true
    }
  → Edge: QR üret (9 karakter Crockford Base32) + outbox insert, tek transaction
  → UI'a hemen { qr_kodu, sync_durum: "bekliyor" } döner
  → Arka planda POST /api/kiosk/v1/sessions/ { items: [...] }
  → Backend: format, checksum, prefix ve eczane tekilliğini doğrular
  → Backend kapalıysa QR yine gösterilir; scheduler sonra gönderir
  → 503 yalnız eczane_kiosk_no atanmamışsa döner
```

**4.3. Danışmanlık Session (OZEL_DANISMANLIK)**
```
Akış: CategoryScreen → ConsultScreen → danisma kategorisi seç
  → oturum_tipi=OZEL_DANISMANLIK, danisma_kategorisi_slug=... , kategori_slug=null
  → Backend: OturumLogu.danisma_kategorisi = Danisma FK; kategori=None
  → Eczacı paneli: danisma_kategorisi_detay.ad gösterilir
```

**4.4. Session Terk Edilmesi (Kiosk UI)**
```
kiosk_edge/ui (App.svelte: onInactivityTimeout)
  → cihaz-bazlı süre (default 20 sn) cevap verilmedi → session finalize
  → POST http://127.0.0.1:8765/api/oturum/gonder
    { ..., "tamamlandi": false }
  → kiosk_edge/api-node: SQLite insert (outbox, QR yok)
  → Background'da backend'e gönder; hata olursa scheduler tekrar dener
```

**4.5. Outbox Push (Kiosk Edge Scheduler)**
```
kiosk_edge/api-node (scheduler: pushToCentral, her 5 dk)
  → SQLite: gonderilme_tarihi IS NULL AND retry_count < 10, en fazla 50 satır
  → POST /api/kiosk/v1/sessions/ { "items": [ <outbox payload>, ... ] }
  → Backend: ingest_session_items() (idempotency_anahtari varsa mevcut kaydı döner)
  → 200 veya 207 { results: [...], errors: [...] }
  → Edge: results içindekilerin gonderilme_tarihi set edilir; errors için retry_count artar
```

**4.5. QR Tarama (Eczacı — web_panels)**
```
Eczacı (web_panels/QrScan)
  → Fiziksel barkod okuyucu ile input'a QR yazılır (9 karakter; eski kayıtlarda 8) + Enter
  → GET /api/analytics/sessions/?qr_kodu={qr_kodu}
  → Backend: QR format doğrulama + sahiplik kontrolü + OturumLogu detay response
  → Response:
    {
      "id": "uuid",
      "kiosk": { ... },
      "yas_araligi": "25-34",
      "cinsiyet": "Kadın",
      "kategori": "Uyku Sorunu",
      "cevaplar": { ... },
      "onerilen_etken_maddeler": ["Melatonin", "Valerian"],
      "tamamlandi": true,
      "olusturulma_tarihi": "2026-06-05T10:30:00Z"
    }
  → web_panels: Modal gösterimi
```

---

## 5. QR Tamamlanma Akışı

### kiosk_edge/ui (QR üretimi) → web_panels (QR tarama)

**5.1. QR Üretimi (Kiosk UI — ResultScreen)**
```
kiosk_edge/ui (ResultScreen.svelte)
  → QR kodu string: edge yanıtındaki 9 karakter (Crockford Base32)
  → qr-creator library: QR kod canvas'a render
  → Ekranda gösterim: "Eczaciniza bu QR kodu okutunuz"
  → Session log (4.2'deki gibi) → qr_kodu alanı ile kaydedilir
```

**5.2. QR Tarama (Eczacı — web_panels QrScan)**
```
Eczacı (web_panels/QrScan.vue)
  → Kamera kullanılmaz; yalnız input + Enter akışı vardır
  → qr_kodu → trim (case dönüştürme yok)
  → GET /api/analytics/sessions/?qr_kodu={qr_kodu}
  → Backend: OturumLogu lookup + tarihsel eczane sahipliği
  → Modal: Session detayı + önerilen/katalogdan eklenen etken maddeler
  → Normalize detay `source`: kiosk snapshot'ında olan `RECOMMENDED`, yalnız completion seçimine eklenen `PHARMACIST_ADDED`
  → POST /api/analytics/sessions/{id}/mark-reviewed/ (yalnız eczacı, idempotent)
  → POST /api/campaigns/v2/urun-kutulari/oturumlar/{id}/ → en fazla 5 "Sponsorlu" ürün kutusu
     (eczane paneli sponsorluğu: eşleşen etken madde önce, sonra eşit pay; gösterim/tıklama ayrı POST)
     Kiosk ve QR fişine gitmez; admin görünümünde çağrılmaz.```

**5.3. Danışmanlık Sonuçlandırma (Eczacı)**
```
BEKLIYOR → INCELENDI ("Okutuldu", QR okutulunca) → SATIS_YAPILDI | SATIS_YAPILMADI
SATIS_YAPILMADI → SATIS_YAPILDI (kayıt tekrar açılarak; aynı eczane yetkisi ve satış doğrulamaları)
Eczacı → POST /api/analytics/sessions/{id}/complete/
  → {sale_result, note, ingredient_ids}
  → Backend tek sales service'inde transition + katalog doğrulama + result_at
  → Sonuçsuz modal kapanmaz; yeni QR engellenir; başarıda storage temizlenir
Admin detail → salt okunur; status mutation yok
```

### 5.4 Cihaz taşıma ve tarihsel sahiplik
```
SuperAdmin → POST /api/pharmacies/kiosks/{id}/transfer/
  → açık KioskEczaneAtama kapanır + yeni açık atama oluşur + Kiosk.eczane güncellenir
  → mevcut campaign invalidation receiver eski ve yeni kapsam için yeniden kullanılır
Yeni kiosk oturumu → OturumLogu.eczane = o andaki Kiosk.eczane
Eski oturumlar → snapshot FK nedeniyle eski eczanede kalır
```

---

## 7. Genel Duyuru ve Sistem Nöbet Uyarısı Akışı *(2026-08-18)*

### 7.1 Genel Duyuru
```
SuperAdmin (web_panels/AnnouncementManagement)
  → POST/PATCH /api/announcements/admin/
  → Backend Announcement(kind=GENERAL): recurrence + tarih aralığı + il/ilçe/eczane/tümü hedefi
  → Eczacı (web_panels/Announcements)
  → GET /api/announcements/me/active/?include_read=true
  → Backend: Europe/Istanbul günü için occurrence + request.user.eczane hedef eşleşmesi
  → POST /api/announcements/{id}/read/
  → AnnouncementRead(announcement,user,occurrence_date) unique
  → Ortak AdminLayout mount/yenileme: okunmamış GENERAL ve SYSTEM kayıtları tekli kuyruk halinde otomatik açılır
  → GENERAL yalnız kullanıcının açık “Okudum” onayı başarılı olunca kuyruktan çıkar
```

### 7.2 Sistem Nöbet Uyarısı
```
Migration seed
  → DUTY_NEXT_MONTH_MISSING + DUTY_CURRENT_MONTH_MISSING (unique system_key)
Eczacı ortak AdminLayout → DutyAlertModal
  → GET /api/announcements/me/active/
  → Backend sabit system_context():
     NEXT = ayın son 3 günü, hedef gelecek ay
     CURRENT = ayın 1–14. günü, hedef aktif ay
  → Hedef ayda duty day veya has_no_duty varsa uyarı yok
  → Nöbet Günlerini Gir: /pharmacist/duty?month=YYYY-MM
  → Bu Ay Nöbetim Yok: PUT /api/announcements/duty/
  → Bugün İçin Okudum: POST /api/announcements/{id}/read/
```

**Güven sınırı:** Admin condition/SQL/query tanımlamaz. Sistem anahtarı, koşul, tarih penceresi, hedef ay ve aksiyon URL'si backend kodunda sabittir. Sistem duyurusu silinmez; yalnız pasifleştirilir. Teknik `system_key` API'de korunur ancak web panel listesi/detayı/formunda gösterilmez.

## Do Not Change Without Checking

**Critical cross-project data flows:**

1. **Kategori Sync Chain:**
  - Backend models → `/api/kiosk/v1/catalog/` → kiosk_edge SQLite → kiosk UI
   - Breaking: kategori filtering/display fails

2. **Playlist Generation Flow:**
   - Campaign/Creative/KioskSponsorship → sponsorship_engine → Playlist/PlaylistItem → kiosk sync
   - Breaking: no ads display

3. **Session Log Chain:**
   - kiosk UI → lokal API → outbox → backend sync → OturumLogu
   - Breaking: session data loss

4. **Proof-of-Play Chain:**
   - kiosk UI AdStrip → lokal API → outbox → backend sync → PlayLog
   - Breaking: impression tracking loss

5. **QR Lifecycle:**
   - kiosk UI (generate) → session log → backend → web_panels QrScan
   - Breaking: QR scanning fails

6. **Duyuru / Nöbet Lifecycle:**
   - Announcement recurrence + eczane hedefi → aktif occurrence → occurrence bazlı read
   - Sabit system_key → backend tarih/eksiklik hesabı → hedef aylı nöbet takvimi
   - Breaking: yanlış eczaneye duyuru, yanlış ay uyarısı veya günlük okundu bastırmasının kaybı

---

## Kritik Noktalar

1. **Kategori filtreleme:** Backend + kiosk_edge/api-node + kiosk_edge/ui 3 katmanda da hedef_cinsiyet/hedef_yas_araliklari kontrolü yapılıyor. Tutarlılık önemli.
2. **Playlist versioning:** Backend playlist ürettiğinde version artırır, kiosk ping ile kontrol eder. Version mismatch → yeniden indir.
3. **Outbox pattern:** Session ve impression logları lokal toplanır, batch push edilir. Internet kesilirse queue birikir, outbox pressure kontrolü var.
4. **Idempotency:** Session log için `idempotency_anahtari` (UUID), duplikasyon koruması. Backend `ingest_session_items()` aynı anahtarda mevcut kaydı döner.
5. **QR tekilliği:** Edge sayacı (`qr_counter`) geri gitmez; backend'de `(eczane, qr_kodu)` unique constraint vardır.

---

**Satır sayısı: ~250**
