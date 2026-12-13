# Güvenlik düzeltmeleri ve canlı inceleme — 13 Kasım 2026

İlk rapordaki uygulama açıkları yerel kaynak kodunda kapatıldı; üretim bağımlılık taraması sıfır bulguya indi. Canlı Kubernetes ortamı yalnız okundu. Sunucuda dosya, ayar, veritabanı, deployment veya secret değişikliği yapılmadı; rollout/restart/migration çalıştırılmadı.

## Kodda yapılanlar

| Konu | Yeni davranış | Korunan akış |
|---|---|---|
| Eczane değiştirme | Kendi profilindeki `eczane` alanı salt okunur. | Yönetici kullanıcı ataması; kullanıcının e-posta güncellemesi. |
| Eczane verilerinin kapsamı | Eczacı yalnız kendi eczanesini listeleyebilir/okuyabilir; başka eczane detayı 404. | Yönetici tüm eczaneleri yönetmeye devam eder. |
| Sahte tahsilat | Eczacı ödeme endpoint'i tahsilat oluşturmaz, 403 döner. | Yönetici tarafından doğrulanmış manuel tahsilat. Portalda banka/IBAN ve fatura numarası gösterimi. |
| Kiosk özel belgeleri | Yalnız `ads/`, `barkod-logo/`, `website/`, `kiosk-audio/` medya alanları kabul edilir. | Reklam/logo/web medyası ve kioska atanmış ses dosyaları. Diğer kioskun sesi hâlâ kapalı. |
| CSRF | Çerezden doğrulanan yazma istekleri ile login/refresh/logout CSRF denetiminden geçer. | Portal otomatik token alır; login sonrası dönen yeni tokenı kullanır. Bearer ve kiosk AppKey istemcileri CSRF'ye bağlanmaz. |
| Oturum iptali | Access ve refresh tokenları parola durumuna bağlandı; parola sıfırlamada outstanding refresh tokenları blacklist'e alınır. | Normal login, refresh rotasyonu ve logout. Kullanıcının silinmesi de düzgün 401 üretir. |
| Oturumun ekrandaki durumu | Kesin refresh reddinde yerel rol bilgileri temizlenir ve girişe dönülür. | Geçici ağ/503 hatası kullanıcıyı otomatik çıkarmaz. |
| Çerez kapsamı | Üretim manifestinde yeni `eisa_access_v2` / `eisa_refresh_v2` isimleri ve host-only domain. | HttpOnly, Secure ve SameSite=Strict. Login/logout eski parent-domain çerezlerini temizler. |
| Paylaşılan hız sınırı | Üretimde Django DatabaseCache mevcut PostgreSQL üzerinden ortak sayaç tutar. | Yeni Redis servisi gerekmez. Geliştirme/test ortamı bellek cache'i kullanır. |
| Bağımlılıklar | Güvenlik güncellemeleri kilit dosyasına işlendi; xlsx resmi üretici dağıtımına geçti. | `.xls`/`.xlsx` okuma, dışa aktarım ve Türkçe metin/sayısal değerler test edildi. |

CSRF için yeni `GET /api/auth/csrf/` uç noktası maskelenmiş tokenı JSON ile döndürür; yanıt `no-store` taşır. Portal bunu bellekte tutar, yazma isteklerinde `X-CSRFToken` gönderir. Başka sekme cookie'yi döndürürse yalnız sunucunun `csrf_failed` kodlu reddinden sonra bir kez token yenilenip istek tekrarlanır. İş kuralı kaynaklı 403 yanıtları tekrarlanmaz. Yerel Vite proxy origin'i de ayrıca doğrulandı.

Ödeme sağlayıcısı entegrasyonu bulunmadığı için kredi kartı tahsilatı varmış gibi gösterilmiyor. EFT/havale bilgileri kullanılabilir; fatura yalnız yetkili yönetici tahsilatı doğrulayınca kapanır. Yeni bir ödeme sağlayıcısı veya otomatik banka mutabakatı eklenmedi.

DatabaseCache, önceki süreçler arası sayaç ayrışmasını giderir. DRF sayaçlarının eşzamanlı güncellemeleri atomik değildir; bu değişiklik tek başına kapsamlı brute-force/DoS savunması sayılmaz. Canlı trafik kapasitesine uygun edge hız sınırı ayrıca planlanmalı. [DRF throttle sınırlamaları](https://www.django-rest-framework.org/api-guide/throttling/).

## Doğrulama

- Backend tam test paketi, gerçek migration'larla SQLite üzerinde: **860 geçti**. Ardından eklenen yerel Vite/CSRF testiyle güvenlik paketi yeniden çalıştırıldı: **30 geçti**.
- Portal tam test paketi: **25 dosyada 212 test geçti**.
- Portal üretim derlemesi başarılı.
- Django `check --deploy --tag security`, izole üretim ayarlarıyla: **0 sorun**.
- `makemigrations --check --dry-run`: **No changes detected**; yeni cache modeli migration ile uyumlu.
- `npm audit --omit=dev --json`: **0 açık**; önceki sonuç 7 yüksek, 1 orta paket kaydıydı.
- `git diff --check`: biçim hatası yok.

Backend testlerinde sekiz mevcut Django `CheckConstraint.check` kullanım dışı kalma uyarısı var. Portal test/build çıktısında eski Browserslist veri seti uyarısı var. İlk geniş test çalıştırması geçici dizin erişimi ve migration'ların atlanması nedeniyle hata verdi; çalışma alanında ayrı geçici dizin ve gerçek migration'larla tam tekrar başarılı oldu. Testleri geçirmek için mevcut iş mantığı değiştirilmedi veya mevcut testler gevşetilmedi.

PostgreSQL üzerinde canlı veya test veritabanı migration'ı çalıştırılmadı. Gerçek tarayıcı üzerinden canlı kullanıcı hesabıyla işlem yapılmadı. Testlerde müşteri verisi yerine sentetik kayıtlar; kiosk S3 erişiminde taklit storage kullanıldı.

### Güncellenen paketler

| Paket | Son kilitli sürüm |
|---|---|
| axios | 1.21.1 |
| vue / @vue/server-renderer | 3.5.45 |
| follow-redirects | 1.16.3 |
| postcss | 8.5.32 |
| source-map-js | 1.2.2 |
| nanoid | 3.3.20 |
| xlsx | 0.20.3 |

`xlsx`, [üreticinin resmi kurulum belgesindeki](https://docs.sheetjs.com/docs/getting-started/installation/nodejs/) sürümlü CDN adresinden kuruldu; kilit dosyası bütünlük bilgisini içeriyor. `npm audit fix --force` kullanılmadı, paket kurulum betikleri çalıştırılmadı. Audit sonucu yalnız taranan npm bağımlılıklarını kapsar; Python paketleri veya container işletim sistemi için CVE taraması yapıldığı anlamına gelmez.

## Canlı Kubernetes incelemesi — salt okunur

Verilen klasörde dosya adı `.config.yaml` değil, `C:\Users\YsnZgl\.kube\config.yaml`. Bu dosyayla mevcut kümeye erişildi. Kubeconfig veya secret içerikleri rapora alınmadı.

Gözlemler:

- `eisa-api:1.0.14` ve `eisa-portal:1.0.14` ikişer hazır pod ile çalışıyor; scheduler da API `1.0.14` imajında. Site `2.0.0`.
- Küme tek node: `app-k3s-vm`, Kubernetes `v1.35.5+k3s1`. API/portal replikaları aynı node'da; node arızası replikaların tamamını etkiler.
- API, portal, scheduler ve site root olmayan kullanıcılarla çalışıyor; privilege escalation kapalı, capability'ler düşürülmüş ve seccomp `RuntimeDefault`.
- İncelenen uygulama deployment'larında servis hesabı tokenının otomatik bağlanması kapalı.
- API/portalın dosya sistemi salt okunur değil. Root olmayan çalışma mevcut olsa da yalnız gerekli yazılabilir dizinleri ayıran ek sertleştirme yapılabilir.
- `eisa-kiosk-demo` root olarak çalışıyor; sınırlı ek capability'leri var. Demo ingress'inde Basic Auth mevcut. Demo konteyneri için root olmayan çalışma ayrıca ele alınmalı.
- `eisa-app` namespace'inde **NetworkPolicy yok**. Namespace üzerinde Pod Security Admission enforce/audit/warn etiketleri de görünmüyor. Kubernetes seviyesinde uygulamalar arası trafik izolasyonu doğrulanmış değil.
- Ana API/portal ingress'inde bağlı rate-limit middleware yok. Traefik deployment argümanlarında ayrıca middleware/forwarded-header/insecure ayarı bulunmadı. Harici bir WAF veya upstream firewall olup olmadığı bu incelemeyle belirlenemez.
- TLS sertifikası `Ready=True`; API/portal sertifikasının bitişi **30 Aralık 2026**. TLS doğrulaması açık HEAD isteği de başarılı.
- Canlı portal ana sayfasında CSP, HSTS, `X-Frame-Options: DENY`, `nosniff`, Referrer-Policy ve Permissions-Policy mevcut.
- API `/healthz` 200 ve HSTS/çerçeve/nosniff başlıkları mevcut. `/api/docs/` 404; iç website public yolu dış ingress üzerinden 403.

Canlı API prosesinin güvenlik ayarları, yalnız seçilmiş güvenli alanlar okunarak doğrulandı:

- `DEBUG=False`, HTTPS yönlendirmesi açık; CORS yalnız `https://portal.eisa.com.tr`.
- JWT HttpOnly akışı Secure/Strict ayarları kullanıyor; domain hâlâ `.eisa.com.tr`.
- `CSRF_TRUSTED_ORIGINS=[]`; canlı cookie auth kodunda CSRF denetimi yok.
- Canlı profil serializer'ının salt okunur alanları `id`, `username`, `rol`; `eczane` korunmuyor.
- `CHECK_REVOKE_TOKEN=False`; cache `LocMemCache`.
- Django secret uzunluk kontrolü ve kiosk fleet/provision anahtarlarının varsayılan olmadığı doğrulandı; değerleri gösterilmedi. Bu kontroller entropi/rotasyon denetimi değildir.

Bu nedenle yerel düzeltmeler henüz canlı açıkları kapatmış değildir. Kullanıcının talebi gereği üretim değiştirilmedi.

## Sonraki yayın için uygulama notları — uygulanmadı

1. Yeni backend ve portal imajları aynı güvenlik sürümü olarak hazırlanmalı. Depodaki genel production YAML, canlı image tag'lerinden farklı; tüm dosyayı körlemesine uygulamak yerine canlı değerler korunarak ilgili değişiklikler birleştirilmeli.
2. Yeni kodla `python manage.py migrate` çalıştırılarak `core.0001_shared_cache_entry` / `eisa_shared_cache` tablosu **yeni API podlarından önce** oluşturulmalı. Ek `createcachetable` komutu gerekmez. Bu migration yalnız yeni bir cache tablosu ekler.
3. İlgili ConfigMap değerleri: `JWT_AUTH_COOKIE=eisa_access_v2`, `JWT_REFRESH_COOKIE=eisa_refresh_v2`, `JWT_COOKIE_DOMAIN=""`, `JWT_COOKIE_SECURE=True`, `JWT_COOKIE_SAMESITE=Strict`. `CSRF_TRUSTED_ORIGINS` portal/API HTTPS origin'lerini içermeli; yeni backend bu değeri artık okuyor.
4. Eski backend yeni CSRF endpoint'ini tanımaz; eski portal da CSRF göndermez. API ve portal geçişi koordineli yapılmalı. Açık sekmelerin yeni portalı yüklemesi gerekir; eski/yeni podların rastgele karıştığı uzun bir geçiş penceresi bırakılmamalı.
5. Eski tokenlarda parola iptal claim'i yoktur. Güvenli geçişte kullanıcıların **bir kez yeniden giriş yapması beklenir**. İptal edilmiş oturumlar yeni portalda login ekranına yönlenir.
6. Test ortamında PostgreSQL migration ve paylaşılan throttle tablosu doğrulanmalı; ardından login/refresh/logout, eczacı kendi verisi, yönetici tahsilatı ve kiosk yayınları yeni dağıtımda kontrol edilmeli. Bunlar canlı ortamda çalıştırılmadı.
7. NetworkPolicy ve edge hız sınırı; API, site, scheduler, DNS, PostgreSQL ve storage bağlantıları çıkarıldıktan sonra ayrı ve kontrollü olarak uygulanmalı. Rastgele deny-all politikası eklenmedi.

Rollback gerekirse yeni cache tablosu eski kodu etkilemez ve bırakılabilir; ancak eski sürüme dönüş bu raporda kapatılan uygulama açıklarını geri getirir.
