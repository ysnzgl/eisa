# e-isa agent rehberi

Copilot ve Codex için ortak ve tek talimat dosyasıdır. Kuralları başka yere kopyalama. Kullanıcıya Türkçe yanıt ver.

e-isa, eczanelerdeki kiosklar için danışma akışı ve sponsorluk yayını sunar. Kiosk internetsiz de çalışır.

## Modüller

| Klasör | Teknoloji | Görev |
|---|---|---|
| `backend` | Django 5, DRF, PostgreSQL (testte SQLite) | Merkezi API, zamanlanmış işler |
| `web_panels` | Vue 3, Vite, Pinia, Tailwind 3, JavaScript | Eski yönetici ve eczacı paneli, yayında |
| `web_panels_v2` | Vue 3, Vite, Pinia, JavaScript | Yeni panel, tek tip tasarım, ayrı port |
| `kiosk_edge/api-node` | Node 22, Fastify, SQLite | Kiosktaki yerel API, senkronizasyon |
| `kiosk_edge/ui` | Svelte 5 (legacy söz dizimi), JavaScript | Kiosk ekranı |
| `web_site` | Next.js 16, React 19, Tailwind 4, TypeScript | eisa.com.tr |

## İşe başlarken

1. Aşağıdan işe uyan skilli aç: `.agents/skills/<ad>/SKILL.md`.
2. Konunun dokümanını [docs/ai/00-AI-INDEX.md](docs/ai/00-AI-INDEX.md) içinden bul. Yalnız ilgili başlığı oku.
3. Değiştireceğin kodu aç. Doküman ile kod çelişirse kod doğrudur, dokümanı aynı işte düzelt.

| İş | Skill |
|---|---|
| Django modeli, migration, endpoint, zamanlanmış iş | `eisa-backend-django-change` |
| Yeni panel ekranı, ekran taşıma, panel tasarımı | `eisa-panel-design-system` |
| Eski panelde düzeltme, yardım metni | `eisa-panel-vue-screen-change` |
| Kiosk ekranı, yerel API, senkronizasyon, QR, ses, yazıcı | `eisa-kiosk-edge-change` |
| Kurumsal site, CMS bloğu | `eisa-website-nextjs-change` |
| Birden fazla modülün kullandığı alan veya endpoint | `eisa-api-contract-change` |
| Sözleşme, Ek-1, Ek-2, abonelik, öteleme, cihaz taksitleri, fatura ve tahsilat | `eisa-contract-billing-change` |
| İş sonunda doküman ve skill güncelleme | `eisa-docs-update-and-check` |
| Panel testi yazma (genel rehber) | `vue-testing-best-practices` |
| Next/React performansı (genel rehber) | `vercel-react-best-practices` |
| Yeni görsel tasarım veya yeniden tasarım | `frontend-design` |
| Animasyon ve etkileşim ekleme | `emil-design-eng` |
| Var olan animasyonları denetleme | `improve-animations` |

Genel rehber proje kuralıyla çelişirse proje kuralı geçerlidir.

## Token tasarrufu

- Şunları okuma ve arama: `node_modules`, `.venv`, `dist`, `.next*`, `__pycache__`, `.pytest_cache`, `.ruff_cache`, `.vite`, `test-results`, `logs`, `media`, `backups`, `package-lock.json`, `lookups.sql`, `*.tsbuildinfo`.
- `docs/ai/99-ai-changelog.md` ve `docs/ai/06-db-and-api-contracts.md` çok büyüktür. Başlık ara, sonra yalnız o satır aralığını oku.
- [İndeksteki](docs/ai/00-AI-INDEX.md) "Tarihsel" dokümanları yalnız geçmiş sorulursa oku.
- Önce değişen dosyanın testini çalıştır. Tam paketi yalnız ortak kod değiştiyse çalıştır.

## Komutlar (depo kökünden, PowerShell)

Python için her zaman `.venv\Scripts\python.exe` kullan. Sistemdeki `python` proje paketlerini içermeyebilir.

| Amaç | Komut |
|---|---|
| Backend testi | `Set-Location backend; ..\.venv\Scripts\python.exe -m pytest apps/<app> -q` |
| Eksik migration kontrolü | `Set-Location backend; ..\.venv\Scripts\python.exe manage.py makemigrations --check --dry-run --settings=core_api.test_settings` |
| Panel testi | `npm --prefix web_panels test -- --run <yol>` |
| Panel yardım testi | `npm --prefix web_panels test -- --run src/data/yardim src/components/yardim src/router` |
| Yeni panel testi ve tasarım denetimi | `npm --prefix web_panels_v2 test -- --run` |
| Yeni paneli açma | `npm run dev:panel-v2` (5175) |
| Kiosk API testi | `npm --prefix kiosk_edge/api-node test` |
| Kiosk UI testi | `npm --prefix kiosk_edge/ui test -- --run` |
| Site kontrolü | `Set-Location web_site; npx --no-install tsc --noEmit --incremental false; npm run lint` |
| Doküman ve skill denetimi | `npm run ai:check` |
| Tüm servisler | `npm run dev:all` (panel 5174, backend 8000, kiosk UI 5173, kiosk API 8765, site 3000) |

## Panel tasarımı (kullanıcının kesin kuralı)

- Panelde tek tip tasarım vardır. Kendi tasarımınla sayfa yazma. Yeni ekran yalnız `web_panels_v2` içinde, `@/ui` şablon ve bileşenleri dizilerek kurulur.
- Sayfada HTML etiketi, `class`, `style` ve `<style>` kullanılamaz. Renk ve ölçü yalnız `web_panels_v2/src/tasarim/tokens.css` içindedir. Denetçi ihlalde derlemeyi durdurur; denetçiyi gevşetme.
- `web_panels` eski paneldir ve bozulmaz. Kullanıcı açıkça istemedikçe değiştirme.
- Ekran taşırken hiçbir işlev, özellikle sponsorluk gösterimi, kaybolmaz.

## Kurallar

- Yalnız istenen değişikliği yap. Gerekçesiz bağımlılık ekleme, ilgisiz kodu düzenleme.
- Çalışma ağacında başkasının kaydedilmemiş işi olabilir. Senin yapmadığın değişikliği geri alma, silme veya biçimlendirme.
- Kullanıcı istemeden commit, push, dağıtım veya canlı veritabanı işlemi yapma.
- `.env*` dosyalarında sır vardır. Değerleri yazdırma, dokümana veya koda kopyalama.
- Kiosk oturumları anonimdir. Kimlik bilgisi toplayan alan veya log ekleme.
- Kullanıcıya görünen metinler Türkçedir. Kiosk metinleri Türkçe ve İngilizcedir.
- Belirsizlik sonucu değiştiriyorsa sor, değiştirmiyorsa koddaki mevcut kalıbı izle.

## İş ne zaman biter

1. İlgili testler geçti.
2. Davranış, API, model, komut veya klasör değiştiyse ilgili `docs/ai` bölümü aynı işte güncellendi.
3. Kod değiştiyse `docs/ai/99-ai-changelog.md` dosyasının en üstüne kısa kayıt eklendi.
4. Panelde kullanıcının gördüğü bir şey değiştiyse yardım konusu güncellendi.
5. Bu dosyadaki veya bir skilldeki bilgi eskidiyse düzeltildi. Kalıcı ve koddan kolay anlaşılmayan yeni bir kural öğrenildiyse ilgili skille eklendi.
6. `npm run ai:check` hatasız geçti.

Yalnız soru yanıtladıysan veya kod değişmediyse doküman yazma.
