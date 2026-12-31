---
name: eisa-panel-design-system
description: e-isa yeni paneli (web_panels_v2) ve zorunlu tek tip tasarım. Yeni panel ekranı istenince, eski ekran yeni panele taşınırken, panelde görünüm, renk, düzen, bileşen veya hareket değişirken kullan. Panelle ilgili her yeni görsel iş önce bu skille başlar.
---

# Yeni panel ve tek tip tasarım

Kullanıcı kuralı: panelde tek bir tasarım vardır. Hiçbir agent kendi tasarımıyla sayfa yazmaz. Sayfa, hazır şablon ve bileşenlerin dizilmesidir.

## Hangi klasör

- Yeni ekran, yeni görünüm ve taşıma işleri `web_panels_v2` içinde yapılır.
- `web_panels` yayındaki eski paneldir. Kullanıcı açıkça eski paneli istemedikçe değiştirme.
- İki panel ayrı portta (5174 ve 5175), ayrı oturumla çalışır. Backend ortaktır; backend sözleşmesini yeni panel için bozma.

## Sayfa yazma

1. `web_panels_v2/src/ui/index.js` kataloğunu oku. Canlı örnekler: `npm run dev:panel-v2`, ardından tarayıcıda `/tasarim`.
2. Şablonu seç: ana sayfa `SayfaPano`, liste ve yönetim `SayfaListe`, tek mesaj `SayfaBilgi`, giriş `SayfaGiris`.
3. Sayfayı `web_panels_v2/src/sayfalar` altında yalnız `@/ui` bileşenleriyle yaz. Kayıt ayrıntısı ve düzenleme `Cekmece`, onay ve kısa bilgi `Pencere` içindedir.
4. `web_panels_v2/src/router/index.js` içindeki satıra sayfayı ekle. Menü bağlantısı kendiliğinden yeni panele döner.
5. Örnek al: liste için `QrOkutma.vue`, pano için `EczaciAnaSayfa.vue`.

Denetçi (`web_panels_v2/arac/kurallar.mjs`) şunları hata sayar ve derlemeyi durdurur: sayfada HTML etiketi, `class`, `style`, `<style>`, `v-html`; katalog dışı bileşen; bileşende tokens dışı renk, yazı boyutu, köşe veya gölge; yeni arayüz ya da stil paketi. Kuralı gevşetme, istisna ekleme. Yalnız kullanıcı isterse değiştir. İzinli paketler gerekçeleriyle `IZINLI_PAKETLER` içindedir (Tiptap: zengin metin, vuedraggable: sıralama).

Sayfada düz metin `Metin`, durum etiketi `Etiket`, sekme `Secim`, aranabilir liste `AramaliSecim`, onay kutusu `Isaret`, dosya `DosyaSec`, sayfa altı `Sayfalama`, adımlı form `Adimlar`, görsel/video/ses `Medya` ile yazılır.

## Bileşen gerekiyorsa

- Önce var olan bileşene küçük bir özellik eklemeyi dene. Aynı işi yapan ikinci bileşen yazma.
- Genel bileşen `web_panels_v2/src/ui/{temel,veri,yerlesim,katman}` altındadır ve `src/ui/index.js` kataloğuna eklenir. Yalnız bir ekran grubuna özgü bileşen `src/ui/alan/<grup>/` altındadır ve `src/ui/katalog/<grup>.js` dosyasına eklenir; sayfa yine `@/ui` içinden alır. Tasarım değerleri `web_panels_v2/src/tasarim/tokens.css` değişkenlerinden gelir. Genel bileşeni `Tasarim.vue` sayfasına da ekle.
- Çocuk bileşenin kök sınıfı üst bileşendeki sınıfla aynı adı taşımasın. Vue üst bileşenin stilini çocuğun köküne de uygular.
- Renk, yazı tipi veya düzen dilini değiştirmek bütün paneli değiştirir. Kullanıcı istemeden yapma.
- Hareket: yalnız `transform` ve `opacity`, arayüz öğelerinde 140-320 ms, noktalarda 620 ms, `prefers-reduced-motion` karşılığı zorunlu. Klavyeyle sık yapılan işe hareket ekleme.

## Ekran taşıma

1. Eski ekranın bütün işlevlerini, uç durumlarını ve yetkilerini listele. Hiçbiri kaybolmaz. Kaybolacaksa kullanıcıya sor.
2. Gereken servis dosyasını kopyala: `npm --prefix web_panels_v2 run esle -- ekle services/users.js`. Kopyayı burada değiştirme; ekran mantığını `web_panels_v2/src/composables` içine yaz.
3. Eski dosya değişince `ai:check` uyarır. `npm --prefix web_panels_v2 run esle -- al` ile yenile.
4. `docs/ai/10-panel-v2.md` içindeki ekran tablosunu güncelle.

## Bozulmaması gerekenler

- Sponsor şeridi eczacının her ekranında menünün altında, kaydırma alanının dışında kalır. Gösterim sayımı `useSponsorDongusu.js`, ürün kutuları `SponsorUrunleri.vue` içindedir.
- Eczacı sonucu yalnız `DanismaAyrintisi.vue` üzerinden girer. Sponsorlu ürünler orada gösterilir ve sayılır.
- Bekleme ekranı açık pencereyi `dialog[open]` ve `role="dialog"` ile anlar. Küçük balonlara bu rolü verme.
- İstekler `services/api.js` içindeki `http` ile yapılır.

## Bitirmeden

- `npm --prefix web_panels_v2 test -- --run` ve `npm --prefix web_panels_v2 run build`.
- Tarayıcıda 1440 px ve 390 px. Test verisini kullanıcının 8000 portundaki backend'ine yazma; `EISA_BACKEND` ile ayrı bir backend'e bağlan.
