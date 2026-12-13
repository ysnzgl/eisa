# Portal / API güvenlik incelemesi — 13 Kasım 2026

**Takip durumu:** Bu belge ilk tespitleri kaydeder. Sonraki yerel kod düzeltmeleri, başarılı testler ve salt okunur canlı küme incelemesi için [güvenlik düzeltme raporuna](security-hardening-2026-11-13.md) bakın. Canlı ortama dağıtım yapılmadı.

Mevcut kaynak kodunda üretim güvenliği için önce kapatılması gereken yetkilendirme ve oturum açıkları var. Temel önlemler bulunuyor; ancak aşağıdaki bulgular giderilmeden “yeterince güvenli” değerlendirmesi yapmıyorum.

## Kapsam ve yöntem

- Portal: `web_panels`; API: `backend`; üretim yapılandırması: `deploy/eisa-app-production.yaml`.
- Kod okuması, gerçek Django/DRF URL ve kimlik doğrulama akışlarıyla izole testler, onaylı `npm audit --omit=dev --json` taraması.
- Testler yalnızca bellekte SQLite veritabanı ve sentetik kullanıcı/eczane/fatura kayıtları kullandı. Kiosk belge testinde S3 istemcisi taklit edildi; gerçek depolama veya müşteri belgesi okunmadı.
- Test ayarları hız sınırlamasını kapatıyor. Bulguların hiçbiri hız sınırını aşmayı gerektirmiyor. CSRF ve ödeme testleri ayrıca `DEBUG=False`, HTTPS ve yalnız portalı kabul eden CORS ayarıyla tekrarlandı.
- Canlı portal/API ana sayfalarına salt okunur HEAD kontrolü ortamın ağ kısıtlaması nedeniyle tamamlanamadı. Canlı sürüm, TLS, WAF, gerçek secret değerleri, ağ politikaları ve yedekler doğrulanmadı.
- Uygulama koduna düzeltme yapılmadı. Bu inceleme tam kapsamlı bir sızma testi veya güvenlik sertifikasyonu değildir.

## 1. Yüksek — Kullanıcı kendi eczane bağlantısını değiştirebiliyor

Kaynak: `backend/apps/users/serializers.py:18`, `backend/apps/users/views.py:25`, `backend/apps/abonelik/views.py:437`.

Profil serializer'ında `eczane` yazılabilir; profil endpoint'i oturum açan kullanıcının kendi kaydını PATCH ile güncelliyor. Sonraki uç noktalar veri kapsamını bu değiştirilebilir `user.eczane_id` üzerinden belirliyor.

Kanıt: A eczanesinin kullanıcısı B eczanesinin faturasını başlangıçta göremedi. Profilinde eczane bağlantısını B olarak güncellediğinde yanıt 200 oldu; aynı oturumla `faturalarim` çağrısı B'nin sentetik faturasını döndürdü.

Öneri: Kendi profilini güncelleme akışında eczane atamasını salt okunur yapın; atamayı yalnız yetkili yönetici işlemiyle değiştirin. Eczaneler arası okuma ve yazma için olumsuz yetki testleri ekleyin. Geçmiş eczane atama değişikliklerini inceleyin.

## 2. Yüksek — Eczacı ödeme doğrulanmadan faturayı ödendi yapabiliyor

Kaynak: `backend/apps/abonelik/views.py:454`, `backend/apps/abonelik/serializers.py:359`, `backend/apps/abonelik/services.py:492`.

Eczacıya açık ödeme endpoint'i, ödeme sağlayıcısı doğrulaması olmadan `ode_fatura` çağırıyor. İşlem tahsilat kaydı oluşturup faturayı `ODENDI` durumuna getiriyor. Endpoint açıklamasında “mock” yazıyor; üretimde devre dışı bırakan kontrol bulunmuyor.

Kanıt: Üretim güvenlik ayarları altında sentetik faturaya boş JSON ile yapılan ödeme isteği 201 döndü. Fatura `ODENDI` oldu ve tahsilat kaydı oluştu. Harici ödeme servisi çağrılmadı.

Öneri: Gerçek tahsilatlar devreye girene kadar eczacı mock ödeme endpoint'ini üretimde kapatın. Ödendi durumuna geçiş yalnız doğrulanmış ödeme sağlayıcısı bildirimi veya yetkili yönetici tahsilatından oluşmalı. İstemci beyanı ödeme kanıtı sayılmamalı.

## 3. Yüksek — Kiosk medya endpoint'i özel belge alanlarını okuyabiliyor

Kaynak: `backend/apps/kiosk_api/views.py:454`; özel belge yükleme: `backend/apps/abonelik/views.py:220`, `backend/apps/gorevler/views.py:64`.

Medya endpoint'i kiosk AppKey + MAC ile doğruluyor. Ancak yalnız `kiosk-audio/` için sahiplik kontrolü var; diğer nesne anahtarlarını aynı bucket'tan doğrudan okuyor. `sozlesmeler/` ve `is-takip/` gibi özel alanlar engellenmiyor.

Kanıt: Geçerli sentetik kiosk kimliğiyle `sozlesmeler/999/ek1/synthetic.pdf` anahtarı istendiğinde S3 okuma metodu çağrıldı ve taklit özel belge içeriği 200 ile döndü.

Sınır: Bu test gerçek bir belgenin anahtarının keşfedilebildiğini göstermez. İstismar için geçerli kiosk kimliği ve hedef nesne anahtarının bilinmesi gerekir.

Öneri: İzin verilen yayın klasörlerini açıkça sınırlandırın; özel belgeleri kiosk erişimine tamamen kapatın. Kiosk erişimini mümkün olduğunda kendisine atanmış içerikle de sınırlayın. Özel belgeler için ayrı bucket/servis yetkisi değerlendirin.

## 4. Yüksek, koşullu — Çerezli JWT akışında CSRF denetimi yok

Kaynak: `backend/core_api/cookie_jwt.py:21`, `backend/core_api/auth_views.py:75`, `deploy/eisa-app-production.yaml:51`.

Özel JWT kimlik doğrulayıcısı çerezi okuyup kullanıcıyı doğruluyor; CSRF token veya Origin kontrolü yapmıyor. DRF APIView akışında Django'nun CSRF middleware'inin listede bulunması bu kontrolü otomatik sağlamıyor. Login/refresh/logout görünümlerinde de ek CSRF kontrolü yok.

Kanıt: `enforce_csrf_checks=True`, `DEBUG=False`, HTTPS ve sadece `https://portal.eisa.com.tr` CORS izni varken, güvenilmeyen aynı-site alt alan adını Origin olarak bildiren bir form POST'u yönetici oturumu üzerinden sentetik kullanıcının parolasını değiştirdi: 200. Yanıtta `Access-Control-Allow-Origin` yoktu; işlem yine de gerçekleşti.

Sınır: Bu sunucu tarafı testi, gerçek tarayıcı saldırısının tamamını çalıştırmaz. `SameSite=Strict` farklı sitelerden gelen pek çok isteği sınırlar; aynı ana alan adı altındaki güvenilmeyen/ele geçirilmiş HTTPS alt domain durumu ayrıca önemlidir. Böyle bir alt domainin mevcut veya ele geçirilmiş olduğu doğrulanmadı.

Öneri: Çerezden kimlik doğrulanan durum değiştirici isteklere gerçek CSRF denetimi ekleyin; portal CSRF token taşısın. Login/refresh/logout akışlarını kapsayın. JWT çerezini `.eisa.com.tr` genel domaini yerine API host'una daraltın. CSRF denetimi eklenirken portal origin ayarının Django tarafından gerçekten okunmasını sağlayın.

Teknik dayanak: [DRF CSRF ve CORS açıklaması](https://www.django-rest-framework.org/topics/ajax-csrf-cors/).

## 5. Yüksek — Parola sıfırlama eski JWT oturumlarını iptal etmiyor

Kaynak: `backend/apps/users/views.py:59`, `backend/core_api/settings.py:172`, `backend/core_api/auth_views.py:107`.

Parola sıfırlama kullanıcı parolasını kaydediyor; mevcut tokenları iptal etmiyor. Yerel SimpleJWT ayarında `CHECK_REVOKE_TOKEN=False`.

Kanıt: Yönetici üzerinden başarılı parola sıfırlamasından sonra eski access token ile profil isteği 200; eski refresh token ile yenileme isteği 204 döndü.

Etki: Ele geçirilmiş bir oturum, yalnız parola sıfırlanarak kapatılamıyor. Varsayılan access süresi 30 dakika, refresh süresi 7 gün; refresh rotasyonu nedeniyle etkin oturumun ne zaman sona ereceği yalnız ilk token süresiyle sınırlandırılamaz.

Öneri: Parola değişimine bağlı token iptali veya sunucu taraflı oturum sürümü uygulayın. Parola sıfırlamada mevcut refresh tokenları iptal edin ve eski access tokenların da reddedildiğini test edin.

## 6. Orta/Yüksek — Normal eczacı diğer eczanelerin hassas alanlarını okuyabiliyor

Kaynak: `backend/apps/pharmacies/views.py:372`, `backend/apps/pharmacies/serializers.py:7`.

Listeleme ve detay erişimi tüm eczacılara açık; queryset kullanıcının eczanesine daraltılmıyor. Serializer sahip adı, vergi numarası, telefon, adres, sözleşme özeti ve ödeme durumunu içeriyor.

Kanıt: A eczanesinin kullanıcısı, eczane bağlantısını değiştirmeden B'nin sentetik vergi numarasını liste yanıtında aldı.

Öneri: Eczacının tam veri erişimini kendi eczanesiyle sınırlayın. İş gereği eczane rehberi gerekiyorsa yalnız gerekli alanları döndüren ayrı bir serializer/endpoint oluşturun. Bu bulgu 1 numaralı açıktan bağımsızdır.

## 7. Orta — Giriş hız sınırı süreçler arasında paylaşılmıyor

Kaynak: `backend/core_api/settings.py:153`, `backend/Dockerfile:38`, `deploy/eisa-app-production.yaml:90`.

Cache yapılandırması varsayılan `LocMemCache`; yerel çalışma zamanı bunu doğruladı. Deployment 2 API replikası ve Docker başlangıcı her biri için 4 Gunicorn worker tanımlıyor. Sayaçlar süreç içinde kaldığından `5/min` tek bir küresel sınır değildir. Canlı ingress/WAF tarafındaki ek sınırlar doğrulanmadı.

Öneri: Paylaşılan cache ve giriş noktasında bağımsız hız sınırlama kullanın; kullanıcı/IP tabanlı denetimleri birlikte ele alın. [DRF de kendi throttle mekanizmasının tek başına brute force veya DoS savunması sayılmaması gerektiğini belirtiyor](https://www.django-rest-framework.org/api-guide/throttling/).

## 8. Bağımlılık taraması — 7 yüksek, 1 orta paket bulgusu

Kullanıcının açık onayıyla `web_panels` altında `npm audit --omit=dev --json` çalıştırıldı. Sonuç: 8 etkilenen paket kaydı; 7 yüksek, 1 orta, 0 kritik. Bunlar 8 doğrulanmış uygulama istismarı anlamına gelmez; bazıları aynı zafiyetin bağımlılık zincirine yansımasıdır.

| Paket | Kilit dosyasındaki sürüm | npm sınıfı |
|---|---|---|
| vue | 3.5.33 | Yüksek, server-renderer üzerinden |
| @vue/server-renderer | 3.5.33 | Yüksek |
| axios | 1.18.1 | Yüksek |
| follow-redirects | 1.16.0 | Yüksek |
| nanoid | 3.3.12 | Yüksek |
| source-map-js | 1.2.1 | Yüksek |
| xlsx | 0.18.5 | Yüksek |
| postcss | 8.5.19 | Orta |

Portal tarayıcıda çalışan bir Vite uygulaması olduğundan SSR/Node adaptörü açıklarının tamamını canlı portal açığı olarak değerlendirmiyorum. Ancak `xlsx` gerçekten dosya okumada kullanılıyor: `web_panels/src/views/admin/ContentManagement.vue:304` ve `web_panels/src/components/GorevDosyalar.vue:60`. Kötü amaçlı dosyayla bu uygulamada istismar testi yapılmadı.

`npm audit`, `xlsx` için otomatik düzeltme olmadığını, diğer kayıtlarda düzeltme bulunduğunu bildirdi. Uygun desteklenen sürüme veya alternatif pakete geçiş planlanmalı; `npm audit fix --force` uygulanmadı. Paketler ve kilit dosyası değiştirilmedi. Backend Python paketleri için dış zafiyet veritabanı taraması yapılmadı.

## Olumlu kontroller

- API varsayılanı kimlik doğrulaması gerektiriyor; birçok yönetici endpoint'i sunucuda rol kontrolü yapıyor.
- Portal JWT'yi JavaScript erişimli localStorage'a yazmıyor; HttpOnly çerez kullanılıyor. Auth store başındaki eski yorum gerçek uygulamayla uyumsuz.
- Üretim ayarlarında Secure / SameSite çerezleri, HTTPS yönlendirmesi, HSTS, host ve CORS listeleri mevcut.
- Üretimde zayıf Django secret/default DB parolası için başlangıç kontrolleri var; refresh rotasyonu ve blacklist mekanizması mevcut.
- Portal nginx yapılandırmasında CSP ve diğer güvenlik başlıkları var. Canlı başlıklar doğrulanmadı.
- Public medya proxy'si ayrı olarak klasör allow-list'i kullanıyor; sorun kiosk proxy'sindeki daha geniş erişim.

## Öncelik

İlk olarak eczane ataması açığı ve gerçek tahsilattan bağımsız ödeme akışı kapatılmalı; kiosk özel belge erişimi engellenmeli. Ardından CSRF ve oturum iptali, eczane veri kapsamı, bağımlılık güncellemeleri ve paylaşılan hız sınırı tamamlanmalı. Dağıtılan sürüm üzerinde rol/eczane matrisi ve canlı altyapı kontrolleri ayrıca doğrulanmalı.
