---
name: eisa-docs-update-and-check
description: e-isa agent rehberini, skillerini ve docs/ai dokümanlarını kodla uyumlu tutma. Her kod değişikliğinin sonunda, doküman ile kod çeliştiğinde veya skill eklenip değiştirilirken kullan.
---

# Doküman ve skill güncelleme

## Neyi nereye yazmalı

| Değişen | Güncellenecek yer |
|---|---|
| Backend davranışı, model, env | `docs/ai/01-backend.md` |
| Endpoint, alan, tablo | `docs/ai/06-db-and-api-contracts.md` |
| Panel ekranı | `docs/ai/02-web-panels.md` ve panel yardımı |
| Kiosk yerel API / kiosk arayüzü | `docs/ai/03-kiosk-edge-api-node.md` / `docs/ai/04-kiosk-edge-ui.md` |
| Modüller arası akış | `docs/ai/05-cross-project-flows.md` |
| Oturum, QR, analitik / sponsorluk | `docs/ai/07-session-and-analytics.md` / `docs/ai/08-dooh-advertising.md` |
| Belge merkezi / site | `docs/belge-merkezi.md` / `docs/web-sitesi/CONTRACT.md` |
| Komut, klasör, genel kural | `AGENTS.md` |
| Bir iş türüne özgü kural veya tuzak | İlgili `.agents/skills/<ad>/SKILL.md` |

Her bilgi tek yerde durur, başka dosyadan bağlantı verilir.

## Adımlar

1. Değiştirdiğin alan, endpoint ve dosya adlarını `docs/ai` içinde ara. Eski ifadeyi düzelt, altına düzeltme notu ekleme.
2. Kod değiştiyse changelog'da bugünün tarihi altına, en üste 3–5 satırlık kayıt ekle: değişiklik, dosyalar, etki (migration, sürüm uyumu), doğrulama.
3. Koddan kolay anlaşılmayan kalıcı bir tuzak bulduysan skille tek madde ekle. Tek seferlik ayrıntıyı ekleme.
4. `npm run ai:check` çalıştır. `HATA` satırlarını düzelt. `UYARI` satırlarını değerlendir, başka oturumun dosyalarına ait olabilir.

## Skill kuralları

- Skiller yalnız `.agents/skills` içindedir. Copilot ve Codex burayı okur. `.github/skills`, `.claude/skills` veya `.codex` altına kopya koyma.
- Klasör adı ile `name` aynıdır. Codex başlangıçta yalnız adı görür, bu yüzden ad yapılan işi anlatmalıdır.
- `description` en çok 1024 karakterdir ve ne zaman kullanılacağını söyler.
- Yeni skill `AGENTS.md` tablosuna eklenir. Mevcut skille eklenebilecek kural için yeni skill açma.
- Dış kaynaklı skill eklemeden önce içeriğini ve betiklerini oku, lisansını kontrol et, sürümünü `.agents/skills/SOURCES.md` içine, adını `scripts/ai/check.py` içindeki `EXTERNAL_SKILLS` listesine yaz.
