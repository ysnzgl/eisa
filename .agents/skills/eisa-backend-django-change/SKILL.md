---
name: eisa-backend-django-change
description: e-isa backend (Django/DRF) değişiklikleri. Model, migration, serializer, view, endpoint, yetki, scheduler işi, dosya depolama veya backend testi değişirken kullan. Sözleşme ve fatura için eisa-contract-billing-change skillini de aç.
---

# Backend değişikliği

## Nereye bakılır

- URL kökleri: `backend/core_api/urls.py`. Uygulamalar: `backend/apps/<app>`.
- Doküman: `docs/ai/01-backend.md` (uygulama başlığı), API için `docs/ai/06-db-and-api-contracts.md`.
- Sponsorluk ve playlist: `docs/ai/08-dooh-advertising.md`. Tek yerleşim motoru `apps/campaigns/services/sponsorship_engine.py`.

## Kurallar

- Yazma işlemleri `apps.core.uow.UnitOfWork` ile yapılır. Kullanıcı izi, zaman damgası ve `surum` artışı oradan gelir. `BaseModel` nesnesinde doğrudan `save()` çağırırsan bunlar atlanır.
- Yarışa açık işlemlerde satırı aynı transaction içinde `select_for_update()` ile kilitle.
- Her view'da yetki sınıfını açıkça yaz: `IsSuperAdmin`, `IsEczaci`, `IsEczaciPanelAcik`, `IsKiosk`, `IsWebsiteEditor`. Eczacı sorgularını kendi eczanesiyle sınırla.
- Kiosk uçları `apps/kiosk_api` içindedir. Kimlik: `Authorization: AppKey <APP_KEY>` ve `X-Kiosk-MAC`.
- Dosyalar `apps/core/services/storage_service.py` üzerinden saklanır. Medya proxy'sine yeni önek eklemek dosyayı erişime açar, önce gizliliği değerlendir.
- Zamanlanmış işler `apps/campaigns/management/commands/run_scheduler.py` içindedir ve tekrar çalışınca aynı sonucu vermelidir.
- Loglarda kişisel veri, anahtar veya istek gövdesi yazma.
- [Netgsm](../../../docs/ai/01-backend.md#netgsm) SMS gönderimini zaman aşımında otomatik tekrarlama. Sağlayıcı aynı isteğe ikinci görev açabilir. Token yenilemeyi ortak serviste tut.

## Migration

- Yayınlanmış migration dosyasını değiştirme, yenisini ekle.
- Canlıda eski kod ile yeni şema kısa süre birlikte çalışır. Kolon silme ve yeniden adlandırmayı ayrı adımlara böl.
- Veri taşıyan migration geri alınabilir olmalı veya neden olamadığı yazılmalı.

## Test

- Testler `apps/<app>/tests/test_*.py` içindedir, SQLite kullanır. Ortak fixture'lar: `backend/conftest.py`.
- SQLite `select_for_update` davranışını göstermez. Kilit değiştiyse bunu sonuçta belirt. `postgresql` işaretli test şu an yoktur.
- Yetki değiştiyse izinli rolün yanında reddedilen rolü de test et.
- Model değiştiyse eksik migration kontrolünü çalıştır (komut `AGENTS.md` içinde).

API'nin alanı, adresi veya hata kodu değiştiyse `eisa-api-contract-change` skillini uygula.
