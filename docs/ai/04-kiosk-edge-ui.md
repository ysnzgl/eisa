# Kiosk Edge UI — Svelte 5

**Amaç:** Kiosk kullanıcı arayüzü; demografik seçim → kategori seçim → soru/cevap akışı → QR gösterimi; sponsorluk oynatımı (60sn döngü); offline-first.

---

## When To Read This File

- Kiosk UI değişiklikleri için
- Kategori/soru akışı problemlerinde
- QR üretimi/gösterimi için
- Sponsorluk oynatım sorunlarında
- Session lifecycle değişikliklerinde

---

## Important Source Files

- `kiosk_edge/ui/src/App.svelte` — Main app, session lifecycle + global inaktivite:
  - `deviceConfigStore.interactionTimeoutSeconds` — idle/wifi disindaki HER ekranda işlem yoksa idle'a döner; merkezden cihaz-bazlı, default 20 sn
  - `onInactivityTimeout()`, `armInactivity()`, `clearInactivity()` — timeout yonetimi
  - `finalizeAbandonedSession()` — timeout'ta aktif anket oturumunu sessizce terk edilmis (tamamlandi=false) gonderir (sonuc ekranina YONLENDIRMEZ)
  - Global `pointerdown`/`keydown` dinleyicileri + reaktif ekran-bazli arm/clear
- `kiosk_edge/ui/src/stores/kiosk.js` — State management
- `kiosk_edge/ui/src/lib/api.js` — Lokal API client:
  - `submitSession({ ageRange, gender, oturumTipi, categorySlug, danismaKategorisiSlug, ... })` — session submission; **QR'ı lokal edge üretir, internet gerekmez**; yanıtta `sync_durum` bulunur
  - `logAdImpression({ assetId, assetType, shownAt, durationMs })` (line 166) — impression logging
- `kiosk_edge/ui/src/lib/logger.js` — Frontend hata köprüsü (2026-07-16):
  - Prod'da INFO/DEBUG bastırılır; yalnızca WARNING+ işlenir.
  - `installGlobalHandlers()` `window.onerror` + `unhandledrejection`'ı yakalar (main.js içinde çağrılır).
  - Kritik hatalar yerel Fastify'ye `POST /api/log/client` ile gönderilir; sadece allow-list edilen event kodları kabul edilir (`screen_render_failed`, `local_api_unreachable`, `media_playback_failed`, `session_submit_failed`, `playlist_invalid`, `window_error`, `unhandled_rejection`, `wifi_operation_failed`).
  - Kullanıcı verisi, QR içeriği, cevaplar, öneri listesi GÖNDERİLMEZ. Rate limit (15sn) ile aynı hata yüzlerce kez tetiklenmez. Detay: [Backend loglama ayarları](01-backend.md#önemli-config--env-değerleri).
- `kiosk_edge/ui/src/lib/ingredients.js` — Etken madde recommendation
- `kiosk_edge/ui/src/lib/i18n.js` *(2026-09-29, TR/EN)* — Dil altyapısı: `language` store (localStorage `kiosk_lang`, default `tr`), sabit metin çevirisi `$t('anahtar', {vars})` ve DB içeriği dil seçici `$localize(obj, base)` (`ad`/`ad_en`, `metin`/`metin_en`; `_en` boşsa Türkçe'ye döner). `toggleLanguage()`/`setLanguage()`.
- `kiosk_edge/ui/src/lib/deviceConfigStore.js` — Lokal edge `GET /api/device-config` ayar cache'i; hata halinde son başarılı ayarı/defaultları korur
- `kiosk_edge/ui/src/components/IdleAudio.svelte` + `lib/idleAudioController.js` — sonuç ekranından idle'a dönmeden önce lokal DB'deki son QR zamanını tazeler; ilk süre dolmadıysa kalanını, dolmuşsa devam süresini bekleyip sesleri sıralı/döngüsel çalar. Etkileşimde çalan sesi anında keser fakat bekleyen sayacı ve dosya sırasını başa sarmaz.
- `kiosk_edge/ui/src/components/IdleCountdownModal.svelte` — işlem ekranındaki inaktivite süresi bitince 5 saniyelik geri sayım gösterir; “Devam Et” idle dönüşünü iptal edip sayaç süresini yeniden başlatır.
- `kiosk_edge/ui/src/components/LanguageToggle.svelte` *(2026-09-29)* — sabit sağ-üst köşe TR/EN dil butonu; her ekranda görünür (App.svelte'te global mount, z-index 14000). Tıklama/pointer olayları durdurulur (idle dokunma akışını başlatmaz). Seçili dili `i18n.language`'e yazar.
- `idleAudioController.js` ses başlamadan önce İstanbul saatini denetler: `BUSINESS_HOURS` yalnız 08:00–19:00; nöbet günü listede ve seçenek etkinse 24 saat; `ALL_DAY` her zaman çalar. İlk ses beklemesi idle ekrana girişten değil, lokal DB'deki son QR kayıt zamanından (`/api/oturum/last-qr`) hesaplanır. Son QR'dan beri ilk süre aşılmışsa ilk bekleme yeniden başlatılmaz, devam süresi kurulur. Idle ekrandaki tekil dokunuş bekleyen timer'ı veya ses sırasını başa sarmaz.
- `lib/scheduledAudio.js` *(2026-12-31)* saati gelen eczacı seslerini hesaplar; `idleAudioController.js` idle ekranda saniyede bir kontrol eder:
  - Kiosk kullanımdaysa ses bekler, idle'da ve son dokunuştan 10 sn sonra çalar. `grace_minutes` (30) içinde boşluk oluşmazsa o saat atlanır. Aynı sesin birikmiş saatleri tek çalmada birleşir.
  - Döngü sesi çalıyorsa bitmesi beklenir. Döngü, saatli sesten sonra kalan süresini korur ve en az devam aralığı kadar bekler.
  - Dokunuşla kesilen ses ilk boşlukta baştan çalar; 3. kesintide bırakılır. Oynatma hatasında 60 sn sonra yeniden denenir.
  - `min_gap_minutes` (eczacı seslerinde 30): aynı ses son başlangıcından bu kadar sonra yeniden çalabilir; saatli çalma ertelenir, döngüde sıra sonraki sese geçer. Geciken çalmada da saatte en fazla 2 sınırı böyle korunur.
  - `BUSINESS_HOURS` ve `idle_audio.enabled` saatli sesleri etkilemez. `valid_from` öncesindeki saatler çalınmaz.
  - Çalınan saatler ve son çalma anları `localStorage: eisa_scheduled_audio_played` içinde tutulur; yeniden başlatmada tekrar çalmaz.
- `idle_audio_countdown_visible=true` olduğunda idle ekranda çalışma modundan bağımsız olarak sol üstte küçük ve düşük kontrastlı "Sese kalan" sayacı görünür; alan boş/eksik veya `false` ise gösterilmez. Görünürken kalan süreyi toplam saniye (`120 sn`, `119 sn`, ...) olarak her saniye günceller; ses aktif değilse, mesai dışındaysa veya çalıyorsa durumu metin olarak gösterir.
- `kiosk_edge/ui/src/components/Logo.svelte` — Tekrar kullanilabilir marka logosu (SVG):
  - `height` + `light` (koyu zeminde beyaz varyant) prop'lari. Tum "e-isa" yazilari bununla degistirildi.
  - Kaynak: `src/assets/eisa-logo.svg` (koyu metin) + `src/assets/eisa-logo-light.svg` (beyaz metin)
- `kiosk_edge/ui/src/components/ScreenHeader.svelte` — Ortak ekran basligi (Logo + opsiyonel subtitle); 5 ekranda kullanilir
- `kiosk_edge/ui/src/components/MediaView.svelte` — URL uzantisina gore `<video>`/`<img>` render eden ortak bilesen; AdStrip + IdleScreen kullanir
- `kiosk_edge/ui/src/components/AdPromo.svelte` — Sponsorluk YOKKEN gosterilen donen "Bu Alana Sponsor Olabilirsiniz" tasarimi (her yerde ortak); `large` prop tam-ekran (attractor) varyanti
- `kiosk_edge/ui/src/components/IdleScreen.svelte` — Cekici (attractor) ekrani; acilista DOGRUDAN gosterilir (normal idle YOK). Sponsorluk varsa MediaView ile doner, yoksa AdPromo
- `kiosk_edge/ui/src/components/AdStrip.svelte` — Sponsorluk oynatim *(2026-07-31 güncellendi)*:
  - `active_media_url` varsa → `cover`; yoksa `media_url` + `object-fit: contain` (letterbox fallback)
  - `logCurrentImpression()` — aynı `asset_type` + `asset_id` ile impression; iki URL'e iki impression YOK
  - Medya yoksa `<AdPromo />`, medya varsa `<MediaView />` gosterir
- `kiosk_edge/ui/src/components/ResultScreen.svelte` — QR gösterimi
- `kiosk_edge/ui/src/components/CategoryScreen.svelte` — Kategori seçimi
- `kiosk_edge/ui/src/components/QuestionScreen.svelte` — Soru akışı

---

## Kiosk UI Amacı

**Kullanıcı tipi:** Anonim son kullanıcı (eczane ziyaretçisi)

**Ana akış:**
1. Cekici (attractor) ekran — acilista dogrudan gelir: sponsorluk varsa gorseller doner, yoksa donen "Bu Alana Sponsor Olabilirsiniz" + logo + "Baslamak icin dokunun"
2. Dokunma → Demografik seçim (yaş aralığı, cinsiyet)
3. Kategori seçimi (şikayet türü: uyku, enerji, bağışıklık, vb.)
4. Soru/cevap akışı (kategori sorularına cevap verme)
5. Sonuç ekranı (önerilen etken maddeler + QR kod)
6. Cihaz-bazlı inaktivite süresi (default 20 sn) → otomatik idle'a dön (idle/wifi disindaki her ekranda geçerli)

**Alternatif akış:**
- "Eczacınıza Danışın" butonu → Danışma kategorisi seçimi → QR kod (direkt)

**Sponsorluk akışı:**
- Tüm ekranların altında AdStrip component → saatlik slot-hizalı playlist (yalnız creative; house_ad kaldırıldı)
- Sponsorluk YOKKEN: donen "Bu Alana Sponsor Olabilirsiniz" (AdPromo); ekran koruyucuda da ayni promo
- Impression log: `{ asset_id, asset_type, played_at, duration_played }`

**Marka:**
- Tüm "e-isa" yazilari resmi logo (Logo.svelte / SVG) ile gosterilir; koyu zeminlerde beyaz varyant

---

## Ana Ekran / Component / Page Yapısı

### Entry Point (`src/App.svelte`)

**State management:** Svelte 5 runes ($state, $derived, $effect) + writable stores (`src/stores/kiosk.js`)

**Screen states:**
- `idle`: Cekici (attractor) ekran — acilista dogrudan gelir (normal idle YOK)
- `demographics`: Demografik seçim
- `welcome`: Hoş geldin ekranı
- `category`: Kategori seçim
- `consult`: Danışma kategori seçim
- `question`: Soru/cevap akışı
- `result`: Sonuç + QR
- `wifi_setup`: WiFi kurulum (Linux, nmcli)

**Lifecycle hooks:**
- `onMount`: WiFi durumu kontrol, kategori cache kontrol, global aktivite dinleyicileri
- Global inaktivite: idle/wifi_setup disindaki HER ekranda cihaz ayarındaki süre (default 20 sn) işlem yoksa idle'a döner; herhangi bir dokunma/tuş zamanlayıcıyı sıfırlar
- Idle ekranındaki e-isa logosuna 10 saniye basılı tutmak lokal bakım menüsünü açar. Basılı tutma sırasında logo üstünde belirgin halka ilerlemesi ve kalan saniye görünür; bırakınca gösterge iptal olur. Menü yalnız provisioning durumunu koruyarak sunucu ayarları/içerikleri yeniden çeken **Uygulamayı yenile** işlemini sunar (cihazı yeniden başlat/kapat butonları sahada çalışmadığı için 2026-11-07'de kaldırıldı).
- Bakım menüsünün yenile butonu altında **Cihaz Bilgileri** kartı yer alır. En üstte fiziksel envanterde eşleşen seri numarası gösterilir; ayrıca cihaz adı, eczane, marka, model, ekran boyutu, garanti, MAC adresi, disk doluluk/yüzde/boş alan, toplam bellek, çalışma süresi, işletim sistemi ve uygulama sürümü bulunur. Seri numarası önce merkez envanterinden okunur; yoksa kiosk Edge'inde DMI/dmidecode/disk seri bilgilerinden alınır ve provision/ping akışında merkeze kaydedilir. Marka/model yine bulunamazsa boş bilgi olarak gösterilir.

**Session lifecycle:**
- Kategori seçiminde `sessionId` atanır
- QR üretildiğinde session finalize (`tamamlandi: true`); cihaz-bazlı inaktivite süresi dolunca `finalizeAbandonedSession()` ile terk edilmiş (`tamamlandi: false`) gönderilir, ardından idle'a dönülür
- `sessionFinalized` bayrağı → duplikasyon koruması

---

### Components (`src/components/`)

1. **IdleScreen.svelte** (cekici / attractor ekrani)
   - Uygulama acilir acilmaz DOGRUDAN bu ekran gosterilir; ayri bir "normal idle" bekleme ekrani YOKTUR (kaldirildi).
   - Gercek sponsorluk (playlist/kampanya) varsa gorseller arasinda gecis yapar (`MediaView`); sponsorluk YOKKEN `<AdPromo large />` (donen "Bu Alana Sponsor Olabilirsiniz").
   - Ust-orta'da açık renk cam kart üzerinde koyu logo overlay'i (`ss-overlay-text`) bulunur; bu kart hem beyaz fallback hem kampanya medyası üzerinde okunur.
   - Dokunma → `demographics` screen.

2. **DemographicsScreen.svelte**
   - Yaş aralığı seçimi (5 buton: 0-17, 18-24, 25-34, 35-49, 50+)
   - Cinsiyet seçimi (3 buton: Kadın, Erkek, Diğer)
   - "Devam Et" butonu → `welcome` screen

3. **WelcomeScreen.svelte**
   - Kısa karşılama mesajı
   - "Kategorilere Git" butonu → kategori yükleme → `category` screen
   - "Eczacınıza Danışın" butonu → danışma kategorileri yükleme → `consult` screen

4. **CategoryScreen.svelte**
   - Kategori grid (ikon + isim)
   - Filtreleme: Kullanıcının yaş/cinsiyet'ine göre `hedef_yas_araliklari` ve `hedef_cinsiyet` kontrolü
   - Kategori tıklama → soru yükleme → `question` screen
   - Loading state (spinner)

5. **ConsultScreen.svelte**
   - Danışma kategori grid (ikon + isim)
   - **Alt kategori navigation:** Ebeveyn kategorilere tıklama → alt kategoriler gösterilir (`activeParent` state, `selectParent()`, `selectChild()`, `backToParents()` fonksiyonları). Alt kategori seçimi → QR üretme.
   - **Visual temizlik (2026-07-07):** Kategori ikonlarının altında gösterilen "X alt konu" badge/text kaldırıldı (lines 63-65). Alt kategori yapısı TAM olarak korundu, sadece sayı gösterimi kaldırıldı.
   - Kategori tıklama → QR üretme → `result` screen (direkt)

6. **QuestionScreen.svelte**
   - Soru metni gösterimi
   - Cevap butonları (soru.cevaplar)
   - Cevap tıklama → `currentAnswers` array'e ekle → sonraki soru
   - Son soru → etken madde önerisi hesaplama → `result` screen

7. **ResultScreen.svelte**
   - Önerilen etken maddeler listesi
   - QR kod gösterimi (qr-creator library)
   - "Eczaciniza Danisin" destek mesajı
   - "Tamamla" butonu → `idle` screen
   - Auto-reset: ayrı sonuç zamanlayıcısı yoktur; global cihaz-bazlı inaktivite süresi geçerlidir (default 20 sn)

8. **AdStrip.svelte**
   - Alt strip (kiosk yuksekliginin ~2/5'i)
   - Playlist çekme: `GET http://127.0.0.1:8765/api/playlist/current?hour=<0-23>`
   - Saatlik (3600sn) slot-hizali oynatim: pos = floor(epoch/1000) % 3600 (duvar saatine gore)
   - Her item icin `<MediaView>` (asset_type: creative; house_ad ogeleri atlanir), `duration_seconds`
   - Slot degisince onceki slot icin impression: `POST http://127.0.0.1:8765/api/reklam-gosterim`
     `{ asset_id, asset_type, played_at, duration_played }`
   - Medya/asset YOKKEN → `<AdPromo />` (donen "Bu Alana Sponsor Olabilirsiniz")

### Ortak (tekrar kullanilan) bilesenler

9. **Logo.svelte**
   - Marka logosu (SVG). Props: `height`, `light` (koyu zeminde beyaz), `class`. Kaynak: `assets/eisa-logo.svg` + `eisa-logo-light.svg`

10. **AdPromo.svelte**
   - Sponsorluk yokken donen "Bu Alana Sponsor Olabilirsiniz" tasarimi (konik isik halkasi + megafon + shimmer baslik + logo). `large` prop tam-ekran (attractor) varyantıdır; bu varyant beyaz/açık zemin ve koyu gri + e-isa kırmızısı kontrast kullanır. Alt banttaki küçük varyant mevcut koyu tasarımı korur.
   - **Dekoratif kalp atışı animasyonu (2026-08-16):** `large` varyantinda merkezde HeartbeatAnimation component görünür
     - `HeartbeatAnimation.svelte` ayrı modüler widget olarak oluşturuldu
   - **Idle içerik gösterimi (2026-08-16):** `large` varyantı, mevcut heartbeat/sponsor tasarımının üstüne katmanlanmış olarak `idleContentStore`'dan gelen aktif idle içeriğini gösterir:
     - **Başlık**: heartbeat halkasının üstünde, fade + hafif yukarı giriş
     - **Kategori ikonu**: edge `ikon` veya merkez `kategori_ikon` alanı kabul edilir; `fa-solid fa-*` değeri glif sınıfına normalize edilir. Kategori/ikon olmayan içerikte `fa-heart-pulse` fallback'i gösterilir. İkon beyaz glifli, logo kırmızısı dairesel rozet içindedir.
     - **Metin**: heartbeat'in altında, tek seferlik daktilo (typewriter) efekti (`requestAnimationFrame`, 3.5–4.5sn, biten yazıda kaybolan yanıp sönen kırmızı imleç; `prefers-reduced-motion` → metin anında tam görünür)
     - **SABİT CTA** "Size özel öneriler için DOKUNUN" (DOKUNUN e-isa kırmızısı + light-sweep, aşağı basan kırmızı işaret parmağı ikonu + iki ripple halkası; `pointer-events:none`, `aria-hidden`). CTA idle içerik olmasa da `large`'da her zaman görünür.
     - Heartbeat içerik/typewriter değişiminde YENİDEN mount edilmez.
     - Küçük (`small`) AdPromo varyantı DEĞİŞMEDİ (başlık/metin/CTA yok).
   - **`lib/idleContentStore.js` (2026-08-16; 2026-09-11 configurable):** `GET /api/idle-contents`'ten aktif idle içerikleri çeker; shuffled-bag ile döndürür (Fisher–Yates; yeni torbanın ilkı ≠ önceki torbanın son'u). Dwell min/max ve refresh cihaz ayarından gelir; gerçek mevcut defaultlar 10–12 sn ve 300 sn'dir. 0 içerik → hiçbir şey; 1 içerik → statik (yeniden yazılmaz); >1 → otomatik rotasyon.

11. **HeartbeatAnimation.svelte** (2026-08-16)
   - Sponsor fallback ekranı için dekoratif kalp atışı animasyonu
   - **3 pikli kalp atışı:** Küçük-BÜYÜK-küçük (ortadaki diğerlerinin 2 katı büyüklükte)
     - Koyu zemin için beyaz görünüm korunur; beyaz idle fallback'te `onLight` ile gradient, sabit çizgi, halkalar ve merkez glow logo kırmızısına (`#ed1c24`) döner.
   - **Gülen yüz (smile curve):** Kalp atışının hemen altında bezier eğrisi (Q220,130 Q260,150 Q300,130)
   - Eş merkezli beyaz halkalar (merkezden dışa yayılıp saydamlaşma, 2.8sn döngü)
   - Merkez beyaz glow + pulse
   - `clamp(460px, 28vw, 540px)` responsive boyut, ekran ortasında (~%48 yükseklik)
   - `pointer-events: none`, `aria-hidden="true"` — erişilebilirlik
   - `prefers-reduced-motion: reduce` → animasyonlar durur, statik görünüm
   - Yalnızca **sponsor fallback ekranında** görünür (gerçek kampanya medyası gösterilirken GÖRÜNMEZ)

12. **IdleAudio.svelte** (2026-09-11)
   - Yalnız `screen === 'idle'` iken çalışır. Sonuçtan idle'a geçmeden önce son QR zamanı lokal DB'den tazelenir; ilk eşik dolmadıysa kalan süre, dolduysa devam süresi beklenir. QR oluşturma sırasında başlamış eski polling yanıtı yeni QR zamanını ezemez. Dosya bittikten sonra tekrar süresi beklenip sıradaki dosyaya geçilir ve listenin sonunda başa dönülür.
   - Pointer/klavye etkileşimi çalan sesi ve hoparlör göstergesini anında kapatır; kullanıcı başka ekrandayken ses başlayamaz. Etkileşim bekleyen sayacı veya dosya sırasını sıfırlamaz.
   - `audio.play()` başarıyla başladıktan sonra sağ üst köşede mevcut e-isa kırmızı tasarım dilinde, içerik etkileşimini engellemeyen hoparlör ikonu görünür.
   - Chromium'un ilk kullanıcı etkileşimi olmadan sesli autoplay'i engellediği dağıtımlarda kiosk runtime `--autoplay-policy=no-user-gesture-required` ile başlatılmalıdır.

12. **MediaView.svelte**
   - URL uzantisina gore `<video>` veya `<img>` render eder. Props: `src`, `alt`, `loop`, `class`. AdStrip + IdleScreen tarafindan ortak kullanilir

13. **ScreenHeader.svelte**
   - Ortak ekran basligi: `Logo` + opsiyonel `subtitle`. Props: `height`, `subtitle`. Welcome/Demographics/Category/Consult/Question ekranlarinda kullanilir

14. **WifiSetupScreen.svelte**
   - WiFi ağ listesi (`GET /api/wifi/scan`, durum için `/api/wifi/status`)
   - Ağ seçimi + şifre girişi
   - "Bağlan" butonu → `POST /api/wifi/connect` (nmcli `--wait 90`, UI timeout 110 sn)
   - Bağlantı isteği hata dönerse `/api/wifi/status` 10×3 sn poll edilir; seçili SSID bağlıysa başarı sayılır
   - Başarılı bağlantı → `idle` screen

---

## Kategori Gösterimi

**Akış:**
1. `WelcomeScreen` → "Kategorilere Git" butonu
2. `App.svelte` → `loadCategories()` fonksiyonu
3. `GET http://127.0.0.1:8765/api/kategoriler` → lokal API çağrısı
4. Lokal API → SQLite `kategoriler` tablosundan `aktif=1` kayıtları
5. Frontend → `visibleCategories` store'a yaz
6. `CategoryScreen` → grid gösterimi (ikon + ad)

**Filtreleme:**
- Lokal API tarafında: `hedef_cinsiyet_id` ve `hedef_yas_araliklari` JSON kontrolü
- Frontend'de de double-check yapılabilir ama ana filtreleme backend/API node'da

---

## Sponsorluk Gösterimi

**Akış:**
1. `AdStrip.svelte` component mount olduğunda → `onMount`
2. `GET http://127.0.0.1:8765/api/playlist/current?hour=<0-23>` → o saatin playlist'i
3. Response:
   ```json
   {
     "id": "uuid",
     "target_date": "2026-06-05",
     "target_hour": 10,
     "version": 42,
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
   ```
4. `AdStrip` → `items` array'i sırayla oynatır
5. Her item için:
   - `playbackOrder` sırasına göre sıralama
   - `duration_seconds` kadar gösterim
   - `<video>` element: `autoplay`, `muted`, `onended` event → sonraki item
   - `<img>` element: `setTimeout(duration_seconds * 1000)` → sonraki item
6. 60sn döngü tamamlanınca başa dön (loop)

**Impression logging:**
- Bir sponsorluk slotu gösterildiğinde → `shownAt` timestamp kaydedilir
- Slot değişince önceki slotun gerçek izlenme süresi (`durationMs`) hesaplanır
- `POST http://127.0.0.1:8765/api/reklam-gosterim`:
  ```json
  {
    "asset_id": "uuid",
    "asset_type": "creative",
    "played_at": "2026-06-05T10:30:00.000Z",
    "duration_played": 15
  }
  ```
- Lokal API → `reklam_gosterim_outbox` tablosuna insert → backend'e batch gönderim

---

## Kullanıcı Interaction / Session Akışı

### Başarılı Akış (Tamamlanmış Session)
1. İdeal → Başla → Demografik seçim (yaş: 25-34, cinsiyet: Kadın)
2. Hoş geldin → Kategorilere git
3. Kategori seçimi (örn: "Uyku Sorunu")
4. Soru 1: "Uykuya dalmakta zorluk çekiyor musunuz?" → Cevap: "Evet"
5. Soru 2: "Gece uyanıyor musunuz?" → Cevap: "Hayır"
6. Soru 3: ... (kategori soru sayısı kadar)
7. Tüm sorular tamamlanınca → etken madde önerileri hesaplanır (`getRecommendations`)
8. Sonuç ekranı: Önerilen etken maddeler + QR kod
9. Session: `POST http://127.0.0.1:8765/api/oturum/gonder` → `tamamlandi: true`
10. Yanıttaki `qr_kodu` ekranda gösterilir (QR'ı edge üretir)
11. "Tamamla" butonu veya 30sn sonra → idle'a dön

### Terk Edilmiş Akış (Abandoned Session)
1. İdeal → Başla → Demografik seçim
2. Hoş geldin → Kategorilere git
3. Kategori seçimi
4. Soru 1'e cevap verilir
5. **İnaktivite** (cihaz ayarı `interaction_timeout_seconds`, varsayılan 20 sn)
6. `onInactivityTimeout` trigger → session log: `POST http://127.0.0.1:8765/api/oturum/gonder` → `tamamlandi: false`
7. Ekran otomatik idle'a döner

### Danışma Akışı
1. İdeal → Başla → Demografik seçim
2. Hoş geldin → **"Eczacınıza Danışın"** butonu
3. Danışma kategorisi seçimi (örn: "Reçete Danışma")
4. Soru akışı yok
5. Session: `POST http://127.0.0.1:8765/api/oturum/gonder` → `oturum_tipi: OZEL_DANISMANLIK`, `danisma_kategorisi_slug`, `tamamlandi: true`; yanıttaki QR gösterilir
6. Sonuç ekranı: "Eczacınız sizi bekliyor — QR kodu okutunuz."
7. "Tamamla" butonu → idle'a dön

---

## QR Üretim / Tamamlanma Akışı

### QR Üretimi
1. `App.svelte` → `submitSession()` → `POST http://127.0.0.1:8765/api/oturum/gonder`
2. Edge QR'ı üretir ve `qr_kodu` döner: 9 karakter Crockford Base32 (`kiosk_edge/api-node/src/qrGen.js`). UI kod üretmez.
3. `lib/qr.js` / `qr-creator` dönen metni canvas'a çizer.
4. Gönderim durumu `GET /api/oturum/sync-durum/:key` ile izlenir.

Payload alanları: [03](03-kiosk-edge-api-node.md) "Session/Log Akışı". QR formatı: [07](07-session-and-analytics.md) "QR Tasarımı".

### QR Tarama (web_panels tarafında)
1. Eczacı → web_panels `/pharmacist/qr` sayfası
2. QR kodu barkod okuyucuyla ya da elle girilir (kamera yok)
3. `GET /api/analytics/sessions/?qr_kodu={qr_kodu}` → backend API
4. Backend → `OturumLogu.objects.filter(qr_kodu=qr)` → session detayı
5. Modal: Kullanıcı demografisi, kategori, cevaplar, önerilen etken maddeler
6. Eczacı sonucu `POST /api/analytics/sessions/{id}/complete/` ile kaydeder

---

## UI Konfigürasyonu

### API Endpoint Konfigürasyonu

API endpoint'i configurable yapılmıştır (2026-07-01):

**Dosya:** `kiosk_edge/ui/src/lib/api.js`
```javascript
const API_BASE = import.meta.env.VITE_API_BASE || 'http://127.0.0.1:8765';
```

**Environment variable:**
- `.env.example` dosyasında `VITE_API_BASE` tanımlı
- Build sırasında Vite tarafından inject edilir
- Default: `http://127.0.0.1:8765` (lokal development)
- Birleşik Docker container'da `""` (relative path → nginx `/api` proxy)
- `??` (nullish) kullanılır ki boş string override edilebilsin

**Kullanım:**
```bash
# Development
VITE_API_BASE=http://127.0.0.1:8765 npm run dev

# Production build (demo için)
VITE_API_BASE=http://kiosk-api:8765 npm run build
```

### IdleScreen Layout Değişikliği

**Dosya:** `kiosk_edge/ui/src/app.css`

**Değişiklik (2026-07-01):**
- `.screen-idle`: `align-items: center` → `align-items: flex-start`
- `.idle-content`: `margin-top: 80px` eklendi

**Etki:**
- Logo ve ana içerik ekranın ortasından yukarıya taşındı
- Daha fazla alan bekleme ekranı alt banner için ayrıldı
- Görsel denge iyileştirildi

---

## Docker Deployment (Demo)

### Birleşik (All-in-One) Container

**Dosya:** `kiosk_edge/Dockerfile` (build context: `kiosk_edge/`)

API Node ve UI **tek container** içinde birlikte çalışır:
- Nginx (:80) → UI static + `/api` proxy
- Node API (127.0.0.1:8765, internal)
- supervisord ile iki process yönetilir

**Özellikler:**
- Multi-stage build (ui-build → api-deps → runner)
- UI build sırasında `VITE_API_BASE=""` (relative path) → nginx `/api` proxy
- Aynı origin → CORS sorunu yok
- Health check: `/healthz` (nginx), `/health` (api proxy)

**Build & Run:**
```powershell
cd kiosk_edge
docker compose -f docker-compose.demo.yml up -d
```

- **UI + API:** http://localhost:8080

**NOT:** Bu Docker yapısı sadece **demo.eisa.com.tr** için hazırlanmıştır. Gerçek kiosk cihazlarında native deployment kullanılır (PRODUCTION_VIRTUALBOX_DEPLOY.md).

Detay: `kiosk_edge/README_DEMO_DOCKER.md`

---

## Belirsiz / Riskli Noktalar

### Evet/Hayır görsel standardı *(2026-08-19)*

`QuestionScreen.svelte` davranışı değişmeden ortak token kullanır: Evet `--eisa-turquoise: #0F8F8A`, Hayır mevcut e-isa kırmızısı `--eisa-red: #B1121B`. Seçili/focus görünümü iki cevapta da okunur kalır.

1. **Etken madde önerileri hesaplama:** `getRecommendations` fonksiyonu (`lib/ingredients.js`) mantığı tam açık değil. Hangi kurallara göre öneri yapılıyor? (Belirsiz)
2. **QR tekilliği:** Backend'de `(eczane, qr_kodu)` için unique constraint var; edge sayacı geri gitmez.
3. **Session anahtarı:** `App.svelte` içindeki `sessionId`, `idempotency_anahtari` olarak gönderilir.
4. **AdStrip video error handling:** Video yüklenemezse veya oynatılamazsa ne olur? `failure_reason` log'lanıyor ama UI'da fallback? (Belirsiz)
5. **WiFi setup:** `nmcli` çağrıları Linux'a özel, geliştirme ortamında (Windows/macOS) çalışmaz. Fallback mekanizma? (Belirsiz)
6. **Auto-reset timing:** 30sn sonra idle'a dön → kullanıcı QR'ı okutmaya fırsat bulamayabilir. Configurable olmalı? (Doğrulanmalı)
7. **Offline playlist:** Internet kesildiğinde eski playlist oynatılır mı, yoksa sponsorluk strip boş mu kalır? (Belirsiz)

---

**Satır sayısı: ~280**
