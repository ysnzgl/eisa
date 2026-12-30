---
name: eisa-website-nextjs-change
description: eisa.com.tr kurumsal sitesi (web_site, Next.js 16) ve site CMS değişiklikleri. Sayfa, CMS bloğu, blog, başvuru formu, önizleme, revalidation veya SEO değişirken kullan.
---

# Site değişikliği

## Önce oku

- `docs/web-sitesi/CONTRACT.md`: backend, panel ve site arasındaki bağlayıcı sözleşme. Yalnız ilgili bölümü oku.
- `web_site/src/blocks/README.md`: blok bileşeni kuralları.
- `web_site/AGENTS.md`: bu Next.js sürümü eski bilgilerden farklıdır. Kullanacağın API'yi `web_site/node_modules/next/dist/docs/` içinde ara.

## Yeni blok tipi veya alanı

Aynı işte hepsini güncelle:

1. `docs/web-sitesi/CONTRACT.md` §8
2. `backend/apps/website/blocks/tipler.py` (alan türleri `alanlar.py`)
3. `web_site/src/lib/types.ts`
4. `web_site/src/blocks/<tip>.tsx` ve `web_site/src/blocks/index.tsx`
5. `web_site/src/lib/mock/sayfalar.ts`
6. `web_panels/src/data/yardim/webSitesi.js`

Panel, alan şemasını `blok-tipleri` API'sinden alır (`BlokFormu.vue`, `FieldRenderer.vue`). Yalnız yeni bir alan türü eklersen paneli değiştir.

## Kurallar

- Backend'e yalnız site sunucusu bağlanır. Sırları istemci bileşenine veya `NEXT_PUBLIC_*` değişkenine taşıma.
- Bileşen varsayılan olarak sunucu bileşenidir. Etkileşim gereken küçük parçayı istemci bileşeni yap.
- Blok, eksik alan veya boş listeyle hata vermez.
- Animasyonlar `prefers-reduced-motion` ayarına uyar. Sayfada tek `h1` bulunur.
- Performans çalışmasında `vercel-react-best-practices` içinden yalnız ilgili kural dosyasını oku. Kurallardaki yeni paketleri gerekçesiz ekleme.

## Test

- Tip denetimi ve lint komutları kök `AGENTS.md` içindedir.
- Backend olmadan çalıştırma: `$env:MOCK_API="1"; npm --prefix web_site run dev`.
- CMS tarafı: `backend/apps/website/tests`.
