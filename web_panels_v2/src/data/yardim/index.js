/**
 * Yardım kaydı — panelin tüm yardım içeriğinin tek kaynağı.
 *
 * Konular menü gruplarına göre dosyalara ayrılır ve burada birleştirilir. Bir ekranın hangi
 * konuları göstereceği rota tanımındaki `meta.yardim` ile belirlenir (router/index.js).
 * Aynı içerik üç yerde kullanılır: ekran yardımı çekmecesi (YardimCekmecesi), Yardım Merkezi
 * (views/YardimMerkezi.vue) ve Web Sitesi ekran başlıklarındaki YardimButonu.
 *
 * Şema, yazım kuralları ve "yeni ekran / yeni özellik" adımları: docs/ai/09-yardim-sistemi.md
 */
import { GENEL_KONULARI } from './genel';
import { YONETICI_KIOSK_KONULARI } from './yoneticiKiosk';
import { YONETICI_SPONSORLUK_KONULARI } from './yoneticiSponsorluk';
import { WEB_SITESI_KONULARI } from './webSitesi';
import { YONETICI_YONETIM_KONULARI } from './yoneticiYonetim';
import { YONETICI_ABONELIK_KONULARI } from './yoneticiAbonelik';
import { ECZACI_KONULARI } from './eczaci';
import { YENILIKLER } from './yenilikler';

/** Grupların Yardım Merkezi'ndeki sırası (yönetici menüsüyle aynı). */
export const GRUP_SIRASI = [
  'Genel',
  'Eczacı Paneli',
  'Eczane & Kiosk',
  'Kiosk İçeriği',
  'Kiosk Sponsorluk & Yayın',
  'Eczane Paneli Sponsorluk',
  'Web Sitesi',
  'Destek & İletişim',
  'Yönetim',
];

export const YARDIM_KONULARI = [
  ...GENEL_KONULARI,
  ...YONETICI_KIOSK_KONULARI,
  ...ECZACI_KONULARI,
  ...YONETICI_SPONSORLUK_KONULARI,
  ...WEB_SITESI_KONULARI,
  ...YONETICI_YONETIM_KONULARI,
  ...YONETICI_ABONELIK_KONULARI,
];

/** key → konu */
export const YARDIM = Object.fromEntries(YARDIM_KONULARI.map((k) => [k.key, k]));

/** Rolün görebildiği konular. */
export function rolKonulari(rol) {
  return YARDIM_KONULARI.filter((k) => k.roller.includes(rol));
}

/** Konuları GRUP_SIRASI'na göre gruplar: [{ grup, konular }] */
export function grupla(konular) {
  const harita = new Map();
  for (const k of konular) {
    if (!harita.has(k.grup)) harita.set(k.grup, []);
    harita.get(k.grup).push(k);
  }
  const sira = (g) => {
    const i = GRUP_SIRASI.indexOf(g);
    return i < 0 ? GRUP_SIRASI.length : i;
  };
  return [...harita.entries()]
    .sort(([a], [b]) => sira(a) - sira(b))
    .map(([grup, liste]) => ({ grup, konular: liste }));
}

/** Rotanın (`meta.yardim`) rol tarafından görülebilen konuları. */
export function rotaKonulari(route, rol) {
  return (route?.meta?.yardim ?? []).map((key) => YARDIM[key]).filter((k) => k?.roller.includes(rol));
}

/** Rolün Yardım Merkezi adresi. */
export function yardimMerkeziYolu(rol) {
  if (rol === 'superadmin') return '/admin/yardim';
  if (rol === 'editor') return '/admin/web-sitesi/yardim';
  return '/pharmacist/yardim';
}

const KATLA = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' };
/** Arama için Türkçe küçük harf + aksan katlama ("Ödeme", "ODEME" → "odeme"). */
function katla(metin) {
  return String(metin ?? '').toLocaleLowerCase('tr-TR').replace(/[çğıöşüâîû]/g, (c) => KATLA[c]);
}

const aramaMetinleri = new WeakMap();
function aramaMetni(konu) {
  let m = aramaMetinleri.get(konu);
  if (!m) {
    m = {
      baslik: katla(konu.baslik),
      sorular: (konu.nasil ?? []).map((n) => katla([n.soru, ...n.adimlar].join(' '))),
      diger: katla([
        konu.grup,
        konu.ozet,
        ...(konu.adimlar ?? []),
        ...(konu.maddeler ?? []).flatMap((x) => [x.baslik, x.metin]),
        ...(konu.ipuclari ?? []),
      ].filter(Boolean).join(' ')),
    };
    aramaMetinleri.set(konu, m);
  }
  return m;
}

/**
 * Konularda arama (Türkçe karakter ve büyük/küçük harf duyarsız; tüm kelimeler geçmelidir).
 * Dönüş: [{ konu, sorular }] — `sorular`, sorguyla eşleşen "Nasıl yapılır?" soruları. En ilgili en üstte.
 */
export function yardimAra(sorgu, konular = YARDIM_KONULARI) {
  const kelimeler = katla(sorgu).split(/\s+/).filter(Boolean);
  if (kelimeler.join('').length < 2) return [];
  const hepsi = (metin) => kelimeler.every((k) => metin.includes(k));
  const sonuc = [];
  for (const konu of konular) {
    const m = aramaMetni(konu);
    const sorular = (konu.nasil ?? []).filter((_, i) => hepsi(m.sorular[i]));
    const baslikta = hepsi(m.baslik);
    if (!baslikta && !sorular.length && !hepsi(`${m.baslik} ${m.sorular.join(' ')} ${m.diger}`)) continue;
    sonuc.push({ konu, sorular, puan: (baslikta ? 100 : 0) + Math.min(sorular.length, 9) * 10 });
  }
  return sonuc
    .sort((a, b) => b.puan - a.puan)
    .map(({ konu, sorular }) => ({ konu, sorular }));
}

/** Rolün görebildiği yenilikler (en yeni en üstte). */
export function rolYenilikleri(rol) {
  return YENILIKLER
    .filter((y) => YARDIM[y.konu]?.roller.includes(rol))
    .sort((a, b) => b.tarih.localeCompare(a.tarih));
}
