/**
 * Ürün Kutucuğu Sponsorluk (/admin/urun-sponsorluklari): eczacının QR detayındaki 5 "Sponsorlu" ürün kutusu.
 * Tarife, paket ve gösterim sözü yoktur; yalnız gösterim ve tıklama takip edilir.
 */
import { computed, reactive, ref } from 'vue';
import { toast } from 'vue-sonner';
import { http, humanError } from '../services/api';
import { uploadMedia } from '../services/dooh';
import {
  createUrunKutusuKampanyasi, deleteUrunKutusuKampanyasi, getUrunKutusuRaporu,
  listUrunKutusuKampanyalari, updateUrunKutusuKampanyasi,
} from '../services/urunSponsorluk';
import { toDateTimeLocal } from '../lib/dateTime';
import { dosyaAdi, excelIndir, gorselBoyutu, gunlukSutunlar, hedefMetni, hedefYok, liste, sayi, tarihYaz, useFormCekmecesi, yuzde } from './eczaneSponsor';

export const DURUMLAR = {
  YAYINDA: { ad: 'Yayında', ton: 'olumlu' },
  PLANLI: { ad: 'Planlı', ton: 'vurgu' },
  BITTI: { ad: 'Süresi doldu', ton: 'notr' },
  PASIF: { ad: 'Pasif', ton: 'dikkat' },
};
export const FILTRELER = [
  { deger: 'ALL', ad: 'Tümü' }, { deger: 'YAYINDA', ad: 'Yayında' }, { deger: 'PLANLI', ad: 'Planlı' },
  { deger: 'PASIF', ad: 'Pasif' }, { deger: 'BITTI', ad: 'Süresi doldu' },
];
export const ADIMLAR = ['Bilgiler', 'Ürünler', 'Hedefleme', 'Özet'];
export const KUTU_SAYISI = 5;
export const MAX_URUN = 10;
export const GORSEL = { minW: 360, minH: 480, maxBytes: 500 * 1024, tipler: ['image/png', 'image/jpeg', 'image/webp'] };
export const HEDEF_ALANLARI = { eczane: 'target_pharmacies', il: 'target_iller', ilce: 'target_ilceler', bolge: 'target_bolgeler' };

export function durumKodu(c, simdi = Date.now()) {
  if (!c.is_active) return 'PASIF';
  if (new Date(c.start_at).getTime() > simdi) return 'PLANLI';
  if (new Date(c.end_at).getTime() < simdi) return 'BITTI';
  return 'YAYINDA';
}
export const durum = (c) => DURUMLAR[durumKodu(c)];
export const ilkGorsel = (c) => (c.urunler || []).find((u) => u.aktif)?.gorsel_url || (c.urunler || [])[0]?.gorsel_url || '';
export const hedeflemeMetni = (c) => hedefMetni(c, HEDEF_ALANLARI, { ayrac: ' · ' });
export const aktifUrunSayisi = (c) => (c.urunler || []).filter((u) => u.aktif).length;

let anahtar = 0;
const yeniUrun = () => ({ key: ++anahtar, id: null, ad: '', gorsel_url: '', object_key: '', etken_maddeler: [], aktif: true, yukleniyor: false, hata: '' });
const bosForm = () => {
  const bas = new Date(), bit = new Date();
  bit.setMonth(bit.getMonth() + 1);
  return {
    name: '', sponsor_adi: '', is_active: true, start_at: toDateTimeLocal(bas), end_at: toDateTimeLocal(bit),
    target_pharmacies: [], target_iller: [], target_ilceler: [], target_bolgeler: [], urunler: [yeniUrun()],
  };
};

export function useUrunSponsorluklari() {
  // ── Liste ──
  const kayitlar = ref([]), yukleniyor = ref(false), hata = ref(''), arama = ref(''), filtre = ref('ALL');

  async function yenile() {
    yukleniyor.value = true; hata.value = '';
    try {
      const { data } = await listUrunKutusuKampanyalari();
      kayitlar.value = liste(data);
    } catch { hata.value = 'Ürün sponsorlukları yüklenemedi.'; } finally { yukleniyor.value = false; }
  }

  const filtrelenmis = computed(() => {
    const q = arama.value.trim().toLocaleLowerCase('tr');
    return kayitlar.value.filter((c) => {
      if (filtre.value !== 'ALL' && durumKodu(c) !== filtre.value) return false;
      return !q || `${c.name} ${c.sponsor_adi || ''} ${(c.urunler || []).map((u) => u.ad).join(' ')}`.toLocaleLowerCase('tr').includes(q);
    });
  });
  const bosMetin = computed(() => (kayitlar.value.length ? 'Filtreye uyan ürün sponsorluğu yok.' : 'Henüz ürün kutucuğu sponsorluğu tanımlanmadı.'));

  const ozet = computed(() => {
    const gosterim = kayitlar.value.reduce((t, c) => t + (c.sayac?.gosterim || 0), 0);
    const tiklama = kayitlar.value.reduce((t, c) => t + (c.sayac?.tiklama || 0), 0);
    return [
      { id: 'yayinda', ad: 'Yayında', sayi: kayitlar.value.filter((c) => durumKodu(c) === 'YAYINDA').length },
      { id: 'gosterim', ad: 'Toplam Gösterim', sayi: sayi(gosterim) },
      { id: 'tiklama', ad: 'Toplam Tıklama', sayi: sayi(tiklama) },
      { id: 'oran', ad: 'Tıklama Oranı', sayi: yuzde(gosterim ? tiklama / gosterim : 0) },
    ];
  });

  // ── Etken madde kataloğu ──
  const etkenMaddeler = ref([]), lookupYukleniyor = ref(false);
  async function lookupYukle() {
    if (etkenMaddeler.value.length || lookupYukleniyor.value) return;
    lookupYukleniyor.value = true;
    try {
      const { data } = await http.get('/api/products/ingredients/');
      etkenMaddeler.value = liste(data).filter((x) => x.aktif !== false).map((x) => ({ deger: Number(x.id), ad: x.ad }));
    } catch { /* api.js genel uyarı verir */ } finally { lookupYukleniyor.value = false; }
  }
  const etkenAdlari = (ids) => ids.map((id) => etkenMaddeler.value.find((x) => x.deger === Number(id))?.ad).filter(Boolean);

  // ── Form ──
  const form = reactive(bosForm());
  const cekmece = useFormCekmecesi(form);
  const duzenlenenId = ref(null), adim = ref(1), kaydediliyor = ref(false), adimHatasiMetni = ref(''), ilceDetaylari = ref([]);

  function yeniAc() {
    duzenlenenId.value = null; ilceDetaylari.value = [];
    Object.assign(form, bosForm());
    adim.value = 1; adimHatasiMetni.value = '';
    cekmece.ac(); lookupYukle();
  }
  function duzenleAc(c) {
    duzenlenenId.value = c.id; ilceDetaylari.value = c.hedef_ilce_detaylari || [];
    Object.assign(form, bosForm(), {
      name: c.name ?? '', sponsor_adi: c.sponsor_adi || '', is_active: !!c.is_active,
      start_at: toDateTimeLocal(c.start_at), end_at: toDateTimeLocal(c.end_at),
      target_pharmacies: [...(c.target_pharmacies || [])], target_iller: [...(c.target_iller || [])],
      target_ilceler: [...(c.target_ilceler || [])], target_bolgeler: [...(c.target_bolgeler || [])],
      urunler: (c.urunler || []).map((u) => ({ ...yeniUrun(), id: u.id, ad: u.ad ?? '', gorsel_url: u.gorsel_url ?? '', object_key: u.object_key || '', etken_maddeler: [...(u.etken_maddeler || [])], aktif: !!u.aktif })),
    });
    adim.value = 1; adimHatasiMetni.value = '';
    cekmece.ac(); lookupYukle();
  }

  // ── Ürünler ──
  async function gorselSec(urun, dosya) {
    if (!dosya) return;
    urun.hata = '';
    if (!GORSEL.tipler.includes(dosya.type)) { urun.hata = 'Yalnız PNG, JPG veya WebP yüklenebilir.'; return; }
    if (dosya.size > GORSEL.maxBytes) { urun.hata = 'Görsel en fazla 500 KB olabilir.'; return; }
    try {
      const { w, h } = await gorselBoyutu(dosya);
      if (w < GORSEL.minW || h < GORSEL.minH) { urun.hata = `Görsel en az ${GORSEL.minW}×${GORSEL.minH} piksel olmalı (yüklenen ${w}×${h}).`; return; }
      if (Math.abs(w / h - 3 / 4) > 0.02) { urun.hata = `Görsel 3:4 (dikey) oranında olmalı; örn. 360×480 veya 720×960 (yüklenen ${w}×${h}).`; return; }
    } catch { urun.hata = 'Görsel okunamadı.'; return; }
    urun.yukleniyor = true;
    try {
      const data = await uploadMedia(dosya, 'image');
      urun.gorsel_url = data.media_url || data.url;
      urun.object_key = data.object_key || '';
      if (!urun.ad.trim()) urun.ad = dosya.name.replace(/\.[^.]+$/, '');
    } catch { urun.hata = 'Görsel yüklenemedi.'; } finally { urun.yukleniyor = false; }
  }
  function urunEkle() { if (form.urunler.length < MAX_URUN) form.urunler.push(yeniUrun()); }
  function urunTasi(i, yon) {
    const j = i + yon;
    if (j < 0 || j >= form.urunler.length) return;
    const l = form.urunler;
    [l[i], l[j]] = [l[j], l[i]];
  }
  function urunKaldir(i) { form.urunler.splice(i, 1); }

  // ── Adımlar ──
  function adimHatasi(n) {
    if (n === 1) {
      if (!form.name.trim()) return 'Kampanya adı zorunlu.';
      if (!form.start_at || !form.end_at) return 'Başlangıç ve bitiş tarihi zorunlu.';
      if (new Date(form.end_at) <= new Date(form.start_at)) return 'Bitiş tarihi başlangıçtan sonra olmalı.';
    }
    if (n === 2) {
      if (!form.urunler.length) return 'En az bir ürün ekleyin.';
      if (form.urunler.some((u) => u.yukleniyor)) return 'Görsel yüklemesinin bitmesini bekleyin.';
      if (form.urunler.some((u) => !u.gorsel_url)) return 'Her ürünün görseli olmalı.';
      if (form.urunler.some((u) => !u.ad.trim())) return 'Her ürünün adı olmalı.';
      if (!form.urunler.some((u) => u.aktif)) return 'En az bir ürün aktif olmalı.';
    }
    if (n === 3 && hedefYok(form, HEDEF_ALANLARI)) return 'En az bir hedef seçin: bölge, il, ilçe veya eczane.';
    return '';
  }
  function ileri() {
    const h = adimHatasi(adim.value);
    if (h) { adimHatasiMetni.value = h; return; }
    adimHatasiMetni.value = '';
    adim.value += 1;
  }
  function geri() { adimHatasiMetni.value = ''; adim.value -= 1; }
  function adimaGit(n) { if (n < adim.value) { adimHatasiMetni.value = ''; adim.value = n; } }

  const govde = () => ({
    name: form.name.trim(), sponsor_adi: form.sponsor_adi.trim(), is_active: form.is_active,
    start_at: form.start_at, end_at: form.end_at,
    target_pharmacies: form.target_pharmacies, target_iller: form.target_iller, target_ilceler: form.target_ilceler, target_bolgeler: form.target_bolgeler,
    urunler: form.urunler.map((u) => ({
      ...(u.id ? { id: u.id } : {}), ad: u.ad.trim(), gorsel_url: u.gorsel_url,
      object_key: u.object_key || null, etken_maddeler: u.etken_maddeler, aktif: u.aktif,
    })),
  });

  async function kaydet() {
    if (kaydediliyor.value) return;
    for (const n of [1, 2, 3]) {
      const h = adimHatasi(n);
      if (h) { adim.value = n; adimHatasiMetni.value = h; return; }
    }
    kaydediliyor.value = true; adimHatasiMetni.value = '';
    try {
      if (duzenlenenId.value) await updateUrunKutusuKampanyasi(duzenlenenId.value, govde());
      else await createUrunKutusuKampanyasi(govde());
      toast.success('Ürün kutucuğu sponsorluğu kaydedildi.');
      cekmece.kapat();
      await yenile();
    } catch (e) { adimHatasiMetni.value = humanError(e); } finally { kaydediliyor.value = false; }
  }

  const onizlemeUrunu = computed(() => form.urunler.find((u) => u.aktif && u.gorsel_url) || null);
  const ozetBilgileri = computed(() => [
    { ad: 'Sponsor', deger: form.sponsor_adi || '—' },
    { ad: 'Tarih', deger: `${tarihYaz(form.start_at)} – ${tarihYaz(form.end_at)}` },
    { ad: 'Hedefleme', deger: hedeflemeMetni(form) },
    { ad: 'Durum', deger: form.is_active ? 'Aktif' : 'Pasif' },
    { ad: 'Ürünler', deger: `${aktifUrunSayisi(form)} yayında / ${form.urunler.length}` },
    ...form.urunler.filter((u) => u.etken_maddeler.length).map((u) => ({ ad: u.ad || 'Ürün', deger: etkenAdlari(u.etken_maddeler).join(', ') })),
  ]);

  // ── Liste eylemleri ──
  const degisen = ref(null);
  async function aktiflikDegistir(c) {
    if (degisen.value) return;
    degisen.value = c.id;
    try {
      await updateUrunKutusuKampanyasi(c.id, { is_active: !c.is_active });
      toast.success(c.is_active ? 'Sponsorluk pasife alındı.' : 'Sponsorluk aktifleştirildi.');
      await yenile();
    } catch (e) { toast.error(humanError(e)); } finally { degisen.value = null; }
  }

  const silinecek = ref(null), siliniyor = ref(false);
  async function silOnayla() {
    const c = silinecek.value;
    if (!c || siliniyor.value) return;
    siliniyor.value = true;
    try {
      await deleteUrunKutusuKampanyasi(c.id);
      toast.success('Sponsorluk silindi.');
      silinecek.value = null;
      await yenile();
    } catch (e) { toast.error(humanError(e)); } finally { siliniyor.value = false; }
  }

  // ── Rapor ──
  const rapor = reactive({ acik: false, yukleniyor: false, kampanya: null, veri: null, gunlukTablo: false });
  let raporSirasi = 0;
  async function raporAc(c) {
    const sira = ++raporSirasi;
    Object.assign(rapor, { acik: true, yukleniyor: true, kampanya: c, veri: null, gunlukTablo: false });
    try {
      const { data } = await getUrunKutusuRaporu(c.id);
      if (sira === raporSirasi) rapor.veri = data;
    } catch { if (sira === raporSirasi) rapor.acik = false; } finally { if (sira === raporSirasi) rapor.yukleniyor = false; }
  }
  function raporKapat() { raporSirasi++; rapor.acik = false; }
  const grafik = computed(() => gunlukSutunlar(rapor.veri?.gunluk, (g) => ({ gosterim: g.gosterim ?? 0, tiklama: g.tiklama ?? 0 })));

  function raporExcel() {
    const v = rapor.veri, c = rapor.kampanya;
    if (!v || !c) return;
    excelIndir(`urun-kutucugu-${dosyaAdi(c.name)}.xlsx`, [
      ['Özet', [
        ['Kampanya', c.name], ['Sponsor', c.sponsor_adi || ''], ['Başlangıç', tarihYaz(c.start_at)], ['Bitiş', tarihYaz(c.end_at)],
        ['Gösterim', v.ozet.gosterim], ['Tıklama', v.ozet.tiklama], ['Tıklama oranı', v.ozet.tiklama_orani],
        ['Aday olunan QR oturumu', v.ozet.uygun_oturum], ['Kutuya girdiği oturum', v.ozet.secilme], ['Kutu payı', v.ozet.kutu_payi],
        ['Etken madde eşleşmesiyle gösterim', v.kirilim?.ESLESME], ['Eşit dağıtımla gösterim', v.kirilim?.DAGITIM],
      ]],
      ['Günlük', [['Gün', 'Gösterim', 'Tıklama'], ...(v.gunluk || []).map((g) => [g.gun, g.gosterim, g.tiklama])]],
      ['Ürünler', [['Ürün', 'Seçilme', 'Gösterim', 'Eşleşmeyle', 'Tıklama'], ...(v.urunler || []).map((u) => [u.ad, u.secilme, u.gosterim, u.eslesme, u.tiklama])]],
      ['Eczaneler', [['Eczane', 'İl', 'Gösterim', 'Tıklama'], ...(v.eczaneler || []).map((e) => [e.ad, e.il, e.gosterim, e.tiklama])]],
    ]);
  }

  return {
    kayitlar, yukleniyor, hata, arama, filtre, yenile, filtrelenmis, bosMetin, ozet,
    etkenMaddeler, lookupYukleniyor,
    form, cekmece, duzenlenenId, adim, kaydediliyor, adimHatasiMetni, ilceDetaylari, yeniAc, duzenleAc,
    gorselSec, urunEkle, urunTasi, urunKaldir, ileri, geri, adimaGit, kaydet, onizlemeUrunu, ozetBilgileri,
    degisen, aktiflikDegistir, silinecek, siliniyor, silOnayla,
    rapor, raporAc, raporKapat, grafik, raporExcel,
  };
}
