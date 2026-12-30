---
name: eisa-kiosk-edge-change
description: e-isa kiosk değişiklikleri (kiosk_edge/api-node ve kiosk_edge/ui). Kiosk ekranı, Svelte bileşeni, yerel API, SQLite şeması, senkronizasyon, outbox, provisioning, QR, fiş, ses, playlist veya wifi değişirken kullan.
---

# Kiosk değişikliği

## Nereye bakılır

- Yerel API: `kiosk_edge/api-node/src/server.js`, şema `db.js`, senkronizasyon `scheduler.js`, istek şemaları `validators.js`.
- Arayüz: `kiosk_edge/ui/src/App.svelte`, API istemcisi `lib/api.js`, metinler `lib/i18n.js`.
- Doküman: `docs/ai/03-kiosk-edge-api-node.md`, `docs/ai/04-kiosk-edge-ui.md`, oturum ve QR için `docs/ai/07-session-and-analytics.md`.

## Bozulmaması gerekenler

- **`db.js` içindeki `SCHEMA_VERSION` değerini değiştirme.** Sürüm farklıysa `openDb` SQLite dosyasını siler. App Key, gönderilmemiş oturumlar ve QR sayacı kaybolur. Yeni tablo için `CREATE TABLE IF NOT EXISTS`, yeni kolon için `PRAGMA table_info` kontrolüyle `ALTER TABLE` kullan.
- Arayüz yalnız `http://127.0.0.1:8765` ile konuşur, merkezi backend'e doğrudan gitmez.
- İnternet yokken danışma akışı ve QR çalışır. Kullanıcıya dönen yanıtı merkezi isteğe bağlama.
- QR'ı yerel API üretir (`qrGen.js`, 9 karakter Crockford Base32). Sayaç ve outbox kaydı aynı transaction içindedir. Arayüz kod üretmez.
- Outbox kayıtları idempotency anahtarı taşır. Aynı kaydın ikinci gönderimi yeni kayıt oluşturmamalıdır.
- Merkezden gelen yeni alan eksik olabilir, sahadaki eski kiosk da yeni alanı göndermez. İki yönde de varsayılan değer kullan.
- İndirilen ses checksum doğrulanmadan etkinleştirilmez. Yeni indirme başarısızsa eski dosya korunur.

## Svelte

- Bileşenler legacy söz dizimindedir: `export let`, `$:`, `on:click`, store. Mevcut bileşeni runes'a çevirme, aynı dosyada iki biçimi karıştırma.
- `setInterval`, `setTimeout` ve dinleyicileri `onDestroy` içinde temizle. Kiosk uzun süre açık kalır.
- Yeni sabit metni `i18n.js` içine Türkçe ve İngilizce ekle. Veritabanından gelen boş `_en` alanı Türkçeye düşer.
- `npm run build`, `package.json` içindeki `buildNumber` değerini artırır. Doğrulama için gereksiz build alma.

## Test

- İki modülün testleri birkaç saniye sürer, değişen modülünkini tam çalıştır.
- Yerel API değiştiyse internetsiz durumu, tekrar gönderimi ve eski backend yanıtını test et.
- `nmcli`, yazıcı ve güç komutları Linux'a özeldir. Windows'ta denenemeyen kısmı sonuçta belirt.

Backend ile paylaşılan alan değiştiyse `eisa-api-contract-change` skillini uygula.
