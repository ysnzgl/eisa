# Yeni panel (web_panels_v2)

Eski panelin (`web_panels`) yanında, ondan bağımsız çalışan Vue 3 + Vite uygulaması. Tasarım kuralları ve sayfa yazma adımları: `eisa-panel-design-system` skilli.

## Çalıştırma

| Amaç | Komut |
|---|---|
| Geliştirme (http://localhost:5175) | `npm run dev:panel-v2` |
| Başka backend ile | `$env:EISA_BACKEND="http://127.0.0.1:8010"; npm run dev:panel-v2` |
| Test | `npm --prefix web_panels_v2 test -- --run` |
| Tasarım denetimi | `npm --prefix web_panels_v2 run denetle` |
| Bileşen kataloğu | geliştirme sunucusunda `/tasarim` |

İlk kurulum: `npm --prefix web_panels_v2 ci`. Port 5175 doluysa sunucu başka porta geçmez, hata verir.

## Eski panelden yalıtım

- Ayrı klasör, ayrı `package.json`, ayrı imaj, ayrı port. Eski panelin hiçbir dosyasını import etmez.
- Tarayıcı çerezleri portu ayırmaz. Geliştirmede `arac/cerez.mjs`, yeni panelin çerezlerini `yeni_` önekiyle saklar ve backend'e yalnız onları öneksiz iletir. Bir panelden çıkmak ötekini kapatmaz.
- Aynı yardımcı `Origin` değerini backend adresine eşler. Bu yüzden backend'deki `CSRF_TRUSTED_ORIGINS` değişmedi.
- Üretimde nginx `/api` isteklerini backend'e geçirir (`nginx.conf.template`), fakat geliştirmedeki çerez öneklemesini yapmaz. Yalnız port farklıysa çerezler ayrılmaz; aynı hostname üzerinde üretim oturumları yalıtılmış değildir. Ayrı alan adı veya doğrulanmış başka bir yalıtım olmadan birlikte yayınlamayın.

## Yapı

| Yol | İçerik |
|---|---|
| `src/tasarim/tokens.css` | Renk, yazı boyutu, köşe, gölge ve hareket değerlerinin tek kaynağı |
| `src/ui` | Genel bileşenler. Katalog: `src/ui/index.js` |
| `src/ui/alan/<grup>`, `src/ui/katalog/<grup>.js` | Bir ekran grubuna özel bileşenler ve onların katalog dosyası |
| `src/sayfalar` | Yalnız bileşen dizen sayfalar |
| `src/composables` | Ekran mantığı ve iş kuralları |
| `src/router/index.js`, `src/menu.js` | Rotalar, yetki, yardım konuları, rol menüleri |
| `src/yardimci/gecis.js` | Taşınmamış ekranı eski panelde açan bağlantılar |
| `arac/kurallar.mjs` | Tasarım denetçisi; geliştirme, derleme, test ve `ai:check` kullanır |
| `arac/esle.mjs`, `arac/kopyalar.json` | Eski panelden kopyalanan servis ve yardım metinlerinin izlenmesi. Yeni kopya: `npm --prefix web_panels_v2 run esle -- ekle services/x.js` |

Yardım metinlerinin kaynağı hâlâ `web_panels/src/data/yardim` klasörüdür. Orada düzelt, sonra `npm --prefix web_panels_v2 run esle -- al` çalıştır.

## Ekranların durumu

| Ekran | Durum |
|---|---|
| Giriş | Taşındı |
| Eczacı ana sayfası | Taşındı |
| QR Okutma | Taşındı |
| Nöbet Takvimi | Taşındı; geçmiş günler korunur, ay değişimi ve kaydetme hataları gösterilir |
| Yönetici ana sayfası | Taşındı. Kiosk noktalarında Durum ve Yayın görünümü var |
| Diğer bütün ekranlar | Menüde durur, eski panelde yeni sekmede açılır |

Eski panelde ayrıca giriş gerekir. `ESKI_PANEL_URL` boşsa taşınmamış ekran yalnız bilgi sayfası gösterir. Sitede arama (Ctrl K) web sitesi ekranlarıyla birlikte taşınacaktır.

## Ana sayfalardaki noktalar

`NoktaAlani` her kaydı bir nokta olarak çizer; görünüm değişince aynı kimlikli nokta yeni yerine gider. Eczacıda kimlik gün ve sıradan oluşur (`2026-12-31-4`). Bugün görünümü `/api/analytics/kiosk-activities/`, hafta ve ay `/api/analytics/dashboard-series/` verisini kullanır. Seri, yarım kalan danışmaları sonuç girilmemiş sayar; Bugün görünümü bunları ayrı gösterir. 1.200 danışmayı aşan dönemde bir nokta birden fazla danışmayı temsil eder ve başlık altında yazar.

## Yayınlama

```
docker build -t eisa-panel-v2 web_panels_v2
docker run -p 5175:8080 -e API_ORIGIN=https://api.eisa.com.tr -e API_HOST=api.eisa.com.tr -e ESKI_PANEL_URL=https://<eski panel adresi> eisa-panel-v2
```

Container 8080 portunu dinler, sağlık adresi `/healthz`. Canlı dağıtım tanımı henüz yoktur.
