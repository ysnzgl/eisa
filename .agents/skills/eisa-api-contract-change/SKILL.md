---
name: eisa-api-contract-change
description: e-isa modülleri arasındaki API veya veri sözleşmesi değişiklikleri. Backend, panel, kiosk veya site tarafından ortak kullanılan endpoint, alan, enum, hata kodu, header ya da senkronizasyon yanıtı değişirken kullan.
---

# API sözleşmesi değişikliği

## 1. Kullananları bul

Alan veya endpoint adını şu klasörlerde ara:

| Sağlayan | Kullanan |
|---|---|
| `backend/apps/*/urls.py`, `serializers.py`, `views.py` | `web_panels/src/services`, `web_panels/src/views` |
| `backend/apps/kiosk_api/views.py`, `backend/apps/products/services.py` | `kiosk_edge/api-node/src/scheduler.js`, `db.js`, `deviceConfig.js` |
| `kiosk_edge/api-node/src/server.js` | `kiosk_edge/ui/src/lib/api.js` |
| `backend/apps/website` | `web_site/src/lib/api.ts`, `types.ts`, `web_panels/src/services/website.js` |

Kiosk zinciri: `sync/` içerik ve cihaz ayarını, `catalog/` kategori ve soruları verir. `sessions/` isteği `items`, `proof-of-play/` isteği `logs` anahtarını kullanır.

## 2. Uyumluluğu koru

- Alan ekle, var olanı silme veya anlamını değiştirme. Sahadaki kiosklar backend ile aynı anda güncellenmez.
- Zorunlu yeni istek alanı eski kioskun kaydını reddeder. Alanı isteğe bağlı yap ve varsayılan ver.
- Silme gerekiyorsa önce kullanan modülleri güncelle, kaldırmayı sonraki sürüme bırak.
- Önce veriyi sağlayan, sonra kullanan modül dağıtılır. Farklı sıra gerekiyorsa changelog'a yaz.

## 3. Aynı işte güncelle

- Sağlayan ve kullanan kod, iki tarafın testleri.
- `docs/ai/06-db-and-api-contracts.md`. Akış değiştiyse `docs/ai/05-cross-project-flows.md`. Site için `docs/web-sitesi/CONTRACT.md`.
- Changelog kaydında etkilenen modüller ve uyumluluk etkisi.

`npm run ai:check` dokümandaki adresleri gerçek rotalarla karşılaştırır. Alan adlarını denetlemez, onları serializer'dan doğrula.
