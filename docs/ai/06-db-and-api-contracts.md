# DB and API Contracts

## Envanterden cihaz silme

`DELETE /api/pharmacies/cihazlar/{id}/` süper yöneticiye açıktır. İşlem cihaz satırını kilitler, ilişkileri tekrar kontrol eder ve silmeyi denetim kaydına yazar. Başarıda 204, engel varsa 409 döner. Liste yanıtında `silme_engeli` boşsa silme açıktır. Kiosk bağlantısı, onaylanmış provizyonda seri eşleşmesi ve geçmiş sözleşme kullanımı silmeyi engeller.

`pharmacies.0021_cihaz_sozlesme_gecmisi` mevcut plan ilişkilerini işaretler. Sonraki eklemelerde `m2m_changed` işleminin `post_add` aşamasında bayrak kalıcı olarak ayarlanır. Geçişten önce kaldırılan ilişkiler bu taramaya dahil edilemez.

## Kiosk ve provizyon cihaz kimliği

`POST /api/pharmacies/kiosks/` için `fiziksel_cihaz_id` zorunludur. Mevcut kiosk `POST /api/pharmacies/cihazlar/{id}/eslestir/` ile bağlanır. Kiosk ve provizyon yanıtları aynı `fiziksel_cihaz` özetini içerir. Provizyonda `bildirilen_seri` seçilen kayıtla çelişirse onay geri alınır.

Panel iki onay akışında da cihaz kimliğini gönderir. Eski istemciler kimlik göndermediğinde geçerli seri numarasıyla envanter kaydı bulunur veya oluşturulur. İkisi de yoksa eski akış eşleşmesiz devam eder. Sonraki donanım bildirimi veya yönetici seçimi bu kaydı tamamlayabilir. Eşleşme ve taşıma işlemleri aktif sözleşmedeki eczane ile çelişemez.

## Sözleşmede cihaz seçimi

`GET /api/pharmacies/cihazlar/?sozlesme_secimi=1` her cihazın `sozlesmeler` alanında geçerli sözleşmelerin kimliklerini ve eczane adlarını döndürür. İptal edilmiş planlar ve silinmiş, iptal edilmiş veya süresi bitmiş sözleşmeler dışlanır. Ödeme planının tamamlanması tek başına cihazı serbest bırakmaz. Kayıt sırasında fiziksel cihaz satırı kilitlenir ve bağlantılar yeniden kontrol edilir.

## Cihaz teslim tutanağı (2026-12-28)

`belgeler.0003_teslim_tutanagi` her sözleşme için ayrı numaralandırılmış form, şablon, HTML, PDF ve DOCX kopyalarını saklar. Yönetici listesi `teslim_surumu` değerini döndürür.

- `GET /api/abonelik/sozlesmeler/{id}/teslim-formu/` formu, sürümü, kontrol listesini ve geçmişi verir. `?surum=1` ilk PDF’yi açar.
- Aynı adrese POST ile `version`, `eden`, `gorev`, `telefon`, `alan`, `tarih`, `kontroller`, `hasar`, `aciklama` gönderilir. `telefon` tam 10 rakam olmalıdır. İlk kayıt için sürüm 0’dır. Satır kilidi altında eski sürümle kayıt reddedilir.
- `islak-imza-yukle/` için `belge_turu=EK2` ve güncel `teslim_surumu` gönderilir. İmzalı tarama tekrar yüklenemez. Eczacı yalnız kendi sözleşmesinin teslim çıktısını okuyabilir.

## Belge Merkezi API’si (2026-12-28)

`belgeler.0001_initial` ve `belgeler.0002_oncekisozlesme` sonrasında süper yönetici aşağıdaki uçları kullanır.

| İstek | İşlev |
| --- | --- |
| `GET /api/belgeler/` | Belge listesi ve düzenleme verileri |
| `GET /api/belgeler/?fields=1` | Editör ipuçları için şirket ve varsa seçilen `contract` veya `campaign` değerlerini düz metin olarak döndürür. `sample=1` sözleşme seçilmediğinde örnek eczane verileri sağlar. |
| `POST /api/belgeler/` | `action` alanıyla içe aktarma, kontrol ve çıktı (`import`, `check`, `pdf`, `docx`, `diff`), sürüm işlemleri (`save`, `publish`, `apply`), kabul, kilitleme veya teslim (`accept`, `final`, `delivery`) |
| `GET /api/belgeler/{id}/` | İçerik ve geçmiş. `?rev=` sürüm kaydının kimliğini alır. Kilitli çıktı için `?format_name=pdf` veya `?format_name=docx` kullanılır. |
| `GET /api/belgeler/arsiv/{id}/` | Önceki kopyanın PDF’si. `download=zip` arşivi, `files` tarama listesini, `signed` ve `delivery` ilgili imzalı dosyayı getirir. |

Mevcut dosyada `id` ve `version` ile eşzamanlı değişiklikler denetlenir. Eczane şablonunu yayınlayan panel hedef göndermez. Sözleşmeler listesi `GET /api/belgeler/?updates=1` ile farklı içerikleri ve bekleyen revizyonları alır. `action=applyLatest` için `contract` ve listeden gelen `update` nesnesi gönderilir. Özel metinlerde `overwrite=true` gerekir. Korumalı revizyonu tamamlamak için `action=apply` ve `confirmRevision=true` kullanılır. Sponsorluk yayınında seçilen belgeler `targets` ve sürüm numaraları `expected` ile gönderilir.

### Sözleşme çıktısı

Yönetici `GET /api/abonelik/sozlesmeler/{id}/belge-olustur/`, eczacı kendi kaydı için `GET /api/abonelik/sozlesmelerim/{id}/belge-olustur/` kullanır. `belge_turu=EK1` ana metin ve Ek-1’i, `belge_turu=EK2` teslim tutanağını verir. İkisi de `dosya_tipi=docx` veya `dosya_tipi=pdf` destekler. Birleşik çıktı için `belge_turu=TUM&dosya_tipi=pdf` kullanılır. İmzalı taramalar ayrı tutulur. [Kullanım ve arşiv](../belge-merkezi.md).

## Ürün kutusu, manuel fatura ve vergi daireleri (2026-12-14)

Ücretli ürün kutusu şemasını kullanmış ortamlarda `campaigns.0039` önce eski kayıtları kontrol eder. Kayıt varsa şema değişikliğini durdurur. [Geçiş koşulları](08-dooh-advertising.md).

`abonelik.0031` ile yönetici `POST /api/abonelik/faturalar/` üzerinden sözleşmeye bağlı abonelik, cihaz veya birleşik fatura oluşturabilir. Aynı dönemde mükerrer kalem kontrol edilir. `POST /api/abonelik/faturalar/{id}/sil/` mantıksal silme uygular.

`lookups.0004` vergi dairelerini mevcut illere göre yükler. İller sonradan eklenirse `python manage.py seed_vergi_daireleri` komutu listeyi kod üzerinden günceller.

## Sözleşme arşivi (2026-12-13)

`abonelik.0030` ile salt okunur `silinme_tarihi` ve `silen` eklenir. Yönetici `DELETE /api/abonelik/sozlesmeler/{id}/` ile arşivler. Liste varsayılan olarak arşivi dışlar. `?silinen=1` yalnız silinenleri, `?silinen=tumu` bütün kayıtları döndürür. `POST /api/abonelik/sozlesmeler/{id}/geri-al/` geri yükler, çakışmada 409 döner. Fatura önizlemesi `planlanan_kesim`, `fatura_sayisi` ve `toplam_tutar` içerir.

## Orijinal fatura PDF’si (2026-12-13)

`abonelik.0029` ile `abonelik_fatura_pdfleri` tablosu eklenir. Fatura yanıtlarında `orijinal_pdf` alanı boşsa `null`, doluysa `{olusturulma_tarihi, boyut}` döner. Boyut bayt cinsindendir.

- SuperAdmin, `POST /api/abonelik/faturalar/{id}/orijinal-pdf/` isteğinde `multipart/form-data` ile tek `belge` (PDF, en fazla 10 MB) ve güncel `surum` gönderir. Başarıda güncellenmiş fatura döner. Eski sürüm 409, geçersiz belge 400 döndürür.
- SuperAdmin aynı adrese GET isteği gönderir. Eczacı yalnızca kendi eczanesi için `GET /api/abonelik/faturalarim/{id}/orijinal-pdf/` kullanır. Yanıt `application/pdf` ekidir. Başka eczaneye ait veya belgesiz faturada 404, depolama veya bütünlük hatasında 503 döner.

## Ödeme takvimi (2026-12-31)

`Sozlesme.ilk_fatura_tarihi` ve `ilk_fatura_odeme_tarihi` salt okunurdur. Sözleşme, eczane, talep kararı, PATCH ve önizleme isteklerindeki özel tarihler dikkate alınmaz. `abonelik.0035` ile gelen `ozel_fatura_takvimi` yalnız eski kayıtlar için saklanır. Kullanım ötelemesi (`oteleme_ay`) 0 veya 3–6 olabilir. Geçersiz yeni değerler için 400 döner. Eski kayıt değerini değiştirmeden düzenlemek mümkündür.

`ilk_fatura_tarihi` planın ilk kesimini gösterir ve demo sözleşmede boştur. Yönetici `POST /api/abonelik/sozlesmeler/fatura-onizleme/` ile henüz faturalanmamış ilk dönemi görür. Önceden fatura kesildiyse `fatura.kesim_tarihi` sözleşmenin ilk kesiminden farklı olabilir. Eczacı için `hesabim/` yanıtında `sonraki_fatura` vardır. Kullanım faturası sözleşme ve hizmet başlangıcına göre tekildir. Yeni aylık kesimlerde `kullanim_tam_ay=1`, `kullanim_ek_gun=0`, `kullanim_baz_gun=0` olur.

## Sözleşme ve eczane kartı (2026-12-31)

- `pharmacies.0027` ile `/api/pharmacies/` eczane kartına isteğe bağlı `eczaci_sms_telefon` eklendi. Ayrı cep numarası +90 biçiminde saklanır. Boşsa eczanenin cep telefonu kullanılır.
- Sözleşmede `eczane_unvani`, `eczane_adresi`, `eczaci_adi`, `eczaci_sms_telefon`, `odeme_iban` ve `odeme_banka` salt okunurdur. İstemcinin gönderdiği kopyalar yok sayılır. Depozito, cihaz ve ücretler sözleşmede kalır.
- `Sozlesme` sürüm tarihini, belge kopyalarını, belge özetini ve onay kanıtını saklar. `SozlesmeSMSDogrulama` kod özetini, süre ve deneme sınırlarını, bağlı kullanıcıyı, telefonu ve belgeyi tutar.
- `cihaz_planlari` içinde `ilk_taksit_tarihi`, `taksit_gunu` ve salt okunur `birim_satis_bedeli` yer alır. Yeni satışta `taksit_sayisi` 1–6 aralığındadır. Cihaz ötelemesi kullanım takviminden bağımsızdır. Yeni seçimlerde 1 ve 2 ay kabul edilmez.
- `cihaz_fiyatlari` her boyutta peşin, 2 ve 4 taksit toplamlarını ve tanımlanmışsa 3, 5, 6 taksit toplamlarını içerir. Tanımsız fiyatla satış 400 döndürür. Eski fiyatlar ve imzalı belgeler değişmez.
- Eczacı `POST /api/abonelik/sozlesmelerim/{id}/onay-kodu/`: `{belge_hash, onemli_hukumler_okundu:true}` → maskeli telefon + süreler. `onayla/`: aynı alanlar + `kod`; yalnız kendi eczanesi, etkin kayıt, güncel belge.
- `metin/` taslakta `belge_hash`, `sozlesme_surumu`, `metin_tarihi`, `sms_onay` içerir; onaylı metin ve Ek-2 ayrı döner.
- Yeni sözleşmede varsayılan imza yöntemi `DIJITAL` olup `ISLAK` seçilebilir. `islak-imza-yukle` üzerinden Ek-2 yüklemek ana sözleşmenin SMS onayını etkilemez. İmzalı veya onaylı sözleşmenin koşulları ve planları yerinde değiştirilemez. [Mantıksal silme ve geri alma](#sözleşme-arşivi-2026-12-13) belgeyi ve onay geçmişini korur.
- Sağlayıcı/proxy/PDF ayarları: [v2 uygulama notu](../abonelik-sozlesme-v2-2026-12-13.md).

## Fiziksel cihaz ve belge API'leri (2026-11-08)

- `pharmacies.0019`: `FizikselCihaz` (tekil seri, marka/model/ekran, garanti, donanım değeri, opsiyonel eczane ve tekil kiosk bağı). `abonelik.0025`: cihaz ödeme planında fiziksel cihaz M2M bağı.
- SuperAdmin `GET|POST /api/pharmacies/cihazlar/`, `GET|PATCH /{id}/`; `POST /{id}/eslestir/` gövdesi `{kiosk: id}`. Listede `eczane` stok ve o eczanenin cihazlarını, `eslesmemis` aktif eşleşmemiş cihazları filtreler.
- Provizyon `approve` gövdesine `fiziksel_cihaz_id` eklendi. Panelde zorunlu seçimdir; eski API istemcileri için opsiyoneldir. Eczane ve tekillik doğrulamasıyla kiosk/seri eşleştirmesi atomiktir.
- Her plan için `cihaz_planlari[].cihazlar` kayıtlı fiziksel cihaz kimliklerini içermelidir. Kısmi güncellemede mevcut bağlantılar korunabilir. Sunucu model, adet ve donanım değerini envanterden belirler. Diğer eczaneye ait/pasif cihaz ve aynı istekte tekrar seçim reddedilir.
- Admin `/api/abonelik/sozlesmeler/{id}/metin/?belge_turu=EK1|EK2`, eczacı `/api/abonelik/sozlesmelerim/{id}/metin/`: yeni sürümde tam doldurulan HTML + `belge_seti`, `belge_turu`, `eksik_alanlar`.
- Belge indirme seçenekleri yukarıdaki Sözleşme çıktısı bölümünde yer alır. Eski kayıtlar kendiliğinden yeni şablona geçmez.
- Bölge/tarife kaydında `kod` artık istemci için zorunlu değildir; sunucu dahili değer üretir. Bölge başlangıcı gönderilmezse bugün kullanılır.

## İş takibi dosya contract'ı (2026-11-07)

- `gorev_dosyalar`: id, gorev_id FK CASCADE, ad (255), object_key (512, unique), content_type (100), boyut ve BaseModel audit alanları; migration `gorevler/0004_gorevdosya`.
- Görev list/detail/create/update yanıtlarına salt okunur `dosyalar: [{id, ad, content_type, boyut, olusturulma_tarihi}]` eklenir. Eski JSON yazma contract'ı korunur.
- `POST /api/is-takip/gorevler/{id}/dosyalar/`: multipart `dosya`; 201 dosya metadata. PDF, DOC/DOCX, XLS/XLSX; 25 MB. Geçersiz dosya 400, storage hatası 503. Her istek bir dosya yükler.
- `GET /api/is-takip/gorevler/{id}/dosyalar/{dosya_id}/`: özgün byte stream; `?indir=1` attachment; PDF varsayılan inline. Kalıcı endpoint, imzalı süreli URL yok. Tüm işlemler SuperAdmin ve dosya/görev eşleşmesi kontrolü yapar. Özel dosyalar public medya proxy allow-list'ine eklenmez.
- Aynı GET `?onizleme=metin`: yalnız DOCX, `{paragraflar: [string]}`; en fazla 2000 paragraf, biçim/görsel içermez. Desteklenmeyen/bozuk önizleme 400; eksik nesne 404. Stream `Cache-Control: private, no-store` ve `nosniff` kullanır.

**Amaç:** Backend DB şeması, API endpoint'leri ve frontend/kiosk'un beklediği request/response yapılarını dokümante etmek.

---

## When To Read This File

- API contract değişikliklerinde
- DB migration eklerken
- Frontend/backend uyumsuzluklarında
- Yeni endpoint eklerken
- Request/response formatı sorunlarında

---

## Ana Tablolar / Entity'ler (Backend PostgreSQL)

### Core Tables

**users_eisauser**
- id, username, password, email, first_name, last_name
- rol (superadmin/pharmacist)
- eczane_id FK (nullable, pharmacist için gerekli)
- is_active, is_staff, is_superuser

**eczaneler**
- id, ad, il_id FK, ilce_id FK, adres, sahip_adi, telefon, eczane_kodu, aktif
- olusturulma_tarihi, olusturan, guncellenme_tarihi, guncelleyen, surum

**kiosklar**
- id, eczane_id FK, ad, mac_adresi (unique), device_id (unique, nullable), uygulama_anahtari (unique), aktif, is_online, son_goruldu, last_playlist_version, kiosk_build_number
- Cihaz zamanlayıcıları: interaction_timeout_seconds (default 20), idle_content_min_seconds (10), idle_content_max_seconds (12), idle_content_refresh_seconds (300), idle_audio_delay_seconds (1200), idle_audio_repeat_seconds (300)
- Ses zaman kuralı: `idle_audio_schedule_mode` (`ALL_DAY` default veya `BUSINESS_HOURS`, İstanbul 08:00–19:00) ve `idle_audio_play_on_duty` (default false). Sync, seçili eczanenin ileri 370 gün içindeki `idle_audio_duty_dates` listesini edge'e verir.
- Lokal edge `GET /api/oturum/last-qr` cevabı `{ last_qr_created_at }` döner; UI idle ses ilk beklemesini son QR'lı `oturum_outbox` kaydının `olusturulma_tarihi` alanından hesaplar.
- Idle ses: idle_audio_enabled (default false), idle_audio_countdown_visible (default false), idle_audio_media_url, idle_audio_object_key, idle_audio_checksum, idle_audio_original_name, idle_audio_content_type
- **kiosk_audio_assets:** merkezi, tekrar kullanılabilir ses kütüphanesi (object_key unique, checksum, özgün ad, MIME, aktif). Dosyalar storage'da `kiosk-audio/` altında tutulur.
- **kiosk_idle_audios:** kiosk_id + audio_asset_id FK, dağıtım snapshot alanları ve sira; unique(kiosk, sira). 0012 tek-dosya alanları geriye uyumluluk için korunur.
- **eczaneler** ek alanlar *(2026-12-31)*: ses_kapali (default false), ses_kapatma_nedeni.
- **eczane_sesleri** *(2026-12-31, `pharmacies.0023` + `0025`)*: eczane_id FK, ad, object_key (unique), checksum, original_name, content_type, mod (`SAATLI`/`DONGU`/`IKISI`), araliklar JSON (`[{baslangic 0–23, bitis 1–24, adet 1–2×(bitis−baslangic)}]`), gunler JSON, aktif, engellendi, engel_nedeni. Eczane başına en fazla 5 (uygulama katmanında).
- olusturulma_tarihi, guncellenme_tarihi
- **device_id:** Kalici cihaz UUID, bootstrap sirasinda kilit (MAC spoofing onlenir)

**kiosk_provisioning_requests** *(2026-07-14, updated 2026-07-20)*
- id (UUID), mac_adresi, device_id, hostname, device_metadata (JSON — token/secret içermez)
- status (PENDING/APPROVED/REJECTED), last_seen_at, request_count
- approved_at, approved_by FK (nullable), rejected_at, rejected_by FK (nullable), rejection_reason
- kiosk FK (nullable, SET_NULL — OneToOne), olusturulma_tarihi, guncellenme_tarihi, surum
- **Güvenlik:** Raw fleet_key veya provision_secret bu tabloda saklanmaz. device_id bootstrap HMAC'e dahil edilir.

### Destek (Görüş ve Destek) *(new 2026-08-15)*

**destek_parametreler**
- id, grup (TALEP_TURU|ALAN|ALT_KONU|DURUM), kod (unique), ad, ust_parametre_id FK self (nullable, PROTECT), sira, aktif
- BaseModel alanları (olusturulma_tarihi, guncellenme_tarihi, surum, vb.)
- Başlangıç seed: TALEP_TURU (ONERI, SIKAYET), ALAN (KIOSK, PORTAL), DURUM (YENI, INCELENIYOR, YANITLANDI, KAPATILDI) + 10 ALT_KONU

**destek_talep_sayac**
- yil (PK, SmallInt), son_sayi (PositiveInt) — `select_for_update` ile concurrency-safe talep no üretimi

**destek_talepler**
- id, talep_no (unique, `EISA-YYYY-NNNNNN`), eczane_id FK (PROTECT), olusturan_kullanici_id FK (PROTECT)
- talep_turu_id FK destek_parametreler (PROTECT), alan_id FK (PROTECT), alt_konu_id FK (PROTECT), durum_id FK (PROTECT)
- kiosk_id FK kiosklar (PROTECT, nullable), aciklama (max 1000), son_hareket_tarihi
- BaseModel alanları

**destek_yorumlar**
- id, talep_id FK destek_talepler (CASCADE), yorum_metni (max 1000)
- BaseModel alanları (olusturan = yorum yazarı)

### İş Takibi (Admin-only) *(new 2026-09-13)*

**gorevler**
- id, baslik (max 200), icerik (`text`, uygulama karakter sınırı yok), durum (`YENI|INCELENIYOR|YAPILDI|YAPILMADI|IPTAL`), atanan_kullanici_id FK users_eisauser (nullable, PROTECT, yalnız superadmin)
- BaseModel alanları
- `db_table`: `gorevler`

### Abonelik ve Ödeme *(new 2026-10-01)*

**abonelik_sozlesmeler**
- id, eczane_id FK eczaneler (PROTECT), tur (`DEMO|STANDART`), sozlesme_tipi_ay (12|24|36, nullable — standart), demo_gun (1..30, nullable — demo)
- baslangic_tarihi (date), oteleme_ay (PositiveSmall), ek_ay_toplam/ek_gun_toplam (uzatma birikimi), onceki_sozlesme_id FK self (SET_NULL, tarihçe)
- aylik_kullanim_bedeli (Decimal 12,2, def 3900.00), durum (`AKTIF|IPTAL` — girişte AKTIF, iptalde IPTAL; "tamamlandı" ayrı durum değil, bitiş tarihinden türetilir), notlar
- BaseModel alanları. Türetilen (property): toplam_ay, toplam_gun, kullanim_bedeli_baslangic, bitis_tarihi (demo=gün/standart=ay), kalan_gun, suresi_doldu, etkin_durum (`AKTIF|SURESI_DOLDU|IPTAL`)

**abonelik_sozlesme_uzatmalari** (tarihçe)
- id, sozlesme_id FK abonelik_sozlesmeler (CASCADE), ek_ay (nullable), ek_gun (nullable), neden, BaseModel alanları
- Standart=ay, demo=gün; demo toplamı (demo_gun + ek_gun_toplam) 30 günü aşamaz

**abonelik_sozlesme_talepleri**
- id, eczane_id FK (PROTECT), talep_tipi (`YENI|UZATMA|IPTAL`), durum (`BEKLIYOR|ONAYLANDI|REDDEDILDI`)
- hedef_sozlesme_id FK (SET_NULL), istenen_tur, istenen_tip_ay, istenen_demo_gun, ek_ay, ek_gun, aciklama
- red_nedeni, karar_veren_id FK, karar_tarihi, olusan_sozlesme_id FK, BaseModel alanları

**abonelik_cihaz_odeme_planlari**
- id, sozlesme_id OneToOne abonelik_sozlesmeler (CASCADE), pesin_fiyat (Decimal 12,2), vade_farki_orani (Decimal 6,2, %)
- taksit_sayisi (1|4|8|12), baslangic_tarihi (date), durum (`AKTIF|TAMAMLANDI|IPTAL`)
- **Kural:** taksit_sayisi != 1 iken vade_farki_orani > 0 zorunlu (serializer)
- BaseModel alanları. Türetilen: toplam_tutar = pesin*(1+vade/100), taksit_tutari = toplam/taksit_sayisi

**abonelik_faturalar**
- id, eczane_id FK (PROTECT), sozlesme_id FK (SET_NULL, nullable), cihaz_plani_id FK (SET_NULL, nullable)
- tip (`KULLANIM_BEDELI|CIHAZ_TAKSIT`), donem (CharField `YYYY-MM`), taksit_no (nullable), tutar (Decimal 12,2), vade_tarihi (date)
- durum (`BEKLIYOR|ODENDI|GECIKTI|IPTAL`), odenme_tarihi (nullable), aciklama
- Partial unique: (eczane,tip,donem,taksit_no) taksit_no NOT NULL iken; (eczane,tip,donem) taksit_no NULL iken — idempotent üretim
- BaseModel alanları

**abonelik_odemeler**
- id, fatura_id FK abonelik_faturalar (CASCADE), tutar (Decimal 12,2), yontem (`KREDI_KARTI|OTOMATIK_CEKIM|MANUEL`), odeme_tarihi
- BaseModel alanları. Mock tahsilat; gerçek gateway çağrısı yok

**Erişim/Kullanım**
- Yalnız Süper Adminler erişir; eczacı ve diğer rol kullanıcıları yok
- Düzenleme popup'ı ve liste görünümü admin panel standart `eisa-field` / `eisa-panel` kalıbını kullanır

### Destek API Sözleşmesi *(2026-08-15)*

**GET `/api/destek/parametreler/`** — Auth: JWT (any)
- Response: `[{id, grup, kod, ad, ust_parametre_id, sira}]`

**GET `/api/destek/talepler/`** — Auth: JWT (any); sayfalı
- Admin: tüm talepler
- Eczacı: yalnız kendi eczanesinin talepleri
- Query params: `eczane_id, talep_turu_kod, alan_kod, alt_konu_kod, durum_kod, durum_kategori (acik|kapali), baslangic_tarihi, bitis_tarihi, talep_no, page, page_size`
- Response: `{count, next, previous, results: [{id, talep_no, eczane_adi, olusturan_adi, talep_turu_ad, talep_turu_kod, alan_ad, alan_kod, alt_konu_ad, alt_konu_kod, durum_ad, durum_kod, kiosk_ad, olusturulma_tarihi, son_hareket_tarihi}]}`

**POST `/api/destek/talepler/`** — Auth: JWT (IsEczaci only)
- Request: `{talep_turu_id, alan_id, alt_konu_id, kiosk_id?, aciklama}`
- Validasyon: grup kontrolü, aktiflik, alan↔alt_konu eşleşmesi, Portal→kiosk boş, kiosk eczane sahipliği, KIOSK_CIHAZ tek kiosk otomatik atama
- Response 201: DestekTalebiDetailSerializer

**GET `/api/destek/talepler/{id}/`** — Auth: JWT (any)
- Response: list alanları + `{eczane_id, kiosk_id, aciklama, yorumlar: [{id, yorum_metni, olusturulma_tarihi, yazar_adi, yazar_rol}]}`

**POST `/api/destek/talepler/{id}/yorum-ekle/`** — Auth: JWT (any)
- Request: `{yorum_metni}` (max 1000 karakter)
- 400: KAPATILDI ticket
- Admin yorum → durum YANITLANDI; Eczacı YANITLANDI'da cevap → INCELENIYOR
- Response 201: `{id, yorum_metni, olusturulma_tarihi, yazar_adi, yazar_rol}`

**PATCH `/api/destek/talepler/{id}/durum-degistir/`** — Auth: JWT (IsSuperAdmin)
- Request: `{durum_kod}` — YENI|INCELENIYOR|YANITLANDI|KAPATILDI
- Response 200: DestekTalebiListSerializer

**GET `/api/destek/talepler/yeni-sayisi/`** — Auth: JWT (IsSuperAdmin)
- Response: `{sayi: <int>}`

### İş Takibi API Sözleşmesi *(2026-09-13)*

**GET `/api/is-takip/gorevler/`** — Auth: JWT (IsSuperAdmin)
- Query params: `durum`, `atanan_kullanici_id`, `q`
- Response: `[{id, baslik, icerik, durum, durum_ad, atanan_kullanici_id, atanan_kullanici_adi, atanan_kullanici_username, olusturan_adi, olusturulma_tarihi, guncellenme_tarihi}]`

**POST `/api/is-takip/gorevler/`** — Auth: JWT (IsSuperAdmin)
- Request: `{baslik, icerik, durum?, atanan_kullanici_id?}`
- Validasyon: başlık max 200; içerik zorunlu ve uygulama karakter sınırı yok; atanan kullanıcı aktif süper admin olmalı; varsayılan durum `YENI`
- Response 201: aynı serializer alanları

**PATCH `/api/is-takip/gorevler/{id}/`** — Auth: JWT (IsSuperAdmin)
- Request: aynı alanların güncellenebilir kısmı
- Response 200: aynı serializer alanları

**DELETE `/api/is-takip/gorevler/{id}/`** — Auth: JWT (IsSuperAdmin)
- İş kaydını kalıcı olarak siler
- Response 204: gövdesiz yanıt

### Abonelik API Sözleşmesi *(2026-10-01, güncellendi 2026-10-12)*

**Fiyat tanımları (2026-11-03):** `GET/POST /api/abonelik/fiyatlar/`, `GET /api/abonelik/fiyatlar/aktif/` yanıt/gövdesinde `abonelik_kdv_orani`, `cihaz_kdv_orani` bulunur (%0/1/10/20, varsayılan 0). Aktif uç bugün geçerli tanımı veya null döner; ileri tarihli tanım erken uygulanmaz. Migration `abonelik.0019`.
- Yeni standart sözleşmede eksik `aylik_kullanim_bedeli/kdv_orani/iptal_ceza_orani`, başlangıç tarihinde geçerli fiyat tanımından kopyalanır; gönderilmiş tutar/KDV=0 dahil elle belirlenen değerler korunur. Mevcut sözleşme güncellemesinde varsayılanlar tekrar uygulanmaz. Yeni cihaz planında eksik `cihaz_kdv_orani` plan başlangıç tarihinde geçerli tanımdan alınır.

**GET/POST `/api/abonelik/sozlesmeler/`** — Auth: JWT (IsSuperAdmin); query: `eczane`, `durum`
- POST Request: `{eczane, tur [DEMO|STANDART], sozlesme_tipi_ay [12|24|36, standart], demo_gun [1..30, demo], baslangic_tarihi, oteleme_ay, aylik_kullanim_bedeli, kdv_orani [0|1|10|20], tevkifat_orani, durum, notlar}`
- Response: `{id, eczane, eczane_ad, tur, tur_display, sozlesme_tipi_ay, tip_display, demo_gun, baslangic_tarihi, oteleme_ay, aylik_kullanim_bedeli, kdv_orani, kdv_dahil_aylik, ek_ay_toplam, ek_gun_toplam, onceki_sozlesme, durum, durum_display, notlar, toplam_ay, toplam_gun, kalan_gun, suresi_doldu, etkin_durum, kullanim_bedeli_baslangic, bitis_tarihi, cihaz_planlari [...]}`
- `cihaz_planlari`: `[{id, tip, adet, pesin_fiyat, taksit_sayisi, oteleme_ay, kdv_dahil_toplam, kdv_dahil_taksit, ...}]` — eski `cihaz_plani` tekil alanı yoktur.
- Validasyon: DEMO→demo_gun 1..30 & tip null; STANDART→tip 12/24/36 & demo_gun null. durum yalnız AKTIF/IPTAL.

**PATCH `/api/abonelik/sozlesmeler/{id}/`** — Auth: JWT (IsSuperAdmin) — kısmi güncelleme

**POST `/api/abonelik/sozlesmeler/{id}/islak-imza-yukle/`** — Auth: JWT (IsSuperAdmin) — ıslak imzalı belge yükleme
- Form-data: `belge` (dosya). RustFS'e yükler, `islak_imza_url` ve `imza_tipi=ISLAK` set edilir.
- **Otomatik onay:** `eczaci_onay_tarihi = now()` set edilir — ıslak imzalı sözleşmeler yükleme anında onaylanmış sayılır, ayrıca onay bekleme durumu olmaz.
- Response: `{object_key, imza_tipi}`

**POST `/api/abonelik/sozlesmeler/{id}/uzat/`** — Auth: JWT (IsSuperAdmin) — sözleşme uzatma (tarihçe)
- Request: `{ek_ay? (standart), ek_gun? (demo), neden?}` · 400: hatalı birim / demo 30g aşımı / **iptal edilmiş sözleşme** · Response: güncel Sozlesme
- Süresi dolmuş (AKTIF) sözleşme uzatılabilir; bitiş ileri taşınır (durum zaten AKTIF).

**GET `/api/abonelik/sozlesmeler/{id}/gecmis/`** — Auth: JWT (IsSuperAdmin)
- Response: `{uzatmalar: [{id, ek_ay, ek_gun, neden, olusturan_adi, olusturulma_tarihi}], sozlesmeler: [Sozlesme...]}`

**PUT `/api/abonelik/sozlesmeler/{id}/cihaz-planlari/`** — Auth: JWT (IsSuperAdmin) — cihaz planları toplu güncelleme (replace-all)
- Request: `[{id?, tip, adet, pesin_fiyat, vade_farki_orani, taksit_sayisi, oteleme_ay, cihaz_kdv_orani, ...}]`
- Response: `[{id, sozlesme, tip, adet, pesin_fiyat, ..., kdv_dahil_toplam, kdv_dahil_taksit}]`

**GET `/api/abonelik/faturalar/`** — Auth: JWT (IsSuperAdmin); query: `eczane`, `durum`, `tarih_baslangic`, `tarih_bitis`, `unpaid_only`
- Varsayılan UI aralığı: son 3 ay (frontend `lastThreeMonthsStart()` ile `thisMonthEnd()`).
- Response: `[{id, eczane, eczane_ad, sozlesme, cihaz_plani, tip, tip_display, donem, taksit_no, tutar, vade_tarihi, durum, durum_display, odenme_tarihi, aciklama, kalemler [...]}]`

**POST `/api/abonelik/faturalar/{id}/ode/`** — Auth: JWT (IsSuperAdmin) — manuel tahsilat
- Request: `{yontem?}` (def KREDI_KARTI) · 400: zaten ödenmiş/iptal · Response 201: Odeme

**Fatura düzeltme API'si (2026-11-03)** — Auth: JWT (IsSuperAdmin)
- Fatura yanıtına `surum`, `iptal_nedeni`, `iptal_tarihi`, `aktif_tahsilat_var`, `islemler[]` eklendi. İşlem: `{id,islem,islem_display,neden,yapan,olusturulma_tarihi,onceki,sonraki}`. Snapshot'lar tutar/durum/kalem/ödeme bilgilerini korur.
- `POST .../{id}/iptal/`: `{neden, surum}`. Ödenmiş/ödenmemiş fatura IPTAL olur; tahsilat saklanır, banka iadesi yapılmaz. Tekrar iptal 400. İptal edilen fatura borçtan düşer; fiziksel silme desteklenmez.
- `GET .../{id}/yeniden-olustur-onizleme/`: `{surum,eski_tutar,yeni_tutar,tahsilat,vade_tarihi,kalemler,engel,onceki,onizleme_anahtari}`. Salt okunur; mevcut kalemler güncel sözleşme/plan bedelleriyle hesaplanır, yeni cihaz kalemi eklenmez.
- `POST .../{id}/yeniden-olustur/`: `{neden,surum,onizleme_anahtari}`. Aynı fatura kimliği/dönem/vade ve taksit sırası korunur. İptal edilmiş fatura da yeniden oluşturulabilir. Geçerli tahsilat varsa yeni tutarla eşit olmalı; farklıysa önce tahsilatı geri almak gerekir. Sıfır tutar/silinmiş kaynak/eskimiş önizleme 400.
- `POST .../{id}/odemeyi-geri-al/`: `{neden,surum}`. Geçerli tahsilatlar silinmeden `geri_alinma_tarihi/geri_alma_nedeni` ile işaretlenir. İptal fatura IPTAL kalır; diğerleri vade+7 gün kuralına göre BEKLIYOR/GECIKTI olur. Geçerli ödeme yoksa 400. Gerçek banka iadesi gerçekleştirmez.
- Tüm POST işlemleri güncel sürüm ve boş olmayan en fazla 500 karakterlik neden ister; hata 400, başarı güncel Fatura (200). Fatura kilidi ödeme ve düzeltme yarışlarını önler. Eczacı bu yönetim uçlarına erişemez (403).
- Odeme yanıtına `geri_alinma_tarihi`, `geri_alma_nedeni` eklendi. Migration `abonelik.0018`, geçmiş tablosu `abonelik_fatura_islemleri`.

**GET `/api/abonelik/hesabim/`** — Auth: JWT (IsEczaci)
- Response: `{demo, panel_kisitli, kisit_nedeni [SOZLESME_YOK|SOZLESME_ONAYSIZ|ODEME_GECIKTI|""], sozlesme|null, acik_fatura_sayisi, toplam_borc, erisim_kapali, grace_gun, onay_gerekli, ceza_tutari}`
- `onay_gerekli=true`: dijital imzalı ve `eczaci_onay_tarihi` null (ıslak imzalı sözleşmelerde daima false).
- Sözleşme yanıtı da salt okunur `onay_gerekli` içerir; kural `Sozlesme.onay_gerekli` özelliğinden türetilir. `ISLAK` için onay tarihi/belge alanı boş olsa bile false'tur. `POST sozlesmelerim/{id}/onayla/` ıslak imzada değişiklik yapmadan 200 döner; dijital onay tarihi/IP/metin üretmez. Admin `GET talepler/onay-bekleyen/` yalnız aktif, onaysız `DIJITAL` sözleşmeleri sayar (2026-11-03).
- `sozlesme.kdv_dahil_aylik`, `sozlesme.kdv_orani`, `sozlesme.cihaz_planlari[*].kdv_dahil_taksit` alanları eczacı UI'ında gösterilir.

**Eczacı ek endpoint'leri:** `GET faturalarim/`, `POST faturalarim/{id}/ode/`, `GET odemelerim/`, `GET hareketlerim/`, `GET/POST taleplerim/`.

**Admin talep/ödeme:** `GET talepler/` (+`{id}/karar/` `{onayla,red_nedeni}`, `bekleyen-sayisi/`), `GET odemeler/`.

**GET `/api/abonelik/faturalarim/`** — Auth: JWT (IsEczaci); query: `durum` — yalnız kendi eczanesinin faturaları

**POST `/api/abonelik/faturalarim/{id}/ode/`** — Auth: JWT (IsEczaci) — kendi faturasını öder (mock)
- Request: `{yontem?}` (def KREDI_KARTI) · 404: başka eczane faturası · Response 201: Odeme

**Erişim kilidi:** ödenmemiş fatura vade + 7 gün geçerse `POST /api/auth/token/` ve `.../refresh/` eczacı için 403 `{detail}` döner (kiosk etkilenmez).

**EFT banka bilgisi:** Eczacı ödeme modalında EFT seçildiğinde `GET /api/sirket/profil/` çağrılır; `banka_hesaplari[]` içinden `varsayilan=true && aktif=true` olan hesap gösterilir.

### Announcements and Duty *(2026-08-18)*

**announcements**
- id; kind (`GENERAL|SYSTEM`); system_key (nullable, unique, sistem kayıtlarında sabit)
- title, message, action_label, severity (`INFO|WARNING|ACTION_REQUIRED`), active
- recurrence (`ONCE|DAILY|WEEKLY|MONTHLY`), start_date, end_date, weekdays JSON
- monthly_mode (`SPECIFIC_DAY|DAY_RANGE|FIRST_N_DAYS|LAST_N_DAYS|LAST_WEEK`), monthly_day_start/end/count
- target_scope (`ALL|PROVINCE|DISTRICT|PHARMACY`), target_province_id, target_district_id, target_pharmacy_id
- BaseModel audit/version alanları

**announcement_reads**
- announcement_id FK, user_id FK, occurrence_date, read_at
- unique `(announcement_id, user_id, occurrence_date)`

**pharmacy_duty_months**
- pharmacy_id FK, month (daima ayın ilk günü), has_no_duty, updated_by_id, updated_at ve BaseModel audit alanları
- unique `(pharmacy_id, month)`

**pharmacy_duty_days**
- duty_month_id FK, date
- unique `(duty_month_id, date)`; API tüm tarihlerin seçili ay içinde olmasını doğrular
- BaseModel audit alanları; geçmiş tarih ekleme/silme/değiştirme API'de reddedilir

`announcements.0001_initial` migration'ı iki sistem kaydını `system_key` ile idempotent oluşturur: `DUTY_NEXT_MONTH_MISSING`, `DUTY_CURRENT_MONTH_MISSING`.

### Lookups

**iller**: id, ad
**ilceler**: id, il_id FK, ad
**cinsiyetler**: id, ad (Kadın, Erkek, Diğer)
**yas_araliklari**: id, etiket (0-17, 18-24, 25-34, 35-49, 50+)

### Products (Kategori/Soru)

**kategoriler**
- id, ad, slug (unique), ikon, aktif
- hedef_cinsiyet_id FK (nullable)
- hedef_yas_araliklari M2M (kategori_yas_araliklari junction table)
- bagli_kategori_id FK self (nullable)

**sorular**
- id, kategori_id FK, metin, sira
- hedef_cinsiyet_id FK (nullable)
- hedef_yas_araliklari M2M (soru_yas_araliklari junction table)
- hedef_etken_maddeler M2M (soru_etken_madde junction table)

**cevaplar**
- id, soru_id FK, metin, sira

**etken_maddeler**
- id, ad, slug (unique), aktif

**cevap_etken_madde**
- cevap_id FK, etken_madde_id FK, aktif

**danisma_kategorileri**
- id, ad, slug (unique), ikon, aktif, ust_kategori_id FK self (nullable)

### Campaigns (DOOH v2)

**dooh_campaigns** *(2026-10-16 cihaz bazlı yeniden tasarım — migration 0034)*
- id (UUID), advertiser_name (serbest metin, blank), name
- start_date, end_date, status (ACTIVE/PAUSED/COMPLETED)
- türetilen: effective_state (ACTIVE & başlamamış → SCHEDULED)
- index: (status, start_date, end_date)
- *(2026-12-15, migration 0039)* hedef M2M: `hedef_eczaneler`, `hedef_iller`, `hedef_ilceler`, `hedef_bolgeler`; varsayılan plan: `plan_baslangic_dakika` (0), `plan_bitis_dakika` (1440), `plan_adet` (null; hedef varsa zorunlu), `plan_gunleri` (JSON ISO 1-7, null=her gün)
- **Kaldırıldı:** advertiser_id, target_scope, follows_id, priority, target_pharmacies M2M, is_guaranteed, impression_goal, frequency_cap_per_hour, follow constraint'leri

**dooh_kiosk_sponsorships** *(2026-10-16 yeni — migration 0034)*
- id (UUID), kiosk_id FK, campaign_id FK
- window_start_minute (0..1439), window_end_minute (1..1440, exclusive, > start), count (>=1; pencere içinde günlük toplam gösterim)
- active_weekdays (JSON, ISO 1-7, null/[]=her gün), start_date/end_date (DateField nullable), is_active (bool)
- unique(kiosk, campaign); CheckConstraint'ler: window_start_range, window_end_range, window_end_gt_start, count_min_1
- *(2026-12-15)* `otomatik` (bool; hedeflemeyle oluşturuldu), `plan_ozel` (bool; kiosk ekranında elle değiştirildi, plan güncellemesi uygulanmaz)

**dooh_otomatik_atama_sorunlari** *(2026-12-15 — migration 0039)*
- id, campaign_id FK (CASCADE), kiosk_id FK (CASCADE), detay (JSON; kapasite çakışmaları), son_deneme (auto_now); unique(campaign, kiosk)
- Hedefteki ama döngü kapasitesi dolu kiosk; atama başarılı olunca veya kiosk hedeften çıkınca silinir
- **CampaignTarget/ScheduleRule/DeliveryRule/PlanningRun/CampaignTotalAllocation/KioskDayQuota/KioskDesiredBundle tabloları migration 0033 (veri) + 0034 (şema) ile kaldırıldı**

**dooh_creatives** *(object_key, active_media_url)*
- id (UUID), campaign_id FK, media_url (kalıcı URL), active_media_url (blank, işlem ekranı alt alan ~1080x768), active_object_key (nullable)
- duration_seconds (1..60 DB constraint; grid uyumu {15,30,45,60} `is_grid_compliant`), name, checksum ('sha256:<hex>'), object_key (nullable)

**pharmacy_campaigns** *(2026-07-31, 2026-08-01 — kiosk DOOH'dan bağımsız)*
- id (UUID), name, media_url, object_key (nullable), start_at, end_at, duration_seconds (default 15; izin verilen: 15, 30, 60), is_active (bool)
- M2M: pharmacy_campaigns_target_pharmacies (campaign_id, eczane_id)
- M2M: pharmacy_campaigns_target_iller (campaign_id, il_id)
- M2M: pharmacy_campaigns_target_ilceler (campaign_id, ilce_id)
- M2M: target_bolgeler (campaign_id, bolge_id) *(2026-12-15, migration 0039)*
- Migration 0022: tablo ve M2M olusturuldu; Migration 0024: target_iller + target_ilceler eklendi
- Feed eşleşme: target_pharmacies OR target_iller OR target_ilceler OR target_bolgeler (OR mantığı; bölge = aktif ve geçerli bölgenin il/ilçe kapsamı); hiç hedefi olmayan → feed'e girmez

**dooh_playlists**
- id (UUID), kiosk_id FK, target_date, target_hour (0-23, Istanbul yereli), loop_duration_seconds (default 60), version
- unique(kiosk, target_date, target_hour); item'lar ayri dooh_playlist_items satirlarinda

**dooh_playlist_items**
- id (UUID), playlist_id FK, creative_id FK (creative-only; `clean()` creative zorunlu), playback_order, estimated_start_offset_seconds (SAAT-mutlak 0..3599)
- API contract'ta creative -> asset_id + asset_type ("creative") + media_url + **active_media_url** + duration_seconds olarak duzlestirilir
- Playlist creative-only: yerleşim olmayan saat 0 item (bos playlist gecerli) -> kiosk idle ekranini gosterir

**dooh_idle_screen_contents** *(2026-08-16)*
- id (BigAutoField), baslik (CharField<=250; serializer <=100), baslik_en (blank), metin (CharField<=1000; serializer <=300), metin_en (blank), aktif (bool default True), kategori_id FK nullable, olusturulma_tarihi, guncellenme_tarihi
- "Icerik Yonetimi" idle (bekleme) ekrani baslık/metin icerigi; medya/HTML YOK. Eski `dooh_house_ads` tablosu migration 0027 ile dusuruldu.

**dooh_play_logs**
- id (UUID), kiosk_id FK, creative_id FK (nullable, SET_NULL) [house_ad_id FK KALDIRILDI — migration 0027]
- played_at (indexed), duration_played (saniye), play_event_id (nullable UUID, idempotency), status (STARTED/COMPLETED/FAILED/INTERRUPTED), occurred_at/received_at

**dooh_generation_jobs**
- id (UUID), target_date (indexed), kiosk_id FK (nullable; NULL=tüm aktif kiosk), status (PENDING/RUNNING/DONE/FAILED/RETRY), triggered_by (manual/nightly/campaign_change)
- DB-backed queue: payload JSON, available_at, attempt_count/max_attempts, worker_id, lock_expires_at, dedupe_key ('kd:{kiosk_id}:{date}')
- **Kaldırıldı:** dooh_pricing_matrix, dooh_playlist_templates, dooh_hour_plans, dooh_day_plans, dooh_schedule_rules, dooh_delivery_rules, dooh_planning_runs, dooh_campaign_total_allocations, dooh_kiosk_day_quotas, dooh_campaign_targets

### Analytics

**oturum_loglari** *(updated 2026-08-11)*
- id, idempotency_anahtari (UUID, unique), kiosk_id FK
- yas_araligi_id FK, cinsiyet_id FK
- kategori_id FK (nullable), danisma_kategorisi_id FK (nullable)
- oturum_tipi (SIKAYET/OZEL_DANISMANLIK, indexed)
- hassas_akis (bool), qr_kodu (unique, indexed)
- cevaplar (JSON, backup), onerilen_etken_maddeler (JSON, backup), tamamlandi (bool)
- olusturulma_tarihi
- danisma_tamamlandi (bool, default=false)
- danisma_tamamlanma_tarihi (datetime, nullable)
- danisma_notu (text, blank)
- danisma_tamamlayan_eczaci_id FK (users_eisauser, nullable)
- **barkod_logo_id FK (barkod_logolar, PROTECT, nullable)** — fişte basılan logo; null = e-ISA fallback *(2026-08-11)*. PROTECT: geçmiş ölçüm kaybolmaz; logo fiziksel silinemez.

### Barkod Logo *(new 2026-08-11)*

**barkod_logolar**
- id (UUID PK), ad (max 255)
- media_url (kalıcı public URL), object_key (RustFS key), checksum (sha256:\<hex>)
- baslangic_zamani, bitis_zamani (UTC DateTimeField)
- aktif (bool, indexed), gunluk_baski_limiti (nullable PositiveInt, ≥1)
- olusturulma_tarihi, hedef_eczaneler / hedef_iller / hedef_ilceler / hedef_bolgeler (M2M; 2026-12-15, `barkod_logo.0004`; eski hedef_kiosklar kaldırıldı, seçili kioskların eczaneleri hedefe taşındı). Hepsi boş = tüm kiosklar
- Endpoint: `/api/barkod-logo/logolar/` (ModelViewSet, SuperAdmin JWT)
- Upload: `POST /api/barkod-logo/upload-gorsel/` — PNG, 336×336, ≤1MB, alfa yok
- Catalog (kiosk): `GET /api/kiosk/v1/catalog/` artık `barkod_logolar` listesini içerir (aktif + bitis > now + hedefsiz veya kioskun eczanesini eczane/il/ilçe/bölge ile hedefleyen)

**oturum_cevaplar** *(new 2026-07-20)*
- id, oturum_id FK (CASCADE), soru_id FK (PROTECT, nullable), cevap_id FK (PROTECT, nullable)
- soru_metni_snapshot, cevap_metni_snapshot, cevap_degeri_snapshot
- unique (oturum_id, soru_id)

**oturum_onerilen_etken_maddeler** *(new 2026-07-20)*
- id, oturum_id FK (CASCADE), etken_madde_id FK (PROTECT, nullable)
- etken_madde_adi_snapshot
- unique (oturum_id, etken_madde_id)

---

## API Contract (Backend REST API)

### Auth Endpoints

**POST /api/auth/token/**
- Request: `{ "username": "admin", "password": "secret" }`
- Response: `{ "role": "superadmin", "pharmacyId": null, "userId": 1 }`
- Set-Cookie: `access_token`, `refresh_token` (httpOnly)

**POST /api/auth/token/refresh/**
- Request: (no body, çerezden refresh_token okunur)
- Response: (empty body)
- Set-Cookie: `access_token` (yenilenir)

**POST /api/auth/logout/**
- Request: (no body)
- Response: (empty body)
- Set-Cookie: `access_token`, `refresh_token` (expire)

---

### Lookups Endpoints

**GET /api/lookups/iller/**
- Response: `[{ "id": 1, "ad": "Ankara" }, ...]`

**GET /api/lookups/ilceler/?il={il_id}**
- Response: `[{ "id": 1, "il": 1, "ad": "Çankaya" }, ...]`

**GET /api/lookups/cinsiyetler/**
- Response: `[{ "id": 1, "ad": "Kadın" }, { "id": 2, "ad": "Erkek" }, { "id": 3, "ad": "Diğer" }]`

**GET /api/lookups/yas-araliklari/**
- Response: `[{ "id": 1, "etiket": "0-17" }, { "id": 2, "etiket": "18-24" }, ...]`

---

### Pharmacies Endpoints

**GET /api/pharmacies/** (eczane listesi)
- Auth: JWT (SuperAdmin)
- Response: `[{ "id": 1, "ad": "Merkez Eczane", "il": {...}, "ilce": {...}, "aktif": true }, ...]`

**POST /api/pharmacies/** (tek kayıt: `/api/pharmacies/{id}/`)
- Auth: JWT (SuperAdmin)
- Zorunlu alanlar: `ad`, `il`, `ilce`, `adres`, `sahip_adi`, `tc_no`, `vergi_dairesi`, `vergi_no`, `telefon`, `eposta`. İsteğe bağlı: `banka_adi`, `iban`, `kep_adresi`, `eczane_kodu`, `aktif`, `sozlesme`.
- Response: `{ "id": 2, ... }`

**GET /api/pharmacies/kiosks/**
- Auth: JWT (SuperAdmin/Pharmacist)
- Response cihaz zamanlayıcılarını, `idle_audio_enabled` ve salt-okunur sıralı `idle_audio_files[]` (`id`, `asset_id`, `original_name`, `content_type`, `sira`) alanını da içerir.

**PATCH /api/pharmacies/kiosks/{id}/** *(2026-09-11)*
- Auth: JWT (SuperAdmin)
- Cihaz ayarları: `{ "interaction_timeout_seconds": 20, "idle_content_min_seconds": 10, "idle_content_max_seconds": 12, "idle_content_refresh_seconds": 300, "idle_audio_delay_seconds": 1200, "idle_audio_repeat_seconds": 300, "idle_audio_schedule_mode": "ALL_DAY", "idle_audio_play_on_duty": false, "idle_audio_enabled": false, "idle_audio_countdown_visible": false }`
- Validasyon: interaction 5–3600; content min/max 5–300 ve min <= max; refresh 30–3600; audio delay 60–86400 saniye.

**POST /api/pharmacies/kiosks/{id}/upload-idle-audio/** *(2026-09-11)*
- Auth: JWT (SuperAdmin); tekrarlı multipart alanı `files`; MP3/WAV/OGG ve dosya başına en fazla 20 MB. MIME + magic-byte kontrolü yapılır; dosyalar mevcut listenin sonuna eklenir.
- Response: güncel Kiosk serializer'ı; başarılı upload ses atamasını etkinleştirir.

**GET/POST /api/pharmacies/kiosks/idle-audio-library/** *(2026-09-11)*
- `GET .../idle-audio-library/{asset_id}/preview/`: JWT SuperAdmin yetkisiyle etkin kütüphane sesini dinlemek için dosya yanıtı verir. Portal dosyayı blob olarak alır; storage kimlik bilgileri paylaşılmaz. Yükleme kiosk atamasından bağımsızdır.
- Auth: JWT (SuperAdmin). GET etkin merkezi ses varlıklarını listeler. POST tekrarlı multipart `files` ile en fazla 20 MP3/WAV/OGG kabul eder; dosya başına sınır 20 MB'dır.

**POST /api/pharmacies/kiosks/{id}/set-idle-audios/** *(2026-09-11)*
- Auth: JWT (SuperAdmin); `{ "audio_ids": [12, 8] }` kiosk oynatma listesini aynı sıra ile değiştirir. Boş liste atamayı ve ses etkinliğini kapatır; kütüphane dosyasını silmez.

**POST /api/pharmacies/kiosks/{id}/remove-idle-audio/** *(2026-09-11)*
- Auth: JWT (SuperAdmin); `{ "audio_id": 123 }` tek dosyayı, boş body tüm listeyi kaldırır. Storage nesnesini fiziksel olarak silmez.

**GET/POST /api/pharmacies/me/sesler/** *(2026-12-31)*
- Auth: JWT (paneli açık eczacı); yalnız kendi eczanesi. GET: `{ "en_fazla": 5, "gecerlilik_dakika": 30, "kapali": false, "kapatma_nedeni": "", "sesler": [{ id, ad, original_name, mod, araliklar, gunler, aktif, engellendi, engel_nedeni, yonetici_ekledi, olusturulma_tarihi }] }`.
- POST multipart: `dosya` (MP3/WAV/OGG, 20 MB), `ad`, `mod`, `araliklar` (JSON metni; en fazla 6, çakışmaz), tekrarlı `gunler` (1–7), `aktif`. `SAATLI`/`IKISI` için en az bir aralık ve gün zorunlu. Sınır doluysa veya eczanenin sesleri kapalıysa 400. `engellendi` eczacı için salt okunurdur.
- `PATCH/DELETE .../{id}/` (dosya hariç alanlar / kayıt + storage nesnesi), `GET .../{id}/dinle/` (dosya). Başka eczanenin sesi 404.

**/api/pharmacies/eczane-sesleri/** *(2026-12-31)* — JWT (SuperAdmin)
- `GET ?eczane=<id>`: `{ en_fazla, eczaneler: [{ id, ad, il_adi, ilce_adi, kapali, kapatma_nedeni, sesler }] }`. Filtresiz liste yalnız sesi olan veya kapatılmış eczaneleri döner.
- `POST` multipart: eczacı yüklemesiyle aynı alanlar + `eczane`.
- `PATCH .../{id}/` `{ engellendi, neden }`; `DELETE .../{id}/`; `GET .../{id}/dinle/`.
- `PATCH .../eczane/{eczane_id}/` `{ kapali, neden }`. Engelleme ve kapatmada `neden` zorunludur.

**`device_config.scheduled_audios[]`** (bootstrap + sync, additive)
- `{ "id": "eczane-12", "media_url", "checksum", "original_name", "content_type", "times": ["09:00"], "days": [1], "grace_minutes": 30, "min_gap_minutes": 30, "valid_from": "ISO" }`. `times`, aralık ve adetten backend'de hesaplanır. `min_gap_minutes`, `idle_audio.files` içindeki eczacı seslerinde de bulunur. Döngüye katılan eczacı sesleri aynı `eczane-<id>` kimliğiyle `idle_audio.files` içindedir. Eski kiosk sürümleri `scheduled_audios` alanını yok sayar; yalnız döngü seslerini çalar.

---

### Provisioning Endpoints *(2026-07-14)*

**POST /api/kiosk/v1/bootstrap/** *(2026-07-20; provisioning bootstrap yolu, updated 2026-07-20)*
- Auth: `X-Kiosk-Key: <fleet_key>` (header) + HMAC; body: `{ "mac_adresi": "...", "device_id": "...", "timestamp": "ISO", "hmac": "...", "hostname": "...", "device_metadata": { ... } }`
- `device_id`: Kalici cihaz UUID (crypto.randomUUID), HMAC'e dahil edilir: `HMAC-SHA256(MAC_UPPER + iso_timestamp + device_id, provision_secret)`
- `hostname` ve `device_metadata` opsiyonel; kiosk_edge `collectDeviceMetadata()` ile otomatik doldurur
- Response 200 (onaylı+aktif+eczaneli kiosk): `{ "status": "APPROVED", "kiosk_id": 1, "pharmacy_id": 1, "app_key": "...", "device_config": {...} }` — aynı kiosk tekrar bootstrap yaptığında AYNI `app_key` döner (rotasyon yok)
- Response 202 (bilinmeyen/onay bekleyen cihaz, PENDING): `{ "status": "PENDING", "registration_id": "uuid", "retry_after_seconds": 30 }`
- Response 403 (reddedilmiş): `{ "status": "REJECTED" }`
- Response 401: Geçersiz fleet key veya HMAC (hangi credential yanlış belirtilmez)
- Provisioning admin API'leri değişmedi: `/api/pharmacies/kiosks/provisioning/` list/detail/approve/reject (JWT SuperAdmin). Onay anında `Kiosk.uygulama_anahtari = secrets.token_urlsafe(48)` üretilir; bootstrap bu değeri döner.

### Kiosk API (facade) — Operasyonel Endpoint'ler *(2026-07-20)*

Namespace `/api/kiosk/v1/` (backend `apps/kiosk_api/`). **Tek auth contract'ı** (bootstrap hariç):
```
Authorization: AppKey <APP_KEY>
X-Kiosk-MAC:   <NORMALIZED_MAC>   # AA:BB:CC:DD:EE:FF
X-Kiosk-Device-ID: <DEVICE_UUID>  # zorunlu (device_id set edildiyse)
X-Kiosk-Build-Number: <BUILD_LABEL>  # örn: 2026.09.29+prod.17
```
- Backend `kiosk_build_number` alanı bu header'dan güncellenir; admin panel cihaz ekranında görünür.
- **401** — App Key/MAC eksik veya App Key/MAC çifti geçersiz; device_id eksik/uyumsuz (`code`: `app_key_missing|mac_missing|device_id_missing|device_id_mismatch|app_key_invalid|app_key_malformed`)
- **403** — kiosk pasif/onaysız veya eczaneye bağlı değil (`code`: `kiosk_inactive|kiosk_unlinked`)
- Başka auth turleri operasyonel endpoint'lerde **reddedilir**. URL'de kiosk ID **yoktur**; kiosk `request.kiosk` (auth context) üzerinden belirlenir.

| Method | Path | Amaç |
|--------|------|------|
| GET  | `/api/kiosk/v1/ping/` | Heartbeat + bugünkü playlist versiyonu |
| GET  | `/api/kiosk/v1/sync/` | Aktif creative + idle içerik (`idle_contents`) + cihaz ayarları (`device_config`) + lookup |
| GET  | `/api/kiosk/v1/media/{object_key}` | AppKey korumalı kiosk medya proxy'si; ilgili kiosk'un atanmış idle ses object key'iyle sınırlıdır |
| GET  | `/api/kiosk/v1/catalog/` | Kategori/soru/cevap/etken madde/danışma |
| GET  | `/api/kiosk/v1/playlist/?date=YYYY-MM-DD` | Günün 24 saatlik playlist'i |
| POST | `/api/kiosk/v1/sessions/` | Oturum outbox (idempotent) — `OturumLoguItemSerializer` |
| POST | `/api/kiosk/v1/proof-of-play/` | Sponsorluk gösterim (PlayLog) toplu |
| POST | `/api/kiosk/v1/diagnostics/` | Diagnostic outbox (DB'ye yazılmaz, JSON stdout) |

**Kaldırılan (hard cutover):** eski id-tabanlı kiosk yolları ve eski bootstrap yolu kaldırıldı. Kiosk oturumları artık `/api/kiosk/v1/sessions/` kullanır; `/api/analytics/sessions/` GET panel/eczacı içindir.

**GET /api/pharmacies/kiosks/provisioning/**
- Auth: JWT (SuperAdmin)
- Filters: `?status=PENDING&mac=AA:BB:...&hostname=kiosk1`
- Response: `[{ "id": "uuid", "mac_adresi": "...", "hostname": "...", "status": "PENDING", "first_seen_at": "...", "last_seen_at": "...", "request_count": 2, ... }]`

**GET /api/pharmacies/kiosks/provisioning/{id}/**
- Auth: JWT (SuperAdmin)
- Response: single KioskProvisioningRequest object (yukarıdakiyle aynı schema)

**POST /api/pharmacies/kiosks/provisioning/{id}/approve/**
- Auth: JWT (SuperAdmin)
- Request: `{ "eczane_id": 1, "ad": "Kiosk 1" }`
- Response 200: approved KioskProvisioningRequest (kiosk_id dahil)
- Response 409: MAC zaten kayıtlı / reddedilmiş talep
- Response 400: eczane_id bulunamadı / eksik alan
- **İdempotent:** Aynı kiosk ile zaten onaylanmışsa 200 döner.

**POST /api/pharmacies/kiosks/provisioning/{id}/reject/**
- Auth: JWT (SuperAdmin)
- Request: `{ "rejection_reason": "..." }` (opsiyonel)
- Response 200: rejected KioskProvisioningRequest
- Response 409: zaten onaylanmış talep

**POST /api/pharmacies/kiosks/**
- Auth: JWT (SuperAdmin)
- Request: `{ "eczane_id": 1, "ad": "Kiosk 1", "mac_adresi": "AA:BB:CC:DD:EE:FF", "uygulama_anahtari": "secret-key", "aktif": true }`
- Response: `{ "id": 1, ... }`

**GET /api/analytics/sessions/?qr_kodu={qr_kodu}**
- Auth: JWT (SuperAdmin/Pharmacist)
- QR formatı: `^[0-9A-Z]{8}$`
- Hata durumları:
  - `400`: boş veya formatı geçersiz QR
  - `404`: QR koduna ait oturum bulunamadı
  - `403`: eczane sahipliği uyuşmuyor veya kullanıcı eczaneye bağlı değil
- Response: tek oturum objesi (`OturumLoguSerializer`) + normalize detay alanları (`kiosk_detay`, `eczane`, `yas_araligi_detay`, `cinsiyet_detay`, `kategori_detay`, `cevap_detaylari`, `onerilen_etken_madde_detaylari`). Her etken madde detayında additive `source: "RECOMMENDED"|"PHARMACIST_ADDED"` bulunur; kaynak kiosk öneri JSON snapshot'ından türetilir.

---

### Announcements Endpoints *(2026-08-18)*

**GET /api/announcements/admin/**
- Auth: JWT (SuperAdmin)
- Response: genel ve sistem duyuruları; hedef label ve audit/version alanları dahil.

**POST /api/announcements/admin/**
- Auth: JWT (SuperAdmin)
- Her zaman `kind=GENERAL`, `system_key=null` oluşturur; istemci bu niteliği değiştiremez.
- Örnek request:
  ```json
  {
    "title": "Bakım Duyurusu",
    "message": "Sistem 22:00'de bakıma alınacaktır.",
    "severity": "INFO",
    "active": true,
    "recurrence": "MONTHLY",
    "start_date": "2026-08-01",
    "end_date": null,
    "weekdays": [],
    "monthly_mode": "LAST_WEEK",
    "monthly_day_start": null,
    "monthly_day_end": null,
    "monthly_day_count": null,
    "target_scope": "PROVINCE",
    "target_province": 34,
    "target_district": null,
    "target_pharmacy": null
  }
  ```

**PATCH /api/announcements/admin/{id}/**
- Genel duyuru: form alanları güncellenebilir.
- Sistem duyurusu allow-list: yalnız `title`, `message`, `action_label`, `severity`, `active`.
- `system_key`, `kind`, recurrence/tarihler, hedefler, hedef ay hesabı ve aksiyon URL'si değiştirilemez; gönderilirse 400.

**DELETE /api/announcements/admin/{id}/**
- Genel duyuru: 204.
- Sistem duyurusu: 405; yalnız PATCH ile pasifleştirilebilir.

**GET /api/announcements/me/active/?include_read=false**
- Auth: JWT (Eczacı); hedef `request.user.eczane` üzerinden belirlenir.
- Europe/Istanbul gününde geçerli genel occurrence'ları ve koşulu sağlanan sistem uyarılarını döner.
- `include_read=false` varsayılandır; bugünkü okunmuş kayıtları gizler. `true` okundu durumuyla birlikte döner.
- Response item: `{id, kind, system_key, title, message, action_label, severity, occurrence_date, is_read, action_url, target_month}`.
- `system_key` backend güven/uyumluluk contract'ında kalır; son kullanıcı ve admin sunum katmanı bu teknik değeri yazdırmaz.

**POST /api/announcements/{id}/read/**
- Auth: JWT (Eczacı).
- Yalnız bugün kullanıcı/eczane için gerçekten aktif occurrence varsa kayıt oluşturur.
- Aynı gün tekrar çağrı idempotenttir: unique occurrence kaydı; ilk çağrı 201, sonraki çağrı 200.

**GET /api/announcements/duty/?month=YYYY-MM**
- Auth: JWT (Eczacı).
- Response: `{ "month":"2026-09", "has_no_duty":false, "dates":["2026-09-03"] }`.

**PUT /api/announcements/duty/**
- Auth: JWT (Eczacı).
- Request: `{ "month":"2026-09", "has_no_duty":false, "dates":["2026-09-03"] }`.
- `has_no_duty=true` ile boş olmayan `dates` birlikte gönderilemez. PUT seçili ayın gün listesini atomik olarak değiştirir.

**Sabit sistem kuralları:**
- `DUTY_NEXT_MONTH_MISSING`: Istanbul ayının son 3 takvim günü; gelecek ayda gün/beyan yoksa aktif; aksiyon gelecek ayı açar.
- `DUTY_CURRENT_MONTH_MISSING`: Istanbul ayının 1–14. günleri; aktif ayda gün/beyan yoksa aktif; aksiyon aktif ayı açar.
- `PAYMENT_DUE_SOON` *(2026-10-01)*: Açık (BEKLIYOR/GECIKTI) faturanın vadesine ≤3 gün kalmış/geçmişse aktif; ödenene kadar günlük tekrar; aksiyon `/pharmacist/hesabim`.
- `CONTRACT_EXPIRING` *(2026-10-01)*: Aktif sözleşmenin bitişine 0..7 gün kalmışsa aktif; uzatılana kadar günlük tekrar; aksiyon `/pharmacist/hesabim`.
- Her uyarıda bugünkü read yalnız aynı günü bastırır; ertesi gün koşul sürerse yeni occurrence oluşur.

### Products Endpoints

**GET /api/products/categories/**
- Auth: JWT (SuperAdmin)
- Response: `[{ "id": 1, "ad": "Uyku Sorunu", "slug": "uyku-sorunu", "ikon": "fa-bed", "hedef_cinsiyet": null, "hedef_yas_araliklari": [2, 3, 4], "aktif": true }, ...]`

**POST /api/products/categories/**
- Auth: JWT (SuperAdmin)
- Request: `{ "ad": "Enerji", "slug": "enerji", "ikon": "fa-bolt", "sira": 2, "hedef_cinsiyet": null, "hedef_yas_araliklari": [], "aktif": true }`
- Response: `{ "id": 2, ... }`

**GET /api/products/questions/?kategori={kategori_id}**
- Auth: JWT (SuperAdmin)
- Response: `[{ "id": 1, "kategori": 1, "metin": "Uykuya dalmakta zorluk çekiyor musunuz?", "sira": 1, "hedef_cinsiyet": null, "hedef_yas_araliklari": [] }, ...]`

**POST /api/products/questions/**
- Auth: JWT (SuperAdmin)
- Request: `{ "kategori": 1, "metin": "Gece uyanıyor musunuz?", "sira": 2, "hedef_cinsiyet": null, "hedef_yas_araliklari": [] }`
- Response: `{ "id": 2, ... }`

**GET /api/products/danisma/**
- Auth: JWT (SuperAdmin)
- Response: `[{ "id": 1, "ad": "Reçete Danışma", "slug": "recete-danisma", "ikon": "fa-prescription", "ust_kategori": null, "aktif": true }, ...]`

---

### Analytics Endpoints

**GET /api/analytics/sessions/**
- Auth: JWT (SuperAdmin/Pharmacist)
- Query Params: `qr_kodu`, `qr_code`, `qr`, `hassas_akis`, `is_sensitive_flow`, `page_size`
- Response:
  - `qr*` parametresi yoksa: paginated list
  - `qr*` parametresi varsa: tek oturum objesi veya 400/403/404

**POST /api/analytics/sessions/{id}/complete/**
- Auth: JWT (Pharmacist)
- `{id}` is the integer `OturumLogu.id` primary key
- Request: `{ "note": "Optional pharmacist note.", "sale_result": "sold|not_sold", "ingredient_ids": [1,2] }`
- Response: (single updated `OturumLoguSerializer` object)
- Response `onerilen_etken_madde_detaylari` öğeleri `id`, `ad`, `satildi`, `source` alanlarını taşır; aynı katalog girdisi öneri+eczacı seçimi kesişiminde tek normalize satır olarak kalır.
- `status` integer authoritative kaynaktır: `0 BEKLIYOR`, `1 INCELENDI`, `2 SATIS_YAPILDI`, `3 SATIS_YAPILMADI`; sonuçlarda `result_at` set edilir. `status_label` görünen adı döner: `Bekliyor`, `Okutuldu`, `Satış yapıldı`, `Satış yapılmadı` (migration `analytics.0020` yalnız etiketi değiştirdi; integer değerler aynı). Boolean `sold` response alanı status'tan türetilen geriye uyumluluktur.
- `3 -> 2` geçişi `sale_result="sold"` ile desteklenir; etken madde/not doğrulamaları tekrar uygulanır, sonuç zamanı ve tamamlayan eczacı güncellenir. Aynı sonuç tekrarları ve `status=2` kayıtlarına çağrılar mevcut kaydı değiştirmeden döndürür; `2 -> 3` desteklenmez.
- `not_sold` ile ingredient gönderimi, pasif/geçersiz ID ve duplicate global kayıt oluşturma reddedilir.

**POST /api/analytics/sessions/{id}/mark-reviewed/**
- Auth: JWT (Pharmacist), tarihsel `OturumLogu.eczane_id` scope'u.
- Yalnız `0 -> 1` (QR okutuldu); 1/2/3 için idempotent 200, final status geriye dönmez ve `result_at` set edilmez. Response `status_label="Okutuldu"`.

**GET /api/analytics/dashboard-series/**
- Auth: JWT (SuperAdmin/Pharmacist). Params: `month=YYYY-MM`, `week=YYYY-MM-DD`; admin için `il_id`, `ilce_id`, `eczane_id`.
- Response: `monthly_interactions`, `monthly_sales`, `weekly_interactions`, `weekly_sales`, `totals`, `week_start/end`, `timezone`. Etkileşim satırları `pending`, `sold`, `not_sold`, `value=toplam`; satış satırları `recommended`, `sold`, `value=sold` alanlarını taşır.
- Ayın bütün günleri ve Pazartesi-Pazar yedi gün sıfır dolgulu döner. Etkileşim serileri QR oturumunun oluşturulma gününde Danışma durumuna göre gruplanır; satış serileri yalnız `status=SATIS_YAPILDI` oturumlarında `result_at` gününde sayılır. Bu satış oturumlarında tüm öneriler `recommended`, yalnız `satildi=true` etken maddeler `sold` olur; timezone Europe/Istanbul'dur.

**GET /api/analytics/admin-dashboard/**
- `satis_yapan_eczaneler`: satış sonucu olan oturumların eczane bazlı ilk 5 dağılımı; öğe `{id, ad, sayi}`. Legacy null session eczanesi için kiosk eczanesi fallback'tir.
- `satilan_etken_madde_dagilimi`: `SATIS_YAPILDI` oturumlarındaki gerçekten satılmış etken maddelerin ilk 5 dağılımı; öğe `{ad, sayi}`.
- `onerilen_etken_madde_dagilimi`: tüm QR oturumlarındaki önerilen etken maddelerin ilk 10 dağılımı; öğe `{ad, sayi}`.
- `kategori_dagilim`: yalnız gerçek kategori ilişkisi olan oturumları içerir; kategorisiz özel danışmanlık kayıtları donut'a girmez.
- `bugunki_oturum`: sunucu saatine değil `Europe/Istanbul` takvim gününe göre `[gün başlangıcı, ertesi gün başlangıcı)` aralığında sayılır.
- `il_id` ve `eczane_id` isteğe bağlı parametreleri ilk sıra KPI'ları ile kategori ve satış/etken-madde dashboard dağılımlarını seçilen coğrafi/eczane kapsamına indirir; parametre yoksa sistem geneli döner.

**POST /api/pharmacies/kiosks/{id}/transfer/**
- Auth: JWT (SuperAdmin). Request: `{ "eczane_id": 2, "tasima_nedeni": "opsiyonel" }`.
- Transaction içinde kiosk+açık atama lock edilir. Aynı eczane 409; kimlik/MAC/app key korunur. Response kiosk ve `atama_gecmisi` içerir.

**kiosk_eczane_atamalari**
- kiosk_id, eczane_id, baslangic_zamani, bitis_zamani nullable, tasima_nedeni, tasiyan_admin_id ve BaseModel audit alanları.
- Kiosk başına `bitis_zamani IS NULL` partial unique; mevcut kiosklar oluşturulma zamanından başlayan açık atamayla backfill edilir.

**POST /api/kiosk/v1/diagnostics/** *(2026-07-16)*
- Auth: Kiosk (AppKey + MAC)
- Rate limit: `kiosk_diagnostic` scope (varsayılan 60/min)
- Request: `{ "items": [{ "id": 1, "level": "ERROR", "event": "sync_sessions_failed", "message": "backend 503", "context": {...}, "correlation_id": "...", "occurred_at": "..." }, ...] }`
- Response 202: `{ "accepted": N, "rejected": M, "errors": [...], "accepted_keys": ["1", ...] }`
- Backend gelen kayıtları **DB'ye YAZMAZ**; sanitize edip JSON log stdout'a çevirir (`logger=eisa.kiosk.diagnostic`). Batch max 100 kayıt, mesaj 4 KB, stack 8 KB, context sanitize.

**POST /api/analytics/client-events/** *(2026-07-16)*
- Auth: JWT (SuperAdmin/Pharmacist)
- Rate limit: `client_event` scope (varsayılan 30/min)
- Request: `{ "items": [{ "level": "ERROR", "event": "vue_error_handler", "message": "...", "stack": "...", "component": "...", "route": "...", "correlation_id": "...", "occurred_at": "..." }, ...] }`
- Response 202: `{ "accepted": N }`
- Backend gelen kayıtları **DB'ye YAZMAZ**; sanitize edip JSON log stdout'a çevirir (`logger=eisa.client`). Allow-list dışı alanlar (`password`, `token` vb.) düşürülür.

**Ortak:** Tüm response'lar `X-Correlation-ID` başlığı içerir. Detay: [Backend loglama ayarları](01-backend.md#önemli-config--env-değerleri).

---

### Campaigns Endpoints (DOOH v2)

**GET /api/campaigns/v2/campaigns/**
- Auth: JWT (SuperAdmin)
- Response: `[{ "id": "uuid", "name": "...", "advertiser_name": "XYZ", "start_date": "...", "end_date": "...", "status": "ACTIVE", "effective_state": "ACTIVE|SCHEDULED|PAUSED|COMPLETED", "creatives": [...] }, ...]`
- priority, is_guaranteed, target_scope response'da YOK (2026-10-16)
- *(2026-12-15)* Ek alanlar: `hedef_eczaneler`, `hedef_iller`, `hedef_ilceler`, `hedef_bolgeler` (id listesi), `hedef_ilce_detaylari`, `plan_baslangic`/`plan_bitis` (HH:MM, bitiş `24:00` olabilir), `plan_adet`, `plan_gunleri`, `otomatik_kiosk_sayisi`, `otomatik_atama_sorunu_sayisi`

**POST /api/campaigns/v2/campaigns/**
- Auth: JWT (SuperAdmin)
- Request: `{ "name": "Sponsorluk 1", "advertiser_name": "XYZ", "start_date": "...", "end_date": "...", "status": "ACTIVE", "hedef_iller": [38], "hedef_bolgeler": [7], "plan_baslangic": "08:00", "plan_bitis": "22:00", "plan_adet": 20, "plan_gunleri": [1,2,3,4,5] }`
- Response: `{ "id": "uuid", ..., "hedef_atama": { "kiosk", "eklenen", "kaldirilan", "guncellenen", "sorunlu" } }` (PATCH/PUT de `hedef_atama` döner)
- Hedef (veya bölgeli BOLGE tarifesi) varsa `plan_adet` zorunlu ve `plan_bitis > plan_baslangic`; BOLGE tarifesinin bölgesi `hedef_bolgeler`e eklenir.

**GET /api/campaigns/v2/campaigns/{id}/otomatik-atama-sorunlari/** *(2026-12-15)*
- Response: `[{ kiosk_id, kiosk_name, eczane_adi, detay, son_deneme }]` — hedefteki ama kapasite nedeniyle atanamayan kiosklar

**POST /api/campaigns/v2/campaigns/bulk-action/**
- Auth: JWT (SuperAdmin)
- Request: `{ "action": "delete|pause|resume", "ids": ["uuid", ...] }` (`activate` → `resume` alias)
- Response: `{ "updated": <n>, "action": "..." }`

**POST /api/campaigns/upload-media/** *(DOOH_PERSISTENT_MEDIA_URL)*
- Auth: JWT (SuperAdmin)
- Request: multipart/form-data, field: `file`
- Response (flag=True): `{ "object_key": "ads/uuid.mp4", "media_url": "https://files.eisa.com.tr/eisa-files/ads/uuid.mp4", "checksum": "sha256:...", "url": "(alias=media_url)", "filename": "...", "object_name": "(alias=object_key)" }`
- Response (flag=False, legacy): `{ "url": "https://...?X-Amz-Signature=...", "filename": "...", "object_name": "ads/uuid.mp4" }`

**POST /api/campaigns/v2/creatives/**
- Auth: JWT (SuperAdmin)
- Request: `{ "campaign_id": "uuid", "media_url": "...", "active_media_url": "...", "duration_seconds": 15, "name": "Creative 1" }` (duration 1..60)
- Response: `{ "id": "uuid", ... }`

**GET/POST/PUT/PATCH/DELETE /api/campaigns/v2/idle-contents/** *(2026-08-16)*
- Auth: JWT (SuperAdmin); router basename `dooh-idle-content`
- "İçerik Yönetimi" idle (bekleme) başlık/metin CRUD; eski `/api/campaigns/v2/house-ads/` KALDIRILDI
- Serializer alanları: `id, baslik, baslik_en, metin, metin_en, aktif, kategori, created_at, updated_at`
- Request (POST): `{ "baslik": "...", "metin": "...", "aktif": true }`

**GET /api/campaigns/v2/campaigns/{id}/kiosks/**
- Auth: JWT (SuperAdmin)
- Response: kampanyaya atanmış KioskSponsorship satırları (kiosk + pencere + count + `otomatik`, `plan_ozel`)

**POST /api/campaigns/v2/campaigns/{id}/assign-kiosks/**
- Auth: JWT (SuperAdmin)
- Request: `{ "kiosk_ids": [1,2], "window_start": "08:00", "window_end": "19:00", "count": 100, "active_weekdays": [1,2,3,4,5], "start_date": null, "end_date": null, "is_active": true, "dry_run": false }`
- Response: `{ "assigned": [1], "skipped_already_assigned": [2], "rejected": [{kiosk_id, kiosk_name, conflicts}], "dry_run": false }`
- Kapasite aşarsa (dry_run=false) 400 `capacity_exceeded` — hiçbir şey kaydedilmez

### Eczane Paneli Sponsorluk Endpoints *(2026-12-13 — kiosk sponsorluğundan ayrı; tarife/gösterim sözü yok)*

**POST /api/campaigns/v2/pharmacy-campaigns/gosterim/** (JWT Eczacı)
- Request: `{ "kayitlar": [{ "campaign": "uuid", "yer": "SERIT|BEKLEME", "sayi": 3 }] }` → `{ "kaydedilen": n }`
- Yalnız eczaneyi hedefleyen yayındaki kampanyalar sayılır; geçersiz kayıt yok sayılır; tek kayıtta en fazla 60. Admin listesi (`GET pharmacy-campaigns/`) `gosterim: { toplam, serit, bekleme, son_7_gun }` döner.

**GET /api/campaigns/v2/pharmacy-campaigns/{id}/rapor/** (JWT SuperAdmin) *(2026-12-15)*
- `{ ozet: { toplam, serit, bekleme, son_7_gun, eczane_sayisi }, gunluk: [{ gun, toplam, serit, bekleme }], eczaneler: [{ eczane_id, ad, il, toplam, serit, bekleme }] (ilk 10) }`

**GET/POST/PATCH/DELETE /api/campaigns/v2/urun-kutusu-kampanyalari/** (JWT SuperAdmin)
- Request: `{ name, sponsor_adi, start_at, end_at, is_active, target_pharmacies: [id], target_iller: [id], target_ilceler: [id], target_bolgeler: [id], urunler: [{ id?, ad, gorsel_url, object_key?, etken_maddeler: [id], aktif }] }`
- Doğrulama: en az bir hedef (Eczacı Ekran Sponsorluk ile aynı), en az 1 aktif ve en fazla 10 ürün, bitiş > başlangıç. `urunler` gönderilirse liste tam değiştirilir; gösterim kaydı olan ürün silinmez, pasife alınır.
- Response ek alanlar: `hedef_ilce_detaylari`, `sayac { uygun_oturum, secilme, gosterim, tiklama, kutu_payi, tiklama_orani }`.
- DELETE: gösterim kaydı varsa 400 (pasife alınabilir).
- `GET {id}/rapor/` → `{ ozet, gunluk: [{gun, gosterim, tiklama}], urunler: [{urun_id, ad, secilme, gosterim, eslesme, tiklama}], kirilim: {ESLESME, DAGITIM}, eczaneler: [ilk 10] }`

**POST /api/campaigns/v2/urun-kutulari/oturumlar/{oturum_id}/** (JWT Eczacı, yalnız kendi eczanesinin oturumu; aksi 404)
- İlk çağrıda seçer, sonra aynı seçimi döner: `{ "urunler": [{ "id": "uuid", "ad": "...", "gorsel_url": "...", "sira": 1, "etken_maddeler": [{ "id": 3, "ad": "Magnezyum", "eslesti": true }] }] }` (en fazla 5; `eslesti` = kioskun bu oturumda önerdiği etken maddeyle eşleşme, eşleşenler önce). Sponsor/kampanya/sayaç bilgisi dönmez.
- `.../gosterim/` ve `.../tiklama/` `{ "urun": "uuid" }` → `{ "kaydedildi": true|false }` (tekrarlar `false`); seçilmemiş ürün 404.

---
### Kiosk Sponsorship Endpoints *(2026-10-16)*

**GET /api/campaigns/v2/sponsorship-kiosks/?search=&unassigned=1**
- Response: kiosk listesi + `sponsorship_count`, `active_sponsorship_count`

**GET/PUT /api/campaigns/v2/sponsorship-kiosks/{kiosk_id}/sponsorships/**
- GET: `{ "kiosk": {...}, "items": [{ campaign_id, campaign_name, window_start, window_end, count, active_weekdays, start_date, end_date, is_active, otomatik, plan_ozel, ... }], "otomatik_atama_sorunlari": [{ campaign_id, campaign_name, detay }] }`
- PUT (tam set): `{ "items": [{ campaign_id, window_start, window_end, count, active_weekdays?, start_date?, end_date?, is_active? }] }` — kapasite aşarsa 400 `capacity_exceeded`. *(2026-12-15)* Süren kampanyanın otomatik satırı listeden çıkarılamaz (400 `error`); otomatik satır plandan farklı kaydedilirse `plan_ozel=true`. Kayıttan sonra kioskun hedef senkronu çalışır.

**POST /api/campaigns/v2/sponsorship-kiosks/{kiosk_id}/preview/** *(DB yazmaz)*
- Request: `{ "date": "YYYY-MM-DD"?, "items": [...]? }` (items verilmezse kayıtlı atamalar)
- Response: `{ kiosk_id, date, ok, fingerprint, total_used_seconds, items:[{start,end,hour,offset,duration,campaign_id,creative_id,media_url,...}], hours:[{hour,used_seconds,item_count,utilization}], assignments:[{campaign_id,requested,placed,unplaced,window_start,window_end}] }`

**POST /api/campaigns/v2/sponsorship-kiosks/{kiosk_id}/copy/** *(ÜZERİNE YAZAR)*
- Request: `{ "target_kiosk_ids": [2,3], "dry_run": false }`
- Response: `{ dry_run, source_kiosk_id, item_count, targets:[{kiosk_id, kiosk_name, removed, added, kept}] }`

**POST /api/campaigns/v2/sponsorship-kiosks/{kiosk_id}/simulate/** *(DB yazmaz)*
- Request: `{ "date_from"?, "date_to"? (≤92 gün), "include_existing": true, "probe": {window_start, window_end, duration_seconds, active_weekdays?}?, "scenario": [{label, duration_seconds, count, window_start, window_end, active_weekdays?}]? }`
- Response: `{ kiosk_id, date_from, date_to, probe, scenario }`

**POST /api/campaigns/v2/playlists/generate/**
- Auth: JWT (SuperAdmin)
- Request: `{ "kiosk_id"?: 1, "date"?: "2026-06-01" }` (kiosk_id/date yoksa tüm aktif kiosk × horizon)
- Response: `{ "job_id": "uuid", "status": "PENDING" }`

**GET /api/campaigns/v2/playlists/jobs/** ve **/jobs/{job_id}/**
- Auth: JWT (SuperAdmin)
- Response: GenerationJob durumu `{ id, status, target_date, total_kiosks, done_kiosks, failed_kiosks, playlists_generated, ... }`

**GET /api/campaigns/v2/playlists/day-stream/?kiosk=&date=**
- Auth: JWT (SuperAdmin); read-only yayın akışı (bkz. 08-dooh-advertising.md)

> **Kapasite hata şekli (tüm atama/preview/assign uçları):** `400 { "code": "capacity_exceeded", "detail": "...", "conflicts": [{ "date", "campaign_id", "campaign_name", "requested", "placed" }] }`. Yerleşim motoru `sponsorship_engine.validate_kiosk` ile hesaplanır; **read-only** uçlar (preview/simulate) hiçbir tabloya yazmaz, aynı girdi için deterministik fingerprint üretir.

---

### Kiosk Edge Endpoints (Kiosk Authentication)

**GET /api/kiosk/v1/ping/**
- Auth: Kiosk (AppKey + MAC)
- Response: `{ kiosk_id, date, playlist_version, updated_at, server_time, desired_playlist_version, applied_playlist_version, horizon_start, horizon_end, timezone }`

**GET /api/kiosk/v1/sync/**
- Auth: Kiosk (AppKey + MAC)
- Response:
  ```json
  {
    "kiosk_id": 12,
    "generated_at": "...",
    "lookups": { "cinsiyetler": [...], "yas_araliklari": [...], "iller": [...], "ilceler": [...] },
    "creatives": [{ "id": "uuid", "media_url": "...", ... }],
    "idle_contents": [{ "id": 1, "baslik": "...", "metin": "...", "aktif": true, "updated_at": "..." }],
    "device_config": {
      "interaction_timeout_seconds": 20,
      "idle_content_min_seconds": 10,
      "idle_content_max_seconds": 12,
      "idle_content_refresh_seconds": 300,
      "idle_audio_delay_seconds": 1200,
      "idle_audio_repeat_seconds": 300,
      "idle_audio": {
        "enabled": true,
        "files": [{ "id": 1, "media_url": "...", "checksum": "sha256:...", "original_name": "ses.mp3", "content_type": "audio/mpeg", "order": 0 }],
        "media_url": "...",
        "checksum": "sha256:...",
        "original_name": "ses.mp3",
        "content_type": "audio/mpeg"
      }
    }
  }
  ```
- Kategori/soru verisi burada değil, `catalog/` yanıtındadır.

**GET /api/kiosk/v1/catalog/**
- Auth: Kiosk (AppKey + MAC)
- Response: `{ kategoriler, etken_maddeler, danisma_kategorileri, lookups, kiosk_meta, barkod_logolar }`. Sorular ve cevaplar `kategoriler` içindedir.

**POST /api/kiosk/v1/sessions/**
- Auth: Kiosk (AppKey + MAC)
- Request: `{ "items": [{ idempotency_anahtari, oturum_tipi, yas_araligi_kod, cinsiyet_kod, kategori_slug, danisma_kategorisi_id, danisma_kategorisi_slug, hassas_akis, qr_kodu, barkod_logo_id, cevaplar, onerilen_etken_maddeler, tamamlandi, olusturulma_tarihi }] }`
- Response: `200` (hata varsa `207`) `{ results: [{ idempotency_key, status, qr_kodu }], errors: [{ index, idempotency_anahtari, errors }] }`

**GET /api/kiosk/v1/playlist/?date=YYYY-MM-DD**
- Auth: Kiosk (AppKey + MAC)
- Response (günün TÜM saatleri tek istekte döner):
  ```json
  {
    "kiosk_id": 12,
    "target_date": "2026-06-05",
    "loop_duration_seconds": 60,
    "playlists": [
      {
        "id": "uuid",
        "target_hour": 10,
        "version": 42,
        "loop_duration_seconds": 60,
        "items": [
          {
            "id": "uuid",
            "asset_type": "creative",
            "asset_id": "uuid",
            "media_url": "https://cdn.example.com/creative.mp4",
            "duration_seconds": 15,
            "playback_order": 1,
            "estimated_start_offset_seconds": 0
          }
        ]
      }
    ]
  }
  ```

**POST /api/kiosk/v1/proof-of-play/**
- Auth: Kiosk (AppKey + MAC)
- Request (her log'da creative_id; house_ad_id kabul edilir ama yok sayılır):
  ```json
  {
    "logs": [
      {
        "creative_id": "uuid",
        "played_at": "2026-06-05T10:30:00.000Z",
        "duration_played": 15
      }
    ]
  }
  ```
- Response: `201 { "ingested": 10 }` (kaydedilen log sayisi)

---

## Frontend / Kiosk Beklentileri

### web_panels (Vue 3)

**Expected Response Fields:**
- Campaign (sponsorluk) list: `id`, `name`, `advertiser_name`, `status`, `effective_state`, `start_date`, `end_date`, `creatives` (array)
- KioskSponsorship: `campaign_id`, `window_start`, `window_end`, `count`, `active_weekdays`, `start_date`, `end_date`, `is_active`
- Creative: `id`, `campaign_id`, `media_url`, `duration_seconds`, `name`
- Kategori: `id`, `ad`, `slug`, `ikon`, `hedef_cinsiyet`, `hedef_yas_araliklari` (array of IDs), `aktif`
- Session (QR tarama): `id`, `qr_kodu` (9 karakter; eski kayıtlarda 8), `kiosk`, `yas_araligi`, `cinsiyet`, `kategori`, `cevaplar`, `cevap_detaylari`, `onerilen_etken_maddeler`, `onerilen_etken_madde_detaylari`, `danisma_*` alanları

**Potential Mismatch:**
- Backend → `hedef_yas_araliklari` (array of IDs) → Frontend expects labels? (Belirsiz)
- Session → `onerilen_etken_maddeler` (backend JSON array of strings vs frontend expects array of objects?) (Belirsiz)

### kiosk_edge/ui (Svelte 5)

**Expected Response Fields (Lokal API):**
- Category: `id`, `ad`, `slug`, `ikon`, `hedef_cinsiyet_id`, `hedef_yas_araliklari` (JSON array)
- Question: `id`, `kategori_id`, `metin`, `sira`, `hedef_cinsiyet_id`, `hedef_yas_araliklari` (JSON array)
- Playlist: `id`, `items` (array: `asset_type`, `asset_id`, `media_url`, `duration_seconds`, `playback_order`)

**Potential Mismatch:**
- `hedef_yas_araliklari` → Backend M2M junction table → Lokal API JSON array → Kiosk UI filtering logic? (Doğrulanmalı)
- `onerilen_etken_maddeler` → Kiosk UI `lib/ingredients.js` tarafından hesaplanıyor, backend'den gelmiyor. Backend kaydederken string array olarak bekliyor. (Tutarlı)

---

## Do Not Change Without Checking

**Critical DB schema and API contracts:**

1. **Core Table Structure:**
   - `eczaneler`, `kiosklar` (with mac_adresi, uygulama_anahtari unique)
   - `kategoriler`, `sorular`, `cevaplar` (with hedef filtering)
   - `dooh_campaigns`, `dooh_creatives`, `dooh_playlists`
   - `oturum_loglari` (with idempotency_anahtari unique)
   - Breaking: entire system fails

2. **Kiosk API Response Format:**
  - `/api/kiosk/v1/sync/` ve `/api/kiosk/v1/catalog/` response structure
  - `/api/kiosk/v1/playlist/` response structure
   - Breaking: kiosk cannot parse

3. **Session Log Fields:**
   - Request alanları: yukarıdaki `POST /api/kiosk/v1/sessions/`
   - JSON fields: `cevaplar`, `onerilen_etken_maddeler`
   - Breaking: session logging fails

4. **Playlist Item Structure:**
   - `{ asset_type, asset_id, media_url, duration_seconds, playback_order }`
   - Breaking: ad playback fails

5. **Authentication Headers:**
   - JWT: httpOnly cookies
  - Kiosk: Authorization: AppKey <APP_KEY> + X-Kiosk-MAC
   - Breaking: auth fails

6. **Duyuru ve Nöbet Contract'ı:**
   - Sistem anahtarları unique ve sabittir; sistem koşulu admin payload'ından türetilmez.
   - Okundu anahtarı `(announcement,user,occurrence_date)`; nöbet durumu `(pharmacy,month)` kapsamındadır.
   - Sistem duyurusunun tarih penceresi, hedef ayı ve aksiyon URL'si backend kodunda kalmalıdır.
   - Breaking: günlük yeniden gösterim, eczane izolasyonu veya doğru aya yönlendirme bozulur.

---

## Backend ile Frontend Arasında Uyumsuz Görünen Alanlar

1. **hedef_yas_araliklari format:**
   - Backend: M2M junction table → API response'da ID array `[2, 3, 4]`
   - Lokal API (kiosk_edge/api-node): JSON array `[2, 3, 4]`
   - Frontend: ID'lerden label çözümlemesi yapılıyor mu? (Belirsiz)

2. **onerilen_etken_maddeler format:**
   - Backend: JSON array of strings `["Melatonin", "Valerian"]`
   - Kiosk UI: `lib/ingredients.js` → hesaplama sonucu string array
   - web_panels QrScan: String array olarak gösterim
   - (Tutarlı gibi görünüyor ama doğrulanmalı)

3. **Sponsorluk atama (2026-10-16):**
   - Hedefleme kaldırıldı; sponsorluklar yalnız kiosk (cihaz) bazlı `KioskSponsorship` ile atanır.
   - Playlist üretimi atanan kiosklar için `sponsorship_engine` tarafından yapılır (homojen, deterministik).

4. **Session QR response:**
  - QR 9 karakterdir (eski kayıtlarda 8) ve yalnızca merkezi backend'deki oturumu bulmak için kullanılır.
  - QR içine soru/cevap/kategori/etken madde payload'ı gömülmez.
  - Response, mevcut alanları bozmadan ek detay alanlarıyla normalize edilir.

5. **PlayLog creative-only:**
   - Backend: yalnız `creative_id` FK (nullable); `house_ad_id` FK kaldırıldı (migration 0027)
   - Kiosk UI yalnız `creative_id` gönderir; playlist creative-only, house_ad_id payload'da gelse de yok sayılır

---

**Satır sayısı: ~250**
