# Backend — Django 5 + DRF + PostgreSQL

## Netgsm

`apps.core.services.netgsm` sunucu içinden çağrılır. Yeni HTTP ucu yoktur. Canlı ayarları yalnız backend ortamına verin. Test ayarları bu bilgileri temizler.

- [SMS v3](https://api-docs.netgsm.com.tr/sms/sending/send-sms/) için `NETGSM_API_KEY` ve kayıtlı başlıkla birebir aynı `NETGSM_SMS_SENDER` gerekir. [Token yenileme](https://api-docs.netgsm.com.tr/auth/token/refresh-token/) önceki erişim belirtecini geçersiz kılar. Canlı süreçler aynı Django önbelleğini kullanmalıdır. Aynı anahtarı bağımsız ortamlarda paylaşmayın.
- Sözleşme, Ek-2 ve Belge Merkezi doğrulamasını açmak için [OTP](https://api-docs.netgsm.com.tr/sms/sending/send-otp/) yetkili hesapla `CONTRACT_SMS_BACKEND=apps.core.services.netgsm.send_otp` ayarlayın. Yalnız kurumsal OTP hizmeti varsa `NETGSM_OTP_ENTERPRISE=True` kullanın. Boş backend ayarı onayı kapalı tutar. Alfanümerik göndericide OTP sınırı 155 karakterdir. Belge Merkezi SMS başlığını 32 karakterle sınırlar, doğrulama tam belgeye bağlı kalır.
- [WhatsApp](https://api-docs.netgsm.com.tr/whatsapp/send-message/) için `NETGSM_WHATSAPP_USER` ve `NETGSM_WHATSAPP_PASSWORD` gerekir. Birden çok gönderici varsa `NETGSM_WHATSAPP_FROM` alanına ülke koduyla birlikte yalnız rakamları yazın. Serbest metni son 24 saatte yazanlara gönderin. Diğer alıcılar için onaylı şablon kullanın.

```python
from apps.core.services import netgsm

job_id = netgsm.send_sms(phone=telefon, message=bilgi)
result = netgsm.send_bulk_sms(messages=[(telefon, bilgi), (diger_telefon, diger_metin)], iys_filter="BRAND")
message_id = netgsm.send_whatsapp(phone=telefon, message=yanit)
message_id = netgsm.send_whatsapp_template(phone=telefon, template=sablon, parameters=[ad])
```

Alıcılar Türkiye cep numarasıdır. Toplu gönderimde tekrarlanan numara veya geçersiz girdi tüm isteği gönderimden önce durdurur. Tekli SMS varsayılanı `NONE` yalnız bilgilendirme içindir. Ticari gönderimde uygun İYS filtresini açıkça seçin (`BRAND`, `RETAILER`, `BRAND_AND_RETAILER`). Şablon gövdesinde sıralı değerler için liste, adlı değerler için sözlük verin.

Kimlik, sağlayıcının isteği kabul ettiğini gösterir. Teslimat ayrıca izlenmelidir. Toplu sonuçta `job_id`, `accepted`, `rejected`, `rejected_items` (sıfırdan başlayan giriş sırası ve ret kodu) ve `truncated` (listenin eksik olması) bulunur. Yerel girdi hatası `ValueError`, yapılandırma veya sağlayıcı hatası `NetgsmError` üretir. Zaman aşımında ve kısmi kabulde tüm listeyi otomatik tekrarlamayın.

## Belge Merkezi (2026-12-28)

`apps.belgeler` içinde `Dosya` belgeyi, `Surum` ana metin ve eklerin birlikte kaydedilen sürümünü, `SozlesmeBelgesi` sözleşmenin kullandığı sürümü ve `OncekiSozlesme` önceki kopyayı tutar. Geçişler hazır taslakları yayınlamaz. Yeni kayıtta önce eczaneye özel yayın, ardından standart yayın aranır. Yayın yoksa mevcut Word üretimi devam eder.

`revisions.py` seçilen kayıtları denetler ve eski kopyayı arşivler. ZIP içindeki kayıt bilgileri imzalı taramaların depolama anahtarlarını içerir. Depolama temizliğinde bu başvuruları koruyun. PDF üretimi ReportLab ve DejaVu kullanır. [Kurulum ve doğrulama](../belge-merkezi.md).

## Ek-1 veri kaynakları (2026-12-31)

`contract_versions.party_fields` eczane kartından unvan, adres, eczacı ve SMS telefonunu okur. Ayrı SMS numarası yoksa cep telefonu olan eczane numarası kullanılır. Sabit hatta kod gönderilmez. Ödeme hesabı aktif şirket hesaplarından varsayılan önceliğiyle seçilir. Şablondaki `eczane.iban` ve `eczane.banka` ise eczanenin kendi hesabıdır.

## Sözleşme arşivi (2026-12-13)

`Sozlesme.objects` yalnız silinmemiş kayıtları döndürür. Yönetici arşivi `tum_kayitlar` kullanır. Silme ve dönem üretimi aynı sözleşme satırını kilitler. Eski faturalar ve onay kanıtı korunur.

## Orijinal fatura PDF’leri (2026-12-13)

`abonelik.0029_fatura_pdf` ile her yükleme için bir `FaturaPdf` satırı tutulur. Fatura başına en fazla bir kayıt aktiftir. `invoice_pdf.py` dosyayı RustFS üzerinde `faturalar/<fatura_id>/<uuid>.pdf` altında saklar. Bu dizine anonim okuma ve otomatik silme izni verilmemelidir. Genel medya proxy’si bu dizini sunmaz. İndirme sırasında sunucu boyutu ve SHA-256 özetini doğrular.

## Kullanım faturası (2026-12-31)

Kullanım faturası her ayın 15’inde kesilir ve aynı ayın 25’inde ödenir. Öteleme yoksa katılım ayı ücretsizdir, ilk kesim sonraki aydadır. 3–6 ay ötelemede aktivasyon ayı ilk aydır. Aktivasyonun günü hesabı değiştirmez. Ocak ayında başlayan tüm sözleşmelerde 4 ay öteleme ilk kesimi 15 Nisan’a getirir. Eski 1 ve 2 ay kayıtları normal takvimi kullanır.

`services.kullanim_donemi` yalnız tam takvim aylarını ücretlendirir. İlk ve son eksik aylar ile eski bir faturanın kısmen kapsadığı ay için gün farkı kesilmez. İptal edilen eksik dönem manuel olarak yeniden kesilemez. Daha önce kesilmiş faturalar kendi dönem ve tutarlarını korur. Geçmiş aktivasyonda her ayın kendi 15 ve 25 tarihleri kullanıldığı için kayıt sırasında vadesi geçmiş borç oluşabilir.

## Sözleşme v2 ve SMS onayı (2026-12-13)

İlk v2 kayıtları `2026-12-13-v2` sürüm/tarih ve Ek-1/Ek-2 DOCX kopyalarıyla oluşturulur. `contract_versions`, `contract_v2`, `contract_approval` modülleri; migration `abonelik.0026/0027`. Önemli hükümler kabulü + süreli, deneme/gönderim sınırlı SMS kodu; sürüm, hash, IP, cihaz ve zaman kanıtı. Onaylı koşullar/planlar düzenlenemez. Ek-2 yüklemesi ana sözleşmenin onayını değiştirmez. DOCX ve PDF çıktıları LibreOffice gerektirmez. SMS onayı yapılandırma yokken kapalıdır. [Netgsm kurulumu](#netgsm).

## Abonelik sözleşmesi ve sponsorluk mali akışı (2026-11-08)

Kullanıcı incelemesi düzeltmesi: `pharmacies.0019` fiziksel seri envanterini, `abonelik.0025` ödeme planı-cihaz bağını ekler. Provizyon ve mevcut kiosk eşleştirmesi aynı atomik servisle yapılır. Kaynak DOCX'ler SHA-256 kaydıyla `backend/contract_templates` içinde saklanır; yeni sürümde görüntüleme tam doldurulan DOCX'ten HTML üretir. Admin ve eczacı indirmesi aynı üreticiyi kullanır; eczacı sorgusu kendi eczanesiyle sınırlanır. Ek-2 manuel 4/5/7 bölümleri ve Ek-1 sabit paket/teyit hükümleri korunur. Bölge/tarife API'sinde kullanıcıdan kod istenmez.

`abonelik.0020`–`0024` geçişleri tahsis cihazlarını, kesim, hizmet ve vergi alanlarını, resmi tatil takvimini ve ayrı fatura kayıtlarını ekledi. `LEGACY` ve `2026-EK1` kayıtlarının belge sürümü korunur. Eski şablonlardaki 7 iş günü ifadesi güncel kullanım takvimine uygulanmaz. Otomatik kesimde kullanım bedeli ile cihaz planları ayrı faturalanır. Manuel işlemde aynı dönem için birleşik fatura oluşturulabilir.

`campaigns` migration 0036-0037; tarihli bölge/tarife, kampanya tarife snapshot'ı, sponsor tahsilatı, değişmez hesap özeti ve eczane katkı hakedişini ekler. Katkı havuzu fiili brüt tahsilatın %15'idir; hizmet aralığını kapsayan abonelik faturası ve mevcut cihaz atama tarihçesi üzerinden cihaz-gün oranıyla dağıtılır. Öteleme günleri paydaya girmez ve geriye dönük hak doğurmaz; teknik fatura eksikliğinde hesap hata vererek bekler. Bölge paydası yalnız yayın atamalarıyla daraltılmaz. Eczane faturası tebliğinden 15 gün sonra katkı ödeme vadesi üretilir. Hesaplanmış tahsilat değiştirilemez; sıfır sonuç da kesin hesap olarak korunur. Ara bildirim, mahsup, iade ve eksik cihaz geçmişiyle ilgili açık işler kod inceleme raporunda listelenir.

## İş takibi dosyaları (2026-11-07)

`apps.gorevler.GorevDosya` (migration 0004): Gorev FK, özgün ad, object_key, MIME, boyut ve BaseModel audit alanları. Dosyalar mevcut StorageService ile RustFS `is-takip/<gorev_id>/<uuid>.<ext>` altında tutulur. Uygulama TTL/expiration veya presigned URL kullanmaz. Bucket lifecycle kurallarının `is-takip/` nesnelerini silmemesi gerekir; bu altyapı ayarı dağıtımda kontrol edilmelidir. Genel/public medya proxy'sine açılmaz; tüm dosya işlemleri IsSuperAdmin kontrolündedir. İş silindiğinde dosya metadata'sı cascade silinir, RustFS nesnesi otomatik silinmez.

PDF, DOC/DOCX, XLS/XLSX; dosya başına 25 MB. Uzantı + dosya imzası/OOXML girdileri doğrulanır; OOXML açılmış toplam boyutu 100 MB ile sınırlıdır. Bu kontrol tam Office uyumluluk veya antivirüs taraması değildir. DOCX önizleme yalnız metin döndürür (document.xml en fazla 5 MB, ilk 2000 paragraf); bozuk/şifreli belgeler indirerek açılır.

**Amaç:** Merkezi API servisi, kampanya/creative/playlist yönetimi, kullanıcı/eczane/ürün veritabanı, duyuru/nöbet akışları ve kiosk senkronizasyon endpoint'leri.

---

## When To Read This File

- Yeni backend endpoint eklerken
- Model/migration değişiklikleri için
- API contract sorunlarında
- Kiosk senkronizasyon problemlerinde
- Kampanya/playlist mantığı değişikliklerinde

---

## Gerekçeli fatura düzeltmeleri (2026-11-03)

- `apps/abonelik/invoice_corrections.py`: iptal / mevcut kalemleri güncel bedellerle yeniden oluşturma / hatalı tahsilat kaydını geri alma. İşlemler yalnız SuperAdmin; neden ve fatura sürümü zorunlu. Fatura satırı transaction boyunca kilitlenir; `ode_fatura` da aynı kilidi kullanır.
- Migration `abonelik.0018`: `Fatura.iptal_nedeni/iptal_tarihi`, `Odeme.geri_alinma_tarihi/geri_alma_nedeni`, `FaturaIslem` (neden, kullanıcı, tarih, önceki/sonraki JSON snapshot). UoW üzerinden audit/version yazılır. Fiziksel fatura silme API'si yoktur.
- Yeniden oluşturma aynı fatura kimliği/dönemi/vadesi ve kalemlerin taksit sırasını korur; yeni cihaz kalemi eklemez. Önizleme hash'i sunucuda tekrar hesaplanır; eski önizleme reddedilir. Ödenmişte yeni tutar tahsilattan farklıysa önce gerekçeli tahsilat geri alma gerekir; eşitse ödeme korunur.
- İptal borç/erişim kilidine dahil edilmez; otomatik üretim aynı fatura kaydı nedeniyle tekrar kesmez. Geri alınmış ödeme geçmişte kalır, geçerli tahsilat toplamına dahil edilmez. Tahsilat geri alma banka iadesi gerçekleştirmez. Kiosk modülleri etkilenmez.

## Important Source Files

- Fiyat varsayılanları (2026-11-03): `FiyatTanimi.abonelik_kdv_orani/cihaz_kdv_orani` (%0/1/10/20, eski kayıtlarda %0; migration 0019). Yeni standart sözleşmede eksik bedel/KDV/ceza alanları başlangıç tarihinde geçerli tanımdan kopyalanır; açıkça gönderilen 0 korunur, mevcut sözleşmeler değiştirilmez. Yeni cihaz planında eksik KDV tanımdan tamamlanır. Talep onayında da aynı KDV fallback'i uygulanır.
- Sözleşme dijital onay kuralı `Sozlesme.onay_gerekli` üzerinden hesaplanır: yalnız `DIJITAL` + boş `eczaci_onay_tarihi`. `ISLAK` sözleşmeler, eski kayıtlarda tarih boş olsa bile onay beklemez; eczacı onay endpoint'i/servisi bu kayıtlarda değişiklik yapmadan döner. Admin bekleyen sayacı yalnız dijital kayıtları sayar. Sahte onay tarihi üretilmez; migration/backfill gerekmez (2026-11-03).

- `backend/core_api/settings.py` — Django ayarları, env config
- `backend/core_api/urls.py` — Root URL routing
- `backend/apps/campaigns/models.py` — Campaign/Creative/KioskSponsorship/Playlist models
- `backend/apps/campaigns/views_v2.py` — DOOH v2 API views
- `backend/apps/campaigns/services/sponsorship_engine.py` — Tek yerleşim motoru (plan/persist/kapasite/simülasyon)
- `backend/apps/products/models.py` — Kategori/Soru/EtkenMadde models
- `backend/apps/pharmacies/models.py` — Eczane/Kiosk models
- `backend/apps/pharmacies/auth.py` — Kiosk authentication (tek `KioskAppKeyAuthentication`)
- `backend/apps/kiosk_api/` — Kiosk API facade (`/api/kiosk/v1/`; bootstrap + operasyonel endpoint'ler)
- `backend/apps/analytics/models.py` — OturumLogu/PlayLog models
- `backend/apps/barkod_logo/` — Barkod Logo Yönetimi *(2026-08-11, DOOH'dan bağımsız)*
- `backend/apps/destek/` — Görüş ve Destek (ticket) sistemi *(2026-08-15)*
- `backend/apps/gorevler/` — Admin-only İş Takibi (başlık/içerik/durum/atanan admin) *(2026-09-13)*
- `backend/apps/announcements/models.py` — Genel/sistem duyurusu, occurrence okuma ve nöbet ay/gün modelleri
- `backend/apps/announcements/services.py` — Europe/Istanbul recurrence ve sabit nöbet uyarısı kuralları
- `backend/apps/announcements/views.py` — Admin, eczacı aktif duyuru ve nöbet takvimi endpoint'leri
- `backend/apps/abonelik/` — Abonelik/sözleşme, cihaz taksit ve kullanım bedeli faturalandırma + erişim kilidi *(2026-10-01)*
- `backend/apps/abonelik/services.py` — Faturalandırma üretimi, ödeme, gecikme/erişim kuralları (GRACE_DAYS=7)
- `backend/apps/abonelik/jobs.py` — `gunluk_faturalandirma` (scheduler, her gün 02:00 UTC)

---

## Teknoloji ve Giriş Noktası

- **Framework:** Django 5 + djangorestframework
- **Auth:** `djangorestframework-simplejwt` (httpOnly çerez tabanlı JWT) + Kiosk auth (yalnız App Key + MAC — `Authorization: AppKey` + `X-Kiosk-MAC`)
- **DB:** PostgreSQL (prod), SQLite (dev)
- **Entrypoint:** `backend/manage.py` (Django CLI), `core_api/wsgi.py` (WSGI), `core_api/asgi.py` (ASGI)
- **Settings:** `core_api/settings.py` (env: `DJANGO_DEBUG`, `DJANGO_SECRET_KEY`, `DB_*`, `ALLOWED_HOSTS`)
- **URLs:** `core_api/urls.py` (root routing)

**Çalıştırma:**
```
python manage.py runserver              # Dev
gunicorn core_api.wsgi --bind 0.0.0.0:8000  # Prod
```

---

## Controller / Route Yapısı

| Endpoint | View | Auth | Açıklama |
|----------|------|------|----------|
| `/api/auth/token/` | `CookieTokenObtainPairView` | Public | JWT login (httpOnly çerez) |
| `/api/auth/token/refresh/` | `CookieTokenRefreshView` | Public | Token yenileme |
| `/api/auth/logout/` | `CookieLogoutView` | JWT | Çerez temizleme |
| `/api/lookups/` | `apps.lookups.urls` | JWT/Kiosk | Il/Ilce/Cinsiyet/YasAraligi sabitleri |
| `/api/users/` | `apps.users.urls` | JWT | Kullanıcı CRUD |
| `/api/pharmacies/` | `apps.pharmacies.urls` | JWT | Eczane/Kiosk CRUD, provisioning yönetimi |
| `/api/products/` | `apps.products.urls` | JWT | Kategori/Soru/EtkenMadde/Danışma CRUD |
| `/api/analytics/` | `apps.analytics.urls` | JWT | Session log raporlama |
| `/api/campaigns/` | `apps.campaigns.urls` | JWT (SuperAdmin) | Campaign/Creative/KioskSponsorship yönetimi |
| `/api/campaigns/v2/*` | `apps.campaigns.views_v2` | JWT (SuperAdmin) | DOOH v2 API (sponsorship-kiosks, playlist, idle-contents) |
| `/api/kiosk/v1/bootstrap/` | `kiosk_api.KioskBootstrapView` | Fleet+HMAC | Provisioning; App Key döner |
| `/api/kiosk/v1/identity/enroll/` | `kiosk_api.KioskIdentityEnrollView` | AppKey+MAC | Kalıcı device_id tek-seferlik bağlama |
| `/api/kiosk/v1/ping/` | `kiosk_api.KioskPingView` | AppKey+MAC | Playlist versiyonu kontrolü |
| `/api/kiosk/v1/sync/` | `kiosk_api.KioskSyncView` | AppKey+MAC | Creative + idle içerik (`idle_contents`) + cihaz ayarları (`device_config`) + lookup |
| `/api/kiosk/v1/catalog/` | `kiosk_api.KioskCatalogView` | AppKey+MAC | Kategori/soru/etken madde/danışma |
| `/api/kiosk/v1/playlist/` | `kiosk_api.KioskPlaylistView` | AppKey+MAC | Günlük playlist |
| `/api/kiosk/v1/sessions/` | `kiosk_api.KioskSessionsView` | AppKey+MAC | Oturum outbox, istek `{items:[...]}`; kiosk QR'ını doğrular, `qr_kodu` yoksa 8 karakterlik kod üretir; response: `{results:[{idempotency_key,status,qr_kodu}]}` |
| `/api/kiosk/v1/proof-of-play/` | `kiosk_api.KioskProofOfPlayView` | AppKey+MAC | Bulk PlayLog ingest |
| `/api/kiosk/v1/diagnostics/` | `kiosk_api.KioskDiagnosticsView` | AppKey+MAC | Diagnostic (DB'ye yazılmaz) |
| `/api/barkod-logo/logolar/` | `barkod_logo.BarkodLogoViewSet` | JWT (SuperAdmin) | Barkod Logo CRUD (DELETE=405) |
| `/api/barkod-logo/upload-gorsel/` | `barkod_logo.BarkodLogoGorselUploadView` | JWT (SuperAdmin) | PNG yükleme (336×336, ≤1MB, no alfa, gri tonlu) |
| `/api/destek/parametreler/` | `DestekParametresiListView` | JWT | Aktif destek parametreleri (TALEP_TURU/ALAN/ALT_KONU/DURUM) |
| `/api/destek/talepler/` | `DestekTalebiViewSet` (list/create) | JWT | Liste: admin=tümü, eczacı=kendi eczanesi; filtrelenebilir, sayfalı |
| `/api/destek/talepler/{id}/` | `DestekTalebiViewSet` (retrieve) | JWT | Detay + yorumlar |
| `/api/destek/talepler/{id}/yorum-ekle/` | `DestekTalebiViewSet.yorum_ekle` | JWT | Yorum ekle; durum otomatik geçişi |
| `/api/destek/talepler/{id}/durum-degistir/` | `DestekTalebiViewSet.durum_degistir` | JWT (SuperAdmin) | Admin durum değişikliği |
| `/api/destek/talepler/yeni-sayisi/` | `DestekTalebiViewSet.yeni_sayisi` | JWT (SuperAdmin) | YENI sayısı (badge) |
| `/api/is-takip/gorevler/` | `GorevViewSet` (list/create/update/delete) | JWT (SuperAdmin) | İç iş takibi; başlık, içerik, durum, atanan admin |
| `/api/announcements/admin/` | `AdminAnnouncementViewSet` | JWT (SuperAdmin) | Genel duyuru CRUD; sistem duyurusunda sınırlı PATCH |
| `/api/announcements/me/active/` | `ActiveAnnouncementsView` | JWT (Eczacı) | Bugünkü hedeflenmiş occurrence ve sistem uyarıları |
| `/api/announcements/{id}/read/` | `MarkAnnouncementReadView` | JWT (Eczacı) | Bugünkü occurrence için okundu kaydı |
| `/api/abonelik/sozlesmeler/` | `SozlesmeViewSet` | JWT (SuperAdmin) | Sözleşme oluşturma, düzenleme ve arşivleme. Yeni standart sözleşmeler 24 ay + öteleme. |
| `/api/abonelik/sozlesmeler/{id}/cihaz-plani/` | `SozlesmeViewSet.cihaz_plani` | JWT (SuperAdmin) | Cihaz ödeme planı upsert (PUT) |
| `/api/abonelik/sozlesmeler/{id}/uzat/` | `SozlesmeViewSet.uzat` | JWT (SuperAdmin) | Sözleşme uzatma (standart ay / demo gün) |
| `/api/abonelik/sozlesmeler/{id}/gecmis/` | `SozlesmeViewSet.gecmis` | JWT (SuperAdmin) | Uzatma tarihçesi + eczane sözleşme zinciri |
| `/api/abonelik/talepler/` | `SozlesmeTalebiViewSet` | JWT (SuperAdmin) | Sözleşme talepleri (+`{id}/karar/`, `bekleyen-sayisi/`) |
| `/api/abonelik/odemeler/` | `OdemelerView` | JWT (SuperAdmin) | Ödeme geçmişi (tarihçe) |
| `/api/abonelik/taleplerim/` | `TaleplerimView` | JWT (Eczacı) | Kendi talepleri (GET+POST) |
| `/api/abonelik/odemelerim/` | `OdemelerimView` | JWT (Eczacı) | Kendi ödeme geçmişi |
| `/api/abonelik/hareketlerim/` | `HareketlerimView` | JWT (Eczacı) | Sözleşme hareketleri (tarihçe) |
| `/api/abonelik/faturalar/` | `FaturaViewSet` | JWT (SuperAdmin) | Tüm faturalar (filtre: eczane, durum) |
| `/api/abonelik/faturalar/{id}/ode/` | `FaturaViewSet.ode` | JWT (SuperAdmin) | Manuel tahsilat işaretleme |
| `/api/abonelik/hesabim/` | `HesabimView` | JWT (Eczacı) | Sözleşme + cari borç özeti + erişim durumu |
| `/api/abonelik/faturalarim/` | `FaturalarimView` | JWT (Eczacı) | Kendi eczanesinin faturaları |
| `/api/abonelik/faturalarim/{id}/ode/` | `FaturaOdeView` | JWT (Eczacı) | Kendi faturasını öder (mock tahsilat) |
| `/api/announcements/duty/` | `DutyCalendarView` | JWT (Eczacı) | Ay bazlı nöbet günü / nöbetim yok kaydı |
| `/api/analytics/sessions/{id}/mark-reviewed/` | `OturumLoguMarkReviewedView` | JWT (Eczacı) | Tarihsel eczane scope'unda idempotent `BEKLIYOR -> INCELENDI` ("Okutuldu") |
| `/api/analytics/dashboard-series/` | `DashboardSeriesView` | JWT (Admin/Eczacı) | İstanbul zamanıyla aylık/haftalık etkileşim ve satış serileri |
| `/api/pharmacies/kiosks/{id}/transfer/` | `KioskViewSet.transfer` | JWT (SuperAdmin) | Transaction'lı eczane taşıma ve atama geçmişi |
| `/api/announcements/admin/duty/` | `AdminDutyCalendarView` | JWT (SuperAdmin) | Eczane+ay bazlı salt-okunur nöbet görünümü |

**RBAC:** `IsSuperAdmin`, `IsPharmacist`, `IsKiosk` permission sınıfları mevcut.

---

## Service / Repository / DB Erişim Yapısı

- **ORM:** Django ORM (models.py dosyalarında tanımlı)
- **Transaction:** `apps.core.uow.UnitOfWork` (Unit of Work pattern, manuel transaction yönetimi)
- **Scheduler:** `apps.campaigns.services.scheduler` modülü (playlist üretimi, slot hesaplama)
  - `generate_for_kiosk(date, kiosk_id)` → Kiosk için günlük playlist üretir
  - `available_seconds(date, hour, kiosk_id)` → Slot kapasitesi hesaplama
  - `simulate_campaign_capacity(campaign_id, date)` → Kampanya kapasite simülasyonu
- **Background Jobs:** `django_apscheduler` (playlist üretimi async job'ları için)

**Service katmanı:** Şu an modeller arasında direkt ORM çağrıları var; servis katmanı kısıtlı. Çoğu iş logic view'lerde.

---

## Ana Entity / Model Yapısı

### Core (`apps.core`)
- `BaseModel`: olusturulma_tarihi, olusturan, guncellenme_tarihi, guncelleyen, surum (tüm iş modellerinin base'i)
- `LookupModel`: id + BaseModel (tüm lookup'ların base'i)

### İş Takibi (`apps.gorevler`)
- `Gorev`: `baslik`, sınırsız uzun metin `icerik` (`TextField`), `durum` (`YENI|INCELENIYOR|YAPILDI|YAPILMADI|IPTAL`), `atanan_kullanici` (yalnız superadmin), BaseModel alanları
- `db_table`: `gorevler`
- Liste/detay/oluşturma/güncelleme/silme API'si yalnız `IsSuperAdmin` ile açılır; `atanan_kullanici` alanı kullanıcı yönetiminden gelen aktif süper adminlerle sınırlıdır

### Lookups (`apps.lookups`)
- `Il`: Şehirler
- `Ilce`: İlçeler (il FK)
- `Cinsiyet`: Cinsiyet sabitleri (Kadın, Erkek, Diğer)
- `YasAraligi`: Yaş aralıkları (0-17, 18-24, 25-34, vb.)

### Users (`apps.users`)
- `EisaUser`: Django AbstractUser, rol (superadmin/pharmacist), eczane FK

### Pharmacies (`apps.pharmacies`)
- `Eczane`: Eczane (il/ilce, ad, sahip, telefon, aktif)
- `Kiosk`: Kiosk cihaz (eczane FK, mac_adresi, **device_id** (UUID, unique, nullable), uygulama_anahtari, aktif, is_online, son_goruldu, last_playlist_version, **kiosk_build_number**). Cihaz-bazlı iş zamanlayıcıları: `interaction_timeout_seconds` (20), `idle_content_min_seconds` (10), `idle_content_max_seconds` (12), `idle_content_refresh_seconds` (300), ilk ses `idle_audio_delay_seconds` (1200) ve sonraki sesler `idle_audio_repeat_seconds` (300). Idle ses kuralı `idle_audio_schedule_mode` (`BUSINESS_HOURS`: 08:00–19:00 İstanbul, `ALL_DAY`: 24 saat) ve `idle_audio_play_on_duty` ile belirlenir; nöbet işareti mesai içi kuralında nöbet gününü 24 saatlik istisna yapar. `idle_audio_enabled` listeyi açıp kapatır; `idle_audio_countdown_visible` (default `false`) kiosk ekranındaki ses sayacının görünürlüğünü belirler. Dosyalar sıralı `KioskIdleAudio` kayıtlarıdır. device_id ilk enrollment'ta tek-seferlik bağlanır, değiştirilemez.
- `EczaneSesi` *(2026-12-31)*: Eczacının yüklediği ses (eczane başına en fazla 5; `EN_FAZLA`). `mod`: `SAATLI` / `DONGU` / `IKISI`; `araliklar` (`[{baslangic, bitis, adet}]`: 9–19 arası 5 kez; en fazla 6, çakışmaz, saatte en fazla 2), `gunler` (ISO 1–7), `aktif` (eczacı tercihi), `engellendi` + `engel_nedeni` (yönetici kararı). `calma_saatleri` aralıkları eşit dağıtılmış saatlere açar. Eczanenin tüm kiosklarında çalar; ön onay yoktur. `Eczane.ses_kapali` + `ses_kapatma_nedeni` eczanenin seslerini tümden kapatır.
- `KioskEczaneAtama`: Kiosk/eczane, başlangıç-bitiş zamanı, neden ve taşıyan admin. `bitis_zamani IS NULL` için kiosk başına partial unique constraint vardır; `Kiosk.eczane` yalnız güncel pointer'dır.
- `KioskProvisioningRequest`: Kayıtsız kiosk onay talebi (UUID pk, mac_adresi, **device_id** (max 36, partial-unique non-empty), hostname, device_metadata JSON, status PENDING/APPROVED/REJECTED, last_seen_at, request_count, approved_by/at, rejected_by/at, rejection_reason, kiosk FK nullable). Onay anında `device_id` `Kiosk.device_id`'ye aktarılır. **Raw fleet_key/provision_secret saklanmaz.**

### Analytics (`apps.analytics`) *(updated 2026-08-11)*
- `OturumLogu`: Anonim session; olay anındaki `eczane` snapshot FK'si authoritative'dir. Satış iş akışı `status` (`0 BEKLIYOR`, `1 INCELENDI` — etiket/panel adı **"Okutuldu"**: eczacı QR'ı okutunca set edilir, `2 SATIS_YAPILDI`, `3 SATIS_YAPILMADI`) ve sonuç zamanı `result_at` ile tutulur. Nullable Boolean `sold` yalnız geriye uyumluluk alanıdır ve merkezi satış service'i dışında yazılmaz.
- `OturumCevap`: Normalize cevaplar.
- `OturumOnerilenEtkenMadde`: Normalize önerilen etken maddeler.

### Barkod Logo (`apps.barkod_logo`) *(new 2026-08-11 — DOOH sisteminden tamamen bağımsız)*
- `BarkodLogo`: Kiosk fiş baskısında e-ISA başlığının yerini alacak logo. UUID PK, ad, media_url, object_key, checksum, baslangic_zamani, bitis_zamani, aktif, gunluk_baski_limiti (nullable ≥1), hedef_eczaneler/hedef_iller/hedef_ilceler/hedef_bolgeler M2M (2026-12-15; boş = tüm kiosklar; eski hedef_kiosklar kaldırıldı).

### Destek (`apps.destek`) *(new 2026-08-15)*
- `DestekParametresi`: Tek parametrik tablo. grup (TALEP_TURU/ALAN/ALT_KONU/DURUM), kod (unique, uygulama kodu), ad, ust_parametre (self-FK nullable PROTECT), sira, aktif. Pasif parametre fiziksel silinmez.
- `TalepSayac`: `yil` PK, `son_sayi`. `select_for_update()` ile concurrency-safe ticket no üretimi (`EISA-YYYY-NNNNNN`).
- `DestekTalebi`: Eczane destek talebi. talep_no (unique), eczane FK (PROTECT), olusturan_kullanici FK (PROTECT), talep_turu/alan/alt_konu/durum FK (PROTECT, DestekParametresi), kiosk FK (PROTECT nullable), aciklama (max 1000), son_hareket_tarihi.
- `DestekYorumu`: Append-only yorum. talep FK (CASCADE), yorum_metni (max 1000). Yazar bilgisi BaseModel.olusturan alanından (SET_NULL) gelir.
- **Fiziksel silme kapalı** (DELETE → 405). Geçmiş `OturumLogu.barkod_logo` kayıtları PROTECT ile korunur.
- **PNG doğrulama** (yükleme endpoint'inde): 336×336 px, ≤1 MB, gri tonlu (RGB/RGBA için piksel piksel R=G=B kontrolü), şeffaf piksel yok (alpha channel + tRNS). stdlib (struct, zlib) — Pillow gerektirmez.
- Catalog: `GET /api/kiosk/v1/catalog/` artık `barkod_logolar` snapshot içerir (aktif + bitis > now + hedef kiosk filtreli). Gelecek tarihli aktif logolar önceden dağıtılabilir.
- Migrations: `barkod_logo/0001_initial`, `barkod_logo/0002_alter_*`, `analytics/0014_oturumlogu_barkod_logo`

### Products (`apps.products`)
- `Kategori`: Şikayet kategorisi (ad, **ad_en** *(2026-09-29, TR/EN)*, slug, ikon, hedef_cinsiyet, hedef_yas_araliklari M2M, bagli_kategori self-FK, **sira**). `sira` minimum `1` ve `bagli_kategori_id` bağlamında unique: kök kategorilerde yalnızca aynı düzeydeki root'lar arasında benzersiz; alt kategorilerde yalnızca aynı parent altında unique. Model `ordering = ("bagli_kategori_id", "sira", "ad")` ile kiosk ve admin görünümlerini aynı sıraya bağlar.
- `Danisma`: Eczacıya danışma kategorisi (ad, **ad_en**, slug, ikon, ust_kategori self-FK)
- `Soru`: Kategori sorular (kategori FK, metin, **metin_en**, sira, hedef_cinsiyet, hedef_yas_araliklari M2M, hedef_etken_maddeler M2M)
- `Cevap`: Soru cevapları (soru FK, metin, **metin_en**, sira)
- `CevapEtkenMadde`: Cevap ile etken madde ilişkisi (cevap FK, etken_madde FK, aktif)
- `EtkenMadde`: Etken madde (ad, slug, aktif)
- **Dil (i18n):** `_en` alanları boşsa kiosk Türkçe alana geri döner. Migration `products/0013_add_english_translations`. Catalog/sync + admin serializer'lar `_en`'i yayınlar; kiosk edge SQLite'ta karşılık gelen `_en` kolonları tutulur.

### Announcements (`apps.announcements`) *(2026-08-18)*
- `Announcement`: `GENERAL|SYSTEM`; başlık, mesaj, aksiyon etiketi, seviye ve aktiflik. Genel kayıtlar `ONCE|DAILY|WEEKLY|MONTHLY`, tarih aralığı, aylık mod ve `ALL|PROVINCE|DISTRICT|PHARMACY` hedefi taşır.
- `AnnouncementRead`: `(announcement, user, occurrence_date)` unique; okuma durumu recurrence occurrence bazındadır.
- `PharmacyDutyMonth`: `(pharmacy, month)` unique; `month` ayın ilk günü, `has_no_duty` beyanı ve BaseModel audit alanları.
- `PharmacyDutyDay`: `(duty_month, date)` unique; tarih seçili ay içinde olmak zorundadır ve BaseModel audit alanlarını taşır. Geçmiş günler API'de değiştirilemez.
- Migration `announcements.0001_initial`, `DUTY_NEXT_MONTH_MISSING` ve `DUTY_CURRENT_MONTH_MISSING` kayıtlarını `system_key` üzerinden idempotent `get_or_create` ile seed eder.

### Campaigns (`apps.campaigns`) *(2026-10-16 cihaz bazlı yeniden tasarım)*
- `Campaign` (Sponsorluk): Sponsorluk kampanyası (id UUID, `advertiser_name` [serbest metin, blank], name, start_date, end_date, status [ACTIVE/PAUSED/COMPLETED]). Türetilen `effective_state` (ACTIVE & henüz başlamamış → SCHEDULED). Tablo `dooh_campaigns`. **Kaldırıldı:** target_scope, follows, priority, advertiser_id, target_pharmacies, is_guaranteed, impression_goal, frequency_cap_per_hour.
- `Creative`: Kampanyaya ait medya (campaign FK, media_url [IdleScreen portrait, kalıcı], **active_media_url** [AdStrip alt alan ~1080x768, blank], duration_seconds [1..60 DB constraint; grid {15,30,45,60} `is_grid_compliant`], name, checksum, object_key [S3 key], active_object_key).
- `KioskSponsorship` (tablo `dooh_kiosk_sponsorships`): Bir sponsorluğun bir kiosk'a atanması. Alanlar: kiosk FK, campaign FK, `window_start_minute` [0..1439], `window_end_minute` [1..1440, exclusive, > start], `count` [≥1, pencere içinde günlük toplam gösterim], `active_weekdays` [JSON ISO 1-7, null/[]=her gün], `start_date`/`end_date` [opsiyonel DateField, kampanya aralığıyla kesişir], `is_active`. Unique(kiosk, campaign) + pencere/count CheckConstraint'leri. **ScheduleRule/DeliveryRule/PlanningRun/CampaignTotalAllocation/KioskDayQuota/CampaignTarget/KioskDesiredBundle yerini aldı** (migration 0033 veri temizliği + 0034 şema).
- `Playlist`: Kiosk için üretilmiş playlist (kiosk FK, target_date, target_hour [Istanbul yereli], loop_duration_seconds [60], version; unique kiosk+date+hour).
- `PlaylistItem`: Playlist öğeleri (playlist FK, creative FK [creative-only; `clean()` creative zorunlu], playback_order, estimated_start_offset_seconds [saat-mutlak 0..3599]).
- `IdleScreenContent` *(2026-08-16)*: Bekleme ekranı başlık/metin idle içeriği — "İçerik Yönetimi" (id BigAutoField, `baslik` [CharField≤250, serializer ≤100], **`baslik_en`** *(2026-09-29, TR/EN, blank)*, `metin` [CharField≤1000, serializer ≤300], **`metin_en`** *(blank)*, `aktif` [bool default True], `kategori` FK nullable, olusturulma/guncellenme_tarihi). Tablo `dooh_idle_screen_contents`. Boş `_en` → kioskta Türkçe alana döner. Medya/HTML YOK, düz metin. Eski `HouseAd` modeli kaldırıldı (migration 0027).
- `PlayLog`: Sponsorluk gösterim logu / proof-of-play (kiosk FK, creative FK nullable SET_NULL, played_at, duration_played, play_event_id [nullable UUID, idempotency], status [STARTED/COMPLETED/FAILED/INTERRUPTED], occurred_at/received_at).
- `GenerationJob`: Async playlist üretim job'u + DB-backed queue (id UUID, target_date, kiosk FK nullable [NULL=tüm aktif kiosk], status [PENDING/RUNNING/DONE/FAILED/RETRY], triggered_by [manual/nightly/campaign_change], payload JSON, attempt_count/max_attempts, worker_id/lock_expires_at, dedupe_key `kd:{kiosk_id}:{date}`).
- `PharmacyCampaign` *(2026-07-31, 2026-08-01)*: Eczacı paneli kampanyası (id UUID, name, media_url, object_key, start_at, end_at, duration_seconds [izin: 15/30/60], is_active, target_pharmacies M2M Eczane, target_iller M2M Il, target_ilceler M2M Ilce, target_bolgeler M2M Bolge [2026-12-15]). Kiosk DOOH sisteminden **bağımsız**. Feed: OR mantığıyla; hiç hedefi olmayan feed'e girmez. Migration 0022+0024.

**Sözleşme değişiklikleri:**
- `POST /api/campaigns/upload-media/` (DOOH_PERSISTENT_MEDIA_URL=True): `{object_key, media_url, checksum, url[alias]}` döner; presigned URL üretilmez.
- `Creative` API: `duration_seconds` 1..60; grid uyumu {15,30,45,60}.
- `IdleScreenContent` API *(2026-08-16)*: `GET/POST/PUT/PATCH/DELETE /api/campaigns/v2/idle-contents/` (JWT SuperAdmin, router basename `dooh-idle-content`); serializer alanları `id, baslik, baslik_en, metin, metin_en, aktif, kategori, created_at, updated_at`. Eski `/api/campaigns/v2/house-ads/` viewset kaldırıldı.
- Yerleşim: `apps/campaigns/services/sponsorship_engine.py` tek homojen deterministik motor (plan_day / plan_kiosk_day / persist_day / validate_kiosk / probe_window / simulate_scenario). Eski `scheduler.py`, `placement_engine_v2.py`, `activation_service.py`, `quota_service.py`, `follows_service.py` **kaldırıldı**. PricingMatrix / PlaylistTemplate / HourPlan / DayPlan **kaldırıldı**.
- **Eczane paneli sponsorlukları** *(2026-12-13, kiosk sponsorluğundan ayrı)*: `PharmacyCampaignGosterim` (Eczacı Ekran gösterim sayacı, `services/panel_gosterim.py`); `UrunKutusuKampanyasi` + `SponsorUrun` + `OturumSponsorUrun` (QR detayında ürün kutuları; seçim ve eşit pay sayacı `services/urun_kutusu.py`, API `views_urun.py`). Tarife/tahsilat/katkı payı/playlist ile ilişkisi yoktur. Ayrıntı `08-dooh-advertising.md`.
- **Sponsorluk hedeflemesi** *(2026-12-15)*: Tüm sponsorluklar eczane/il/ilçe/bölge ile hedeflenir; ortak kural `services/hedefleme.py`. Kiosk sponsorluğunda `Campaign.hedef_*` + varsayılan plan (`plan_*`) → `services/hedef_atama.py` hedefteki kiosklara `KioskSponsorship(otomatik=True)` oluşturur/günceller/kaldırır; kapasite doluysa `OtomatikAtamaSorunu`. Tetikler: kampanya/bölge view'ları, `Kiosk` post_save sinyali, eczane güncelleme, kiosk taşıma/takvim PUT/kopyalama, `nightly_generate`. Migration `campaigns.0039_sponsorluk_hedefleme`, `barkod_logo.0004_eczane_il_ilce_bolge_hedefi`.

### Analytics (`apps.analytics`)
- `OturumLogu`: (see above — updated 2026-07-20)

### Audit (`apps.audit`)
- `AuditLog`: Model değişiklik loglama (model_type, object_id, action, user FK, timestamp, old_values JSON, new_values JSON)

### Abonelik (`apps.abonelik`) *(new 2026-10-01)*
- `Sozlesme`: Eczane hizmet sözleşmesi (eczane FK PROTECT, **tur [DEMO/STANDART]**, sozlesme_tipi_ay [12/24/36, standartta], **demo_gun [1..30, demo'da]**, baslangic_tarihi, oteleme_ay, aylik_kullanim_bedeli [def 3900], durum [**AKTIF/IPTAL** — girişte AKTIF, iptalde IPTAL], **ek_ay_toplam/ek_gun_toplam** [uzatma birikimi], **onceki_sozlesme FK self** [tarihçe zinciri], notlar). Türetilen: `toplam_ay`, `toplam_gun`, `bitis_tarihi` (demo: gün, standart: ay), `kalan_gun`, **`suresi_doldu`** (AKTIF & bitiş geçmiş), **`etkin_durum` [AKTIF/SURESI_DOLDU/IPTAL]** (türetilir — ayrı "tamamlandı" durumu YOK).
- `SozlesmeUzatma`: Sözleşme uzatma tarihçesi (sozlesme FK CASCADE, ek_ay/ek_gun, neden, audit). Standart=ay, demo=gün; demo toplamı 30 günü aşamaz.
- `SozlesmeTalebi`: Eczacı sözleşme talebi (eczane FK, talep_tipi [YENI/UZATMA/IPTAL], durum [BEKLIYOR/ONAYLANDI/REDDEDILDI], hedef_sozlesme FK, istenen_tur/istenen_tip_ay/istenen_demo_gun/ek_ay/ek_gun, aciklama, red_nedeni, karar_veren, olusan_sozlesme). Admin onayında uygulanır.
- `CihazOdemePlani` yeni satışlarda 1–6 taksit destekler. Peşin satış 1 taksittir. Ekran boyutu ve taksit sayısı sözleşmedeki `cihaz_fiyatlari_snapshot` tablosundan birim toplam bedeli belirler. Son taksit yuvarlama farkını kapatır. Mevcut uzun vadeli kayıtlar korunur.
- `Fatura`: Cariye borç kalemi (eczane FK PROTECT, sozlesme/cihaz_plani FK SET_NULL, tip [KULLANIM_BEDELI/CIHAZ_TAKSIT], donem [YYYY-MM], taksit_no nullable, tutar, vade_tarihi, durum [BEKLIYOR/ODENDI/GECIKTI/IPTAL], odenme_tarihi, aciklama). Partial unique constraint: taksit_no dolu iken (eczane,tip,donem,taksit_no); NULL iken (eczane,tip,donem) — idempotent üretim.
- `Odeme`: Tahsilat kaydı (fatura FK CASCADE, tutar, yontem [KREDI_KARTI/OTOMATIK_CEKIM/MANUEL], odeme_tarihi). Mock; gerçek gateway çağrısı yok — tek entegrasyon noktası `services.ode_fatura`.

---

## Kategori, Sponsorluk, Kiosk, Log/Session İle İlgili Backend Mantığı

### Kategori Akışı
1. SuperAdmin → web_panels MedicalLogic → `POST /api/products/categories/` → `Kategori` model kaydı
2. Kiosk → `GET /api/kiosk/v1/catalog/` → backend kategorileri çeker (`products.Kategori.objects.filter(aktif=True)`)
3. Backend → kategorileri + hedef_cinsiyet + hedef_yas_araliklari ile JSON response
4. Kiosk edge API → SQLite `kategoriler` tablosuna upsert

### Sponsorluk Akışı *(2026-10-16 cihaz bazlı)*
1. SuperAdmin → web_panels SponsorshipDefinitions → `POST /api/campaigns/v2/campaigns/` → `Campaign` (sponsorluk) kaydı
2. SuperAdmin → Creative upload → `POST /api/campaigns/upload-media/` → MinIO/S3'e upload → `POST /api/campaigns/v2/creatives/` → `Creative` kaydı
3. SuperAdmin → kiosk'a atama → `PUT /api/campaigns/v2/sponsorship-kiosks/{id}/sponsorships/` veya `POST /api/campaigns/v2/campaigns/{id}/assign-kiosks/` → `KioskSponsorship` kaydı (kapasite doğrulanır; aşım → 400 `capacity_exceeded`)
4. Sinyal → `on_commit` → etkilenen kiosklar × horizon için `GenerationJob` enqueue → `drain_queue` → `sponsorship_engine.regenerate_kiosk_day` → `Playlist` + `PlaylistItem`
5. Kiosk → `GET /api/kiosk/v1/ping/` → backend playlist versiyonu döner
6. Kiosk → `GET /api/kiosk/v1/playlist/?date=YYYY-MM-DD` → günlük playlist JSON
7. Kiosk edge API → SQLite `playlists` + `playlist_items` tablolarına yazar
8. Kiosk UI → AdStrip → playlist'ten saat-içi slot'a göre creative oynatır

### Kiosk Authentication
Tek yöntem:
- **App-Key + MAC:** `KioskAppKeyAuthentication` (HTTP header `Authorization: AppKey <app_key>`, `X-Kiosk-MAC`)
- **Build takibi:** kiosk edge tüm merkezi çağrılarda `X-Kiosk-Build-Number` header'ı gönderir; auth katmanı `kiosk_build_number` alanını günceller.

Kiosk provisioning (bootstrap):
1. `POST /api/kiosk/v1/bootstrap/` → Fleet Key + HMAC doğrulaması
2. Kiosk bulunamazsa → `KioskProvisioningRequest` PENDING kaydı oluşturulur → `202 Accepted`
3. SuperAdmin → `GET /api/pharmacies/kiosks/provisioning/` → pending cihazları listeler
4. SuperAdmin → `POST /api/pharmacies/kiosks/provisioning/{id}/approve/` → eczane seçer, Kiosk oluşturulur, APPROVED
5. Cihaz tekrar `POST /api/kiosk/v1/bootstrap/` → 200 app_key (APPROVED path)
6. REJECTED cihaz → 403 REJECTED, App Key verilmez

### Kiosk Cihaz Ayarları ve Idle Ses
- SuperAdmin mevcut kiosk detail `PATCH /api/pharmacies/kiosks/{id}/` ile cihazın iş zamanlayıcılarını ve ses etkinlik durumunu günceller; kampanya/scheduler ayarları bu sözleşmenin dışındadır.
- Merkezi ses kütüphanesi `KioskAudioAsset` ile tutulur. `GET/POST /api/pharmacies/kiosks/idle-audio-library/` mevcut sesleri listeler veya MP3/WAV/OGG (dosya başına en fazla 20 MB) ekler; dosya storage'da `kiosk-audio/` object key'iyle saklanır.
- `POST /api/pharmacies/kiosks/{id}/set-idle-audios/` gövdesindeki `audio_ids` listesini sırasıyla kioska atar. Atamayı kaldırmak kütüphane/storage nesnesini silmez; eski upload/remove endpoint'leri geriye uyumluluk için korunur.
- Bootstrap ve sync yanıtlarındaki `device_config` zamanlayıcıları ve ses metadata'sını taşır. Ses URL'si kiosk AppKey korumalı `/api/kiosk/v1/media/{object_key}` proxy'sidir.
- Audio MIME bilgisine ek olarak dosya imzası doğrulanır. Portal rolleri içinde upload/remove yalnız SuperAdmin'e açıktır.
- **Eczacı sesleri** (`apps/pharmacies/sesler.py`, *2026-12-31*): `me/sesler/` uçları yalnız paneli açık eczacıya ve kendi eczanesine, `eczane-sesleri/` uçları yalnız SuperAdmin'e açıktır (listele, dinle, eczane adına yükle, engelle, sil, eczaneyi kapat). Engellenen ses ve kapalı eczanenin sesleri kiosk manifestine girmez. 5 ses sınırı eczane satırı kilitlenerek korunur. Döngüye katılan sesler `_sesleri_harmanla` ile yönetici seslerinin arasına eşit aralıkla dağıtılır; kioskun `idle_audio_enabled` ayarı yalnız yönetici seslerini kapsar. Saatli sesler ayrı `scheduled_audios` listesiyle gider. Yükleme, güncelleme ve silme denetim günlüğüne yazılır; silmede storage nesnesi de silinir.

### Log/Session Akışı
1. Kiosk UI → kullanıcı kategori/soru akışını tamamlar → QR üretilir
2. Kiosk UI → `POST http://127.0.0.1:8765/api/oturum/gonder` (local edge API) → session JSON gönderilir
3. Kiosk edge API → SQLite `oturum_outbox` tablosuna yazar
4. Kiosk edge scheduler (cron) → `POST /api/kiosk/v1/sessions/` → backend'e batch gönderim
5. Backend → `OturumLogu` modeline kayıt (idempotency_anahtari ile duplikasyon koruması)
6. Eczacı → web_panels QrScan → `GET /api/analytics/sessions/?qr_kodu={qr_kodu}` → session detayı çekme

Notlar (QR contract, 2026-07-20):
- QR'ı kiosk yerel üretir: 9 karakter Crockford Base32 (`kiosk_edge/api-node/src/qrGen.js`). Eski 8 karakterli kayıtlar sorgulanabilir. Ayrıntı: [07](07-session-and-analytics.md).
- QR içine soru/cevap/kategori/etken madde gömülmez; QR yalnızca backend'deki `OturumLogu` kaydını bulmak için kullanılır.
- Kiosk session verisini mevcut `POST /api/oturum/gonder` akışıyla lokal API'ye yazar; bu akış merkezi backend'e `POST /api/kiosk/v1/sessions/` ile gönderilir.
- Eczacı sorgusunda sahiplik kontrolü backend'de oturumun tarihsel `eczane_id` alanıyla zorunludur. `kiosk__eczane` yalnız migration öncesi null snapshot uyumluluğunda fallback'tir.

### Proof-of-Play Akışı
1. Kiosk UI AdStrip → creative oynatma başlangıç/bitiş zamanlarını kaydeder
2. Kiosk UI → `POST http://127.0.0.1:8765/api/reklam-gosterim` → impression JSON gönderilir
3. Kiosk edge API → SQLite `reklam_gosterim_outbox` tablosuna yazar
4. Kiosk edge scheduler → `POST /api/kiosk/v1/proof-of-play/` → backend'e batch gönderim
5. Backend → `PlayLog` modeline kayıt (bulk insert)
6. SuperAdmin → web_panels analytics → PlayLog raporları (tamamlanma oranı, toplam impression, vb.)

### Duyuru ve Nöbet Uyarısı Akışı
1. SuperAdmin genel duyuru oluşturur; sistem koşulu/SQL/condition builder bulunmaz.
2. Genel occurrence hesabı Europe/Istanbul gününde `ONCE`, `DAILY`, seçili weekday veya aylık mod (`SPECIFIC_DAY`, `DAY_RANGE`, `FIRST_N_DAYS`, `LAST_N_DAYS`, `LAST_WEEK`) ile yapılır. `LAST_WEEK` ayın son 7 takvim günüdür.
3. Hedef eşleşmesi kullanıcının eczanesindeki il, ilçe veya eczane FK'sine göre backend'de yapılır.
4. Sistem uyarıları yalnız iki sabit `system_key` için `services.system_context()` içinde değerlendirilir: gelecek ay eksikliği ayın son 3 günü; aktif ay eksikliği ayın 1–14. günleri.
5. Hedef ayda en az bir `PharmacyDutyDay` veya `has_no_duty=true` varsa uyarı üretilmez. Aksiyon URL'si backend tarafından hedef ay query'siyle sabit üretilir.
6. Admin sistem duyurusunda yalnız `title`, `message`, `action_label`, `severity`, `active` alanlarını değiştirebilir; sistem duyurusu DELETE 405 döner.
7. Session detayındaki normalize etken madde satırları, kiosk öneri JSON snapshot'ı ile karşılaştırılarak additive `source=RECOMMENDED|PHARMACIST_ADDED` alanını döndürür; bu ayrım için şema değişikliği gerekmez.

### Abonelik ve faturalandırma akışı (2026-12-31)
1. Yönetici `POST /api/abonelik/sozlesmeler/` ile sözleşme oluşturur. Yeni standart sözleşmelerin süresi 24 aydır. Öteleme bu süreye eklenir. Örneğin 4 ay ötelemeyle toplam süre 28 aydır. [İlk kesim hesabı](#kullanım-faturası-2026-12-31) ayrıca yapılır.
2. Opsiyonel `cihaz_planlari` listesi sözleşmeyle birlikte kaydedilir. Satılık cihaz için seçilen taksit fiyatının tanımlanmış olması gerekir.
3. `apps/campaigns/management/commands/run_scheduler.py` günlük `gunluk_faturalandirma` işini 02:00 UTC için kaydeder. `apps/abonelik/jobs.py` iki adımı sırayla çalıştırır.
   - `faturala_ayri` aktif standart sözleşmelerde kesim günü gelmiş tam kullanım aylarını ve cihaz planlarını ayrı işler. Daha önce faturalanan dönemleri tekrar kesmez. Tüm taksitleri faturalanmış cihaz satış planını tamamlar.
   - `guncelle_gecikmis_faturalar` son ödeme tarihi geçmiş `BEKLIYOR` kayıtlarını `GECIKTI` yapar. Örneğin 25 Nisan vadeli açık fatura 26 Nisan’daki günlük işlemde gecikmiş olarak işaretlenir.

   Panel erişimi ayrıca değerlendirilir. `GRACE_DAYS` 7 gündür. Vade üzerinden 7 günden fazla süre geçmiş açık borç erişimi kısıtlayabilir. Bu süre son ödeme tarihini değiştirmez.
4. Eczacı `GET /api/abonelik/hesabim/` ile borç/erişim/**panel_kisitli** durumunu, `POST /api/abonelik/faturalarim/{id}/ode/` ile "Ödeme Yap" (mock) tahsilatını yapar → fatura ODENDI. Ayrıca `odemelerim/`, `hareketlerim/`, `taleplerim/` (GET+POST) eczacıya açık.
5. **Kısıtlı panel (hard-block değil):** `services.panel_kisitli(eczane_id)→(bool, neden [SOZLESME_YOK|ODEME_GECIKTI])`. Login/refresh 403 KALDIRILDI — eczacı her zaman girer; aktif sözleşmesi yoksa veya ödeme gecikmişse yalnız "Hesabım ve Ödemeler" erişilebilir. Backend enforcement: `IsEczaciPanelAcik` (eczacı+açık) ve `PanelAcikVeyaAdmin` (admin veya açık eczacı) izinleri. Uygulandığı yerler: analytics (`IsEczaci` alias→`IsEczaciPanelAcik`), destek create, announcements duty write. Açık kalan: abonelik hesabım/faturalarım/talep, announcements me/active + read, auth, users/me.
6. **Demo/Sözleşmesizlik:** Demo bir sözleşme türüdür (`tur=DEMO`). `eczane_demo_modunda()` = aktif sözleşme DEMO. **Yeni eczane oluştururken sözleşme zorunlu**: `POST /api/pharmacies/` nested write-only `sozlesme`; `EczaneViewSet.perform_create` tek UoW. `EczaneSerializer` liste rozetleri: `aktif_sozlesme {tur, bitis_tarihi, kalan_gun}` + `odeme_durumu [DEMO/GECIKTI/BEKLEYEN/GUNCEL/YOK]`.
7. **Uzatma:** `POST .../uzat/` (standart ek_ay, demo ek_gun; demo cap 30); `GET .../gecmis/` uzatmalar + zincir. Kullanım bedeli faturalaması yalnız `tur=STANDART`.
8. **Sözleşme talepleri:** `SozlesmeTalebi` (YENI/UZATMA/IPTAL, BEKLIYOR→ONAYLANDI/REDDEDILDI). Eczacı `taleplerim/` ile açar; admin `talepler/` listeler + `{id}/karar/` ile onaylar/reddeder. Onayda: YENI→`Sozlesme` oluşur, UZATMA→`uzat_sozlesme`, IPTAL→hedef durum IPTAL. `talepler/bekleyen-sayisi/` badge.
9. **Uyarı sistem duyuruları:** İki yeni `system_key` — `PAYMENT_DUE_SOON` (açık fatura vadesine ≤3 gün) ve `CONTRACT_EXPIRING` (aktif sözleşme kalan_gun 0..7). `announcements/services.system_context` abonelik'e bakar; mevcut günlük zorunlu-okuma mekanizması (ödeme/uzatma yapılana kadar her gün tekrar).

---

## Önemli Config / Env Değerleri

| Env | Açıklama | Varsayılan |
|-----|----------|-----------|
| `DJANGO_DEBUG` | Debug modu | `False` |
| `DJANGO_SECRET_KEY` | JWT/session secret | (gerekli, min 50 char) |
| `DJANGO_ALLOWED_HOSTS` | İzinli hostlar | (gerekli prod'da) |
| `DB_NAME` / `POSTGRES_DB` | PostgreSQL DB adı | `eisa` |
| `DB_USER` / `POSTGRES_USER` | PostgreSQL user | `eisa` |
| `DB_PASSWORD` / `POSTGRES_PASSWORD` | PostgreSQL şifre | (gerekli) |
| `DB_HOST` / `POSTGRES_HOST` | PostgreSQL host | `localhost` |
| `DB_PORT` / `POSTGRES_PORT` | PostgreSQL port | `5432` |
| `CORS_ALLOWED_ORIGINS` (eski: `DJANGO_CORS_ORIGINS`) | CORS izinli origin'ler | (gerekli) |
| `S3_ENDPOINT` (eski: `RUSTFS_ENDPOINT`) | RustFS/S3 endpoint | `localhost:9000` |
| `S3_ACCESS_KEY` (eski: `RUSTFS_ACCESS_KEY`) | Depolama access key | (prod'da gerekli) |
| `S3_BUCKET` (eski: `RUSTFS_BUCKET_NAME`) | Bucket adı | `dev` |
| `S3_PUBLIC_BASE_URL` | Medya taban adresi, bucket dahil | (boş) |
| `S3_SECRET_KEY` (eski: `RUSTFS_SECRET_KEY`) | Depolama secret key | (prod'da gerekli) |
| `SENTRY_DSN` | Sentry error tracking | (opsiyonel) |

**JWT ayarları:** `core_api/settings.py` içinde `SIMPLE_JWT` dict (access/refresh token TTL, algorithm, vb.)

**Loglama (2026-07-16):** Dosyaya YAZILMAZ; JSON stdout. Env: `LOG_LEVEL`, `LOG_FORMAT`, `SERVICE_NAME`, `APP_ENV`, `APP_VERSION`. Middleware: `apps.core.logging.middleware.CorrelationIdMiddleware` + `RequestLoggingMiddleware`. Formatter: `apps.core.logging.formatters.JsonFormatter`. Ek endpoint'ler: `POST /api/kiosk/v1/diagnostics/` (AppKey+MAC; DB'ye yazmaz, JSON log üretir), `POST /api/analytics/client-events/` (JWT; rate limited).

---

## Dış Sistem Entegrasyonları

1. **MinIO / S3:** Creative media upload (`apps.campaigns.views.MediaUploadView`)
2. **Sentry:** Error tracking (prod ortamında `sentry_sdk.init`)
3. **Kiosk Edge API:** İki yönlü senkronizasyon (kiosk → backend: outbox push; backend → kiosk: kategori/playlist pull)

---

## Do Not Change Without Checking

**Critical system contracts — breaking these will affect all modules:**

1. **Kiosk Authentication Contract:**
   - `KioskAppKeyAuthentication`: `Authorization: AppKey <APP_KEY>` + `X-Kiosk-MAC` headers
   - Breaking: kiosk_edge/api-node cannot authenticate without App Key + MAC

2. **Campaign/Playlist Structure:**
   - `Campaign` → `Creative` + `KioskSponsorship` → `sponsorship_engine` → `Playlist` → `PlaylistItem`
   - Breaking: playlist generation/sync fails

3. **Kiosk Sync/Catalog Payload:**
   - `GET /api/kiosk/v1/sync/` → `{ kiosk_id, generated_at, creatives, idle_contents, device_config, lookups }`
   - `GET /api/kiosk/v1/catalog/` → `{ kategoriler (sorular ve cevaplar iç içe), etken_maddeler, danisma_kategorileri, lookups, kiosk_meta, barkod_logolar }`
   - Outbox push: `POST /api/kiosk/v1/sessions/` `{ items: [...] }`
   - Breaking: kiosk SQLite sync breaks

4. **Session Log Contract (`OturumLogu`):**
   - Payload: `idempotency_anahtari`, `oturum_tipi`, `yas_araligi_kod`, `cinsiyet_kod`, `kategori_slug` veya `danisma_kategorisi_slug`/`_id`, `qr_kodu` (terk edilende yok), `tamamlandi`
   - Breaking: session recording fails

5. **Proof-of-Play Contract (`/api/kiosk/v1/proof-of-play/`):**
   - Implementation:
     - File: `backend/apps/kiosk_api/views.py`
     - Class: `KioskProofOfPlayView` (AppKey+MAC; `play_event_id` ile idempotent ingest)
     - URL mapping: `backend/apps/kiosk_api/urls.py`
     - Model: `backend/apps/campaigns/models.py` → `PlayLog`
   - Request: `{ logs: [{ creative_id, played_at, duration_played, play_event_id? }] }` (playlist creative-only)
   - Bulk insert: `PlayLog.objects.bulk_create(...)`
   - Breaking: impression tracking fails

6. **Playlist Version Mechanism:**
   - `Kiosk.last_playlist_version` + `Playlist.version` matching
   - Breaking: playlist sync loops or fails

7. **Sistem Duyurusu Contract'ı:**
   - `DUTY_NEXT_MONTH_MISSING` ve `DUTY_CURRENT_MONTH_MISSING` anahtarları, tarih pencereleri, hedef ay hesabı ve aksiyon URL'si backend kodunda sabittir.
   - Admin yalnız sunum alanlarını değiştirebilir; kayıtlar silinmez, pasifleştirilir.
   - Breaking: günlük bastırma, hedef aya yönlendirme veya nöbet eksikliği hesabı bozulur.

---

## Belirsiz / Riskli Noktalar

1. **Playlist generation job'ları:** `GenerationJob` DB-backed queue + `django_apscheduler` (`drain_queue` ~30sn, `nightly_generate`, `mark_kiosks_offline`). Lease/retry alanları mevcut; izleme `playlists/jobs/` ile.
2. **Kapasite doğrulama:** Atama/kayıt sırasında `sponsorship_engine.validate_kiosk` tüm ilgili günleri test eder; yerleşemeyen gösterim varsa kayıt engellenir (400 `capacity_exceeded`).
3. **PlayLog play_event_id:** Nullable; eski kiosk sürümleri (null) her zaman insert; yeni sürümler idempotent.
4. **Medya URL kalıcılığı:** DOOH_PERSISTENT_MEDIA_URL=True iken geçerli. Rollout operasyonel: migration+backfill+S3 policy.

---

## Yerleşim Motoru (`sponsorship_engine.py`) *(2026-10-16)*

Eski V1 scheduler / PlacementEngineV2 shadow mode / DeliveryRule dispatch / HouseAd filler planlaması **tamamen kaldırıldı**. Tek homojen, deterministik motor kullanılır:

- `plan_day(target_date, specs) -> DayPlan` — saf çekirdek (DB'siz, deterministik).
- `plan_kiosk_day(kiosk, date, specs=None)` — uygulanabilir atamaları yükler + çekirdeği çalıştırır.
- `persist_day(kiosk, date, day_plan)` — 24 saatlik Playlist/PlaylistItem yazar; içerik aynıysa versiyon artmaz.
- `validate_kiosk(kiosk_id, specs)` — kapasite aşımı bulur (horizon günleri).
- `probe_window` / `simulate_scenario` — simülasyon (DB yazmaz).

Algoritma: pencere [S,E) içinde ideal zaman `t_i = S + (i+phase_j)·(E−S)/N`; creative'ler round-robin; her gösterim idealine en yakın boş yere, saat sınırını aşmadan ve çakışmadan yerleşir.

---

**Satır sayısı: ~320**
