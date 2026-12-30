# Kiosk Edge API Node — Node.js + Fastify + SQLite

**Amaç:** Kiosk cihazında lokal çalışan API servisi; offline-first, backend senkronizasyonu, kategori/soru/playlist cache, session/impression log toplama, QR üretimi.

---

## When To Read This File

- Kiosk senkronizasyon problemlerinde
- Offline davranış değişikliklerinde
- Outbox/queue sorunlarında
- SQLite schema değişikliklerinde
- Lokal API endpoint'leri için

---

## Important Source Files

- `kiosk_edge/api-node/src/index.js` — Entry point, scheduler startup
- `kiosk_edge/api-node/src/server.js` — Fastify routes:
  - `POST /api/oturum/gonder` — session submission handler (tamamlandi=true → QR yerel üretilir, backend push arka planda; 503 yalnız `eczane_kiosk_no` yoksa)
  - `POST /api/reklam-gosterim` — proof-of-play ingestion handler
- `kiosk_edge/api-node/src/db.js` — SQLite schema (oturum_outbox, reklam_gosterim_outbox), outbox logic
- `kiosk_edge/api-node/src/scheduler.js` — Sync/push scheduler
- `kiosk_edge/api-node/src/provisioning.js` — Kiosk provisioning (**device_id**: `crypto.randomUUID()` ile üretilir, kiosk_meta'ya saklanır; HMAC'e dahil edilir; `/api/kiosk/v1/identity/enroll/` ile tek-seferlik bağlanır)
- `kiosk_edge/api-node/src/mediaCache.js` — Media download cache
- `kiosk_edge/api-node/src/deviceConfig.js` — Cihaz-bazlı iş zamanlayıcılarını doğrular/saklar; idle sesi checksum doğrulamalı ve atomik olarak lokal cache'e indirir
- `kiosk_edge/api-node/src/config.js` — Config management

### Session QR Akışı (2026-08-11 — offline-first, kesinleşti)
```
UI → POST /api/oturum/gonder { ..., tamamlandi: true }
  → Edge: eczane_kiosk_no kiosk_meta'dan alınır
  → Yoksa → 503 { code: "kiosk_no_missing" } — backend çağrısı yapılmaz
  → Atomik SQLite: QR üret (qrGen.js) + sayaç güncelle + outbox insert
  → UI'a hemen { qr_kodu, sync_durum: "bekliyor" } döner
  → setImmediate: backend push arka planda
  → Push başarılı → gonderilme_tarihi set, sync_durum: "gonderildi"
  → Push başarısız → PENDING, scheduler sonra retry

GET /api/oturum/sync-durum/:idempotency_key
  → { sync_durum: "bekliyor" | "gonderildi" }   (UI polling için)

Backend kapalı/erişilemezse:
  → UI yine de QR alır (SQLite'tan)
  → Scheduler sonraki döngüde backend push dener
```

---

## Kiosk Edge API Node Amacı

**Neden gerekli:**
1. **Offline-first:** Kiosk internet bağlantısı kesilse bile çalışmaya devam etmeli (kategori/soru/playlist cache)
2. **Düşük latency:** Kullanıcı etkileşimi hızlı olmalı (lokal SQLite sorguları)
3. **Outbox pattern:** Session/impression logları lokal toplanır, batch olarak backend'e gönderilir
4. **Provisioning:** Kiosk ilk açılışta backend'e kayıt olur, App Key alır

**Mimari:** Node.js 22.23.2, Fastify 5, better-sqlite3, node-cron scheduler

---

## Backend ile İlişkisi

### Backend → Kiosk (Pull)
1. **Kategori/Soru/Danışma/EtkenMadde senkronizasyonu:**
   - `GET /api/kiosk/v1/catalog/` → backend tüm aktif kategori/soru/danışma/etken_madde verilerini, `kiosk_meta` ve barkod logolarını döner
   - Kiosk edge API → SQLite `kategoriler`, `sorular`, `cevaplar`, `danisma_kategorileri`, `etken_maddeler` tablolarına upsert
   - Scheduler: 15 dakikada bir (`EISA_PULL_INTERVAL_SEC`)

2. **Playlist senkronizasyonu:**
   - `GET /api/kiosk/v1/ping/` → backend güncel playlist versiyonunu döner
   - Eğer lokal versiyon farklıysa → `GET /api/kiosk/v1/playlist/?date=YYYY-MM-DD` → günlük playlist JSON
   - Kiosk edge API → SQLite `playlists`, `playlist_items` tablolarına yazar
   - Scheduler: 1 dakikada bir (`EISA_PING_INTERVAL_SEC`)

3. **Creative medya + idle içerik senkronizasyonu:**
   - `GET /api/kiosk/v1/sync/` → backend aktif creative listesi (media_url, checksum) + `idle_contents` (aktif başlık/metin idle içerikleri)
   - Creative medyası → media cache indirme kuyruğuna; `idle_contents` → SQLite `idle_contents` tablosuna transaction içinde upsert + reconcile (artık gelmeyen/pasif satırlar silinir). Backend `idle_contents` dönmezse boş dizi sayılır; offline'da son başarılı cache korunur.
   - Eski `house_ads` KALDIRILDI (v15 idempotent migration `house_ads` tablosunu düşürür).

4. **Cihaz ayarları + kiosk-bazlı idle ses:**
   - Bootstrap onay yanıtındaki `device_config` hemen uygulanır ve ses dosyaları provision işlemi içinde indirilir. Ardından yapılan ilk full pull ve her periyodik `/api/kiosk/v1/sync/` aynı manifest/cache akışını tekrar çalıştırır.
   - Başlangıç ping'i yalnız `startScheduler()` tarafından bir kez gönderilir; `index.js` aynı ping'i ikinci kez başlatmaz. Katalog pull transaction'ı da her payload için yalnız bir kez çalıştırılır.
   - `/api/oturum/last-qr`, lokal `oturum_outbox` içindeki QR'lı son tamamlanmış kaydın `olusturulma_tarihi` değerini döner. Kiosk UI idle ses ilk beklemesini ekran geçişine göre değil bu DB zamanına göre hesaplar.
   - Etkin ve atanmış ses, AppKey başlığıyla merkezi medya proxy'sinden geçici dosyaya indirilir; SHA-256 doğrulanınca atomik olarak aktive edilir. Yeni indirme başarısızsa çalışan eski lokal dosya korunur.
   - Ses kapatıldığında lokal endpoint ses sunmaz. Teknik pull/push/ping/diagnostic scheduler periyotları portal cihaz ayarlarının kapsamı dışındadır.
   - `scheduled_audios` (eczacının saatli sesleri, *2026-12-31*) döngü listesinden bağımsız işlenir: inmeyen dosya yalnız kendisi atlanır ve sonraki pull'da yeniden denenir. Saat değişikliği dosyayı yeniden indirmez; listeden çıkan sesin lokal dosyası silinir.

### Kiosk → Backend (Push)
1. **Session log outbox:**
   - Kiosk UI → `POST http://127.0.0.1:8765/api/oturum/gonder` → lokal API
   - Lokal API → SQLite `oturum_outbox` tablosuna insert
   - Kayıt anında arka plan push; kalanlar 5 dakikada bir (`EISA_PUSH_INTERVAL_SEC`) → `POST /api/kiosk/v1/sessions/` → backend'e batch gönderim
   - Backend → `OturumLogu` modeline kayıt
   - Başarılı gönderimler → `gonderilme_tarihi` set edilir

2. **Impression log outbox:**
   - Kiosk UI → `POST http://127.0.0.1:8765/api/reklam-gosterim` → lokal API
   - Lokal API → SQLite `reklam_gosterim_outbox` tablosuna insert
   - Scheduler: 5 dakikada bir → `POST /api/kiosk/v1/proof-of-play/` → backend'e batch gönderim
   - Backend → `PlayLog` modeline kayıt
   - Backend 201 dönerse satırlar outbox'tan silinir

---

## Lokal Servisler, Queue/Cache/Log Mantığı

### SQLite Schema (`src/db.js`)

**ÖNEMLİ:** SQLite schema'sında FOREIGN KEY constraint'leri YOK (2026-07-07 itibarıyla kaldırıldı). Backend veri bütünlüğünü zaten sağladığı için offline-first SQLite'da gereksiz kontroller kaldırıldı. Tüm `REFERENCES` clause'ları silinmiş, `PRAGMA foreign_keys` komutları temizlenmiş.

**Kategori/Soru/Danışma:**
- `kategoriler`: id, slug, ad, **ad_en** *(2026-09-29, TR/EN; boş = Türkçe'ye döner)*, ikon, **sira**, bagli_kategori_id (INTEGER, FK YOK), hedef_cinsiyet_id (INTEGER, FK YOK), aktif, hedef_cinsiyetler JSON, hedef_yas_araliklari JSON. Root kategorilerde `sira` aynı level içinde unique; alt kategorilerde aynı `bagli_kategori` altında unique.
- `sorular`: id, kategori_id (INTEGER NOT NULL, FK YOK), metin, **metin_en**, sira, hedef_cinsiyet_id (INTEGER, FK YOK), hedef_cinsiyetler JSON, hedef_yas_araliklari JSON, eslesme_kurallari JSON
- `cevaplar`: id, soru_id (INTEGER NOT NULL, FK YOK), metin, **metin_en**, sira
- `cevap_etken_madde`: cevap_id (FK YOK), etken_madde_id (FK YOK), aktif
- `etken_maddeler`: id, ad, slug, aktif
- `danisma_kategorileri`: id, slug, ad, **ad_en**, ikon, ust_kategori_id (INTEGER, FK YOK), aktif
- **Dil (i18n):** `_en` kolonları additive/idempotent eklendi; SCHEMA_VERSION **değişmez** → kiosk cache sıfırlanmaz. `scheduler.js` upsert'leri backend `_en` alanlarını yazar; `server.js` read endpoint'leri (`/api/kategoriler`, `/api/kategoriler/:slug/sorular`, `/api/danisma-kategorileri`, `/api/idle-contents`) `_en` döner. UI `$localize` seçili dile göre alan seçer.

**Playlist/Creative:**
- `creatives`: id, campaign_id, media_url, **active_media_url** (v12 eklendi, DEFAULT ''), duration_seconds, name, type (creative), checksum
- `idle_contents` *(2026-08-16, v15)*: id, baslik, **baslik_en** *(2026-09-29, TR/EN)*, metin, **metin_en**, kategori_id, ikon, aktif, guncellenme_tarihi — aktif idle (bekleme) başlık/metin içerikleri; `GET /api/idle-contents` bunu (​`_en` dahil) döner. Eski `house_ads` tablosu v15 migration ile düşürüldü.
- `playlists`: id, target_date, target_hour, version, items JSON
- `playlist_items`: playlist_id, asset_type, asset_id, duration_seconds, playback_order

**Outbox:**
- `oturum_outbox`: id, payload JSON, olusturulma_tarihi, gonderilme_tarihi (null = pending)
- `reklam_gosterim_outbox`: id, payload JSON, olusturulma_tarihi, gonderilme_tarihi (null = pending)

**Meta:**
- `kiosk_meta`: key, value (kiosk_app_key, kiosk_id, pharmacy_id, playlist_version, last_sync_at, provisioning_state, registration_id, **kiosk_build_number**, **last_barkod_logo_id** *(2026-08-11)*)
- `kiosk_device_config`: singleton cihaz ayarı; etkileşim/idle içerik, ilk ses gecikmesi/tekrar aralığı, ses zaman kuralı, nöbet günleri ve varsayılanı kapalı `idle_audio_countdown_visible` sayaç görünürlüğünü tutar. `kiosk_device_audio_files` sıralı ses manifestini, checksum'ları ve lokal hazır dosyaları tutar; eski tek-dosya cache'i idempotent olarak `legacy` satırına taşınır. Additive oluşturma/kolon kontrolü schema version yükseltip kiosk cache'ini sıfırlamaz.
- `kiosk_scheduled_audio_files` *(2026-12-31)*: saatli seslerin lokal dosyası, checksum'ı, `times` / `days` (JSON), `grace_minutes`, `valid_from`, `min_gap_minutes`. `min_gap_minutes` kolonu `kiosk_device_audio_files` tablosuna da eklenir. `ensureDeviceConfigTable` ile additive oluşturulur.
- `media_cache`: asset_id, asset_type, source_url, source_checksum (backend'den: sha256:<hex>), file_checksum (raw hex, downloadToFile), local_path, status, error_message, synced_at
  - *(v15)* `asset_type='house_ad'` satırları migration ile silinir; kampanya creative cache'i etkilenmez.

**Barkod Logo Cache *(2026-08-11 — DOOH'dan bağımsız)*:**
- `barkod_logolar`: id, ad, media_url, checksum, baslangic_zamani, bitis_zamani, aktif, gunluk_limit (nullable), local_path, cache_status, synced_at
- `barkod_logo_baski_sayaclari`: (logo_id, tarih_istanbul, sayi) — Europe/Istanbul takvim gününe göre sayaç
- `src/barkodLogoService.js`: `getOrderedLogoCandidates(db)`, `seciSonrakiLogo(db)`, `commitBasariliBaski(db, logoId, idempotencyKey)` — counter+cursor+outbox tek atomic transaction
- Round-robin cursor: `kiosk_meta.last_barkod_logo_id` — yalnız başarılı transport sonrası ilerler
- **Aday logo** (belirlenmiş) ≠ **başarıyla basılmış logo** (transport onaylı). `commitBasariliBaski` yalnız transport sonrası çağrılır.
- Süreç çökmesi (transport başarılı ama transaction tamamlanmadan): outbox `barkod_logo_id=null` kalır → muhafazakâr/güvenli.
- `src/printer.js`: `buildReceiptBuffer({qrPayload, logoCandidates, logger})` — adayları sırayla dener, ilk başarılıyı kullanır, tüm fiş bellekte hazırlanır sonra `sendToTransport` ile tek seferlik gönderilir.
- `sendToTransport({buffer, host, port, logger})` — cihaz dosyası (sync throw) veya TCP (async, no throw).
- Catalog sync: `pullFromCentral` → `/api/kiosk/v1/catalog/` → `barkod_logolar` → `syncBarkodLogoCache` (snapshot reconciliation, PNG indir).

**Checksum sözleşmesi (Faz 0.5+):**
- `source_checksum`: backend'den gelen `sha256:<hex>` formatı, freshness karşılaştırması için
- `file_checksum`: kiosk indirdiğinde hesapladığı raw hex (prefix yok)
- Cache hit: `source_url === asset.media_url && source_checksum === asset.source_checksum && dosya var`
- Stabil media_url sonrası gereksiz yeniden-indirme ortadan kalkar
- `active_media_url` için `asset_id = '${id}_active'`, `asset_type = 'creative'` ile ayrı cache kaydı (v12)

**Outbox pressure check (`checkOutboxPressure`):**
- Eğer `oturum_outbox` veya `reklam_gosterim_outbox` tablolarında `gonderilme_tarihi IS NULL` kayıt sayısı `outboxMaxRows` (default 10000) değerini aşarsa warning log
- Tam dolunca ne olur? Şu an sadece log, overwrite veya block mekanizması yok (Belirsiz / riskli)

### Scheduler (`src/scheduler.js`)

**Cron job'lar:**
1. `pullFromCentral`: Backend'den kategori/soru/danışma/creative + `idle_contents` + `device_config` çek; SQLite'a uygula ve atanmış idle sesi lokal cache'e indir
2. `pingAndSyncPlaylist`: Her 10 dakikada bir → backend'den playlist versiyonu kontrol, değiştiyse playlist çek
3. `pushOutbox`: Her 1 dakikada bir → `oturum_outbox` ve `reklam_gosterim_outbox` tablolarından pending kayıtları batch olarak backend'e gönder
4. `cleanupOldLogs`: Her gece 02:00 → 90 gün eski logları sil

**Retry logic (exponential backoff):**
- `requestWithRetry` fonksiyonu: 0ms, 1000ms, 3000ms delay ile 3 deneme
- 500+ HTTP hatası veya ağ hatası → retry
- 3 deneme sonunda başarısız → log, sonraki scheduler cycle'da tekrar denenir

### Media Cache (`src/mediaCache.js`)

**Amaç:** Creative medya URL'lerini lokal dosya sistemine indir, offline oynatım için cache
**Durum:** Kodda placeholder var gibi görünüyor, tam implementasyon belirsiz (Doğrulanmalı)

### Provisioning (`src/provisioning.js`)

**Durum makinesi (2026-07-14):**
```
UNREGISTERED      → bootstrap dene
PENDING_APPROVAL  → admin onayi bekleniyor (polling / backoff)
APPROVED          → app_key alindi
REJECTED          → admin reddetti; normal API'lere erisim engellenir
```

**State kiosk_meta'da saklanır:**
- `provisioning_state`: UNREGISTERED / PENDING_APPROVAL / APPROVED / REJECTED
- `registration_id`: 202 PENDING yanıtından gelen UUID

**İlk açılış (App Key, 2026-07-20):**
1. `resolveRuntimeSettings` → MAC'i SQLite `kiosk_meta`'dan (yoksa sistemden) okur ve sabitler; legacy provisioning kaydı bir defalık temizlenir.
2. Provisioning durumu APPROVED ve `kiosk_app_key` mevcutsa → bootstrap atlanır.
3. REJECTED ise → bootstrap denenmez.
4. Aksi halde `POST /api/kiosk/v1/bootstrap/` → 200 APPROVED (`app_key`) / 202 PENDING / 403 REJECTED.
5. APPROVED yanıtında `app_key`, `kiosk_id`, `pharmacy_id` → `kiosk_meta`'ya yazılır.
6. Sonraki tüm operasyonel isteklerde `Authorization: AppKey <app_key>` + `X-Kiosk-MAC` kullanılır.
7. Build/sürüm izleme için runtime'da `EISA_BUILD_NUMBER` (fallback: `kiosk_edge/ui/package.json` `version`, ardından `APP_VERSION`) kiosk_meta'ya yazılır ve tüm merkezi isteklere `X-Kiosk-Build-Number` olarak eklenir.

**Credential okuma:** `getAuthHeaders(db)` her istekte `kiosk_app_key` + `kiosk_mac` (+ varsa `kiosk_build_number`) değerlerini SQLite'tan okur → provision sonrası process restart gerekmez (freeze/stale sorunu yok).

**401/403 davranışı (2026-07-20):**
- `handle401Error` / `handle403Error` App Key'i **silmez**; secret loglanmaz (yalnız `has_app_key` bool); başka auth fallback yapılmaz; doğal scheduler aralığında backoff uygulanır.
- 401 ve 403 tüm çağrılarda ayrı işlenir: scheduler.js (pull sync+catalog, push sessions+proof-of-play, ping+playlist, diagnostics) ve server.js (anlık session).
- App Key yaşam döngüsü SQLite'tan yönetilir; `Authorization: AppKey` + `X-Kiosk-MAC` **tek operasyonel kontrattır**; SQLite dizin `700` / DB dosyası `600` (Linux) izinleriyle korunur.

**Cihaz metadata (2026-07-14):**
Bootstrap isteğinde `collectDeviceMetadata()` ile derlenen sistem bilgileri gönderilir:
- `hostname`, `os_type`, `os_platform`, `os_release`, `arch`
- `cpu_model`, `cpu_cores`, `total_memory_mb`
- `ip_addresses` (dahili olmayan IPv4 listesi + interface adı)
- `node_version`, `uptime_seconds`

Toplanan veriler `device_metadata` JSON alanı olarak `KioskProvisioningRequest`'e yazılır. Token/secret/credential içermez.

---

## Sponsorluk, Kategori, Session/Log Akışındaki Rolü

### Kategori Akışı
1. Backend → `/api/kiosk/v1/catalog/` endpoint'i → kategorileri JSON döner
2. Kiosk edge scheduler → `pullFromCentral` → kategori/soru/cevap verilerini SQLite'a upsert
3. Kiosk UI → `GET http://127.0.0.1:8765/api/kategoriler` → SQLite'dan aktif kategorileri çeker
4. Filtreleme: Kullanıcının yaş/cinsiyet bilgisine göre `hedef_yas_araliklari` ve `hedef_cinsiyet_id` kontrolü

### Sponsorluk Akışı
1. Backend → playlist üretir, kiosk için `Playlist` + `PlaylistItem` kayıtları
2. Kiosk edge scheduler → `pingAndSyncPlaylist` → yeni playlist versiyonu varsa indir
3. SQLite → `playlists` ve `playlist_items` tablolarına kayıt (backend her yeniden üretimde yeni playlist id verir; upsert öncesi aynı `target_date+target_hour` slotunun item'ları silinir, aksi halde FK ihlali tüm sync'i geri alır)
4. Kiosk UI → `GET http://127.0.0.1:8765/api/playlist/current?hour=<0-23>` → o saatin playlist'i
5. Kiosk UI AdStrip → playlist item'ları sırayla oynatır (60sn döngü)

### Session/Log Akışı
1. Kiosk UI → kullanıcı kategori/soru akışını tamamlar, QR üretilir
2. Kiosk UI → `POST http://127.0.0.1:8765/api/oturum/gonder` → session JSON payload
   ```json
   {
     "idempotency_anahtari": "uuid",
     "oturum_tipi": "SIKAYET",
     "yas_araligi_kod": "26-35",
     "cinsiyet_kod": "F",
     "kategori_slug": "uyku",
     "danisma_kategorisi_slug": null,
     "hassas_akis": false,
     "cevaplar": {...},
     "onerilen_etken_maddeler": ["Melatonin"],
     "tamamlandi": true
   }
   ```
   Şema: `src/validators.js` → `oturumGonderSchema`. QR istekte yoktur, edge üretir.
3. Lokal API → QR + sayaç + `oturum_outbox` insert tek transaction (bkz. yukarıdaki Session QR Akışı)
4. Yanıttan sonra `setImmediate` ile `POST /api/kiosk/v1/sessions/` `{ items: [...] }` denenir. Kabul edilirse `gonderilme_tarihi` set edilir.
5. Scheduler → `pushToCentral` → bekleyenler 50'lik gruplarla aynı endpoint'e gider (`retry_count` < 10)
6. Backend → `ingest_session_items()` → `OturumLogu` (idempotency_anahtari ile duplikasyon koruması)

### Impression Log Akışı
1. Kiosk UI AdStrip → bir sponsorluk slotu gösterilir → `shownAt` timestamp
2. Slot değişince önceki slotun gerçek izlenme süresi hesaplanır (`durationMs`)
3. Kiosk UI → `POST http://127.0.0.1:8765/api/reklam-gosterim` → payload
   ```json
   {
     "asset_id": "uuid",
     "asset_type": "creative",
     "played_at": "2026-06-05T10:30:00Z",
     "duration_played": 15
   }
   ```
4. Lokal API → SQLite `reklam_gosterim_outbox` → insert
5. Scheduler → `pushToCentral` → backend'e batch gönderim
   - `POST /api/kiosk/v1/proof-of-play/` → `logs` array
     (her log: `creative_id` + `played_at` + `duration_played`; house_ad_id yok sayılır)
6. Backend → `PlayLog` modeline bulk insert (201 `{ ingested: N }`)

---

## API Endpoint'leri (Lokal — 127.0.0.1:8765)

Kaynak: `src/server.js`. Port `EISA_PORT` ile değişir.

| Method | Path | Açıklama |
|--------|------|----------|
| `GET` | `/health` | Health check |
| `GET` | `/api/lookups/yas-araliklari`, `/api/lookups/cinsiyetler` | Lookup listeleri |
| `GET` | `/api/kategoriler` | Aktif kategoriler |
| `GET` | `/api/kategoriler/:slug/sorular` | Kategorinin soruları |
| `GET` | `/api/danisma-kategorileri` | Danışma kategorileri |
| `GET` | `/api/playlist/current?hour=<0-23>` | Geçerli saatin playlist'i |
| `GET` | `/api/reklamlar/aktif` | Aktif kampanyalar |
| `GET` | `/api/media/:assetType/:assetId`, `/api/barkod-logo-gorsel/:id` | Lokal medya cache |
| `GET` | `/api/kiosk-info` | Kiosk ve eczane bilgisi |
| `GET` | `/api/oturum/sync-durum/:key`, `/api/oturum/last-qr` | Gönderim durumu / son QR zamanı |
| `GET` | `/api/idle-contents` | *(2026-08-16)* Aktif idle (bekleme) başlık/metin içerikleri (salt okunur; UI merkezi backend'e bağlanmaz) |
| `GET` | `/api/device-config` | Lokal cache'teki cihaz iş zamanlayıcılarını ve hazırsa `/api/device-audio` URL'sini döndürür |
| `GET` | `/api/device-info` | Yalnız loopback istemciden erişilir; merkezden gelen fiziksel seri numarası/marka/model ile lokal OS, DMI, MAC, disk doluluk, bellek ve çalışma süresi bilgisini döndürür |
| `POST` | `/api/system/action` | Yalnız loopback istemciden `refresh`, `restart`, `shutdown`; refresh provisioning uzlaştırma + anlık pull/ping çalıştırır. UI bakım menüsü 2026-11-07'den beri yalnız `refresh` kullanır (güç butonları kaldırıldı) |
| `GET` | `/api/device-audio/:audioId` | Etkin listede checksum doğrulanarak hazır edilmiş ilgili kiosk sesini lokal diskten `Content-Length` ve byte-range desteğiyle sunar; aksi halde 404 (`/api/device-audio` ilk dosya için geriye uyumlu) |
| `GET` | `/api/device-scheduled-audio/:audioId` | *(2026-12-31)* Eczacının saatli sesini lokal diskten byte-range desteğiyle sunar; yoksa 404 |
| `POST` | `/api/oturum/gonder` | Session kaydı + yerel QR (outbox'a ekler) |
| `POST` | `/api/reklam-gosterim` | Impression log kaydı (outbox'a ekler) |
| `POST` | `/api/kiosk-event` | Kiosk olay kaydı (outbox'a ekler) |
| `GET` | `/api/wifi/status`, `/api/wifi/scan` | WiFi bağlantı durumu (nmcli çağrısı, Linux) |
| `POST` | `/api/wifi/connect` | WiFi bağlantısı kur (nmcli `--wait 90`, `LC_ALL=C`; başarı = çıkış kodu 0, Linux) |
| `POST` | `/api/log/client` | *(2026-07-16)* Svelte UI kritik hata köprüsü — allow-list edilen event kodlarını JSON log + diagnostic_outbox'a yazar |

---

## Do Not Change Without Checking

**Critical SQLite schema and sync contracts:**

1. **SQLite Table Schema:**
   - `db.js` içindeki `SCHEMA_VERSION` değişirse `openDb` SQLite dosyasını siler (App Key, bekleyen outbox ve QR sayacı dahil). Şemayı `CREATE TABLE IF NOT EXISTS` ve kolon kontrollü `ALTER TABLE` ile genişletin.
   - `kategoriler`, `sorular`, `cevaplar`, `etken_maddeler`, `danisma_kategorileri`
   - `creatives`, `playlists`, `playlist_items`
   - `oturum_outbox`, `reklam_gosterim_outbox`
   - Breaking: data sync/query fails

2. **Backend Sync Response Format:**
   - Must match backend `/api/kiosk/v1/sync/` ve `/api/kiosk/v1/catalog/` response
   - Breaking: SQLite upsert fails

3. **Outbox Payload Format:**
   - Session: `{ idempotency_anahtari, oturum_tipi, yas_araligi_kod, cinsiyet_kod, kategori_slug, danisma_kategorisi_id/_slug, qr_kodu, barkod_logo_id, cevaplar, onerilen_etken_maddeler, tamamlandi, olusturulma_tarihi }`
   - Impression: `{ asset_id, asset_type, played_at, duration_played }` (push'ta `creative_id`'ye maplenir; asset_type='creative')
   - Breaking: backend cannot parse

4. **Scheduler Intervals (config.js varsayilanlari):**
   - pullFromCentral: 900sn (15 dk) — `EISA_PULL_INTERVAL_SEC`
   - pingAndSyncPlaylist: 60sn (1 dk) — `EISA_PING_INTERVAL_SEC`
   - pushToCentral: 300sn (5 dk) — `EISA_PUSH_INTERVAL_SEC`
   - Breaking: sync frequency/performance issues

5. **Lokal API Endpoints:**
   - `GET /api/kategoriler`, `GET /api/playlist/current`, `POST /api/oturum/gonder`, `POST /api/reklam-gosterim`
   - Breaking: kiosk UI cannot function

---

## Docker Deployment (Demo)

### Birleşik (All-in-One) Container

**Dosya:** `kiosk_edge/Dockerfile` (build context: `kiosk_edge/`)

API Node ve UI **tek container** içinde birlikte çalışır:
- Nginx (:80) → UI static + `/api` proxy → 127.0.0.1:8765
- Node API (Fastify, internal port 8765)
- supervisord ile iki process yönetilir (autorestart)

**Özellikler:**
- Multi-stage build (ui-build → api-deps → runner)
- Alpine Linux + Node.js 22.23.2
- better-sqlite3 native derleme (python3/make/g++ build stage)
- SQLite + media persistence: `/var/lib/eisa` volume

### Environment Variables (container içi)

```bash
EISA_PORT=8765
EISA_HOST=127.0.0.1
EISA_SQLITE_PATH=/var/lib/eisa/local.db
EISA_MEDIA_DIR=/var/lib/eisa/media
EISA_CENTRAL_API_BASE=https://api.eisa.com.tr

# Loglama (2026-07-16)
LOG_LEVEL=info
LOG_FORMAT=json
SERVICE_NAME=eisa-kiosk-api
APP_ENV=production
APP_VERSION=1.0.2
```

> Not: API `EISA_` prefix'li env değişkenleri kullanır (`config.js`). `EISA_LOG_DIR` KALDIRILDI — loglar JSON stdout'a yazılır.

### Loglama ve Diagnostic Outbox (2026-07-16)

- `src/logger.js`: Pino tabanlı JSON stdout. `logRedaction.js` üzerinden `Authorization`, `Cookie`, `token`, `fleet_key`, `qr_kodu`, `cevaplar` vb. maskelenir.
- `src/correlationId.js`: `AsyncLocalStorage` ile korelasyon ID takibi; scheduler her döngü için `derivedId('pull'|'push'|'ping'|'diag')` üretir; `X-Correlation-ID` başlığı Fastify hook + backend çağrılarında iletilir.
- `src/diagnosticOutbox.js` + SQLite `diagnostic_outbox` tablosu (şema v10):
  - Yalnızca `WARNING/ERROR/CRITICAL`; `INFO/DEBUG` YAZILMAZ.
  - Sınırlar: 5000 kayıt, 7 gün, batch 100, mesaj 4 KB, stack 8 KB.
  - FIFO trigger + exponential backoff (max 6 retry). Uygulama outbox dolarsa DURMAZ.
- Scheduler `pushDiagnostics()` → `POST /api/kiosk/v1/diagnostics/` (backend DB'ye yazmaz, JSON stdout'a çevirir).
- Yeni endpoint: `POST /api/log/client` — Svelte UI hata köprüsü (yalnızca allow-list edilen event kodları).
- Detay: [Backend loglama ayarları](01-backend.md#önemli-config--env-değerleri).

### Docker Compose

**Dosya:** `kiosk_edge/docker-compose.demo.yml`

```powershell
# Başlat
docker compose -f docker-compose.demo.yml up -d

# Loglar (api + nginx birlikte)
docker compose -f docker-compose.demo.yml logs -f kiosk

# Container içi process durumu
docker exec -it eisa-kiosk-demo supervisorctl status
```

**NOT:** Bu Docker yapısı sadece **demo.eisa.com.tr** için hazırlanmıştır. Gerçek kiosk cihazlarında systemd service olarak native deployment kullanılır (`eisa-api.service`).

Detay: `kiosk_edge/README_DEMO_DOCKER.md`

---

## Belirsiz / Riskli Noktalar

1. **Outbox tam dolunca ne olur:** `outboxMaxRows` aşılırsa sadece warning, overwrite/block mekanizması yok. Log kaybı riski. (Riskli)
2. **Media cache:** `mediaCache.js` çalışır durumda. Dosyayı indirir, `source_checksum` değişince yeniler ve lokal dosyayı `/api/media/...` ile sunar.
3. **App Key rotation logic:** App Key rotasyonu yok; provision sonrası aynı App Key kullanılır. (Belirsiz)
4. **WiFi setup:** `nmcli` çağrıları Linux'a özel, geliştirme ortamında (Windows/macOS) çalışmaz. (Belirsiz)
5. **Session idempotency key:** `idempotency_anahtari` kiosk UI'ın `sessionId` değeridir; gelmezse edge UUID üretir. Edge ve backend aynı anahtarda mevcut kaydı döner.
6. **Playlist version mismatch:** Kiosk uzun süre offline kalırsa playlist versiyonu çok eski olur, backend eski versiyonları tutuyor mu? (Belirsiz)

---

**Satır sayısı: ~260**
