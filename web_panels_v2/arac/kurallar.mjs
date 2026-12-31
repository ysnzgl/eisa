/**
 * Tek tip tasarım kuralları. `npm run dev`, `npm run build`, `npm test` ve `npm run ai:check`
 * bu dosyayı kullanır. İhlal varsa uygulama derlenmez. Kuralı gevşetmek yerine bileşeni düzelt.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'vue/compiler-sfc';

export const KOK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Arayüz veya stil kütüphanesi eklenemez. Yeni paket gerekiyorsa gerekçesiyle buraya yazılır. */
export const IZINLI_PAKETLER = new Set([
  '@fontsource-variable/archivo', 'axios', 'pinia', 'vue', 'vue-router', 'vue-sonner', 'xlsx',
  // Belge ve web sitesi zengin metin düzenleyicisi; görünüm src/ui içinde tokens ile yazılır.
  '@tiptap/extension-image', '@tiptap/extension-table', '@tiptap/pm', '@tiptap/starter-kit', '@tiptap/vue-3',
  // Sürükle bırak sıralama davranışı; görünüm getirmez.
  'vuedraggable',
]);

const YERLESIK = new Set(['template', 'slot']);
const duz = (dosya) => path.relative(KOK, dosya).split(path.sep).join('/');

function ogeler(dugum, geri) {
  for (const cocuk of dugum.children ?? []) {
    if (cocuk.type === 1) geri(cocuk);
    ogeler(cocuk, geri);
  }
}

export function sayfaDenetle(yol, kaynak) {
  const hatalar = [], { descriptor: d } = parse(kaynak, { filename: yol });
  const ekle = (satir, mesaj) => hatalar.push(`${yol}:${satir} ${mesaj}`);
  for (const s of d.styles) ekle(s.loc.start.line, 'sayfada <style> olamaz. Görünüm yalnız src/ui bileşenlerindedir.');
  if (!d.template?.ast) return [...hatalar, `${yol}:1 sayfada <template> yok`];

  const script = `${d.scriptSetup?.content ?? ''}\n${d.script?.content ?? ''}`, bilinen = new Set();
  for (const [, adlar, kaynakAdi] of script.matchAll(/import\s+([^;'"]+?)\s+from\s+['"]([^'"]+)['"]/g)) {
    if (kaynakAdi === '@/ui') (adlar.match(/\w+/g) ?? []).forEach((a) => bilinen.add(a));
    else if (/\.(vue|css)$/.test(kaynakAdi)) ekle(1, `'${kaynakAdi}' doğrudan alınamaz. Bileşenler '@/ui' içinden gelir.`);
    if (kaynakAdi === 'vue' && /\b(h|createVNode|defineComponent)\b/.test(adlar)) ekle(1, 'sayfada bileşen tanımlanamaz.');
  }
  if (/import\s+['"][^'"]+\.css['"]/.test(script)) ekle(1, 'sayfa CSS dosyası alamaz.');
  if (/\.style\b|classList|innerHTML|createElement/.test(script)) ekle(1, 'sayfa DOM veya stil değiştiremez.');

  const kokler = d.template.ast.children.filter((c) => c.type === 1);
  if (kokler.length !== 1 || !/^Sayfa[A-Z]/.test(kokler[0].tag)) ekle(d.template.loc.start.line, 'sayfanın tek kökü bir Sayfa… şablonu olmalı (SayfaPano, SayfaListe, SayfaGiris, SayfaBilgi).');
  ogeler(d.template.ast, (o) => {
    if (!YERLESIK.has(o.tag) && !bilinen.has(o.tag)) ekle(o.loc.start.line, `<${o.tag}> kullanılamaz. Yalnız '@/ui' bileşenleri kullanılır.`);
    for (const p of o.props) {
      const ad = p.type === 6 ? p.name : p.arg?.content ?? p.name;
      if (['class', 'style', 'html'].includes(ad)) ekle(p.loc.start.line, `'${ad}' sayfada kullanılamaz.`);
    }
  });
  return hatalar;
}

const RENK = /#[0-9a-fA-F]{3,8}\b|\b(?:rgb|hsl|oklch|oklab|lab)a?\(|(?::|\s)(?:white|black|red|green|blue|gray|grey|orange|yellow)\s*[;\s]/;
export function bilesenDenetle(yol, kaynak) {
  const hatalar = [], { descriptor: d } = parse(kaynak, { filename: yol });
  for (const s of d.styles) {
    if (!s.scoped) hatalar.push(`${yol}:${s.loc.start.line} <style scoped> olmalı`);
    s.content.split('\n').forEach((satir, i) => {
      const ekle = (m) => hatalar.push(`${yol}:${s.loc.start.line + i} ${m}`);
      if (RENK.test(satir)) ekle('renk yalnız tokens.css değişkeni olabilir: var(--renk-…)');
      if (/font-family\s*:/.test(satir)) ekle('yazı ailesi yalnız temel.css içinde tanımlanır');
      for (const [, v] of satir.matchAll(/font-size\s*:\s*([^;}]+)/g)) if (!/^(var\(--yazi-|inherit)/.test(v.trim())) ekle('yazı boyutu var(--yazi-…) olmalı');
      for (const [, v] of satir.matchAll(/border-radius\s*:\s*([^;}]+)/g)) if (!/^(var\(--kose-|50%|0|inherit)/.test(v.trim())) ekle('köşe var(--kose-…) olmalı');
      for (const [, v] of satir.matchAll(/box-shadow\s*:\s*([^;}]+)/g)) if (!/^(none|var\(--golge-|inset |0 0 0 )/.test(v.trim())) ekle('gölge var(--golge-…) olmalı');
      if (/transition\s*:\s*all\b/.test(satir)) ekle('transition: all kullanılamaz');
    });
  }
  if (d.template?.ast) ogeler(d.template.ast, (o) => { for (const p of o.props) if (p.type === 6 && p.name === 'style') hatalar.push(`${yol}:${p.loc.start.line} sabit style yazılamaz`); });
  return hatalar;
}

function gez(klasor, liste = []) {
  for (const g of fs.readdirSync(klasor, { withFileTypes: true })) {
    const tam = path.join(klasor, g.name);
    if (g.isDirectory()) gez(tam, liste); else liste.push(tam);
  }
  return liste;
}

export function dosyaDenetle(dosya, kaynak = fs.readFileSync(dosya, 'utf8')) {
  const yol = duz(dosya);
  if (yol.startsWith('src/sayfalar/')) return sayfaDenetle(yol, kaynak);
  if (yol.startsWith('src/ui/')) return bilesenDenetle(yol, kaynak);
  return yol === 'src/App.vue' ? [] : [`${yol}:1 .vue dosyası yalnız src/ui (bileşen) veya src/sayfalar (sayfa) altında olabilir`];
}

export function projeDenetle() {
  const hatalar = [], dosyalar = gez(path.join(KOK, 'src')), adlar = new Set();
  for (const f of dosyalar) {
    const yol = duz(f);
    if (yol.endsWith('.vue')) { hatalar.push(...dosyaDenetle(f)); if (yol.startsWith('src/ui/')) adlar.add(path.basename(f, '.vue')); }
    if (/\.(css|scss|sass|less)$/.test(yol) && !yol.startsWith('src/tasarim/')) hatalar.push(`${yol}:1 stil dosyası yalnız src/tasarim altında olabilir`);
    if (/\.(jsx|tsx)$/.test(yol)) hatalar.push(`${yol}:1 JSX kullanılmaz`);
  }
  const katalogKlasoru = path.join(KOK, 'src/ui/katalog');
  const katalog = [path.join(KOK, 'src/ui/index.js'), ...(fs.existsSync(katalogKlasoru) ? gez(katalogKlasoru).filter((f) => f.endsWith('.js')) : [])].map((f) => fs.readFileSync(f, 'utf8')).join('\n');
  for (const ad of adlar) if (!new RegExp(`\\b${ad}\\b[^\\n]*from`).test(katalog)) hatalar.push(`src/ui/index.js:1 ${ad} kataloğa eklenmemiş`);
  const rota = fs.readFileSync(path.join(KOK, 'src/router/index.js'), 'utf8');
  for (const [, y] of rota.matchAll(/import\(['"]([^'"]+\.vue)['"]\)/g)) if (!y.startsWith('../sayfalar/')) hatalar.push(`src/router/index.js:1 rota yalnız src/sayfalar içinden sayfa açabilir: ${y}`);
  for (const p of Object.keys(JSON.parse(fs.readFileSync(path.join(KOK, 'package.json'), 'utf8')).dependencies)) if (!IZINLI_PAKETLER.has(p)) hatalar.push(`package.json:1 izin verilmeyen paket: ${p}`);
  return hatalar;
}

/** Vite eklentisi: ihlal, geliştirme ekranında hata olarak görünür ve derlemeyi durdurur. */
export function tasarimKurali() {
  return {
    name: 'eisa-tasarim-kurali',
    enforce: 'pre',
    buildStart() { const h = projeDenetle(); if (h.length && this.meta.watchMode !== true && process.env.NODE_ENV === 'production') this.error(`Tasarım kuralı:\n${h.join('\n')}`); },
    transform(kod, id) {
      if (id.includes('?') || !id.endsWith('.vue') || id.includes('node_modules')) return;
      const h = dosyaDenetle(path.normalize(id), kod);
      if (h.length) this.error(`Tasarım kuralı:\n${h.join('\n')}`);
    },
  };
}
