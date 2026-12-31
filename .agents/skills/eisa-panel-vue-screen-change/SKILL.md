---
name: eisa-panel-vue-screen-change
description: e-isa eski yönetici ve eczacı paneli (web_panels, Vue 3) düzeltmeleri. Eski paneldeki ekran, form, servis çağrısı veya panel yardım metni değişirken kullan. Yeni ekran, yeni tasarım ve ekran taşıma için eisa-panel-design-system skillini aç.
---

# Eski panel değişikliği

`web_panels` yayındaki eski paneldir. Yeni ekran ve yeni tasarım burada yapılmaz, `web_panels_v2` içinde `eisa-panel-design-system` ile yapılır. Burada yalnız kullanıcının istediği düzeltmeyi yap.

Servis veya yardım dosyası değiştirdiysen yeni paneldeki kopyayı yenile: `npm --prefix web_panels_v2 run esle -- al`.

## Nereye bakılır

- Rotalar ve menü: `web_panels/src/router/index.js`, `web_panels/src/views/admin/AdminLayout.vue`.
- API çağrıları: `web_panels/src/services`. Ortak bileşenler: `web_panels/src/components/shared`.
- Doküman: `docs/ai/02-web-panels.md`. Yardım standardı: `docs/ai/09-yardim-sistemi.md`.

## Kurallar

- Bileşenler `<script setup>` ve JavaScript kullanır. TypeScript'e çevirme.
- İstekler `services/api.js` içindeki `http` ile yapılır. CSRF, token yenileme ve hata bildirimi orada çözülür, yeni axios örneği oluşturma.
- Yeni bileşen yazmadan önce `components/shared` içine bak: `EisaLookup`, `EisaConfirm`, `EczanePicker`, `KioskPicker`, `HedeflemeSecici`, `DateRangePicker`.
- Pencereler yalnız çarpı veya Vazgeç/İptal/Kapat ile kapanır.
- Bildirimler `vue-sonner` ile gösterilir.
- Ekran 390 px genişlikte de kullanılabilir olmalı.
- Rota gizlemek yetki sağlamaz. Yetkiyi backend denetler.

## Yardım güncellemesi

Kullanıcının gördüğü etiket, adım, sınır veya ekran değiştiyse aynı işte:

1. `web_panels/src/data/yardim/` içindeki konuyu düzelt. Etiketleri ekrandan birebir al.
2. Yeni rota ise `meta.yardim` ekle.
3. Kullanıcı fark edecekse `yenilikler.js` dosyasının en üstüne kayıt ekle.
4. Yardım testini çalıştır.

Şema ve yazım kuralları `docs/ai/09-yardim-sistemi.md` içindedir.

## Test

- Birim testleri `__tests__` klasörlerindedir (Vitest, happy-dom). Test yazarken `vue-testing-best-practices` skillinden yalnız ilgili referansı oku.
- Yerleşim değiştiyse `web_panels/tests/visual` altındaki Playwright testlerini örnek al. API yanıtlarını `page.route` ile taklit et, geçici ekran görüntüsünü depoya kaydetme.
- 1440 px ve 390 px genişliği kontrol et.
