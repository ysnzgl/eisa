# Web Panels — Vue 3 + Vite + Pinia + Tailwind CSS

> Bu belge eski paneli (`web_panels`) anlatır. Yeni ekranlar [yeni panelde](10-panel-v2.md) yapılır.

## Kiosk ve envanter eşleştirmesi

`DeviceManagement.vue` ve `PendingDevices.vue` kayıtlı cihazı `PhysicalDeviceSelect.vue` üzerinden seçer. Eczane değiştiğinde seçim sıfırlanır. `physicalDevice` alanı kiosk ve provizyon kayıtlarındaki ortak cihaz özetidir. `reportedSerial` yalnızca donanımın bildirdiği seri numarasıdır.

## Panel içi yardım (2026-12-28)

Her ekranda yardım vardır ve içerik tek kaynaktan gelir: `src/data/yardim/`. Standart, şema ve yazım kuralları: [09-yardim-sistemi.md](09-yardim-sistemi.md).

- **Eşleme:** `router/index.js` içindeki her ekran rotası `meta: { yardim: ['konu-anahtari', ...] }` bildirir. Ekran dosyalarına yardım kodu eklenmez.
- **Ekran yardımı:** `components/yardim/YardimCekmecesi.vue` `AdminLayout` içinde tek kez bulunur. Sol menü altındaki **Yardım** düğmesi (≤1024px'te üst çubuktaki soru işareti) bulunulan rotanın konularını sağ çekmecede açar; çekmecede arama vardır ve seçilen konu aynı çekmecede açılır. Rolün göremediği veya konusu olmayan rotada "Yardım nasıl kullanılır?" gösterilir.
- **Yardım Merkezi:** `views/YardimMerkezi.vue` — `/admin/yardim`, `/admin/web-sitesi/yardim` (editör), `/pharmacist/yardim`. Gruplu konu listesi, arama (Türkçe karakter/büyük-küçük harf duyarsız), yenilikler; seçili konu adresteki `#anahtar` ile tutulur. Eski `views/admin/web-sitesi/Yardim.vue` kaldırıldı; Web Sitesi konuları `data/yardim/webSitesi.js` içindedir. Superadmin menüsünde tek "Yardım Merkezi" öğesi vardır; Web Sitesi grubundaki öğe yalnız editörde görünür.
- **Konu:** `ozet` + `nasil` (soru → adımlar) + `maddeler` + `ipuclari`; `roller` ile rol bazında filtrelenir. Kısıtlı paneldeki eczacı çekmeceyi kullanır, Yardım Merkezi bağlantısı gösterilmez.
- **Yenilikler:** `data/yardim/yenilikler.js`. Görülmemiş kayıt varken Yardım düğmesinde kırmızı nokta çıkar; çekmece açılıp kapatılınca veya Yardım Merkezi açılınca görüldü sayılır (`localStorage: eisa-yardim-son-gorulen`, `composables/useYardimYenilikleri.js`).
- **Zorunluluk:** yeni rota `meta.yardim` olmadan eklenirse `data/yardim/__tests__/yardim.test.js` kırılır. Kullanıcının gördüğü her değişiklikte ilgili konu güncellenir.

## Teslim formu (2026-12-28)

`AbonelikYonetimi.vue` eczane satırından `TeslimFormu.vue` açar. Teslim personelinin telefonu tam 10 rakamla sınırlıdır. Teslim tarihi alınır. Saat ve yer alanları kaldırıldı. İmzadan önceki kayıtlar sürümlenir. İmzalı tarama yüklendikten sonra form salt okunur.

## Sözleşme ve Belgeler (2026-12-28)

Süper yönetici rotası `/admin/belgeler` üzerinden `BelgeMerkezi.vue` açılır. Liste ve düzenleyici ortak `eisa-page`, `eisa-panel`, `eisa-btn` ve `eisa-field` stillerini kullanır. Mobilde belge sekmeleri iki sütuna yerleşir. `BelgeEditor.vue` Tiptap ile bölüm bazında düzenleme sağlar. İlk manuel kayıttan sonra 20 saniye hareketsizlikte yeni taslak sürümü kaydedilir. Kesin sayfa sonlarını PDF önizlemesinde kontrol edin.

Yönetici ve eczacı için ortak `SozlesmeMatbu.vue` içinde Ek-2 sekmesi her zaman görünür. Saklanmış tutanak yoksa açıklama gösterilir. Yazdırma sunucunun ürettiği PDF üzerinden yapılır. [Yayın ve revizyon adımları](../belge-merkezi.md).

## Vade ve sözleşme arşivi (2026-12-31)

`SozlesmeForm.vue` yeni eczane, sözleşme ve talep onayında kullanım ötelemesi için Yok veya 3–6 ay sunar. Salt okunur İlk Fatura Tarihi, aktivasyon ayı veya öteleme seçimiyle anında güncellenir. Geçmiş başlangıçlarda fatura adedi, toplam tutar ve vadesi geçmiş borç uyarısı gösterilir. Sözleşmeler sekmesindeki Silinenler filtresi belge görüntüleme ve geri almayı açar.

## Orijinal fatura PDF’si (2026-12-13)

Yönetici **Abonelik ve Ödeme → Faturalar → PDF ekle** üzerinden dosyayı seçer, eczaneyi kontrol eder ve kaydeder. **PDF yüklendi** bağlantısı aynı ekranda indirmeye ve değiştirmeye izin verir. Eczacı **Hesabım ve Ödemeler → Faturalarım → PDF indir** ile dosyayı alır. Her iki panelde `FaturaPdfIndir.vue` oturum üzerinden indirme yapar.

## Ödeme takvimi (2026-12-13)

Yeni cihaz satışlarında peşin veya 2–6 taksit seçilir. Fiyat Tanımları bölümünde her cihaz boyutu ve taksit sayısı için KDV hariç toplam bedel girilir. Eksik fiyat için formda uyarı gösterilir. Eczacı Hesabım ekranında sıradaki faturayı, her iki panel de kesim ve son ödeme günlerini gösterir.

## Sözleşme formu ve Ek-1 (2026-12-31)

`SozlesmeForm` eczane, SMS ve banka alanlarını tekrar istemez. Depozito Sözleşme Bilgileri içindedir. Yeni sözleşme, eczane oluşturma ve talep onayı aynı formu kullanır. `DeviceManagement.vue` eczane ekleme ve düzenlemede SMS için ayrı cep numarasını kartta saklar. `SozlesmeMatbu` eczacıya Bölüm J kutusu, SMS onayı, Ek-2 ve PDF indirme sunar.

## Eczane Paneli Sponsorlukları (2026-12-13)

Kiosk sponsorluğundan ayrıdır; menüde **Eczane Paneli Sponsorluk** grubu (Eczacı Ekran Sponsorluk, Ürün Kutucuğu Sponsorluk). Kiosk grubu **Kiosk Sponsorluk & Yayın** adını aldı. Tarife, paket ve gösterim sözü yoktur; yalnız gösterim takip edilir.

- **Eczacı Ekran Sponsorluk:** `PharmacistCampaignDisplay` her rotasyonda görünen kampanyayı (üst şerit `SERIT`, 90 sn bekleme ekranı `BEKLEME`) sayar; sekme gizliyken saymaz. Sayılar 5 dakikada bir, sekme gizlenince ve bileşen kapanırken `POST pharmacy-campaigns/gosterim/` ile sessiz gönderilir; hata olursa sonraki gönderime eklenir. Admin `PharmacyCampaigns` listesinde **Gösterim** sütunu (toplam + son 7 gün; şerit/bekleme ipucunda) ve satırda **Gösterim raporu** butonu: toplam/üst şerit/bekleme ekranı/son 7 gün, günlük gösterim grafiği, ilk 10 eczane, günlük tablo ve Excel. Günlük grafik ürün kutucuğu raporuyla ortak `components/shared/GunlukGosterimGrafigi.vue`.
- **Ürün Kutucuğu — eczacı QR detayı:** `QrSessionCard` içinde etken madde seçiminin altında `components/pharmacist/SponsorUrunKutulari.vue` en fazla 5 kutu gösterir (en fazla 180×240, 3:4, "Sponsorlu" rozeti + ürün adı). Yalnız `readonly=false` (eczacı) görünümünde yüklenir. Gösterim: kutu ≥%50 görünür 1 sn kalınca bir kez; tıklama: büyük görsel açılır (yalnız X ile kapanır). Ürünün etken maddesi kiosk önerisiyle eşleşiyorsa kutu turkuaz çerçeveli olur ve görselin altında beyaz "✓ Magnezyum" etiketi çıkar; büyük görünümde (masaüstünde iki sütun) tüm etken maddeler çip olarak listelenir, eşleşenler turkuaz ve önde. Etken maddesi tanımlı olmayan üründe büyük görünüm yalnız görseldir (dar, ortalı pencere). Servis çağrıları `__silent`; hata olursa bölüm gizlenir. `SessionDetailModal` en fazla 1000px; dar ekranda şerit kendi içinde yatay kayar (`contain: inline-size`).
- **Ürün Kutucuğu — admin:** `/admin/urun-sponsorluklari` (`views/admin/UrunSponsorluklari.vue`). KPI'lar (yayında, toplam gösterim, toplam tıklama, tıklama oranı), arama + durum (Yayında/Planlı/Pasif/Süresi doldu), satırda gösterim + kutu payı, tıklama + oran; Rapor, Düzenle, Aktif/Pasif, Sil. Modal 4 adım: Bilgiler (ad, sponsor, aktif, tarih) → Ürünler (3:4, ≥360×480, ≤500 KB PNG/JPG/WebP istemcide doğrulanır; ad, etken maddeler, yayında, sıra; en fazla 10) → Hedefleme (eczane/il/ilçe, en az biri) → Özet (5'li şerit önizlemesi). Rapor: gösterim, tıklama, kutu payı, eşleşme; günlük gösterim çubukları (hover ipucu), ürün ve ilk 10 eczane tabloları, günlük tablo, çok sayfalı Excel.
- **Testler:** `components/__tests__/sponsor_urun_kutulari.test.js`, `components/__tests__/pharmacist_campaign_gosterim.test.js`, `views/admin/__tests__/urun_sponsorluklari.test.js`, görsel akış `tests/visual/urun-kutusu.spec.js` (sentetik API).
## Modal kapatma kuralı (2026-12-13)

- Panel modalları, çekmeceleri (`WsCekmece`) ve onay pencereleri backdrop'a (boşluğa) tıklanınca veya `Escape` ile **kapanmaz**. Kapatma yalnız açık düğmelerle yapılır: başlıktaki çarpı (X) ve varsa footer'daki Vazgeç/İptal/Kapat. Yarım kalan form verisinin yanlışlıkla kaybolması önlenir.
- Yeni modal eklerken backdrop'a `@click.self`/`@mousedown.self`, modala `keydown` Escape dinleyicisi koyma; başlığa `eisa-modal-close` sınıflı X düğmesi ekle. X'i olmayan onay pencereleri (`EisaConfirm`, `EisaDeleteConfirm`) Vazgeç düğmesiyle kapanır.
- İstisnalar (modal değildir): `AdminLayout` mobil off-canvas menüsü ve `SiteArama` (Ctrl+K arama paleti) dış tıklama/`Escape` ile kapanmaya devam eder.

## Sözleşme ekranları ve fiziksel cihazlar (2026-11-08)

- Bölge `/admin/regions`, tarife `/admin/sponsorship-tariffs`, sponsor mali işlemleri `/admin/sponsor-payments` ayrı ekranlardır. Eski `/admin/sponsorship-settings` tarifeye yönlenir.
- Bölge formu ad, il ve ilçe kapsamı alır; boş ilçe tüm ilçeler demektir. Kullanıcıya kod/tarih sorulmaz; dahili kimlik API'de üretilir. Tarifenin geçerlilik tarihleri kendi ekranındadır.
- `DefinitionPage.vue` ve `DefinitionDialog.vue` ortak sayfa/modal kalıplarını ve `styles.css` değişkenlerini kullanır. Uzun modal gövdesi kayar, mobilde alt işlem düğmeleri erişilebilir kalır.
- `/admin/device-inventory`: fiziksel seri, marka/model, ekran, garanti ve ayrılan eczane kaydı. `/admin/devices/pending`: onayda eczane + kayıtlı fiziksel cihaz seçilir. Seri MAC/UUID'den türetilmez. Sözleşme formundaki cihaz planları bu envantere bağlanır.
- `SozlesmeMatbu.vue`: yeni kayıt için tam doldurulmuş ana sözleşme/Ek-1 ve Ek-2 sekmeleri; Word indir, yazdır/PDF, eksik alan listesi ve hata/yeniden deneme. Eski dijital metin yalnız LEGACY'de korunur.
- `npx playwright test`: izole Edge, sentetik API kayıtları, masaüstü/mobil ekranlar ve indirme akışı. Gerçek hesap veya kullanıcı tarayıcısı kullanılmaz. Tam sözleşme HTML fixture'ı `backend/scripts/export_contract_visual_fixture.py` ile gerçek şablonlardan üretilir.

## İş takibi ekleri (2026-11-07)

`GorevYonetimi.vue` + `components/GorevDosyalar.vue`: yeni/düzenlenen işe çoklu PDF/Word/Excel seçilir, Kaydet sırasında iş kaydından sonra sırayla yüklenir. Hata durumunda kayıtlı iş ID'si ve yüklenemeyen dosyalar korunur; tekrar Kaydet iş veya başarılı ekleri çoğaltmaz. Listede ek sayısı, modalda dosya adı/boyutu, İndir ve desteklenen türlerde Önizle bulunur. PDF: tarayıcı iframe/blob; XLS/XLSX: mevcut xlsx ile sayfa seçimi, ilk 200 satır/50 sütun; DOCX: Vue metin interpolasyonu, ilk 2000 paragraf; DOC: yalnız indirme. Harici Office viewer kullanılmaz. Blob URL'leri kapanışta temizlenir. Nginx CSP `frame-src 'self' blob:` PDF önizlemesine izin verir.

**Amaç:** Admin ve Pharmacist panelleri; kampanya/playlist/fiyat/kullanıcı/cihaz yönetimi, QR tarama, session raporları.

---

## When To Read This File

- Frontend UI değişiklikleri için
- Yeni admin paneli sayfası eklerken (yardım konusu zorunlu: 09-yardim-sistemi.md)
- QR tarama akışı problemlerinde
- Dashboard/analytics değişikliklerinde
- Auth/RBAC sorunlarında

---

## Abonelik sözleşmesinde eczane seçimi (2026-11-03)

- Sözleşmeyi Görüntüle ikonu `openMatbuAdmin(s)` ile seçili kaydı `matbuAdminSozlesme`'ye koyar ve `matbuAdminOpen` modalını açar. Ortak `SozlesmeMatbu` admin metin endpoint'ini çağırır; kapatırken seçim temizlenir. Regresyon testi gerçek metin bileşeniyle açma/yükleme/kapatma ve başka sözleşmeye geçişi doğrular.
- Yeni Sözleşme açılışında güncel `GET /api/abonelik/fiyatlar/aktif/` beklenir: aylık bedel, abonelik KDV, cihaz planı için varsayılan KDV ve ceza katsayısı formda otomatik doldurulur. Fiyatlar yüklenirken açma butonu devre dışıdır; yeni form önceki cihaz planlarını temizler. Düzenleme kayıtlı değerleri korur.
- Fiyat Tanımları modalında abonelik ve cihaz için ayrı KDV seçicileri (%0/1/10/20) ve tarihçe sütunları vardır. `SozlesmeForm` yeni cihaz planına `form.cihaz_kdv_orani` değerini kopyalar. DeviceManagement/Yeni Eczane sözleşmesi de aktif bedel/KDV ile açılır; fiyat daha sonra değişirse mevcut sözleşme etkilenmez.
- Sözleşmeler tablosundaki Onay sütunu önce `imza_tipi` kontrol eder: `ISLAK` → “Islak imzalı / dijital onay gerekmez”; dijitalde tarih varsa “Onaylandı”, yoksa “Onay bekliyor”. Eski ıslak imzalı kayıtlarda boş tarih bekleme göstergesine dönüşmez.
- `AbonelikYonetimi.vue`, sayfa açılışında `getPharmacies()` ile eczaneleri yükler. `EisaLookup` seçenekleri servis çıktısındaki `id`, `name`, `ilAdi`, `ilceAdi` alanlarından üretilir; ad ve il/ilçe üzerinden aranabilir.
- Yeni Sözleşme modalında yükleme göstergesi bulunur. İstek başarısızsa hata bildirimi gösterilir; liste boşken modal yeniden açıldığında istek tekrar denenir.
- Regresyon testi: `src/views/admin/__tests__/abonelik_pharmacies.test.js` (dizi/sayfalı yanıt, arama/seçim ve hata sonrası yeniden yükleme).

### Fatura düzeltme işlemleri (2026-11-03)

- Fatura/talep satırları, filtre araçları ve başlıktaki ikincil aksiyonlar renkli ikon butonlardır; `title` tooltip ve `aria-label` açıklamaları içerir. Ana oluşturma ve modal onay butonları metinlidir. Aksiyonlar hücre içindeki `.ay-row-actions` ile hizalanır; `td` tablo hücresi olarak kalır.
- Ödemeler: seçili filtreler için geçerli tahsilat tutarı, geçerli/geri alınan kayıt sayısı özeti; ayrı yöntem/durum sütunları, sağa hizalı tutarlar ve ilgili faturaya ikon kısayolu. Geri alma gerekçesi durumun altında gösterilir, geri alınmış tutar üzeri çizili sunulur. Mobilde özet iki sütuna geçer; tablolar yatay kayar.
- Faturalar satırında `İptal Et`, `Yeniden Oluştur`, geçerli tahsilatı varsa `Tahsilatı Geri Al` bulunur. `components/shared/FaturaIslemModal.vue` güncel fatura sürümünü yükler; tüm işlemlerde 500 karaktere kadar gerekçe zorunludur.
- Yeniden oluşturma önizlemesinde eski/yeni tutar ve mevcut tahsilat gösterilir. Tutarı farklı ödenmiş faturada onay kapalıdır; önce tahsilat geri alınmalıdır. Mevcut kalemler yeniden fiyatlanır; kimlik/dönem/vade/taksit sırası korunur, yeni cihaz kalemi eklenmez.
- Fatura detayında iptal nedeni ve kullanıcı/tarih/gerekçe/eski-yeni tutar içeren işlem geçmişi gösterilir. Admin ve eczacı ödeme listesinde geri alınmış tahsilat işaretlenir; admin tahsilat toplamı bunları hariç tutar, Excel durum/neden alanlarını içerir.
- Test: `components/__tests__/invoice_corrections.test.js` (zorunlu gerekçe, önizleme onayı, ödenmiş tutar farkı ve eski sürüm hatası).

## Mobil / Responsive Yapı (2026-11-03)

- Masaüstü (>1024px) görünümü değişmez. ≤1024px'te `AdminLayout` üstte sticky topbar (hamburger + logo + panel adı) gösterir; sol menü off-canvas çekmeceye döner (`navOpen`). Route değişimi, backdrop tıklaması ve `Escape` menüyü kapatır; açıkken `body.eisa-nav-locked` scroll'u kilitler. Menüde rozet varsa hamburger üzerinde kırmızı nokta görünür.
- Ortak kurallar `styles.css` sonundaki "RESPONSIVE / MOBILE" bloğundadır (1024/768/480): `.eisa-page` padding, header/aksiyon sarma, stat grid 2 kolon, `.eisa-form-grid` tek kolon, modallar tam genişlik alt hizalı sheet, sarmalayıcısız `.eisa-table` yatay kaydırılır, input font 16px (iOS zoom).
- Yatay kaydırılabilir sekme satırları için `.eisa-tabs-scroll` yardımcı sınıfı kullanılır. Ekran özel scoped CSS'ler (Barkod Logo, İçerik Yönetimi, Abonelik, Cihaz detay, Sponsorluk Tanımları, eczacı kampanya şeridi 150px) kendi media query'lerini taşır.
- Yeni ekranlarda: `td`'ye `display:flex` verme, sabit `width/min-width` yerine `min(...)`/`minmax(0,1fr)` kullan, filtre satırlarına `flex-wrap` ekle.

## Important Source Files

- Ortak tema kısa adları (`--border`, `--faint`, `--accent` vb.) `styles.css` içinde `:root` üzerinde de tanımlıdır; `Teleport to="body"` modalları `.eisa-page` dışına çıktığında kenarlık/renklerini korur. `.eisa-input-group` dış çerçeveyi taşır; iç input kenarlıksızdır, odak göstergesi `:focus-within` ile gruba uygulanır.

- `web_panels/src/router/index.js` — Route tanımları, RBAC guard, rota başına `meta.yardim`
- `web_panels/src/data/yardim/` — Panel içi yardım içeriği ve kaydı (`index.js`); `components/yardim/`, `views/YardimMerkezi.vue`
- `web_panels/src/stores/auth.js` — Auth state management
- `web_panels/src/services/api.js` — Backend API client
- `web_panels/src/services/dooh.js` — DOOH sponsorluk/creative/playlist API client (sponsorship-kiosks: preview/copy/simulate, assign-kiosks, kiosk-health)
- `web_panels/src/services/lookups.js` — İl/İlçe lookup (getIller/getIlceler)
- `web_panels/src/views/admin/KioskSponsorship.vue` — Kiosk Sponsorluk yönetimi (route `/admin/kiosk-sponsorships`)
- `web_panels/src/views/admin/SponsorshipDefinitions.vue` — Sponsorluk Tanımları (route `/admin/campaigns`; Bilgiler → Medya → Hedefleme)
- `web_panels/src/composables/useSponsorship.js` — Sponsorluk panel composable (preview/simulate/copy state)
- `web_panels/src/views/admin/DoohControlCenter.vue` — DOOH izleme merkezi
- `web_panels/src/views/admin/ContentManagement.vue` — "İçerik Yönetimi" (route `/admin/content-management`): IdleScreenContent CRUD; başlık/metin idle içerik (2026-08-16). **TR/EN:** Başlık (İngilizce)/Metin (İngilizce) opsiyonel alanları *(2026-09-29)* — boş bırakılırsa kioskta İngilizce dilde Türkçe metin gösterilir. Eski `HouseAdManagement.vue` (`/admin/house-ads`) KALDIRILDI.
- `web_panels/src/views/admin/GorevYonetimi.vue` — Admin-only İş Takibi (route `/admin/is-takip`); başlık/içerik/durum/atanan admin, İptal durumu, onaylı kalıcı silme, ortak KPI kartları ve shared field styles ile kompakt modal
- `web_panels/src/composables/useKioskRolloutStatus.js` — Kiosk rollout durum hesabı (tek merkezi kaynak)
- `web_panels/src/views/pharmacist/QrScan.vue` — QR tarama
- `web_panels/src/views/admin/Dashboard.vue` — Admin dashboard
- `web_panels/public/config.js` — Runtime config

---

## Panel Projesinin Amacı

**Kullanıcı tipleri:**
- **SuperAdmin:** Tüm sistem yönetimi (sponsorluklar, kullanıcılar, cihazlar, kategori/soru mantığı)
- **Pharmacist (Eczacı):** Kendi eczanesine ait dashboard, QR tarama, inbox

**Ana işlevler:**
1. Sponsorluk tanımı ve medya yönetimi (SponsorshipDefinitions — Bilgiler/Medya/Kiosklar)
2. Kiosk sponsorluk atama/yayın takvimi/simülasyon/kopyalama (KioskSponsorship)
3. DOOH kontrol merkezi (DoohControlCenter — sponsorluk/job/kiosk izleme)
4. Kategori/Soru/Etken Madde/Danışma yönetimi (MedicalLogic, DanismaYonetimi)
5. Eczane/Kiosk cihaz yönetimi (DeviceManagement)
   - Kiosk izleme: MAC adresi, Uygulama Anahtarı, durum, son ping, build numarası
   - Kiosk düzenleme: Ad, MAC adresi, Aktif/Pasif durumu güncellenebilir
   - Uygulama Anahtarı: Salt okunur (backend tarafından otomatik üretilir)
   - Kopyalama özelliği: Uygulama Anahtarı yanında kopyala butonu (clipboard API, toast notification)
6. **Onay Bekleyen Cihazlar (PendingDevices — 2026-07-14):** Fleet key + HMAC doğrulamasından geçmiş henüz kayıtlı olmayan kiosk cihazlarının yönetimi
   - Cihaz listesi: MAC, hostname, durum badge, ilk/son görülme, başvuru sayısı
   - Detay modal: yapılandırılmış cihaz bilgileri (hostname, OS, CPU, RAM, IP listesi, Node sürümü, uptime); token/secret gösterilmez
   - Onay modal: `EisaLookup` autocomplete ile eczane arama (ad, il, ilçe) + kiosk adı → tek transaction ile Kiosk kaydı oluşturulur
   - Red modal: opsiyonel red nedeni
   - Route: `/admin/devices/pending` (SuperAdmin RBAC korumalı)
7. **Dashboard pending alert (2026-07-14):** `pendingCount > 0` olduğunda sayfa başında sarı uyarı banner'ı; `/admin/devices/pending`'e doğrudan link
6. Kullanıcı yönetimi (UserManagement)
7. QR kodu tarama ve session detayı (QrScan)
8. Dashboard analytics (kampanya performansı, session özeti)
9. **Barkod Logo Yönetimi** *(2026-08-11)* — `/admin/barkod-logolar`, `BarkodLogoYonetimi.vue`. DOOH'dan bağımsız. Logo oluştur/düzenle/pasifleştir; PNG yükle (336×336, ≤1MB); eczane/il/ilçe/bölge hedefi (`HedeflemeSecici`, boş = tüm kiosklar); günlük limit. DELETE yok.
10. **Görüş ve Destek** *(2026-08-15)* — Admin: `/admin/destek` → `DestekYonetimi.vue`; Eczacı: `/pharmacist/destek` → `DestekTalepleri.vue`. Admin menüsünde Yeni sayısı badge'i.
11. **İş Takibi** *(2026-09-13, updated 2026-10-03)* — Admin-only `/admin/is-takip` → `GorevYonetimi.vue`. Ana dashboard KPI diline uyumlu `eisa-stats` kartları kullanır; içerik alanında karakter sınırı yoktur. Geniş, yeniden boyutlandırılabilir editör paragrafları/satır sonlarını korur ve canlı karakter sayısı gösterir; liste görünümü kısa önizleme kullanır. İşler `İptal` durumuna alınabilir veya onay diyaloğundan sonra kalıcı olarak silinebilir.
12. **Abonelik ve Ödeme** *(2026-10-01)* — Admin: `/admin/abonelik` → `AbonelikYonetimi.vue` (Sözleşmeler + **Talepler** (onay/red) + **Ödemeler** (tarihçe) + Faturalar sekmeleri; Uzat/Geçmiş; `?eczane=` filtresi; bekleyen talep badge). Eczacı: `/pharmacist/hesabim` → `HesabimOdemeler.vue` (borç/sözleşme özeti, fatura ödeme, **sözleşme talebi** yeni/uzatma/iptal, ödeme geçmişi, sözleşme hareketleri, bitiş≤7g/ödeme≤3g ısrarlı uyarılar). **Kısıtlı panel:** sözleşmesiz/ödemesi gecikmiş eczacı giriş yapar ama yalnız Hesabım'ı görür (AdminLayout nav filtresi + router guard `auth.panelKisitli`). Demo'da sol menüde **DEMO** rozeti. Ortak `components/shared/SozlesmeForm.vue`.
13. **Eczane + sözleşme (DeviceManagement)** *(2026-10-01)* — "Yeni Eczane" modalında zorunlu sözleşme bölümü (`SozlesmeForm`); tek istekte `POST /api/pharmacies/` nested `sozlesme` ile atomik oluşur. Eczane tablosunda **Sözleşme** (tür·kalan gün) ve **Ödeme** (Güncel/Bekleyen/Gecikmiş/Demo/Sözleşme yok) renkli `eisa-pill` rozetleri + satır başı "Sözleşmeler" butonu (`/admin/abonelik?eczane=`).

---

## Ana Sayfa / Component / Module Yapısı

### Router (`src/router/index.js`)

**Public:**
- `/` → Redirect to `/login`
- `/login` → `Login.vue`

**SuperAdmin routes (`/admin/*`):**
- `/admin` → `Dashboard.vue`
- `/admin/devices` → `DeviceManagement.vue` (Eczane/Kiosk CRUD)
- `/admin/devices/pending` → `PendingDevices.vue` (Onay Bekleyen Cihazlar — 2026-07-14)
- `/admin/medical-logic` → `MedicalLogic.vue` (Kategori/Soru/EtkenMadde CRUD; **TR/EN:** Kategori Adı (İngilizce) + Soru Metni (İngilizce) opsiyonel alanları — 2026-09-29)
- `/admin/danisma` → `DanismaYonetimi.vue` (Danışma kategorileri CRUD; **TR/EN:** Kategori Adı (İngilizce) opsiyonel alanı — 2026-09-29)
- `/admin/campaigns` → `SponsorshipDefinitions.vue` (Sponsorluk Tanımları — Bilgiler/Medya/Hedefleme; Medya adımında iki medya alanı hem image hem video: Bekleme/İşlem ekranı)
- `/admin/kiosk-sponsorships` → `KioskSponsorship.vue` (Kiosk Sponsorluk — kiosk listesi + Sponsorluklar/Yayın Takvimi/Simülasyon/Kopyala sekmeleri)
- `/admin/kiosk-activities` → `KioskActivities.vue` (Kiosk Hareketleri: QR/Oturum, Kampanya Gösterimleri, Kiosk Olayları, **Yayın Akışı** — 2026-08-09)
- `/admin/pharmacy-campaigns` → `PharmacyCampaigns.vue` *(2026-07-31)* (Eczacı Paneli Kampanyaları — bağımsız CRUD)
- `/admin/dooh/control-center` → `DoohControlCenter.vue` (DOOH izleme — sponsorluk/job/kiosk)
- `/admin/users` → `UserManagement.vue` (Kullanıcı CRUD)
- `/admin/destek` → `DestekYonetimi.vue` *(2026-08-15)* (Görüş ve Destek Yönetimi)
- `/admin/is-takip` → `GorevYonetimi.vue` *(2026-09-13)* (Admin-only iş takibi; başlık/içerik/durum/atanan admin)
- `/admin/abonelik` → `AbonelikYonetimi.vue` *(2026-10-01)* (Sözleşme/cihaz planı/fatura yönetimi; AdminLayout nav "Abonelik ve Ödeme")
- `/admin/yardim` → `views/YardimMerkezi.vue` *(2026-12-28)* (Yardım Merkezi; aynı bileşen `/admin/web-sitesi/yardim` ve `/pharmacist/yardim` rotalarında)

**Pharmacist routes (`/pharmacist/*`):**
- `/pharmacist` → `Dashboard.vue`
- `/pharmacist/inbox` → `Inbox.vue` (Eczane session'ları listesi)
- `/pharmacist/qr` → `QrScan.vue` (QR tarama)
- `/pharmacist/hesabim` → `HesabimOdemeler.vue` *(2026-10-01)* (Hesabım ve Ödemeler; sözleşme özeti + fatura ödeme)
- `/pharmacist/destek` → `DestekTalepleri.vue` *(2026-08-15)* (Görüş ve Destek)
- *(Layout seviyesinde)* `PharmacistCampaignDisplay.vue` *(2026-07-31, 2026-08-01 doğrulandı)* — üst şerit (sayfa içeriğinin üstünde, 2026-12-15) + 90s idle overlay; AdminLayout'ta `v-if="isPharmacist"` ile mount edilir; route geçişinde yeniden başlamaz. Eczane eczacı kullanıcının `request.user.eczane_id`'si üzerinden il/ilçe/eczane OR eşleşmesiyle belirlenir.

**EisaLookup Entegrasyon Notu:** `EisaLookup.vue` `options: [{id, label, sub?}]` ve `v-model` ile çalışır; `endpoint` veya `@select` prop'ları YOKTUR. Eczaneler `GET /api/pharmacies/` (list), iller `GET /api/lookups/iller/`, ilçeler `GET /api/lookups/ilceler/?il={id}` ile yüklenir ve `options` formatına dönüştürülür.

**RBAC guard:** `router.beforeEach` — `useAuthStore().role` kontrolü

---

### Store Yapısı (`src/stores/`)

- `auth.js` (`useAuthStore`): Kullanıcı login/logout, role/pharmacyId/userId state (localStorage sync)
- (Diğer store'lar component-level state veya API çağrıları için kullanılıyor olabilir, merkezi store kısıtlı)

---

### Component Yapısı (`src/components/`)

Tüm componentler tek dosyalı Vue 3 Composition API (`.vue` dosyaları). Liste:
- Form componentleri (input/select/button wrapper'ları)
- Modal/Dialog componentleri (kapatma kuralı: yalnız X / açık düğmeler — bkz. "Modal kapatma kuralı")
- Table/List componentleri (kampanya listesi, kiosk listesi, vb.)

(Detaylı component listesi gerekirse `src/components/` klasörü taranabilir; şimdilik top-level view'ler yeterli)

---

### Services (`src/services/`)

- `api.js`: Axios instance + API method'ları
  - **Auth:** `login(username, password)`, `logout()`, `refreshToken()`
  - **Lookups:** `getProvinces()`, `getDistricts(provinceId)`, `getGenders()`, `getAgeRanges()`
  - **Pharmacies:** `listPharmacies()`, `createPharmacy(data)`, `updatePharmacy(id, data)`, `deletePharmacy(id)`, `listKiosks()`, `createKiosk(data)`, `updateKiosk(id, data)`, `deleteKiosk(id)`, `getSessionsByQr(qr)`
  - **Products:** `listCategories()`, `createCategory(data)`, `listQuestions(categoryId)`, `createQuestion(data)`, `listDanisma()`, `createDanisma(data)`
  - **Sponsorluk (`services/dooh.js`):** `listCampaignsV2()`, `getCampaignV2(id)`, `createCampaignV2(data)`, `updateCampaignV2(id, data)`, `deleteCampaignV2(id)`, `bulkActionCampaignsV2(action, ids)`, `getCampaignKiosks(id)`, `assignKiosksToCampaign(id, body)`, `createCreative(data)`/`updateCreative`/`deleteCreative`, `uploadMedia(file, kind)`
  - **Kiosk sponsorluk (`services/dooh.js`):** `listSponsorshipKiosks(params)`, `getKioskSponsorships(kioskId)`, `putKioskSponsorships(kioskId, items)`, `previewKioskSponsorships(kioskId, body)`, `copyKioskSponsorships(kioskId, body)`, `simulateKioskSponsorship(kioskId, body)`, `getKioskDayStream(kioskId, date)`
  - **Idle içerik (İçerik Yönetimi, 2026-08-16):** `listIdleContents()`, `createIdleContent(data)`, `updateIdleContent(id, data)`, `deleteIdleContent(id)` — eski `listHouseAds/createHouseAd/updateHouseAd/deleteHouseAd/downloadHouseAdMedia` KALDIRILDI
  - **Playlist üretim/izleme:** `generatePlaylists(payload)`, `forceRegenerateKiosk(kioskId, date)`, `listGenerationJobs()`, `getGenerationJob(id)`, `getKioskHealth()`
  - **Analytics:** `getSessionLogs(filters)`, `getPlayLogs(filters)`, `getCampaignStats(campaignId)`
  - **Abonelik (2026-10-01, `services/abonelik.js`):** admin `listSozlesmeler/createSozlesme/updateSozlesme/setCihazPlani/uzatSozlesme/getSozlesmeGecmis/listTalepler/kararVerTalep/bekleyenTalepSayisi/listOdemeler`; eczacı `getHesabim/getFaturalarim/odeFatura/getOdemelerim/getHareketlerim/getTaleplerim/createTalep`. Eczane oluşturma `createPharmacy` gövdesine nested `sozlesme` ekler. `stores/auth.js` `panelKisitli`/`demo` durumu + `setBilling()`; router guard kısıtlı eczacıyı Hesabım'a yönlendirir.

**Axios config:**
- `baseURL`: `window.EISA_API_BASE_URL` (runtime config, `/config.js`)
- `withCredentials: true` (httpOnly çerez)
- Interceptor: 401 → refresh token → retry request

---

## Backend ile Konuştuğu API'ler

Tüm API çağrıları `axios` üzerinden `/api/*` endpoint'lerine yapılır.

**Auth API:**
- `POST /api/auth/token/` → Login (username/password) → httpOnly çerez set edilir
- `POST /api/auth/token/refresh/` → Token yenileme
- `POST /api/auth/logout/` → Çerez temizleme

**Lookups API:**
- `GET /api/lookups/iller/`
- `GET /api/lookups/ilceler/?il={id}`
- `GET /api/lookups/cinsiyetler/`
- `GET /api/lookups/yas-araliklari/`

**Pharmacies API:**
- `GET|POST /api/pharmacies/` → eczane listesi / oluşturma
- `GET|PUT|PATCH|DELETE /api/pharmacies/{id}/`
- `GET|POST /api/pharmacies/kiosks/`
- `GET|PUT|PATCH|DELETE /api/pharmacies/kiosks/{id}/` (eczane değişikliği yalnız `transfer/` ile)
- `GET|POST /api/pharmacies/cihazlar/`, `POST /api/pharmacies/cihazlar/{id}/eslestir/`
- `GET /api/analytics/sessions/?qr_kodu={qr_kodu}` → QR ile session detayı

**Products API:**
- `GET|POST /api/products/categories/`
- `GET|POST /api/products/questions/?kategori={id}`
- `GET|POST /api/products/answers/`
- `GET|POST /api/products/ingredients/`, `/api/products/question-ingredients/`
- `GET|POST /api/products/danisma/`

**Sponsorluk API:**
- `GET /api/campaigns/v2/campaigns/`
- `POST /api/campaigns/v2/campaigns/`
- `PUT /api/campaigns/v2/campaigns/{id}/`
- `DELETE /api/campaigns/v2/campaigns/{id}/`
- `POST /api/campaigns/v2/campaigns/bulk-action/` (pause/resume/delete toplu işlem)
- `GET /api/campaigns/v2/campaigns/{id}/kiosks/` → sponsorluğun atandığı kiosklar
- `POST /api/campaigns/v2/campaigns/{id}/assign-kiosks/` → çoklu kioska atama (dry_run opsiyonu)
- `POST /api/campaigns/upload-media/` (file upload, multipart/form-data)
- `POST /api/campaigns/v2/creatives/`
- `GET /api/campaigns/v2/idle-contents/`
- `POST /api/campaigns/v2/idle-contents/`

**Kiosk sponsorluk API:**
- `GET /api/campaigns/v2/sponsorship-kiosks/?search=&unassigned=1` → kiosk listesi + atama sayıları
- `GET/PUT /api/campaigns/v2/sponsorship-kiosks/{kiosk_id}/sponsorships/` → kioskun atamaları (PUT tam değiştirme)
- `POST /api/campaigns/v2/sponsorship-kiosks/{kiosk_id}/preview/` → gün planı önizleme (DB yazmaz)
- `POST /api/campaigns/v2/sponsorship-kiosks/{kiosk_id}/copy/` → başka kiosklara kopyala (üzerine yazar; dry_run)
- `POST /api/campaigns/v2/sponsorship-kiosks/{kiosk_id}/simulate/` → probe + senaryo simülasyonu

**Playlist API:**
- `POST /api/campaigns/v2/playlists/generate/` → Async playlist generation job başlatma
- `GET /api/campaigns/v2/playlists/jobs/` → Job listesi
- `GET /api/campaigns/v2/playlists/jobs/{job_id}/` → Job durumu
- `GET /api/campaigns/v2/playlists/day-stream/?kiosk=&date=` → yayındaki gerçek akış (read-only)

**Analytics API:**
- `GET /api/analytics/sessions/?kiosk_id={id}&start_date={date}&end_date={date}`
- `GET /api/analytics/campaign-impressions/?campaign_id={id}&kiosk_id={id}&start_date={date}`
- `GET /api/analytics/admin-dashboard/`, `dashboard-series/`, `sessions/stats/`, `kiosk-activities/`, `kiosk-events/`

---

## Yetki / Auth / Config Yapısı

### Authentication

**Login akışı:**
1. Kullanıcı → `/login` → `username` + `password` girer
2. `Login.vue` → `api.login(username, password)` çağrısı
3. Backend → `POST /api/auth/token/` → JWT httpOnly çerez set edilir
4. Backend → response: `{ role, pharmacyId, userId }`
5. Frontend → `useAuthStore().login()` → localStorage'a `eisa_role`, `eisa_pharmacy_id`, `eisa_user_id` yazılır
6. Router → role'e göre `/admin` veya `/pharmacist` redirect

**Logout akışı:**
1. Kullanıcı → logout butonu
2. `useAuthStore().logout()` → `api.logout()` çağrısı
3. Backend → `/api/auth/logout/` → çerez temizlenir
4. Frontend → localStorage temizlenir, `/login` redirect

**Token refresh:**
- Axios interceptor → 401 hatası → `api.refreshToken()` → retry request
- Eğer refresh başarısız → `/login` redirect

### Authorization

**RBAC:**
- `router.beforeEach` guard: `to.meta.roles` kontrolü
- `useAuthStore().role` → `superadmin` veya `pharmacist`
- Eğer role uyumsuz → `/login` redirect

**Pharmacist kısıtlamaları:**
- Sadece kendi eczanesine ait verileri görür (backend tarafında `request.user.eczane` kontrolü)
- Campaign/Playlist/Pricing/User Management sayfalarına erişemez

### Config

**Runtime config (`public/config.js`):**
```js
window.EISA_API_BASE_URL = 'http://localhost:8000';
```
- Prod deployment'ta nginx tarafından override edilebilir (config.js dosyası dinamik oluşturulur)

### Loglama (2026-07-16)

- `src/lib/logger.js`: Prod'da INFO/DEBUG bastırılır; sadece WARNING/ERROR/CRITICAL işlenir.
- `main.js` içinde `installGlobalHandlers(app)` ile `app.config.errorHandler` + `window.onerror` + `unhandledrejection` yakalanır.
- Axios interceptor response'daki `X-Correlation-ID` başlığını `window.__EISA_LAST_CORRELATION_ID__` üzerinde tutar.
- Kritik hatalar `POST /api/analytics/client-events/` ile backend'e gönderilir (allow-list: level/event/message/stack/component/route/correlation_id/occurred_at).
- Kullanıcı verisi, form içeriği, query string DEĞERLERİ gönderilmez. Sonsuz döngü koruması: kendi bildirim hatası tekrar loglanmaz.
- Detay: [Backend loglama ayarları](01-backend.md#önemli-config--env-değerleri).

---

## Kritik UI Akışları

### 0. Ortak hedefleme seçici (HedeflemeSecici.vue) *(2026-12-15)*

`components/shared/HedeflemeSecici.vue` — Kiosk Sponsorluk, Eczacı Ekran, Ürün Kutucuğu ve Barkod Logo formlarında ortak. `v-model:bolgeler|iller|ilceler|eczaneler` (id dizileri), `ilceDetaylari` (kayıtlı ilçelerin etiketi), `bosAciklama`. Bölgeler `listSponsorshipRegions` (alt satır kapsamdan), iller `getIller`, ilçeler seçilen ile göre, eczaneler `/api/pharmacies/`. 2×2 `EisaMultiLookup` + OR kuralı notu. Admin menüsünde Bölge Tanımları "Eczane & Kiosk" grubunda.

### 1. Sponsorluk Tanımları (SponsorshipDefinitions.vue)

**Route:** `/admin/campaigns` (SuperAdmin)
**Yapı:** İkonlu KPI kartları (Toplam/Aktif/Duraklatıldı/Kiosk Ataması) + panel içinde arama ve segment durum filtresi + liste (thumbnail, sponsor alt satırı, tarih aralığı, medya/kiosk sayı rozetleri, durum pill) + 3 adımlı modal (ikonlu stepper; tamamlanan adıma tıklayıp geri dönülür).
**Stil notu:** Stiller scoped `sd-*` sınıflarındadır. Teleport edilen modallar `.eisa-page` CSS token'larını (`--border`, `--faint` vb.) miras almadığı için `.sd-drawer`/`.sd-assign-modal` bu token'ları yerel tanımlar. İkon+metin çiftleri `inline-flex` + `fa-fw` ile hizalanır; tablo hücresine (`td`) doğrudan `display:flex` verilmez (aksiyonlar iç `div`'de).

| Sekme | Açıklama |
|-------|----------|
| Bilgiler | `name`, `advertiser_name` (serbest metin), `start_date`, `end_date`, `status` (ACTIVE/PAUSED/COMPLETED) |
| Medya | Creative upload (görsel/video); iki alan: Bekleme ekranı (`media_url`, portrait) + İşlem ekranı (`active_media_url`), `duration_seconds` (1–60; grid {15,30,45,60}) |
| Hedefleme | *(2026-12-15)* `HedeflemeSecici` (bölge/il/ilçe/eczane), varsayılan yayın planı (başlangıç, bitiş [00:00 = gün sonu], günlük gösterim, günler), kapasite nedeniyle atanamayan kiosk uyarısı (`getCampaignOtomatikAtamaSorunlari`), atanmış kiosklar tablosu (Kaynak: Hedefleme/Elle, "özel plan") + "Elle Kiosk Ata" (`assignKiosksToCampaign`) |

- Hedef varken plan adedi zorunlu; kayıt yanıtındaki `hedef_atama` özeti toast ile bildirilir. BOLGE tarifesinin bölgesi hedefe eklenir (formda not).
- Frekans matrisi, öncelik/garanti, simülasyon/aktivasyon adımları **YOK** (2026-10-16 yeniden tasarım).
- Creative upload: `POST /api/campaigns/upload-media/` → `{ media_url, object_key, checksum, url[alias] }` (`media_url ?? url` fallback) → `POST /api/campaigns/v2/creatives/`.
- "Kiosklara Ata": tek pencere (`window_start`/`window_end`) + `count` + `active_weekdays` ile çoklu kioska atar; zaten atanmış kiosklar atlanır; kapasite aşarsa 400 `capacity_exceeded` (hiçbir şey kaydedilmez); `dry_run` ön kontrol.
- Silme: tekil `deleteCampaignV2(id)`; toplu `bulkActionCampaignsV2('delete'|'pause'|'resume', ids)`.

### 1b. Kiosk Sponsorluk (KioskSponsorship.vue)

**Route:** `/admin/kiosk-sponsorships` (SuperAdmin). Composable: `composables/useSponsorship.js`.
**Yapı:** Solda aranabilir kiosk listesi (çevrimiçi durumu, sponsorluk sayısı, "Atanmamış" filtresi); sağda seçili kiosk için 4 sekme.

| Sekme | Açıklama |
|-------|----------|
| Sponsorluklar | Düzenlenebilir atama tablosu (sponsorluk, pencere başlangıç/bitiş, `count`, aktif günler, tarih, aktif); canlı kapasite önizlemesi (requested vs placed, debounce). `PUT .../sponsorships/` tam değiştirme (set). *(2026-12-15)* Hedeflemeyle gelen satırda "Hedefleme" etiketi (ve "özel plan"); bu satırın silme butonu kapalı; kapasite nedeniyle atanamayan hedefli sponsorluklar sarı uyarıda listelenir. |
| Yayın Takvimi | Taslak/yayında günlük plan: 24 saat ısı haritası → dakika/saniye şeridi + görsel önizleme (`POST .../preview/`, DB yazmaz). |
| Simülasyon | `probe` (bir pencere + süre için en fazla kaç gösterim sığar) ve `scenario` (varsayımsal satırların uygulanabilirliği) — `POST .../simulate/`. |
| Kopyala | Kaynak kioskun takvimini hedef kiosklara kopyalar — **üzerine yazar**; `dry_run` ile removed/added/kept farkı önizlenir (`POST .../copy/`). |

- Kapasite hatası şekli: `400 {code:'capacity_exceeded', detail, conflicts:[{date, campaign_id, campaign_name, requested, placed}]}` → `extractCapacityError` ile gösterilir.
- Yardımcılar (useSponsorship): `hhmmToMinutes`, `secondToHHMMSS`, `maxCountHint`, `validateRow`, `rowToPayload`, `heatmapColor`, `hourTimeline`, `diffCampaignNames`, `extractCapacityError`.

**Route:** `/admin/dooh/control-center` (SuperAdmin — `/admin/*` meta: `roles: ['superadmin']`)

**Bölümler:**

1. **Özet kartlar:** Aktif kampanya, Bekleyen/Başarısız job, Geride kiosk sayıları
2. **Sponsorluk listesi:** Status badge + pause/resume/delete (EisaDeleteConfirm ile)
3. **Playlist üretim işleri:** job listesi, polling (yalnız PENDING/RUNNING), `onUnmounted` cleanup
4. **Kiosk dağıtım durumu:** desired/applied/horizon tablosu, rollout durum badge'i

**Polling lifecycle:**
- `hasActiveJobs` true → `setInterval(8000)` başlar
- `hasActiveJobs` false → `clearInterval` (terminal durum = DONE/FAILED/RETRY)
- `onUnmounted(() => stopPolling())` — timer temizlenir
- `if (_pollInterval) return` — birden fazla timer oluşmaz

**Kiosk Rollout Durumu (`calcKioskRolloutStatus`):**
- Tek merkezi kaynak: `composables/useKioskRolloutStatus.js`
- `applied null` → `ack_pending` ("ACK Bekleniyor") — hata değil
- `applied < desired` → `behind` ("Geride")
- `applied == desired` ama `applied_horizon_end < serverHorizonEnd` → `horizon_stale` ("Horizon Eksik")
- `applied == desired` ve horizon yeterli → `up_to_date` ("Güncel")
- Europe/Istanbul gün: `Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul' })` — browser timezone'una kör biçimde güvenilmez
- `serverHorizonEnd` backend'den alınır (şu an `null` — horizon kontrolü atlanır)

**Status mapping:**
- `STATUS_MAP` (sponsorluk): ACTIVE/PAUSED/COMPLETED (+ eski DRAFT/CANCELLED fallback etiketleri) → label + CSS class
- `JOB_STATUS_MAP` (job): PENDING/RUNNING/DONE/FAILED/RETRY; `COMPLETED` → `DONE` (backward compat)
- `ROLLOUT_ACCENT_MAP` (kiosk): up_to_date/behind/ack_pending/horizon_stale/offline/no_publish/unknown
- Üç map tek dosyada (DoohControlCenter.vue) — kopya yok

**ControlCenter salt izleme yapar:**
- Applied version değiştirmez
- ACK üretmez
- Otomatik publish tetiklemez

### 3. Playlist Üretim / İzleme *(2026-10-16)*

`PlaylistEditor.vue` (Gelişmiş Manuel Yayın) ve `PricingMatrixConfigurator.vue` (Fiyat Matrisi) **kaldırıldı**; `/admin/playlists` ve `/admin/pricing` route'ları yoktur. Playlist üretimi artık sponsorluk atamalarından otomatik türetilir (`sponsorship_engine`). Manuel üretim/izleme `DoohControlCenter.vue` ve `KioskSponsorship.vue` üzerinden yapılır:
- `generatePlaylists(payload)` → `POST /api/campaigns/v2/playlists/generate/` (seçili kiosk + tarih için async job)
- `forceRegenerateKiosk(kioskId, date)` → zorla yeniden üretim
- `listGenerationJobs()` / `getGenerationJob(id)` → kuyruk izleme (polling yalnız PENDING/RUNNING; `onUnmounted` cleanup)
- `getKioskDayStream(kioskId, date)` → yayındaki gerçek akış (read-only)

### 4. QR Tarama (QrScan.vue)

1. Eczacı → `/pharmacist/qr`
2. Fiziksel barkod okuyucu (keyboard wedge) input'a QR kodunu (9 karakter; eski kayıtlarda 8) yazar ve Enter gönderir.
3. Kamera akışı kaldırılmıştır (getUserMedia/video/BarcodeDetector yoktur).
4. `GET /api/analytics/sessions/?qr_kodu={qr_kodu}` çağrılır.
5. Backend 400/403/404 durumlarını ayrıştırır; UI bunu ayrı mesajlarla gösterir.
6. Başarılı response'da oturum detayları, soru-cevap çözümü ve etken madde detayları gösterilir. `source` alanına göre kiosk önerileri ile eczacının sonradan ekledikleri ayrı bölümlerde; eklenenler indigo bilgi stiliyle sunulur.
7. Detay yüklendikten sonra eczacı için `POST /api/analytics/sessions/{id}/mark-reviewed/` çağrılır; admin görüntülemesi mutation yapmaz. Böylece hareket `status=1` olur ve panelde **"Okutuldu"** görünür: Kiosk Hareketleri (admin+eczacı) `SessionsPanel` Danışma sütunu (`0` → Bekliyor, `1` → Okutuldu pill, sonuçlananlar ✓ ikonu), QR ekranı "Son 10 Bekleyen" listesindeki rozet ve Excel "Satış Sonucu" sütunu.
8. Eczacı modalı sonuç girilene kadar çarpı/Kapat/Escape/backdrop ile kapanmaz. Açık kayıt kullanıcı+eczane anahtarlı `sessionStorage` ile yenilemede geri yüklenir; yeni QR fonksiyon seviyesinde engellenir.
9. `POST /api/analytics/sessions/{id}/complete/` zorunlu `sale_result` (`sold|not_sold`) ve opsiyonel `ingredient_ids` alır. Diğer etken maddeler yalnız aramalı mevcut katalogdan çoklu seçilir.
10. “Satış yapılmadı” (`status=3`) kaydı tekrar açıldığında etken madde seçimi ve “EVET - Satış Yaptım” formu görünür; mevcut not korunur. Başarılı güncellemede QR işlem listeleri ve Kiosk Hareketleri'nin açık oturum/satış sekmesi yenilenir. Satış yapılmış kayıtlar ve admin görünümü salt okunurdur.

### 5. Dashboard Analytics (Dashboard.vue)

1. SuperAdmin/Pharmacist → `/admin` veya `/pharmacist`
2. Kartlar: Toplam session, tamamlanan session, toplam impression, aktif kampanya sayısı
3. Ortak `DashboardPeriodCharts`, bağımsız veri yükleyen dört `DashboardPeriodCard` bileşeninden oluşur: seçili ayın tüm günleri ile Pazartesi-Pazar haftanın tüm günlerini sıfır dolgulu gösterir. QR etkileşimleri Danışma sonucuna göre Bekleyen / Satış Yapılan / Satış Yapılmayan serileridir; etkileşim başlığında toplam rozeti bulunur. Satış grafikleri yalnız `SATIS_YAPILDI` oturumlarındaki Önerilen / Satılan etken madde çift serisini gösterir (`--eisa-turquoise` / `--eisa-red`). Admin masaüstünde başlığın altında İl ve Eczane picker'larından oluşan Analitik Filtresi bulunur: İl seçimi eczane listesini daraltır, boş filtre ise tüm veriyi gösterir. İlk satır dört KPI, ikinci satır ilk 10 kayıttan oluşan dört donut (kategori, satış eczanesi, satılan etken madde, önerilen etken madde) bulunur. Aylık analitik tam genişlikte üçüncü satırı kaplar; altında solda haftalık analitik, sağda dikey Son Eklenenler ve Sistem Durum panelleri yer alır. Her bar/donut kendi isteği, loading durumu ve giriş animasyonuyla çalışır. Dönem gezinmesi erişilebilir başlıklı FA ikonlarıyla yapılır; gelecek dönem kapalıdır. Haftalık başlık ve ikon navigasyonu tek satır kalır. Kategorisiz danışmanlık oturumları kategori donut'ına dahil edilmez.
   - Dört sabit başlık `Aylık Etkileşim`, `Aylık Satış`, `Haftalık Etkileşim`, `Haftalık Satış`tır. Etkileşim günü `tab=sessions`, satış günü `tab=sales` ile aynı gün başlangıç/bitiş filtresini Kiosk Hareketleri'ne taşır.
4. API çağrıları:
   - `GET /api/analytics/admin-dashboard/` (yönetici), `GET /api/pharmacies/me/dashboard/` (eczacı)
   - `GET /api/analytics/dashboard-series/?month={YYYY-MM}&week={date}`
5. **Eczane Kiosk Listesi:**
   - Eczane filtresi ile kiosk listesi görüntüleme
   - Kiosk bilgileri: Ad, MAC adresi, Uygulama Anahtarı, Durum, Son Görülme
   - Kiosk düzenleme: Ad, MAC adresi, Aktif/Pasif durumu güncellenebilir
   - Uygulama Anahtarı: Salt okunur (backend tarafından otomatik üretilir)
   - `PATCH /api/pharmacies/kiosks/{id}/` → Kiosk güncelleme
   - Eczane doğrudan PATCH edilemez. Her cihaz kartındaki metinli “Eczaneye Taşı” aksiyonu `Cihazı Başka Eczaneye Taşı` modalını açar; mevcut eczane salt okunur, hedef `EisaLookup` ile seçilir, neden ve taşıma özeti gösterilir. İşlem `POST .../{id}/transfer/` çağırır ve detayda atama geçmişini gösterir.

### DeviceManagement — cihaz zamanlayıcıları ve idle ses *(2026-09-11)*

Ses önizlemesi süreli S3 URL'si kullanmaz: yetkili backend proxy'si object key üzerinden dosyayı okur; portal blob URL üretir. Yayın Nginx CSP'sinde `media-src 'self' blob:` zorunludur. Eski blob URL oynatıcı DOM'dan kaldırıldıktan sonra serbest bırakılır; eski kaynağın gecikmiş hata olayları gösterilmez.

Düzenleme açılışında cihaz detay API'sinden güncel ayarlar alınır; ses süreleri yuvarlanmaz (tam dakika değilse Sn seçili gelir). Kütüphane Tümünü Seç / Seçimi Temizle sunar. Doğrulama hataları Güncelle yanında da görünür; kütüphane yüklemesi cihaz ayarlarını kaydetme butonunu kilitlemez.

Ses kütüphanesi kart satırları, seçili sayısı/sırası, Dinle düğmesi ve ayrı oynatıcıyla sunulur. Dosya seçimi ikonlu alan ve belirgin kırmızı Kütüphaneye Ekle düğmesi kullanır; stiller yalnız bu bileşene scoped uygulanır.
Her ses satırındaki çöp kutusu, ortak silme onayıyla sesi kütüphaneden ve tüm kiosk atamalarından kaldırır. Cihazlar sonraki sync'te güncellenir. Varlık pasifleştirilir; fiziksel dosya kurtarma için korunur.

- Mevcut `/admin/devices` kart ve düzenleme modalı aynı tasarım sistemi korunarak genişletildi; yeni sayfa/route eklenmedi.
- Kiosk bazında etkileşim sonrası idle'a dönüş, idle içerik min/max gösterim süresi, idle içerik yenileme süresi, ilk ses gecikmesi ve sonraki sesler arası süre düzenlenebilir. Her alan Sn/Dk seçicisi sunar; panel seçimi API/tabloda saniyeye dönüştürür. Defaultlar 20 sn, 10/12 sn, 300 sn, 20 dk ve 5 dk'dır.
- “Kütüphaneye Yükle” MP3/WAV/OGG dosyalarını bağımsız olarak kaydeder; otomatik kiosk ataması yapmaz. Kullanıcı kütüphaneden sesleri seçip Güncelle ile kioska bağlar. Dinle düğmesi yetkili preview endpoint'inden sesi alır; oynat/duraklat ve ilerleme kontrolleri portalda sunulur. Modal kapanınca önizleme temizlenir.
- Idle Ses bölümünde “Mesai içi (08:00–19:00)” veya “Mesai dışı / 24 saat” seçilir. “Nöbet günlerinde çal” seçeneği, eczacının girdiği nöbet gününde mesai içi sınırını kaldırır.
- Servis sözleşmesi: `PATCH /api/pharmacies/kiosks/{id}/`, `GET/POST .../idle-audio-library/` ve `POST .../{id}/set-idle-audios/`. Idle ses bölümündeki `Ses Süresi Görünür` seçeneği `idle_audio_countdown_visible` alanını yönetir; yalnız `true` iken kioskta geri sayım gösterilir.
- Kampanya yönetimi ve edge'in teknik pull/push/ping/diagnostic aralıkları bu ekrana dahil değildir.

### KioskSesleri — eczacının kendi sesleri *(2026-12-31)*

- Rota `/pharmacist/sesler` (`views/pharmacist/KioskSesleri.vue`), servis `services/eczaneSesleri.js`, yardım konusu `eczaci-kiosk-sesleri`.
- En fazla 5 ses (sınır API'den gelir). Her ses için "Seçtiğim saat aralıklarında", "Diğer seslerle karışık" veya "İkisi birden"; saatli seçeneklerde gün + saat aralığı + kaç kez. Adet listesi aralığın uzunluğuna göre daralır (saatte en fazla 2), altta hesaplanan çalma saatleri görünür. Dinle, Duraklat / Devam Ettir, Düzenle, Sil.
- Dosya değiştirilemez; silinip yeniden yüklenir. Dinleme yetkili uçtan blob olarak alınır.
- Yönetici engeli ve eczane kapatması gerekçesiyle gösterilir.
- Ortak parçalar: `components/shared/SesFormu.vue`, `SesKarti.vue`, `lib/sesPlani.js`. `calmaSaatleri`, backend'deki `EczaneSesi.calma_saatleri` ile aynı dağıtımı yapmalıdır.

### EczaneSesleri — yönetici denetimi *(2026-12-31)*

- Rota `/admin/eczane-sesleri` (`views/admin/EczaneSesleri.vue`), menü Eczane & Kiosk, yardım konusu `eczane-sesleri`.
- Eczane bazında liste; dinle, gerekçeyle engelle / engeli kaldır, sil, eczane adına ses ekle, gerekçeyle eczanenin seslerini kapat / aç. Sesi olmayan eczane, eczane seçicisiyle açılır. Çalma planı buradan düzenlenmez.

### Ortak UI kuralları
- Global `vue-sonner` provider `top-center`, 22 px offset ve modal üstü z-index ile çalışır.
- `--eisa-turquoise: #0F8F8A` Evet/olumlu seçim rengidir; Hayır mevcut `--eisa-red` rengini kullanır.
- `.eisa-modal--big` yalnız Yeni Eczane oluşturma modalında (`95%`, en çok `1100px`) uygulanır.

---

## Duyuru ve Nöbet UI Akışı *(2026-08-18)*

**Kaynak dosyalar:**
- `src/views/admin/AnnouncementManagement.vue` — genel duyuru CRUD ve iki korumalı sistem duyurusunun sunum alanları
- `src/views/pharmacist/Announcements.vue` — eczanenin bugün geçerli genel duyuruları ve occurrence okundu aksiyonu
- `src/views/pharmacist/DutyCalendar.vue` — query string'deki `month=YYYY-MM` ayı için gün seçimi / “Bu Ay Nöbetim Yok”
- `src/components/pharmacist/DutyAlertModal.vue` — aktif okunmamış genel duyuru ve sistem nöbet uyarısı kuyruğu
- `src/views/admin/AdminLayout.vue` — eczacı rolünde popup'ın ortak mount noktası

**Route'lar:**
- `/admin/announcements` → `AnnouncementManagement.vue` (SuperAdmin)
- `/pharmacist/announcements` → `Announcements.vue` (Eczacı)
- `/pharmacist/duty?month=YYYY-MM` → `DutyCalendar.vue` (Eczacı)

**Admin davranışı:**
- Genel duyuru formu tek seferlik/günlük/haftalık/aylık tekrar, başlangıç/bitiş ve `ALL|PROVINCE|DISTRICT|PHARMACY` hedeflerini yönetir.
- Aylık UI belirli gün, gün aralığı, ilk N gün, son N gün ve son hafta (son 7 takvim günü) seçeneklerini sunar.
- Sistem kartında yalnız başlık, mesaj, aksiyon butonu metni, seviye ve aktiflik düzenlenir; koşul/tarih/hedef ay/aksiyon URL'si UI formuna açılmaz ve silme aksiyonu yoktur.
- Backend `system_key` alanını contract için döndürmeye devam eder; admin liste, detay ve düzenleme modalı bu teknik anahtarı hiçbir yerde göstermez, yalnız “Sistem Duyurusu” etiketi kullanır.

**Popup / provider doğrulaması:**
- Uygulamada ayrı bir global modal provider yoktur. `DutyAlertModal`, ortak `AdminLayout` içinde yalnız `isPharmacist` olduğunda render edilir; böylece giriş/yenileme sonrası tüm eczacı alt route'larını kapsar.
- Popup `/api/announcements/me/active/` sonucundaki genel ve sistem kayıtlarını tek tek, sırayla gösterir. Genel duyuru ancak açık “Okudum” isteği başarılı olunca kapanır; istek hatasında modal açık kalır.
- Sistem aksiyonları korunur: hedef ayla nöbet takvimini açma, hedef ayı `has_no_duty=true` kaydetme ve yalnız bugünkü occurrence'ı okundu işaretleme.

**Kullanılan API'ler:**
- `GET|POST /api/announcements/admin/`, `GET|PATCH|DELETE /api/announcements/admin/{id}/`
- `GET /api/announcements/me/active/?include_read=true|false`
- `POST /api/announcements/{id}/read/`
- `GET|PUT /api/announcements/duty/?month=YYYY-MM`

**Sınır:** Mevcut `/pharmacist/inbox` hassas session akışını göstermeye devam eder; genel duyurular analytics inbox state'ine veya local okundu setine bağlanmaz.

## Belirsiz / Riskli Noktalar

1. **Sponsorluk hedefleme (2026-10-16):** İl/ilçe/eczane hedefleme, frekans matrisi ve simülasyon/aktivasyon wizard adımları kaldırıldı; atama yalnız kiosk bazlı `KioskSponsorship` (SponsorshipDefinitions + KioskSponsorship ekranları).
2. **Medya akışı:** Upload response canonical: `{object_key, media_url, checksum, url[alias]}`. `media_url ?? url` fallback çalışıyor.
3. **Kapasite doğrulama:** Atama kaydı sırasında kapasite aşımı 400 `capacity_exceeded` ile reddedilir (hiçbir şey kaydedilmez); panel `conflicts` listesini gösterir.
4. **Playlist generation job polling (ÇÖZÜLDÜ):** DoohControlCenter polling yalnız PENDING/RUNNING durumunda çalışır; terminal durumda (DONE/FAILED) durur. `onUnmounted` ile timer temizlenir.
5. **İçerik Yönetimi (2026-08-16):** Sol menü + sayfa başlığı "İçerik Yönetimi" (route `/admin/content-management`) KORUNDU ama artık yeni `IdleScreenContent` CRUD'unu açar (`ContentManagement.vue`): Başlık/Metin/Durum/Son Güncelleme listesi, ekle/düzenle/aktif-pasif/onaylı silme, karakter sayacı 0/100 & 0/300, "Tanı, tedavi veya kesin sağlık sonucu ifade eden içerikler kullanmayın." notu, küçük 1080×1920 kiosk önizlemesi. Ayrı "HouseAd Yönetimi" ekranı (`/admin/house-ads`, `HouseAdManagement.vue`) ve `dooh.js` house-ad metotları KALDIRILDI.
6. **Kaldırılan ekranlar:** CampaignWizard.vue, PlaylistEditor.vue, PricingMatrixConfigurator.vue ve `/admin/playlists`, `/admin/pricing` route'ları artık yok.
7. **Token refresh interceptor:** Axios interceptor'da retry logic düzgün çalışıyor mu, sonsuz döngü riski? (Doğrulanmalı)

---

**Satır sayısı: ~210**
