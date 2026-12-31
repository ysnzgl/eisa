# AI doküman indeksi

Kurallar, komutlar ve skiller: [AGENTS.md](../../AGENTS.md). Bu dosya yalnız hangi dokümanın okunacağını gösterir. Kod ile çelişen doküman yanlıştır, aynı işte düzeltilir.

## Güncel dokümanlar

| Konu | Doküman |
|---|---|
| Backend uygulamaları, modeller, env, scheduler | [01-backend.md](01-backend.md) |
| Eski yönetici ve eczacı paneli | [02-web-panels.md](02-web-panels.md) |
| Yeni panel, tasarım kuralı, taşınan ekranlar | [10-panel-v2.md](10-panel-v2.md) |
| Kiosk yerel API, SQLite, senkronizasyon, provisioning | [03-kiosk-edge-api-node.md](03-kiosk-edge-api-node.md) |
| Kiosk arayüzü, ekran akışı, ses, idle | [04-kiosk-edge-ui.md](04-kiosk-edge-ui.md) |
| Modüller arası akışlar | [05-cross-project-flows.md](05-cross-project-flows.md) |
| Tablolar ve API alanları (büyük, başlık arayın) | [06-db-and-api-contracts.md](06-db-and-api-contracts.md) |
| Oturum, QR, idempotency, analitik | [07-session-and-analytics.md](07-session-and-analytics.md) |
| Sponsorluk, playlist, proof-of-play | [08-dooh-advertising.md](08-dooh-advertising.md) |
| Panel içi yardım standardı | [09-yardim-sistemi.md](09-yardim-sistemi.md) |
| Sözleşme ve belge merkezi | [belge-merkezi.md](../belge-merkezi.md) |
| Kurumsal site ve CMS sözleşmesi | [CONTRACT.md](../web-sitesi/CONTRACT.md) |
| Son kullanıcı rehberi | [KULLANIM_REHBERI.md](../KULLANIM_REHBERI.md) |
| Değişiklik kaydı (çok büyük, yalnız başını okuyun) | [99-ai-changelog.md](99-ai-changelog.md) |

## İşe göre okuma

| İş | Doküman |
|---|---|
| Kampanya, creative, playlist, kiosk sponsorluğu | 08, sonra 01 veya 02 |
| Eczane paneli sponsorluğu, ürün kutusu, hedefleme | 08, 02 |
| Kategori, soru, sıralama | 01, 03 |
| QR üretimi, tarama, satış sonucu | 07, sonra 04 veya 02 |
| Kiosk onayı ve cihaz envanteri | 05 §0, 01, 06 |
| Kiosk ses ve cihaz ayarları | 03, 04, 06 |
| Duyuru ve nöbet | 05 §7.1–7.2, 01, 02 |
| İlk fatura tarihi, kullanım ötelemesi, vade | [Kesim kuralları](01-backend.md#kullanım-faturası-2026-12-31), [API](06-db-and-api-contracts.md#ödeme-takvimi-2026-12-31), [panel](02-web-panels.md#vade-ve-sözleşme-arşivi-2026-12-31) |
| Sözleşme, cihaz fiyatları, taksitler ve teslim | [Ek-1 ve Ek-2](../belge-merkezi.md#ek-1-ve-cihaz-taksitleri), [sözleşme alanları](06-db-and-api-contracts.md#sözleşme-ve-eczane-kartı-2026-12-31), 05 |
| Barkod logo | 05 §7, 07 |
| Teknik log ve correlation ID | 05 §6, 01 |
| Site bloğu, blog, başvuru | CONTRACT.md, `web_site/src/blocks/README.md` |
| Canlı dağıtım ve ortam | `deploy/`, [rancher-deployment-updated.md](../rancher-deployment-updated.md) |

## Backend uygulamaları

| Uygulama | Kapsam |
|---|---|
| `core` | UnitOfWork, BaseModel, depolama, loglama |
| `lookups`, `users` | Sabit listeler, kullanıcı ve roller |
| `pharmacies` | Eczane, kiosk, fiziksel cihaz, provisioning, eczacı sesleri |
| `products` | Kategori, soru, cevap, etken madde, danışma |
| `kiosk_api` | Kioskların kullandığı `/api/kiosk/v1/` uçları |
| `analytics` | Oturum, satış sonucu, kiosk olayları, raporlar |
| `campaigns` | Sponsorluk, playlist motoru, tarife, scheduler |
| `barkod_logo` | Fiş üstündeki logo ve rotasyonu |
| `abonelik`, `belgeler`, `sirket` | Sözleşme, fatura, belge şablonları, şirket bilgisi |
| `announcements` | Duyuru ve nöbet takvimi |
| `destek`, `gorevler` | Destek talebi, iş takibi ve dosyaları |
| `website` | Kurumsal site CMS'i |
| `audit` | Denetim kayıtları |

## Sık karıştırılan kavramlar

- **Kategori**, soru akışı olan şikayettir. **Danışma** soru sormadan eczacıya yönlendirir (`OZEL_DANISMANLIK`).
- **Campaign** sponsorluğun kendisi, **Creative** medyası, **KioskSponsorship** bir kioska atanmış yayın penceresidir.
- **PharmacyCampaign** ve **UrunKutusuKampanyasi** eczacı panelinde görünür. Kiosk playlist'ine girmez, tarifesi yoktur.
- **IdleScreenContent** bekleme ekranının düz metnidir. Boş playlist geçerlidir, kiosk bekleme ekranını gösterir.
- **Kiosk** yazılım kaydıdır, **FizikselCihaz** envanterdeki seri numaralı donanımdır.
- **OturumLogu.eczane** kayıt anındaki eczanedir. Cihaz taşınınca değişmez.

## Tarihsel

Bugünkü davranışı anlatmaz, yalnız geçmiş kararlar için okunur: [FAZ2_COMPLETE.md](FAZ2_COMPLETE.md), [FAZ2_ONKOSULLAR.md](FAZ2_ONKOSULLAR.md), [implementation-plan-dooh-scheduler.md](implementation-plan-dooh-scheduler.md), `docs/abonelik-sozlesme-*.md`, `docs/qa/`, `docs/web-sitesi/PLAN.md`.

## Bilinen açıklar

- Koddaki yorumlar docs/operations/logging.md dosyasına başvurur, bu dosya depoda yoktur. Loglama bilgisi 01 ve 05 §6 içindedir.
- Oturum outbox'ında `retry_count` 10'a ulaşan kayıt artık gönderilmez, SQLite'ta kalır.
- `pytest.ini` içinde `postgresql` işareti tanımlıdır, bu işareti kullanan test yoktur.
