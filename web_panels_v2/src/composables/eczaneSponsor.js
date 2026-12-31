/**
 * Eczane paneli sponsorluk ekranlarının (Eczacı Ekran, Ürün Kutucuğu, Barkod Logo) ortak yardımcıları:
 * sayı/tarih biçimi, hedef özeti, günlük grafik sütunları, çok sayfalı Excel, görsel ölçüsü ve
 * kaydedilmemiş değişiklik korumalı form çekmecesi.
 */
import { computed, ref } from 'vue';
import * as XLSX from 'xlsx';
import { http } from '../services/api';
import { listSponsorshipRegions } from '../services/dooh';
import { getIlceler, getIller } from '../services/lookups';

export const sayi = (v) => Number(v || 0).toLocaleString('tr-TR');
export const yuzde = (v) => `%${(Number(v || 0) * 100).toLocaleString('tr-TR', { maximumFractionDigits: 1 })}`;
export const liste = (data) => (Array.isArray(data) ? data : (data?.results ?? []));

function gecerliTarih(v) { const d = new Date(v); return Number.isNaN(d.getTime()) ? null : d; }
export function tarihSaatYaz(v) {
  const d = v ? gecerliTarih(v) : null;
  return d ? d.toLocaleDateString('tr-TR', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';
}
export function tarihYaz(v) {
  if (!v) return '—';
  const d = gecerliTarih(v);
  return d ? d.toLocaleDateString('tr-TR', { day: '2-digit', month: 'short', year: 'numeric' }) : String(v).slice(0, 10);
}
export const gunEtiketi = (g) => new Date(`${g}T00:00:00`).toLocaleDateString('tr-TR', { day: '2-digit', month: 'short' });

/** Hedef sayıları. alanlar: { eczane, il, ilce, bolge } kayıttaki alan adları; sira çıktıdaki sırayı verir. */
export function hedefMetni(kayit, alanlar, { sira = ['eczane', 'il', 'ilce', 'bolge'], ayrac = ', ', bos = '—' } = {}) {
  const ad = { eczane: 'eczane', il: 'il', ilce: 'ilçe', bolge: 'bölge' };
  return sira.map((k) => kayit[alanlar[k]]?.length && `${kayit[alanlar[k]].length} ${ad[k]}`).filter(Boolean).join(ayrac) || bos;
}
export const hedefYok = (kayit, alanlar) => Object.values(alanlar).every((a) => !kayit[a]?.length);

/** SutunGrafik sütunları. degerler(g) her günün seri değerlerini, baslik(g) ipucunun başını verir. */
export const gunlukSutunlar = (gunluk, degerler, baslik = (g) => gunEtiketi(g.gun)) =>
  (gunluk || []).map((g) => ({ id: g.gun, etiket: gunEtiketi(g.gun), baslik: baslik(g), degerler: degerler(g) }));

export const dosyaAdi = (ad) => String(ad || 'rapor').replace(/[^\p{L}\p{N}]+/gu, '-');

/** sayfalar: [[sayfaAdi, satirlar]] (satirlar: dizi dizisi). */
export function excelIndir(dosya, sayfalar) {
  const wb = XLSX.utils.book_new();
  for (const [ad, satirlar] of sayfalar) XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(satirlar), ad);
  XLSX.writeFile(wb, dosya);
}

export function gorselBoyutu(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { resolve({ w: img.naturalWidth || img.width, h: img.naturalHeight || img.height }); URL.revokeObjectURL(url); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('gorsel')); };
    img.src = url;
  });
}

export const hataMetni = (e, yedek) => {
  const d = e?.response?.data;
  return d?.detail || d?.error || (d && typeof d === 'object' ? JSON.stringify(d) : '') || yedek;
};

/**
 * Kayıt çekmecesi: açılıştaki formun kopyasıyla karşılaştırır. Kaydedilmemiş değişiklik varsa
 * kapatma isteği onay penceresi açar (vazgecAcik).
 */
export function useFormCekmecesi(form) {
  const acik = ref(false), vazgecAcik = ref(false), ilk = ref('');
  const anlik = () => JSON.stringify(form);
  const kirli = computed(() => acik.value && anlik() !== ilk.value);
  function ac() { ilk.value = anlik(); vazgecAcik.value = false; acik.value = true; }
  function kapat() { acik.value = false; vazgecAcik.value = false; }
  function kapatIstegi() { if (kirli.value) vazgecAcik.value = true; else kapat(); }
  return { acik, kirli, vazgecAcik, ac, kapat, kapatIstegi };
}

/** Bölge, il, ilçe ve eczane seçenekleri (AramaliSecim biçimi). Her sponsorluğun ortak hedeflemesi. */
export function useHedeflemeSecenekleri() {
  const iller = ref([]), eczaneler = ref([]), bolgeler = ref([]), yukleniyor = ref(false), ilceIl = ref('');
  const ilceEtiketleri = ref(new Map());
  let yuklendi = false;

  async function yukle() {
    if (yuklendi || yukleniyor.value) return;
    yukleniyor.value = true;
    try {
      const [il, ecz, bolge] = await Promise.all([getIller(), http.get('/api/pharmacies/'), listSponsorshipRegions()]);
      iller.value = (Array.isArray(il) ? il : []).map((x) => ({ deger: x.id, ad: x.ad }));
      eczaneler.value = liste(ecz?.data).map((e) => ({ deger: e.id, ad: e.ad, alt: [e.il_adi, e.ilce_adi].filter(Boolean).join(' / ') }));
      bolgeler.value = liste(bolge?.data).filter((b) => b.aktif !== false).map((b) => ({
        deger: b.id, ad: b.ad,
        alt: (b.kapsamlar || []).map((k) => (k.ilce_adi ? `${k.il_adi} (${k.ilce_adi})` : k.il_adi)).join(', '),
      }));
      yuklendi = true;
    } catch { /* api.js genel uyarı verir */ } finally { yukleniyor.value = false; }
  }
  function ilceDetaylariEkle(detaylar) {
    const m = new Map(ilceEtiketleri.value);
    for (const x of detaylar || []) m.set(x.id, { deger: x.id, ad: x.ad, alt: x.il_adi });
    ilceEtiketleri.value = m;
  }
  async function ilceIliSec(ilId) {
    ilceIl.value = ilId;
    if (!ilId) return;
    try {
      const ilAdi = iller.value.find((x) => String(x.deger) === String(ilId))?.ad || '';
      const m = new Map(ilceEtiketleri.value);
      for (const ilce of await getIlceler(ilId)) m.set(ilce.id, { deger: ilce.id, ad: ilce.ad, alt: ilAdi });
      ilceEtiketleri.value = m;
    } catch { /* api.js genel uyarı verir */ }
  }
  const ilceler = computed(() => [...ilceEtiketleri.value.values()]);
  return { iller, eczaneler, bolgeler, ilceler, yukleniyor, ilceIl, yukle, ilceDetaylariEkle, ilceIliSec };
}
