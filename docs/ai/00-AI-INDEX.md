# AI Context Index — e-isa Project

## Sözleşme ve belgeler

- [Kullanım rehberi](../KULLANIM_REHBERI.md) ve [Belge Merkezi](../belge-merkezi.md) kurulum, yayınlama, eski kayıtlara uygulama, sponsorluk ekleri ve PDF çıktısını açıklar.
- [Backend](01-backend.md), [panel](02-web-panels.md), [revizyon akışı](05-cross-project-flows.md) ve [API](06-db-and-api-contracts.md) notlarında 28 Aralık 2026 güncellemesini izleyin.

**Son güncelleme:** 2026-12-28
**Amaç:** Token-ekonomik AI context; kod yapısını hızlı anlamak ve geliştirmelerde doğru noktadan başlamak.

---

## When To Read This File

- İlk kez projeye başlarken (genel bakış)
- Hangi dokümanı okuyacağına karar verirken
- Modüller arası ilişkiyi anlamak için
- Yeni özellik eklemeden önce (başlangıç noktası)

---

## Proje Özeti

**e-isa:** Eczanelerde konumlanmış kiosk'lar üzerinden demografik/anonim kullanıcı danışmanlığı ve DOOH (Digital Out-Of-Home) sponsorluk yayın sistemi.

**Temel akış:**  
Kullanıcı → Demografi seçimi → Kategori seçimi → Sorulara cevap → Etken madde önerileri + QR kod → Eczacıya danışma  
**Sponsorluk akışı:**  
Backend'de kampanya/creative tanımı → Merkezi playlist üretimi → Kiosk'a senkronizasyon → Offline oynatım → Proof-of-play log toplama

---

## Modül Listesi

| Modül | Teknoloji | Rol | Dosya |
|-------|-----------|-----|-------|
| `backend` | Django 5 + DRF + PostgreSQL | Merkezi API, kampanya/creative/playlist yönetimi, kullanıcı/eczane/ürün veritabanı | [01-backend.md](01-backend.md) |
| `web_panels` | Vue 3 + Vite + Pinia + Vue Router | Admin/Pharmacist paneli, kampanya/playlist/fiyat/kullanıcı/cihaz yönetimi | [02-web-panels.md](02-web-panels.md) |
| `kiosk_edge/api-node` | Node.js + Fastify + SQLite | Kiosk'taki lokal API servisi, offline-first, backend senkronizasyonu, QR üretimi | [03-kiosk-edge-api-node.md](03-kiosk-edge-api-node.md) |
| `kiosk_edge/ui` | Svelte 5 | Kiosk kullanıcı arayüzü, kategori/soru akışı, QR gösterimi, sponsorluk oynatımı | [04-kiosk-edge-ui.md](04-kiosk-edge-ui.md) |

---

## Domain-Specific Docs

| Konu | Dosya |
|------|-------|
| **Session/Analytics** | [07-session-and-analytics.md](07-session-and-analytics.md) — Session lifecycle, QR, idempotency, analytics |
| **DOOH Advertising** | [08-dooh-advertising.md](08-dooh-advertising.md) — Campaign, playlist, slot calculation, proof-of-play; Faz 1-7 durumu |
| **Cross-Project Flows** | [05-cross-project-flows.md](05-cross-project-flows.md) — Proje arası veri akışları |
| **API Contracts** | [06-db-and-api-contracts.md](06-db-and-api-contracts.md) — DB schema, API endpoints, Faz 7 deprecated alanlar |
| **Logging (2026-07-16)** | [Backend loglama ayarları](01-backend.md#önemli-config--env-değerleri) — JSON stdout, correlation ID, diagnostic outbox, hassas veri politikası |

---

## AI Guidance Docs

| Konu | Dosya |
|------|-------|
| **Workflow** | [AI-WORKFLOW.md](AI-WORKFLOW.md) — Yeni özellik/bug fix prosedürleri |
| **Rules** | [AI-RULES.md](AI-RULES.md) — Kalıcı davranış kuralları |
| **Yardım Sistemi** | [09-yardim-sistemi.md](09-yardim-sistemi.md) — Panel içi yardım standardı: konu şeması, yazım kuralları, yeni ekran/özellik adımları |
| **Changelog** | [99-ai-changelog.md](99-ai-changelog.md) — Değişiklik kaydı |

---

## Hangi İş İçin Hangi Dokümana Bakılacağı

| Görev | Doküman |
|-------|---------|
| Yeni kampanya/creative ekleme | 08-dooh-advertising.md + 01-backend.md + 02-web-panels.md |
| Playlist üretim/scheduler mantığı | 08-dooh-advertising.md + 01-backend.md |
| Session/log akışı | 07-session-and-analytics.md + 04-kiosk-edge-ui.md |
| QR kod üretimi/tarama | 07-session-and-analytics.md + 04-kiosk-edge-ui.md + 02-web-panels.md |
| Proof-of-play log toplama | 08-dooh-advertising.md + 03-kiosk-edge-api-node.md |
| Genel duyuru / nöbet uyarısı | 01-backend.md + 02-web-panels.md + 05-cross-project-flows.md + 06-db-and-api-contracts.md |
| Kiosk'a yeni kategori/soru ekleme | 01-backend.md + 03-kiosk-edge-api-node.md |
| Kategori sırasını güncellemek / SQL update uygulamak | 01-backend.md + 03-kiosk-edge-api-node.md + `backend/scripts/update_root_category_order.sql` |
| Frontend/backend API contract | 06-db-and-api-contracts.md |
| Proje arası veri akışları | 05-cross-project-flows.md |
| Yeni özellik ekleme prosedürü | AI-WORKFLOW.md |
| Bug düzeltme prosedürü | AI-WORKFLOW.md + AI-RULES.md |
| **Kiosk provisioning/onay akışı** | **05-cross-project-flows.md + 01-backend.md + 03-kiosk-edge-api-node.md + 06-db-and-api-contracts.md** |
| Eczane paneli sponsorluğu (Eczacı Ekran, Ürün Kutucuğu) | 08-dooh-advertising.md + 02-web-panels.md + 06-db-and-api-contracts.md |
| Abonelik/sözleşme, faturalandırma, erişim kilidi | 01-backend.md + 02-web-panels.md + 06-db-and-api-contracts.md |
| Panelde yeni ekran ekleme / kullanıcının gördüğü akışı değiştirme | 02-web-panels.md + **09-yardim-sistemi.md** (yardım konusu ve `meta.yardim` zorunlu) |
| Panel yardım metni, Yardım Merkezi, yenilik duyurusu | 09-yardim-sistemi.md |

---

## Ana Veri Akışları

### 1. Kategori/Soru Akışı
Backend (Kategori/Soru models) → web_panels (MedicalLogic/DanismaYonetimi) → Backend API → kiosk_edge/api-node (sync scheduler) → SQLite (kategoriler/sorular) → kiosk_edge/ui (CategoryScreen/QuestionScreen)

> Not: Kategori sırası `sira` alanıyla yönetilir. Kök seviyedeki kategoriler yalnızca aynı root seti içinde unique `sira` taşır; alt kategoriler için benzersizlik yalnızca aynı `bagli_kategori` kapsamında geçerlidir. `backend/scripts/update_root_category_order.sql` dosyası canlı DB'ye uygulanan root sırasını hazırlar.

### 2. Sponsorluk Slot/Playlist Akışı *(2026-10-16 cihaz bazlı yeniden tasarım)*
Backend (Campaign/Creative/**KioskSponsorship**) → web_panels (KioskSponsorship/SponsorshipDefinitions) → `sponsorship_engine.py` (tek yerleşim motoru) → Playlist/PlaylistItem → Kiosk ping → kiosk_edge/api-node playlist sync → SQLite (playlists/playlist_items) → kiosk_edge/ui (AdStrip)

### 3. Kullanıcı Session/Log Akışı
kiosk_edge/ui (App.svelte session) → kiosk_edge/api-node (POST /sessions) → oturum_outbox → Backend (POST /api/kiosk/v1/sessions/) → OturumLogu model

### 4. Proof-of-Play Log Akışı
kiosk_edge/ui (AdStrip impressions) → kiosk_edge/api-node (POST /ad-impressions) → reklam_gosterim_outbox → Backend (POST /api/kiosk/v1/proof-of-play/) → PlayLog model

### 5. QR Tamamlanma Akışı
kiosk_edge/ui (ResultScreen QR) → web_panels (QrScan) → Backend API (GET /api/analytics/sessions/) → OturumLogu fetch

### 6. Duyuru ve Nöbet Uyarısı Akışı
SuperAdmin → web_panels duyuru yönetimi → `/api/announcements/admin/` → genel duyuru zamanlama/hedefleme; eczacı layout → `/api/announcements/me/active/` → occurrence bazlı genel duyuru veya backend koşullu iki sabit nöbet uyarısı → nöbet takvimi / günlük okundu kaydı

### 7. Abonelik / Faturalandırma Akışı *(2026-10-01)*
SuperAdmin → web_panels AbonelikYonetimi → `Sozlesme` (+ opsiyonel `CihazOdemePlani`) → scheduler `gunluk_faturalandirma` (02:00 UTC) idempotent `Fatura` üretir (kullanım bedeli öteleme sonrası + cihaz taksiti ayın ilk haftası) → eczacı `/pharmacist/hesabim` → "Ödeme Yap" (mock) → `Odeme` → Fatura ODENDI. Ödenmeyen fatura vade+7 gün → GECIKTI → eczacı panel girişi 403 ile kilitlenir.

### 8. Panel İçi Yardım *(2026-12-28)*
Rota `meta.yardim` (router) → `data/yardim` konuları → `YardimCekmecesi` (AdminLayout, her ekranda "Yardım" düğmesi) ve `YardimMerkezi` (`/admin/yardim`, `/admin/web-sitesi/yardim`, `/pharmacist/yardim`). İçerik yalnız frontend'dedir; API yoktur. Kullanıcının gördüğü her panel değişikliği yardıma işlenir (bkz. 09-yardim-sistemi.md).

---

## Kritik Domain Kavramları

- **Kategori:** Kullanıcının yakındığı şikayet türü (uyku, enerji, bağışıklık vb.). `sira` alanı ile root/child sıralaması kontrol edilir; aynı parent altında tekrar eden `sira` yoktur, fakat farklı parent'lar arasında aynı `sira` kullanılabilir.
- **Soru:** Kategoriye bağlı, hedeflenmiş sorular (yaş/cinsiyet/etken madde filtrelenebilir)
- **Danışma:** Eczacıya direkt danışma kategorisi (soru akışı gerektirmez)
- **Campaign (Sponsorluk):** DOOH sponsorluğu (advertiser_name serbest metin, başlangıç/bitiş tarihi, status ACTIVE/PAUSED/COMPLETED). İl/ilçe/eczane hedefleme veya öncelik/garanti **yoktur** (2026-10-16).
- **Creative:** Kampanyaya ait medya (görsel/video URL + süre)
- **Eczane paneli sponsorlukları** *(2026-12-13)*: Eczacı Ekran Sponsorluk (`PharmacyCampaign`) ve Ürün Kutucuğu (`UrunKutusuKampanyasi`, QR detayında 5 "Sponsorlu" kutu). Kiosk sponsorluğundan ayrı: tarife, tahsilat, katkı payı ve gösterim sözü yok; yalnız gösterim/tıklama takibi. Bkz. 08-dooh-advertising.md.
- **Sponsorluk hedeflemesi** *(2026-12-15)*: Kiosk, Eczacı Ekran, Ürün Kutucuğu ve Barkod Logo sponsorlukları birden fazla eczane/il/ilçe/bölge ile hedeflenir (`services/hedefleme.py`, ortak `HedeflemeSecici.vue`); bölgeye/ile sonradan gelen eczaneler otomatik dahil olur. Kiosk sponsorluğu hedefteki kiosklara varsayılan planla otomatik atanır (`services/hedef_atama.py`); tarife yalnız kiosk sponsorluğunda.
- **KioskSponsorship:** Bir sponsorluğun bir kiosk'a (cihaz) atanması — tek zaman penceresi (window_start/end_minute) + pencere içinde günlük toplam gösterim `count`, `active_weekdays` (ISO 1-7, null=her gün), opsiyonel start/end_date, is_active. Unique(kiosk, campaign). ScheduleRule/DeliveryRule/kota kavramlarının yerini aldı (2026-10-16).
- **Playlist:** Kiosk için üretilmiş 60sn sponsorluk döngüsü (date/hour bazlı); yalnız kampanya creative'lerinden oluşur (campaign-only). Uygun creative yoksa playlist boş kalır (boş playlist geçerli) → kiosk kendi idle (bekleme) ekranını gösterir. Filler YOK.
- **IdleScreenContent:** Bekleme (idle) ekranı başlık/metin içeriği — panelde "İçerik Yönetimi" (app: campaigns, tablo `dooh_idle_screen_contents`; `baslik`, `metin`, `aktif`). Medya/HTML yok, düz metin. Eski **HouseAd** sistemi uçtan uca kaldırıldı (2026-08-16).
- **BarkodLogo:** Kiosk fiş baskısında e-ISA başlığının yerini alan logo (UUID PK, ad, media_url, checksum, baslangic/bitis_zamani, aktif, gunluk_baski_limiti, hedef_eczaneler/iller/ilceler/bolgeler M2M; boş = tüm kiosklar). DOOH sisteminden bağımsız. Backend: `apps.barkod_logo`. Kiosk: `barkodLogoService.js`.
- **OturumLogu:** KVKK uyumlu anonim kullanıcı session (yaş aralığı, cinsiyet, kategori, QR kodu, tamamlanma durumu, **barkod_logo FK** *(2026-08-11)*).
- **PlayLog:** Sponsorluk gösterim kanıtı / proof-of-play (creative_id, played_at, duration_played; playlist creative-only)
- **Dil / i18n:** Kiosk UI TR/EN çift dil *(2026-09-29)*. Sabit metinler `i18n.js` (`$t`); DB içeriği `_en` alanlarıyla (`Kategori.ad_en`, `Soru.metin_en`, `Danisma.ad_en`, `Cevap.metin_en`, `IdleScreenContent.baslik_en/metin_en`). Köşe `LanguageToggle` butonu, seçim `localStorage`. Boş `_en` → Türkçe fallback.
- **Kiosk:** Fiziksel cihaz (mac_adresi, uygulama_anahtari, eczane, aktif/online durumu) ve cihaz-bazlı UI zamanlayıcı/ses listesi. Sesler provisioning sonrası ilk sync'te edge'e indirilir; ilk ses idle gecikmesi sonunda, devamındakiler etkileşime kadar tekrar aralığıyla sırayla çalınır. Build/sürüm takibi için kiosk her merkezi çağrıda `X-Kiosk-Build-Number` gönderir; backend `kiosk_build_number` alanında saklar.
- **Eczane:** Kiosk'un bulunduğu fiziksel lokasyon (il/ilçe, sahip, telefon)
- **Sozlesme:** Eczane hizmet sözleşmesi (12/24/36 ay + kullanım bedeli öteleme ayı). Ötelenen her ay bitişe eklenir (vade kaydırma); kullanım bedeli öteleme sonrası başlar. *(2026-10-01)*
- **CihazOdemePlani:** Cihaz donanım bedelinin peşin + vade farkı ile 4/8 eşit taksite bölünmesi.
- **Fatura / Odeme:** Cariye borç kalemi (kullanım bedeli veya cihaz taksiti) ve karşılığındaki (mock) tahsilat. Ödenmeyen vade+7g → eczacı paneli erişim kilidi.
- **Announcement:** Genel veya sabit sistem duyurusu; genel duyurular recurrence/hedefleme taşır, sistem duyuruları benzersiz `system_key` ile korunur
- **PharmacyDutyMonth/Day:** Eczanenin ay bazlı nöbet günü veya “nöbetim yok” beyanı

---

## Güncel Olmayan / Şüpheli Alanlar

1. **Sponsorluk hedefleme (2026-10-16 çözüldü):** İl/ilçe/eczane hedefleme (`CampaignTarget`), `Campaign.target_pharmacies`/`target_scope` ve frekans/kota modelleri (ScheduleRule/DeliveryRule/KioskDayQuota) **kaldırıldı**. Sponsorluklar yalnız kiosk (cihaz) bazlı `KioskSponsorship` ile atanır.
2. **Kiosk authentication:** **Çözüldü (2026-07-20):** Tek `KioskAppKeyAuthentication` (`Authorization: AppKey` + `X-Kiosk-MAC`) tüm operasyonel `/api/kiosk/v1/` endpoint'lerinde (`apps/kiosk_api/` facade). Dual auth kaldırıldı; bootstrap `app_key` döner.
3. **Offline outbox pressure:** `reklam_gosterim_outbox` ve `oturum_outbox` tablolarında kapasite kontrolü var ama tam dolunca ne olur? Log kaybı mı, overwrite mi? (Belirsiz)
4. **Playlist generation job:** `GenerationJob` modeli ve async task yapısı mevcut ama `django_apscheduler` kullanımı ve job durumu takibi net değil. (Belirsiz)
5. **WiFi setup:** `kiosk_edge/ui` içinde `WifiSetupScreen` var ama `kiosk_edge/api-node` içinde `nmcli` (NetworkManager CLI) çağrıları yapılıyor. Bu Linux'a özel, geliştirme ortamında çalışmaz. (Belirsiz / doğrulanmalı)
6. **Media cache invalidation:** `Creative.checksum` alanı var ama kiosk tarafında cache invalidation mantığı tam açık değil. (Belirsiz)
7. **Session idempotency:** `OturumLogu.idempotency_anahtari` var ama kiosk_edge/api-node'da bu anahtar nasıl üretiliyor ve duplikasyon kontrolü tam çalışıyor mu? (Belirsiz)

---

## Bundan SoDoküman Okuma Sırası |
|---------|---------------------|
| **İlk kez proje** | 00-AI-INDEX.md → AI-WORKFLOW.md → AI-RULES.md → ilgili modül dokümanı |
| **Yeni kategori eklemek** | 00-AI-INDEX.md → 01-backend.md → 03-kiosk-edge-api-node.md → gerçek kod |
| **Yeni kampanya oluşturmak** | 00-AI-INDEX.md → 08-dooh-advertising.md → 01-backend.md → 02-web-panels.md |
| **Playlist üretimini düzenlemek** | 08-dooh-advertising.md → 01-backend.md (sponsorship_engine.py) → 05-cross-project-flows.md |
| **Kiosk senkronizasyonunu debug etmek** | 03-kiosk-edge-api-node.md → 01-backend.md → 05-cross-project-flows.md |
| **QR akışını değiştirmek** | 07-session-and-analytics.md → 04-kiosk-edge-ui.md → 02-web-panels.md |
| **Session log analizini eklemek** | 07-session-and-analytics.md → 01-backend.md → 02-web-panels.md |
| **Proof-of-play raporunu genişletmek** | 08-dooh-advertising.md → 06-db-and-api-contracts.md → 01-backend.md |
| **Offline davranışını ayarlamak** | 03-kiosk-edge-api-node.md → 04-kiosk-edge-ui.md |
| **API contract değiştirmek** | AI-WORKFLOW.md → 06-db-and-api-contracts.md → ilgili modül dokümanları |
| **Bug düzeltmek** | AI-WORKFLOW.md → ilgili flow dokümanı (05/07/08) → gerçek kodashboard analytics) |
| Proof-of-play raporunu genişletmek | 01-backend.md (PlayLog) → 06-db-and-api-contracts.md |
| Offline davranışını ayarlamak | 03-kiosk-edge-api-node.md (SQLite schema/outbox) |

---

**Not:** Bu indeks dosyası maksimum 200 satırlık hedefi aşmamalı. Her modül dosyası 200-250 satır hedefiyle kompakt tutulmalı.
