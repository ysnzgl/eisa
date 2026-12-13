<script setup>
/**
 * Ürün Kutucuğu Sponsorluk — eczacı QR detayındaki 5 "Sponsorlu" ürün kutusunun
 * tanım ve satış ekranı. Satış birimi gösterim paketidir (1.000 gösterim başı
 * tarife); paket tarih aralığına eşit yayılır, eczane katkı payına girmez.
 *
 * Modal adımları:
 *   1) Bilgiler  : sponsor, tarife, gösterim paketi, tarih, canlı tutar
 *   2) Ürünler   : 3:4 görsel (≥360×480, ≤500 KB), ürün adı, etken maddeler
 *   3) Hedefleme : tüm / bölge / il-ilçe / seçili eczaneler + tahmini envanter
 *   4) Özet      : eczacının göreceği 5'li şerit önizlemesi
 * Rapor penceresi: teslimat özeti, günlük gösterim, ürün ve eczane kırılımı, Excel.
 *
 * Route: /admin/urun-sponsorluklari (SuperAdmin)
 */
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { toast } from 'vue-sonner';
import * as XLSX from 'xlsx';
import { http, humanError } from '../../services/api';
import { listSponsorshipRegions, listSponsorshipTariffs, uploadMedia } from '../../services/dooh';
import { getIlceler, getIller } from '../../services/lookups';
import {
  createUrunSponsorlugu, deleteUrunSponsorlugu, getUrunKutusuEnvanteri, getUrunSponsorlukRaporu,
  listUrunSponsorluklari, updateUrunSponsorlugu,
} from '../../services/urunSponsorluk';
import EisaMultiLookup from '../../components/shared/EisaMultiLookup.vue';
import DateRangePicker from '../../components/shared/DateRangePicker.vue';
import { useConfirm } from '../../composables/useConfirm.js';

const { confirm } = useConfirm();

const DURUMLAR = {
  ACTIVE:    { label: 'Aktif',        cls: 'eisa-pill-success' },
  SCHEDULED: { label: 'Planlı',       cls: 'eisa-pill-info' },
  PAUSED:    { label: 'Duraklatıldı', cls: 'eisa-pill-warning' },
  COMPLETED: { label: 'Tamamlandı',   cls: 'eisa-pill-muted' },
};
const FILTRELER = [
  { value: 'ALL', label: 'Tümü' }, { value: 'ACTIVE', label: 'Aktif' }, { value: 'SCHEDULED', label: 'Planlı' },
  { value: 'PAUSED', label: 'Duraklatıldı' }, { value: 'COMPLETED', label: 'Tamamlandı' },
];
const HEDEF_TIPLERI = [
  { value: 'TUMU', label: 'Tüm eczaneler', icon: 'fa-globe', hint: 'Sistemdeki tüm aktif eczaneler' },
  { value: 'BOLGE', label: 'Bölge', icon: 'fa-map-location-dot', hint: 'Bölge Tanımları’ndaki il/ilçe kapsamı' },
  { value: 'IL_ILCE', label: 'İl / ilçe', icon: 'fa-map', hint: 'Seçilen illerin tamamı ve seçilen ilçeler' },
  { value: 'ECZANE', label: 'Seçili eczaneler', icon: 'fa-prescription-bottle-medical', hint: 'Tek tek seçilen eczaneler' },
];
const ADIMLAR = ['Bilgiler', 'Ürünler', 'Hedefleme', 'Özet'];
const ADIM_IKONLARI = ['fa-circle-info', 'fa-box-open', 'fa-bullseye', 'fa-eye'];
const KUTU_SAYISI = 5;
const MAX_URUN = 10;
const GORSEL = { minW: 360, minH: 480, maxBytes: 500 * 1024, tipler: ['image/png', 'image/jpeg', 'image/webp'] };

const sayi = (v) => Number(v || 0).toLocaleString('tr-TR');
const para = (v) => `${Number(v || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} TL`;
const yuzde = (v) => `%${(Number(v || 0) * 100).toLocaleString('tr-TR', { maximumFractionDigits: 1 })}`;
function tarih(v) {
  if (!v) return '—';
  const d = new Date(v);
  return isNaN(d) ? String(v).slice(0, 10) : d.toLocaleDateString('tr-TR', { day: '2-digit', month: 'short', year: 'numeric' });
}
const durum = (c) => DURUMLAR[c.effective_state] || DURUMLAR[c.status] || { label: c.status, cls: 'eisa-pill-muted' };
const ilkGorsel = (c) => (c.urunler || []).find((u) => u.aktif)?.gorsel_url || (c.urunler || [])[0]?.gorsel_url || '';

/** Teslimat durumu: hız < 0,9 → geride (yeterli beklenen gösterim oluştuktan sonra). */
function teslimat(c) {
  const s = c.sayac || {};
  if (s.hedef_gosterim && s.gosterim >= s.hedef_gosterim) return { label: 'Tamamlandı', cls: 'us-bar--done' };
  if (c.effective_state === 'SCHEDULED') return { label: 'Başlamadı', cls: 'us-bar--idle' };
  if (s.beklenen_gosterim >= 50 && s.teslimat_hizi < 0.9) return { label: 'Geride', cls: 'us-bar--behind' };
  return { label: 'Planda', cls: 'us-bar--ok' };
}

// ─── Liste ────────────────────────────────────────────────────────────────────
const kayitlar = ref([]);
const tarifeler = ref([]);
const bolgeler = ref([]);
const loading = ref(false);
const arama = ref('');
const filtre = ref('ALL');

async function yenile() {
  loading.value = true;
  try {
    const { data } = await listUrunSponsorluklari();
    kayitlar.value = Array.isArray(data) ? data : (data?.results ?? []);
  } catch { /* global toast */ } finally { loading.value = false; }
}

async function tanimlariYukle() {
  try {
    const [t, b] = await Promise.all([listSponsorshipTariffs({ aktif: 1 }), listSponsorshipRegions()]);
    const rows = (r) => (Array.isArray(r.data) ? r.data : (r.data?.results ?? []));
    tarifeler.value = rows(t).filter((x) => x.tur === 'URUN_KUTUSU');
    bolgeler.value = rows(b).filter((x) => x.aktif !== false);
  } catch { /* global toast */ }
}

const filtrelenmis = computed(() => {
  const q = arama.value.trim().toLocaleLowerCase('tr');
  return kayitlar.value.filter((c) => {
    if (filtre.value !== 'ALL' && (c.effective_state || c.status) !== filtre.value) return false;
    return !q || `${c.name} ${c.advertiser_name || ''} ${(c.urunler || []).map((u) => u.ad).join(' ')}`
      .toLocaleLowerCase('tr').includes(q);
  });
});

const ozet = computed(() => ({
  aktif: kayitlar.value.filter((c) => c.effective_state === 'ACTIVE').length,
  gosterim: kayitlar.value.reduce((t, c) => t + (c.sayac?.gosterim || 0) + (c.sayac?.bonus_gosterim || 0), 0),
  geride: kayitlar.value.filter((c) => c.effective_state === 'ACTIVE' && teslimat(c).label === 'Geride').length,
  tamamlanan: kayitlar.value.filter((c) => teslimat(c).label === 'Tamamlandı').length,
}));

function hedeflemeMetni(c) {
  if (c.hedef_tipi === 'BOLGE') return bolgeler.value.find((b) => b.id === c.bolge)?.ad || 'Bölge';
  if (c.hedef_tipi === 'IL_ILCE') return [c.hedef_iller?.length && `${c.hedef_iller.length} il`, c.hedef_ilceler?.length && `${c.hedef_ilceler.length} ilçe`].filter(Boolean).join(' · ');
  if (c.hedef_tipi === 'ECZANE') return `${c.hedef_eczaneler?.length || 0} eczane`;
  return 'Tüm eczaneler';
}

// ─── Lookup listeleri (hedefleme + etken madde) ───────────────────────────────
const iller = ref([]);
const ilceEtiketleri = reactive(new Map());
const ilceIl = ref('');
const eczaneler = ref([]);
const etkenMaddeler = ref([]);
const lookupYukleniyor = ref(false);

async function lookupYukle() {
  if (iller.value.length && etkenMaddeler.value.length) return;
  lookupYukleniyor.value = true;
  try {
    const [il, ecz, em] = await Promise.all([
      getIller(), http.get('/api/pharmacies/'), http.get('/api/products/ingredients/'),
    ]);
    iller.value = (Array.isArray(il) ? il : []).map((x) => ({ id: x.id, label: x.ad }));
    const eczList = Array.isArray(ecz.data) ? ecz.data : (ecz.data?.results ?? []);
    eczaneler.value = eczList.map((e) => ({ id: e.id, label: e.ad, sub: [e.il_adi, e.ilce_adi].filter(Boolean).join(' / ') }));
    const emList = Array.isArray(em.data) ? em.data : (em.data?.results ?? []);
    etkenMaddeler.value = emList.filter((x) => x.aktif !== false).map((x) => ({ id: Number(x.id), label: x.ad }));
  } catch { /* global toast */ } finally { lookupYukleniyor.value = false; }
}

watch(ilceIl, async (ilId) => {
  if (!ilId) return;
  try {
    const ilAdi = iller.value.find((x) => x.id === Number(ilId))?.label || '';
    for (const ilce of await getIlceler(ilId)) ilceEtiketleri.set(ilce.id, { id: ilce.id, label: ilce.ad, sub: ilAdi });
  } catch { /* global toast */ }
});
const ilceSecenekleri = computed(() => [...ilceEtiketleri.values()]);

// ─── Modal / form ─────────────────────────────────────────────────────────────
const modalAcik = ref(false);
const duzenlenenId = ref(null);
const adim = ref(1);
const kaydediliyor = ref(false);
const adimHatasiMetni = ref('');

const yerelTarih = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
let anahtar = 0;
const yeniUrun = () => ({ key: ++anahtar, id: null, ad: '', gorsel_url: '', object_key: '', etken_maddeler: [], aktif: true, yukleniyor: false, hata: '' });
const bosForm = () => {
  const bas = new Date();
  const bit = new Date(); bit.setMonth(bit.getMonth() + 1);
  return {
    name: '', advertiser_name: '', status: 'ACTIVE', sponsorluk_tarifesi: '', hedef_gosterim: 10000,
    start_date: yerelTarih(bas), end_date: yerelTarih(bit),
    hedef_tipi: 'TUMU', bolge: '', hedef_iller: [], hedef_ilceler: [], hedef_eczaneler: [],
    urunler: [yeniUrun()],
  };
};
const form = reactive(bosForm());

function yeniAc() {
  duzenlenenId.value = null;
  Object.assign(form, bosForm());
  adim.value = 1; adimHatasiMetni.value = ''; envanter.value = null; modalAcik.value = true;
  lookupYukle();
}

function duzenleAc(c) {
  duzenlenenId.value = c.id;
  // Pasif tarifeye bağlı kayıt, kendi fiyat snapshot'ıyla seçili görünür.
  const snap = c.tarife_snapshot || {};
  if (c.sponsorluk_tarifesi && !tarifeler.value.some((t) => t.id === c.sponsorluk_tarifesi)) {
    tarifeler.value = [...tarifeler.value, { id: c.sponsorluk_tarifesi, ad: `${snap.ad || 'Tarife'} (kayıtlı fiyat)`, brut_bedel: snap.brut_bedel, kdv_orani: snap.kdv_orani, tur: 'URUN_KUTUSU' }];
  }
  for (const x of c.hedef_ilce_detaylari || []) ilceEtiketleri.set(x.id, { id: x.id, label: x.ad, sub: x.il_adi });
  Object.assign(form, bosForm(), {
    name: c.name, advertiser_name: c.advertiser_name || '', status: c.status,
    sponsorluk_tarifesi: c.sponsorluk_tarifesi || '', hedef_gosterim: c.hedef_gosterim,
    start_date: c.start_date?.slice(0, 16) ?? '', end_date: c.end_date?.slice(0, 16) ?? '',
    hedef_tipi: c.hedef_tipi, bolge: c.bolge || '',
    hedef_iller: [...(c.hedef_iller || [])], hedef_ilceler: [...(c.hedef_ilceler || [])],
    hedef_eczaneler: [...(c.hedef_eczaneler || [])],
    urunler: (c.urunler || []).map((u) => ({ ...yeniUrun(), id: u.id, ad: u.ad, gorsel_url: u.gorsel_url, object_key: u.object_key || '', etken_maddeler: [...(u.etken_maddeler || [])], aktif: u.aktif })),
  });
  adim.value = 1; adimHatasiMetni.value = ''; envanter.value = null; modalAcik.value = true;
  lookupYukle();
}

const secilenTarife = computed(() => tarifeler.value.find((t) => String(t.id) === String(form.sponsorluk_tarifesi)));
const gunSayisi = computed(() => Math.max((new Date(form.end_date) - new Date(form.start_date)) / 86400000, 0));
const gunlukOrtalama = computed(() => (gunSayisi.value ? Math.round(Number(form.hedef_gosterim || 0) / gunSayisi.value) : 0));
/** Tarife bedeli KDV dahildir; KDV toplamın içinden ayrılır. */
const tutar = computed(() => {
  const t = secilenTarife.value;
  if (!t || !form.hedef_gosterim) return null;
  const toplam = Number(t.brut_bedel) * Number(form.hedef_gosterim) / 1000;
  const oran = Number(t.kdv_orani || 0);
  const kdv = toplam * oran / (100 + oran);
  return { birim: Number(t.brut_bedel), oran, toplam, kdv, net: toplam - kdv };
});

// ─── Ürünler ─────────────────────────────────────────────────────────────────
function gorselBoyutu(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { resolve({ w: img.naturalWidth, h: img.naturalHeight }); URL.revokeObjectURL(url); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('gorsel')); };
    img.src = url;
  });
}

async function gorselSec(urun, event) {
  const file = event.target.files?.[0];
  event.target.value = '';
  if (!file) return;
  urun.hata = '';
  if (!GORSEL.tipler.includes(file.type)) { urun.hata = 'Yalnız PNG, JPG veya WebP yüklenebilir.'; return; }
  if (file.size > GORSEL.maxBytes) { urun.hata = 'Görsel en fazla 500 KB olabilir.'; return; }
  try {
    const { w, h } = await gorselBoyutu(file);
    if (w < GORSEL.minW || h < GORSEL.minH) { urun.hata = `Görsel en az ${GORSEL.minW}×${GORSEL.minH} piksel olmalı (yüklenen ${w}×${h}).`; return; }
    if (Math.abs(w / h - 3 / 4) > 0.02) { urun.hata = `Görsel 3:4 (dikey) oranında olmalı; örn. 360×480 veya 720×960 (yüklenen ${w}×${h}).`; return; }
  } catch { urun.hata = 'Görsel okunamadı.'; return; }
  urun.yukleniyor = true;
  try {
    const data = await uploadMedia(file, 'image');
    urun.gorsel_url = data.media_url || data.url;
    urun.object_key = data.object_key || '';
    if (!urun.ad.trim()) urun.ad = file.name.replace(/\.[^.]+$/, '');
  } catch { urun.hata = 'Görsel yüklenemedi.'; } finally { urun.yukleniyor = false; }
}

function urunEkle() { if (form.urunler.length < MAX_URUN) form.urunler.push(yeniUrun()); }
function urunTasi(i, yon) {
  const j = i + yon;
  if (j < 0 || j >= form.urunler.length) return;
  const liste = form.urunler;
  [liste[i], liste[j]] = [liste[j], liste[i]];
}
function urunKaldir(i) { form.urunler.splice(i, 1); }
const etkenAdlari = (ids) => ids.map((id) => etkenMaddeler.value.find((x) => x.id === Number(id))?.label).filter(Boolean);

// ─── Adımlar ─────────────────────────────────────────────────────────────────
function adimHatasi(n) {
  if (n === 1) {
    if (!form.name.trim()) return 'Kampanya adı zorunlu.';
    if (!form.sponsorluk_tarifesi) return tarifeler.value.length ? 'Ürün Kutucuğu tarifesi seçin.' : 'Önce Sponsorluk Tarifeleri ekranında “Ürün Kutucuğu” türünde tarife tanımlayın.';
    if (!Number.isInteger(Number(form.hedef_gosterim)) || Number(form.hedef_gosterim) < 1) return 'Gösterim paketi en az 1 olmalı.';
    if (!form.start_date || !form.end_date) return 'Başlangıç ve bitiş tarihi zorunlu.';
    if (new Date(form.end_date) <= new Date(form.start_date)) return 'Bitiş tarihi başlangıçtan sonra olmalı.';
  }
  if (n === 2) {
    if (!form.urunler.length) return 'En az bir ürün ekleyin.';
    if (form.urunler.some((u) => u.yukleniyor)) return 'Görsel yüklemesinin bitmesini bekleyin.';
    if (form.urunler.some((u) => !u.gorsel_url)) return 'Her ürünün görseli olmalı.';
    if (form.urunler.some((u) => !u.ad.trim())) return 'Her ürünün adı olmalı.';
    if (!form.urunler.some((u) => u.aktif)) return 'En az bir ürün aktif olmalı.';
  }
  if (n === 3) {
    if (form.hedef_tipi === 'BOLGE' && !form.bolge) return 'Bölge seçin.';
    if (form.hedef_tipi === 'IL_ILCE' && !form.hedef_iller.length && !form.hedef_ilceler.length) return 'En az bir il veya ilçe seçin.';
    if (form.hedef_tipi === 'ECZANE' && !form.hedef_eczaneler.length) return 'En az bir eczane seçin.';
  }
  return '';
}

function ileri() {
  const hata = adimHatasi(adim.value);
  if (hata) { adimHatasiMetni.value = hata; return; }
  adimHatasiMetni.value = '';
  adim.value += 1;
}
function geri() { adimHatasiMetni.value = ''; adim.value -= 1; }
function adimaGit(n) { if (n < adim.value) { adimHatasiMetni.value = ''; adim.value = n; } }

function payload() {
  return {
    name: form.name.trim(), advertiser_name: form.advertiser_name.trim(), status: form.status,
    sponsorluk_tarifesi: Number(form.sponsorluk_tarifesi),
    start_date: form.start_date, end_date: form.end_date,
    hedef_gosterim: Number(form.hedef_gosterim), hedef_tipi: form.hedef_tipi,
    bolge: form.hedef_tipi === 'BOLGE' ? Number(form.bolge) : null,
    hedef_iller: form.hedef_tipi === 'IL_ILCE' ? form.hedef_iller : [],
    hedef_ilceler: form.hedef_tipi === 'IL_ILCE' ? form.hedef_ilceler : [],
    hedef_eczaneler: form.hedef_tipi === 'ECZANE' ? form.hedef_eczaneler : [],
    urunler: form.urunler.map((u) => ({
      ...(u.id ? { id: u.id } : {}), ad: u.ad.trim(), gorsel_url: u.gorsel_url,
      object_key: u.object_key || null, etken_maddeler: u.etken_maddeler, aktif: u.aktif,
    })),
  };
}

async function kaydet() {
  for (const n of [1, 2, 3]) {
    const hata = adimHatasi(n);
    if (hata) { adim.value = n; adimHatasiMetni.value = hata; return; }
  }
  kaydediliyor.value = true; adimHatasiMetni.value = '';
  try {
    if (duzenlenenId.value) await updateUrunSponsorlugu(duzenlenenId.value, payload());
    else await createUrunSponsorlugu(payload());
    toast.success('Ürün sponsorluğu kaydedildi.');
    modalAcik.value = false;
    await yenile();
  } catch (e) {
    adimHatasiMetni.value = humanError(e);
  } finally { kaydediliyor.value = false; }
}

// ─── Envanter tahmini (adım 3) ───────────────────────────────────────────────
const envanter = ref(null);
const envanterYukleniyor = ref(false);
let envanterIstegi = 0;
let envanterZamanlayici = null;
const envanterGirdisi = computed(() => JSON.stringify([
  form.hedef_tipi, form.bolge, form.hedef_iller, form.hedef_ilceler, form.hedef_eczaneler, form.start_date, form.end_date,
]));

async function envanterYukle() {
  if (adimHatasi(1) || adimHatasi(3)) { envanter.value = null; return; }
  const istek = ++envanterIstegi;
  envanterYukleniyor.value = true;
  try {
    const p = payload();
    const { data } = await getUrunKutusuEnvanteri({
      hedef_tipi: p.hedef_tipi, bolge: p.bolge, hedef_iller: p.hedef_iller, hedef_ilceler: p.hedef_ilceler,
      hedef_eczaneler: p.hedef_eczaneler, start_date: p.start_date, end_date: p.end_date, haric: duzenlenenId.value,
    });
    if (istek === envanterIstegi) envanter.value = data;
  } catch {
    if (istek === envanterIstegi) envanter.value = null;
  } finally {
    if (istek === envanterIstegi) envanterYukleniyor.value = false;
  }
}

watch([envanterGirdisi, adim, modalAcik], () => {
  clearTimeout(envanterZamanlayici);
  if (!modalAcik.value || adim.value < 3) return;
  envanterZamanlayici = setTimeout(envanterYukle, 400);
});

const envanterAsimi = computed(() => envanter.value && Number(form.hedef_gosterim) > envanter.value.satilabilir);

// ─── Önizleme (adım 4) ───────────────────────────────────────────────────────
const onizlemeUrunu = computed(() => form.urunler.find((u) => u.aktif && u.gorsel_url));
const hedeflemeOzeti = computed(() => hedeflemeMetni({ ...form, bolge: Number(form.bolge) || null }));

// ─── Liste aksiyonları ────────────────────────────────────────────────────────
async function durumDegistir(c) {
  const yeni = c.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE';
  try {
    await updateUrunSponsorlugu(c.id, { status: yeni });
    toast.success(yeni === 'ACTIVE' ? 'Sponsorluk sürdürüldü.' : 'Sponsorluk duraklatıldı.');
    await yenile();
  } catch (e) { toast.error(humanError(e)); }
}

async function sil(c) {
  const ok = await confirm({
    title: 'Ürün sponsorluğunu sil',
    message: `“${c.name}” silinecek. Gösterimi veya tahsilatı olan sponsorluk silinemez; duraklatabilirsiniz.`,
    confirmLabel: 'Sil', variant: 'danger',
  });
  if (!ok) return;
  try {
    await deleteUrunSponsorlugu(c.id);
    toast.success('Sponsorluk silindi.');
    await yenile();
  } catch (e) { toast.error(humanError(e)); }
}

// ─── Rapor ───────────────────────────────────────────────────────────────────
const rapor = reactive({ acik: false, yukleniyor: false, kampanya: null, veri: null });
const vurgulananGun = ref(null);

async function raporAc(c) {
  Object.assign(rapor, { acik: true, yukleniyor: true, kampanya: c, veri: null });
  vurgulananGun.value = null;
  try {
    const { data } = await getUrunSponsorlukRaporu(c.id);
    rapor.veri = data;
  } catch { rapor.acik = false; } finally { rapor.yukleniyor = false; }
}

/** Plan çizgisi: paketin tarih aralığına eşit yayılmış günlük beklenen gösterim. */
const planGunluk = computed(() => {
  const c = rapor.kampanya;
  if (!c) return 0;
  const gun = Math.max((new Date(c.end_date) - new Date(c.start_date)) / 86400000, 1);
  return c.hedef_gosterim / gun;
});
const grafikTavan = computed(() => Math.max(planGunluk.value, ...(rapor.veri?.gunluk || []).map((g) => g.gosterim + g.bonus), 1));
const gunEtiketi = (g) => new Date(`${g}T00:00:00`).toLocaleDateString('tr-TR', { day: '2-digit', month: 'short' });

function raporExcel() {
  const v = rapor.veri;
  const c = rapor.kampanya;
  if (!v || !c) return;
  const wb = XLSX.utils.book_new();
  const sayfa = (adi, satirlar) => XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(satirlar), adi);
  sayfa('Özet', [
    ['Kampanya', c.name], ['Sponsor', c.advertiser_name || ''], ['Başlangıç', tarih(c.start_date)], ['Bitiş', tarih(c.end_date)],
    ['Hedef gösterim', v.ozet.hedef_gosterim], ['Teslim edilen gösterim', v.ozet.gosterim], ['Bonus gösterim', v.ozet.bonus_gosterim],
    ['Tıklama', v.ozet.tiklama], ['Tıklama oranı', v.ozet.tiklama_orani], ['Teslimat hızı', v.ozet.teslimat_hizi],
    ['Etken madde eşleşmesiyle gösterim', v.kirilim.ESLESME], ['Adil dağıtımla gösterim', v.kirilim.NORMAL], ['Bonus', v.kirilim.BONUS],
  ]);
  sayfa('Günlük', [['Gün', 'Gösterim', 'Bonus', 'Tıklama'], ...v.gunluk.map((g) => [g.gun, g.gosterim, g.bonus, g.tiklama])]);
  sayfa('Ürünler', [['Ürün', 'Seçilme', 'Gösterim', 'Bonus', 'Eşleşmeyle', 'Tıklama'], ...v.urunler.map((u) => [u.ad, u.secilme, u.gosterim, u.bonus, u.eslesme, u.tiklama])]);
  sayfa('Eczaneler', [['Eczane', 'İl', 'Gösterim', 'Tıklama'], ...v.eczaneler.map((e) => [e.ad, e.il, e.gosterim, e.tiklama])]);
  XLSX.writeFile(wb, `urun-sponsorlugu-${c.name.replace(/[^\p{L}\p{N}]+/gu, '-')}.xlsx`);
}

onMounted(() => Promise.all([yenile(), tanimlariYukle()]));
</script>
<template>
  <div class="eisa-page">
    <div class="eisa-page-header">
      <div>
        <p class="eisa-eyebrow">Sponsorluk · Eczacı Ekranı</p>
        <h1 class="eisa-page-title">Ürün Kutucuğu Sponsorluk</h1>
        <p class="eisa-page-subtitle">Eczacının QR detayındaki 5 “Sponsorlu” ürün kutusunu gösterim paketi olarak tanımlayın ve teslimatı izleyin.</p>
      </div>
      <button class="eisa-btn eisa-btn-cta" @click="yeniAc">
        <i class="fa-solid fa-plus fa-fw"></i><span>Yeni Ürün Sponsorluğu</span>
      </button>
    </div>

    <div class="us-kpis">
      <div class="us-kpi"><span class="us-kpi-icon us-kpi-icon--success"><i class="fa-solid fa-circle-play"></i></span><div class="us-kpi-text"><span class="us-kpi-label">Aktif Sponsorluk</span><strong class="us-kpi-value">{{ ozet.aktif }}</strong></div></div>
      <div class="us-kpi"><span class="us-kpi-icon us-kpi-icon--brand"><i class="fa-solid fa-eye"></i></span><div class="us-kpi-text"><span class="us-kpi-label">Toplam Görünür Gösterim</span><strong class="us-kpi-value">{{ sayi(ozet.gosterim) }}</strong></div></div>
      <div class="us-kpi"><span class="us-kpi-icon us-kpi-icon--warning"><i class="fa-solid fa-gauge-simple-high"></i></span><div class="us-kpi-text"><span class="us-kpi-label">Teslimatı Geride</span><strong class="us-kpi-value">{{ ozet.geride }}</strong></div></div>
      <div class="us-kpi"><span class="us-kpi-icon us-kpi-icon--info"><i class="fa-solid fa-flag-checkered"></i></span><div class="us-kpi-text"><span class="us-kpi-label">Paketi Tamamlanan</span><strong class="us-kpi-value">{{ ozet.tamamlanan }}</strong></div></div>
    </div>

    <div class="eisa-panel us-panel">
      <div class="us-toolbar">
        <div class="eisa-search-wrap us-search">
          <i class="fa-solid fa-magnifying-glass"></i>
          <input v-model="arama" class="eisa-field eisa-search-field" placeholder="Kampanya / sponsor / ürün ara…" aria-label="Ara" />
        </div>
        <div class="us-segment" role="tablist" aria-label="Durum filtresi">
          <button v-for="f in FILTRELER" :key="f.value" type="button" role="tab" class="us-segment-btn"
            :class="{ 'us-segment-btn--on': filtre === f.value }" :aria-selected="filtre === f.value" @click="filtre = f.value">{{ f.label }}</button>
        </div>
      </div>

      <div v-if="loading" class="us-empty"><i class="fa-solid fa-spinner fa-spin"></i><span>Yükleniyor…</span></div>
      <div v-else class="eisa-table-wrap">
        <table class="eisa-table us-table">
          <thead>
            <tr><th>Ürün Sponsorluğu</th><th>Tarih Aralığı</th><th>Hedefleme</th><th>Teslimat</th><th class="us-col-num">Tıklama</th><th>Durum</th><th class="us-col-actions"></th></tr>
          </thead>
          <tbody>
            <tr v-for="c in filtrelenmis" :key="c.id">
              <td>
                <div class="us-name-cell">
                  <span class="us-thumb"><img v-if="ilkGorsel(c)" :src="ilkGorsel(c)" alt="" loading="lazy" /><i v-else class="fa-regular fa-image"></i></span>
                  <div class="us-name-meta">
                    <strong class="us-name">{{ c.name }}</strong>
                    <span class="us-sub"><i class="fa-regular fa-building fa-fw"></i>{{ c.advertiser_name || 'Sponsor girilmedi' }} · {{ (c.urunler || []).filter((u) => u.aktif).length }} ürün</span>
                  </div>
                </div>
              </td>
              <td><span class="us-date">{{ tarih(c.start_date) }}<i class="fa-solid fa-arrow-right-long"></i>{{ tarih(c.end_date) }}</span></td>
              <td class="us-nowrap">{{ hedeflemeMetni(c) }}</td>
              <td>
                <div class="us-progress" :title="`Teslimat hızı ${(c.sayac?.teslimat_hizi ?? 0).toLocaleString('tr-TR')} (1 = planda)`">
                  <div class="us-bar" :class="teslimat(c).cls"><span :style="{ width: `${Math.min((c.sayac?.ilerleme || 0) * 100, 100)}%` }"></span></div>
                  <span class="us-progress-text">{{ sayi(c.sayac?.gosterim) }} / {{ sayi(c.hedef_gosterim) }} · <strong>{{ teslimat(c).label }}</strong></span>
                </div>
              </td>
              <td class="us-col-num">{{ sayi(c.sayac?.tiklama) }}<span class="us-muted"> · {{ yuzde(c.sayac?.tiklama_orani) }}</span></td>
              <td><span class="eisa-pill" :class="durum(c).cls">{{ durum(c).label }}</span></td>
              <td class="us-col-actions">
                <div class="us-actions">
                  <button class="eisa-icon-btn" title="Rapor" aria-label="Rapor" @click="raporAc(c)"><i class="fa-solid fa-chart-column"></i></button>
                  <button class="eisa-icon-btn" title="Düzenle" aria-label="Düzenle" @click="duzenleAc(c)"><i class="fa-solid fa-pen"></i></button>
                  <button v-if="c.status !== 'COMPLETED'" class="eisa-icon-btn" :title="c.status === 'ACTIVE' ? 'Duraklat' : 'Sürdür'" :aria-label="c.status === 'ACTIVE' ? 'Duraklat' : 'Sürdür'" @click="durumDegistir(c)">
                    <i class="fa-solid" :class="c.status === 'ACTIVE' ? 'fa-pause' : 'fa-play'"></i>
                  </button>
                  <button class="eisa-icon-btn danger" title="Sil" aria-label="Sil" @click="sil(c)"><i class="fa-solid fa-trash"></i></button>
                </div>
              </td>
            </tr>
            <tr v-if="!filtrelenmis.length">
              <td colspan="7">
                <div class="us-empty"><i class="fa-solid fa-box-open"></i><span>{{ kayitlar.length ? 'Filtreye uyan ürün sponsorluğu yok.' : 'Henüz ürün sponsorluğu tanımlanmadı.' }}</span></div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Tanım modalı -->
    <Teleport to="body">
      <div v-if="modalAcik" class="eisa-modal-backdrop">
        <div class="eisa-modal us-modal" role="dialog" aria-modal="true" :aria-label="duzenlenenId ? 'Ürün sponsorluğunu düzenle' : 'Yeni ürün sponsorluğu'">
          <div class="eisa-modal-header">
            <div class="us-modal-head">
              <span class="us-modal-icon"><i class="fa-solid fa-box-open"></i></span>
              <div>
                <h3 class="eisa-modal-title">{{ duzenlenenId ? 'Ürün Sponsorluğunu Düzenle' : 'Yeni Ürün Sponsorluğu' }}</h3>
                <p v-if="form.name" class="us-modal-sub">{{ form.name }}</p>
              </div>
            </div>
            <button class="eisa-modal-close" aria-label="Kapat" @click="modalAcik = false"><i class="fa-solid fa-xmark"></i></button>
          </div>

          <ol class="us-steps">
            <li v-for="(etiket, i) in ADIMLAR" :key="etiket" class="us-step"
              :class="{ 'us-step--active': adim === i + 1, 'us-step--done': adim > i + 1 }" @click="adimaGit(i + 1)">
              <span class="us-step-dot"><i class="fa-solid" :class="adim > i + 1 ? 'fa-check' : ADIM_IKONLARI[i]"></i></span>
              <span class="us-step-text"><small>Adım {{ i + 1 }}</small>{{ etiket }}</span>
            </li>
          </ol>

          <div class="eisa-modal-body">
            <!-- 1. Bilgiler -->
            <section v-if="adim === 1" class="eisa-form-grid">
              <div class="eisa-form-row eisa-form-row-full">
                <label class="eisa-field-label" for="us-ad">Kampanya adı *</label>
                <input id="us-ad" v-model="form.name" class="eisa-field" maxlength="255" placeholder="Örn. Magnezyum Ocak Kampanyası" />
              </div>
              <div class="eisa-form-row">
                <label class="eisa-field-label" for="us-sponsor">Sponsor firma</label>
                <input id="us-sponsor" v-model="form.advertiser_name" class="eisa-field" maxlength="255" placeholder="Eczacıya gösterilmez" />
              </div>
              <div class="eisa-form-row">
                <label class="eisa-field-label" for="us-durum">Durum</label>
                <select id="us-durum" v-model="form.status" class="eisa-field">
                  <option value="ACTIVE">Aktif</option><option value="PAUSED">Duraklatıldı</option><option value="COMPLETED">Tamamlandı</option>
                </select>
              </div>
              <div class="eisa-form-row">
                <label class="eisa-field-label" for="us-tarife">Ürün Kutucuğu tarifesi *</label>
                <select id="us-tarife" v-model="form.sponsorluk_tarifesi" class="eisa-field">
                  <option value="">{{ tarifeler.length ? 'Seçiniz…' : 'Tanımlı tarife yok' }}</option>
                  <option v-for="t in tarifeler" :key="t.id" :value="t.id">{{ t.ad }} · {{ para(t.brut_bedel) }} / 1.000 gösterim</option>
                </select>
              </div>
              <div class="eisa-form-row">
                <label class="eisa-field-label" for="us-paket">Gösterim paketi *</label>
                <input id="us-paket" v-model.number="form.hedef_gosterim" class="eisa-field" type="number" min="1" step="1000" />
              </div>
              <div class="eisa-form-row eisa-form-row-full">
                <DateRangePicker :start="form.start_date" :end="form.end_date" @update:start="(v) => (form.start_date = v)" @update:end="(v) => (form.end_date = v)" />
              </div>
              <div class="eisa-form-row eisa-form-row-full">
                <div class="us-price">
                  <div><span>Toplam (KDV dahil)</span><strong>{{ tutar ? para(tutar.toplam) : '—' }}</strong></div>
                  <div><span>KDV hariç</span><strong>{{ tutar ? para(tutar.net) : '—' }}</strong></div>
                  <div><span>KDV{{ tutar ? ` (%${tutar.oran})` : '' }}</span><strong>{{ tutar ? para(tutar.kdv) : '—' }}</strong></div>
                  <div><span>Günlük ortalama</span><strong>~{{ sayi(gunlukOrtalama) }} gösterim</strong></div>
                </div>
                <p class="us-note"><i class="fa-solid fa-circle-info fa-fw"></i><span>Paket tarih aralığına eşit yayılır. Gösterim, kutu eczacının ekranında en az %50 görünür olarak 1 saniye kaldığında sayılır. Bu sponsorluk eczane katkı payına dahil değildir.</span></p>
              </div>
            </section>

            <!-- 2. Ürünler -->
            <section v-if="adim === 2" class="us-urunler">
              <p class="us-note"><i class="fa-solid fa-circle-info fa-fw"></i><span>Görsel 3:4 dikey, en az 360×480 piksel (önerilen 720×960), PNG/JPG/WebP ve en fazla 500 KB olmalı. Etken madde seçilirse, kioskun önerisiyle eşleşen oturumlarda ürün öne alınır. Bir sponsor aynı oturumda tek kutu alır; birden fazla ürün sırayla döner.</span></p>
              <article v-for="(u, i) in form.urunler" :key="u.key" class="us-urun" :class="{ 'us-urun--pasif': !u.aktif }">
                <label class="us-tile us-tile--yukle" :class="{ 'us-tile--busy': u.yukleniyor }">
                  <input type="file" accept="image/png,image/jpeg,image/webp" :disabled="u.yukleniyor" @change="(e) => gorselSec(u, e)" />
                  <span class="us-rozet">Sponsorlu</span>
                  <img v-if="u.gorsel_url" :src="u.gorsel_url" :alt="u.ad || 'Ürün görseli'" />
                  <span v-else class="us-tile-bos"><i class="fa-solid" :class="u.yukleniyor ? 'fa-spinner fa-spin' : 'fa-cloud-arrow-up'"></i>{{ u.yukleniyor ? 'Yükleniyor…' : 'Görsel seç' }}</span>
                  <span class="us-tile-ad">{{ u.ad || 'Ürün adı' }}</span>
                </label>
                <div class="us-urun-alanlar">
                  <div class="us-urun-ust">
                    <strong>Ürün {{ i + 1 }}</strong>
                    <div class="us-actions">
                      <button type="button" class="eisa-icon-btn" title="Yukarı" aria-label="Yukarı taşı" :disabled="i === 0" @click="urunTasi(i, -1)"><i class="fa-solid fa-arrow-up"></i></button>
                      <button type="button" class="eisa-icon-btn" title="Aşağı" aria-label="Aşağı taşı" :disabled="i === form.urunler.length - 1" @click="urunTasi(i, 1)"><i class="fa-solid fa-arrow-down"></i></button>
                      <button type="button" class="eisa-icon-btn danger" title="Kaldır" aria-label="Ürünü kaldır" @click="urunKaldir(i)"><i class="fa-solid fa-trash"></i></button>
                    </div>
                  </div>
                  <label class="eisa-field-label" :for="`us-urun-ad-${u.key}`">Ürün adı *</label>
                  <input :id="`us-urun-ad-${u.key}`" v-model="u.ad" class="eisa-field" maxlength="160" placeholder="Örn. Magnezyum 30 Tablet" />
                  <span class="eisa-field-label">Ürün içeriği etken maddeler</span>
                  <EisaMultiLookup v-model="u.etken_maddeler" :options="etkenMaddeler" :loading="lookupYukleniyor" placeholder="Etken madde ara…" />
                  <label class="eisa-toggle"><input v-model="u.aktif" type="checkbox" />Ürün yayında</label>
                  <p v-if="u.hata" class="us-error us-error--inline"><i class="fa-solid fa-circle-exclamation fa-fw"></i><span>{{ u.hata }}</span></p>
                </div>
              </article>
              <button type="button" class="eisa-btn eisa-btn-ghost us-urun-ekle" :disabled="form.urunler.length >= MAX_URUN" @click="urunEkle">
                <i class="fa-solid fa-plus fa-fw"></i><span>Ürün Ekle ({{ form.urunler.length }}/{{ MAX_URUN }})</span>
              </button>
            </section>

            <!-- 3. Hedefleme -->
            <section v-if="adim === 3" class="us-hedef">
              <div class="us-hedef-tipleri" role="radiogroup" aria-label="Hedefleme">
                <button v-for="t in HEDEF_TIPLERI" :key="t.value" type="button" role="radio" :aria-checked="form.hedef_tipi === t.value"
                  class="us-hedef-tip" :class="{ 'us-hedef-tip--on': form.hedef_tipi === t.value }" @click="form.hedef_tipi = t.value">
                  <i class="fa-solid" :class="t.icon"></i><strong>{{ t.label }}</strong><small>{{ t.hint }}</small>
                </button>
              </div>

              <div v-if="form.hedef_tipi === 'BOLGE'" class="eisa-form-row">
                <label class="eisa-field-label" for="us-bolge">Bölge *</label>
                <select id="us-bolge" v-model="form.bolge" class="eisa-field">
                  <option value="">Seçiniz…</option>
                  <option v-for="b in bolgeler" :key="b.id" :value="b.id">{{ b.ad }}</option>
                </select>
              </div>
              <div v-if="form.hedef_tipi === 'IL_ILCE'" class="eisa-form-grid">
                <div class="eisa-form-row eisa-form-row-full">
                  <span class="eisa-field-label">İller (ilin tamamı)</span>
                  <EisaMultiLookup v-model="form.hedef_iller" :options="iller" :loading="lookupYukleniyor" placeholder="İl ara…" />
                </div>
                <div class="eisa-form-row">
                  <label class="eisa-field-label" for="us-ilce-il">İlçe listesi için il</label>
                  <select id="us-ilce-il" v-model="ilceIl" class="eisa-field">
                    <option value="">Seçiniz…</option>
                    <option v-for="il in iller" :key="il.id" :value="il.id">{{ il.label }}</option>
                  </select>
                </div>
                <div class="eisa-form-row">
                  <span class="eisa-field-label">İlçeler</span>
                  <EisaMultiLookup v-model="form.hedef_ilceler" :options="ilceSecenekleri" placeholder="İlçe ara…" />
                </div>
                <p class="us-note eisa-form-row-full"><i class="fa-solid fa-circle-info fa-fw"></i><span>Seçilen illerin tüm eczaneleri ve seçilen ilçelerin eczaneleri hedeflenir. Yalnız bazı ilçeler isteniyorsa ili değil ilçeleri seçin.</span></p>
              </div>
              <div v-if="form.hedef_tipi === 'ECZANE'" class="eisa-form-row">
                <span class="eisa-field-label">Eczaneler *</span>
                <EisaMultiLookup v-model="form.hedef_eczaneler" :options="eczaneler" :loading="lookupYukleniyor" placeholder="Eczane, il veya ilçe ara…" :max-visible="12" />
              </div>

              <div class="us-envanter" aria-live="polite">
                <div class="us-envanter-baslik"><i class="fa-solid fa-warehouse fa-fw"></i><strong>Tahmini envanter</strong><span v-if="envanterYukleniyor" class="us-muted"><i class="fa-solid fa-spinner fa-spin"></i> hesaplanıyor…</span></div>
                <template v-if="envanter">
                  <dl class="us-envanter-grid">
                    <div><dt>Hedeflenen eczane</dt><dd>{{ sayi(envanter.eczane_sayisi) }}</dd></div>
                    <div><dt>Son 30 günde okutulan QR</dt><dd>{{ sayi(envanter.son_30_gun_qr) }}</dd></div>
                    <div><dt>Dönem kapasitesi</dt><dd>~{{ sayi(envanter.tahmini_kapasite) }}</dd></div>
                    <div><dt>Diğer sponsorlara taahhüt</dt><dd>~{{ sayi(envanter.diger_taahhut) }}</dd></div>
                    <div class="us-envanter-ana"><dt>Satılabilir gösterim</dt><dd>~{{ sayi(envanter.satilabilir) }}</dd></div>
                  </dl>
                  <p v-if="envanterAsimi" class="us-uyari"><i class="fa-solid fa-triangle-exclamation fa-fw"></i><span>Paket ({{ sayi(form.hedef_gosterim) }}) tahmini satılabilir gösterimi aşıyor. Kayıt engellenmez; süreyi uzatmayı veya hedeflemeyi genişletmeyi değerlendirin.</span></p>
                  <p class="us-note"><i class="fa-solid fa-circle-info fa-fw"></i><span>Kapasite = günlük ortalama QR × gün × {{ KUTU_SAYISI }} kutu × görünürlük oranı (%{{ Math.round(envanter.gorunurluk_orani * 100) }}). Tahmindir.</span></p>
                </template>
                <p v-else-if="!envanterYukleniyor" class="us-muted">Hedefleme tamamlanınca hesaplanır.</p>
              </div>
            </section>

            <!-- 4. Özet -->
            <section v-if="adim === 4" class="us-ozet">
              <div>
                <h4 class="us-section-title">Eczacının göreceği şerit</h4>
                <p class="us-section-sub">QR detayında, etken madde seçiminin altında. Kiosk ekranında ve QR fişinde görünmez.</p>
                <div class="us-serit">
                  <div class="us-tile">
                    <span class="us-rozet">Sponsorlu</span>
                    <img v-if="onizlemeUrunu" :src="onizlemeUrunu.gorsel_url" :alt="onizlemeUrunu.ad" />
                    <span class="us-tile-ad">{{ onizlemeUrunu?.ad || '—' }}</span>
                  </div>
                  <div v-for="n in KUTU_SAYISI - 1" :key="n" class="us-tile us-tile--diger"><span>Diğer sponsor</span></div>
                </div>
                <p class="us-note"><i class="fa-solid fa-circle-info fa-fw"></i><span>Önerilen etken madde ürünle eşleşirse kutu öne alınır; eşleşmezse kutular sponsorlar arasında teslimat hızına göre adil sırayla dolar. Paket dolunca ürün, kutu boş kalacaksa bonus olarak gösterilir.</span></p>
              </div>
              <dl class="us-ozet-liste">
                <div><dt>Sponsor</dt><dd>{{ form.advertiser_name || '—' }}</dd></div>
                <div><dt>Tarih</dt><dd>{{ tarih(form.start_date) }} – {{ tarih(form.end_date) }}</dd></div>
                <div><dt>Paket</dt><dd>{{ sayi(form.hedef_gosterim) }} gösterim (~{{ sayi(gunlukOrtalama) }}/gün)</dd></div>
                <div><dt>Tutar</dt><dd>{{ tutar ? `${para(tutar.toplam)} (KDV dahil)` : '—' }}</dd></div>
                <div><dt>Hedefleme</dt><dd>{{ hedeflemeOzeti }}</dd></div>
                <div><dt>Ürünler</dt><dd>{{ form.urunler.filter((u) => u.aktif).length }} yayında / {{ form.urunler.length }}</dd></div>
                <div v-for="u in form.urunler.filter((x) => x.etken_maddeler.length)" :key="u.key"><dt>{{ u.ad }}</dt><dd>{{ etkenAdlari(u.etken_maddeler).join(', ') }}</dd></div>
              </dl>
            </section>

            <p v-if="adimHatasiMetni" class="us-error" role="alert"><i class="fa-solid fa-circle-exclamation fa-fw"></i><span>{{ adimHatasiMetni }}</span></p>
          </div>

          <div class="eisa-modal-footer us-footer">
            <span class="us-footer-step">Adım {{ adim }} / {{ ADIMLAR.length }}</span>
            <div class="us-footer-actions">
              <button v-if="adim > 1" class="eisa-btn eisa-btn-ghost" @click="geri"><i class="fa-solid fa-arrow-left fa-fw"></i><span>Geri</span></button>
              <button v-if="adim < ADIMLAR.length" class="eisa-btn" @click="ileri"><span>İleri</span><i class="fa-solid fa-arrow-right fa-fw"></i></button>
              <button class="eisa-btn eisa-btn-cta" :disabled="kaydediliyor" @click="kaydet">
                <i class="fa-solid fa-fw" :class="kaydediliyor ? 'fa-spinner fa-spin' : 'fa-floppy-disk'"></i><span>{{ kaydediliyor ? 'Kaydediliyor…' : 'Kaydet' }}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </Teleport>
    <!-- Rapor -->
    <Teleport to="body">
      <div v-if="rapor.acik" class="eisa-modal-backdrop">
        <div class="eisa-modal us-modal us-rapor" role="dialog" aria-modal="true" :aria-label="`${rapor.kampanya?.name} raporu`">
          <div class="eisa-modal-header">
            <div class="us-modal-head">
              <span class="us-modal-icon"><i class="fa-solid fa-chart-column"></i></span>
              <div><h3 class="eisa-modal-title">Teslimat Raporu</h3><p class="us-modal-sub">{{ rapor.kampanya?.name }}</p></div>
            </div>
            <button class="eisa-modal-close" aria-label="Kapat" @click="rapor.acik = false"><i class="fa-solid fa-xmark"></i></button>
          </div>
          <div class="eisa-modal-body">
            <div v-if="rapor.yukleniyor" class="us-empty"><i class="fa-solid fa-spinner fa-spin"></i><span>Yükleniyor…</span></div>
            <template v-else-if="rapor.veri">
              <div class="us-rapor-kpis">
                <div><span>Teslim / hedef</span><strong>{{ sayi(rapor.veri.ozet.gosterim) }} / {{ sayi(rapor.veri.ozet.hedef_gosterim) }}</strong><small>{{ yuzde(rapor.veri.ozet.ilerleme) }}</small></div>
                <div><span>Teslimat hızı</span><strong>{{ rapor.veri.ozet.teslimat_hizi.toLocaleString('tr-TR') }}</strong><small>beklenen {{ sayi(rapor.veri.ozet.beklenen_gosterim) }}</small></div>
                <div><span>Tıklama</span><strong>{{ sayi(rapor.veri.ozet.tiklama) }}</strong><small>oran {{ yuzde(rapor.veri.ozet.tiklama_orani) }}</small></div>
                <div><span>Bonus gösterim</span><strong>{{ sayi(rapor.veri.ozet.bonus_gosterim) }}</strong><small>pakete sayılmaz</small></div>
              </div>

              <section class="us-rapor-bolum">
                <h4 class="us-section-title">Günlük gösterim</h4>
                <p class="us-section-sub">Kesikli çizgi: paketin eşit yayılmış günlük planı (~{{ sayi(Math.round(planGunluk)) }}).</p>
                <div v-if="rapor.veri.gunluk.length" class="us-grafik" role="img" :aria-label="`Günlük gösterim grafiği, ${rapor.veri.gunluk.length} gün`">
                  <div class="us-grafik-plan" :style="{ bottom: `${(planGunluk / grafikTavan) * 100}%` }"></div>
                  <div v-for="(g, i) in rapor.veri.gunluk" :key="g.gun" class="us-grafik-sutun" @mouseenter="vurgulananGun = i" @mouseleave="vurgulananGun = null">
                    <span class="us-grafik-bar" :style="{ height: `${((g.gosterim + g.bonus) / grafikTavan) * 100}%` }"></span>
                    <div v-if="vurgulananGun === i" class="us-grafik-ipucu"><strong>{{ gunEtiketi(g.gun) }}</strong><span>{{ sayi(g.gosterim) }} gösterim</span><span v-if="g.bonus">{{ sayi(g.bonus) }} bonus</span><span>{{ sayi(g.tiklama) }} tıklama</span></div>
                  </div>
                </div>
                <div v-if="rapor.veri.gunluk.length" class="us-grafik-eksen"><span>{{ gunEtiketi(rapor.veri.gunluk[0].gun) }}</span><span>{{ gunEtiketi(rapor.veri.gunluk[rapor.veri.gunluk.length - 1].gun) }}</span></div>
                <p v-else class="us-muted">Henüz gösterim yok.</p>
              </section>

              <section class="us-rapor-bolum">
                <h4 class="us-section-title">Gösterim kaynağı</h4>
                <div class="us-kaynak">
                  <span><strong>{{ sayi(rapor.veri.kirilim.ESLESME) }}</strong> etken madde eşleşmesi</span>
                  <span><strong>{{ sayi(rapor.veri.kirilim.NORMAL) }}</strong> adil dağıtım</span>
                  <span><strong>{{ sayi(rapor.veri.kirilim.BONUS) }}</strong> bonus</span>
                </div>
              </section>

              <section class="us-rapor-bolum">
                <h4 class="us-section-title">Ürünler</h4>
                <div class="eisa-table-wrap"><table class="eisa-table">
                  <thead><tr><th>Ürün</th><th class="us-col-num">Seçilme</th><th class="us-col-num">Gösterim</th><th class="us-col-num">Eşleşmeyle</th><th class="us-col-num">Bonus</th><th class="us-col-num">Tıklama</th></tr></thead>
                  <tbody>
                    <tr v-for="u in rapor.veri.urunler" :key="u.urun_id"><td>{{ u.ad }}</td><td class="us-col-num">{{ sayi(u.secilme) }}</td><td class="us-col-num">{{ sayi(u.gosterim) }}</td><td class="us-col-num">{{ sayi(u.eslesme) }}</td><td class="us-col-num">{{ sayi(u.bonus) }}</td><td class="us-col-num">{{ sayi(u.tiklama) }}</td></tr>
                    <tr v-if="!rapor.veri.urunler.length"><td colspan="6" class="us-muted">Henüz seçim yok.</td></tr>
                  </tbody>
                </table></div>
              </section>

              <section class="us-rapor-bolum">
                <h4 class="us-section-title">En çok gösterim alan 10 eczane</h4>
                <div class="eisa-table-wrap"><table class="eisa-table">
                  <thead><tr><th>Eczane</th><th>İl</th><th class="us-col-num">Gösterim</th><th class="us-col-num">Tıklama</th></tr></thead>
                  <tbody>
                    <tr v-for="e in rapor.veri.eczaneler" :key="e.eczane_id"><td>{{ e.ad }}</td><td>{{ e.il }}</td><td class="us-col-num">{{ sayi(e.gosterim) }}</td><td class="us-col-num">{{ sayi(e.tiklama) }}</td></tr>
                    <tr v-if="!rapor.veri.eczaneler.length"><td colspan="4" class="us-muted">Henüz gösterim yok.</td></tr>
                  </tbody>
                </table></div>
              </section>

              <section v-if="rapor.veri.gunluk.length" class="us-rapor-bolum">
                <details>
                  <summary class="us-section-title">Günlük tablo</summary>
                  <div class="eisa-table-wrap"><table class="eisa-table">
                    <thead><tr><th>Gün</th><th class="us-col-num">Gösterim</th><th class="us-col-num">Bonus</th><th class="us-col-num">Tıklama</th></tr></thead>
                    <tbody><tr v-for="g in rapor.veri.gunluk" :key="g.gun"><td>{{ gunEtiketi(g.gun) }}</td><td class="us-col-num">{{ sayi(g.gosterim) }}</td><td class="us-col-num">{{ sayi(g.bonus) }}</td><td class="us-col-num">{{ sayi(g.tiklama) }}</td></tr></tbody>
                  </table></div>
                </details>
              </section>
            </template>
          </div>
          <div class="eisa-modal-footer">
            <button class="eisa-btn eisa-btn-ghost" :disabled="!rapor.veri" @click="raporExcel"><i class="fa-solid fa-file-excel fa-fw"></i><span>Excel</span></button>
            <button class="eisa-btn" @click="rapor.acik = false">Kapat</button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>
<style scoped>
/* KPI */
.us-kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 1rem; margin-bottom: 1.25rem; }
.us-kpi { display: flex; align-items: center; gap: .85rem; background: #fff; border: 1px solid #D9E1EA; border-radius: 14px; padding: .95rem 1.1rem; box-shadow: 0 1px 3px rgba(17,24,39,.04); }
.us-kpi-icon { width: 42px; height: 42px; border-radius: 12px; display: inline-flex; align-items: center; justify-content: center; font-size: 1.05rem; flex-shrink: 0; }
.us-kpi-icon--brand { background: #FEF2F2; color: #B1121B; }
.us-kpi-icon--success { background: #ECFDF5; color: #059669; }
.us-kpi-icon--warning { background: #FFFBEB; color: #B45309; }
.us-kpi-icon--info { background: #EEF2FF; color: #4338CA; }
.us-kpi-text { display: flex; flex-direction: column; min-width: 0; }
.us-kpi-label { font-size: .68rem; font-weight: 600; letter-spacing: .08em; text-transform: uppercase; color: #6B7280; }
.us-kpi-value { font-family: 'Syne', sans-serif; font-size: 1.55rem; line-height: 1.15; color: #111827; }

/* Liste */
.us-panel { overflow: hidden; }
.us-toolbar { display: flex; align-items: center; justify-content: space-between; gap: .75rem; padding: .85rem 1rem; border-bottom: 1px solid #E5EBF1; flex-wrap: wrap; }
.us-search { max-width: 340px; }
.us-segment { display: inline-flex; padding: 3px; background: #EEF2F6; border-radius: 10px; gap: 2px; flex-wrap: wrap; }
.us-segment-btn { border: none; background: transparent; padding: .4rem .8rem; border-radius: 8px; font: inherit; font-size: .8rem; font-weight: 600; color: #6B7280; cursor: pointer; }
.us-segment-btn:hover { color: #111827; }
.us-segment-btn--on { background: #fff; color: #B1121B; box-shadow: 0 1px 3px rgba(17,24,39,.12); }
.us-table tbody td { vertical-align: middle; }
.us-col-num { text-align: right; white-space: nowrap; }
.us-col-actions { width: 150px; }
.us-actions { display: flex; justify-content: flex-end; gap: .35rem; }
.us-nowrap { white-space: nowrap; }
.us-muted { color: #6B7280; font-size: .8rem; }
.us-name-cell { display: flex; align-items: center; gap: .75rem; min-width: 0; }
.us-thumb { width: 39px; height: 52px; border-radius: 6px; background: #F3F4F6; border: 1px solid #E5E7EB; overflow: hidden; display: inline-flex; align-items: center; justify-content: center; color: #9CA3AF; flex-shrink: 0; }
.us-thumb img { width: 100%; height: 100%; object-fit: cover; }
.us-name-meta { display: flex; flex-direction: column; gap: .15rem; min-width: 0; }
.us-name { font-weight: 700; color: #111827; }
.us-sub { display: inline-flex; gap: .3rem; font-size: .76rem; color: #6B7280; }
.us-date { display: inline-flex; align-items: center; gap: .35rem; font-size: .82rem; white-space: nowrap; }
.us-date i { color: #CBD5E1; font-size: .72rem; }
.us-progress { display: flex; flex-direction: column; gap: .3rem; min-width: 180px; }
.us-bar { height: 8px; border-radius: 999px; background: #EEF2F6; overflow: hidden; }
.us-bar span { display: block; height: 100%; border-radius: 999px; }
.us-bar--ok span { background: #059669; }
.us-bar--behind span { background: #D97706; }
.us-bar--done span { background: #4338CA; }
.us-bar--idle span { background: #94A3B8; }
.us-progress-text { font-size: .74rem; color: #374151; white-space: nowrap; }
.us-empty { display: flex; flex-direction: column; align-items: center; gap: .5rem; padding: 2.5rem 1rem; color: #6B7280; font-size: .875rem; text-align: center; }
.us-empty > i { font-size: 1.6rem; color: #CBD5E1; }

/* Modal — Teleport edilen modal .eisa-page token'larını miras almaz. */
.us-modal { --border: #D9E1EA; --surface: #FFFFFF; --faint: #F8FAFC; --text: #111827; --muted: #6B7280; --accent: #B1121B; max-width: 860px; width: 95%; max-height: 92vh; }
.us-modal-head { display: flex; align-items: center; gap: .75rem; min-width: 0; }
.us-modal-icon { width: 36px; height: 36px; border-radius: 10px; background: #FEF2F2; color: #B1121B; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; }
.us-modal-sub { margin: .1rem 0 0; font-size: .76rem; color: #6B7280; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 520px; }
.us-steps { list-style: none; margin: 0; padding: .85rem 1.25rem; display: flex; gap: .5rem; border-bottom: 1px solid #E5EBF1; background: #FAFBFC; }
.us-step { display: flex; align-items: center; gap: .55rem; flex: 1; min-width: 0; color: #9CA3AF; }
.us-step:not(:last-child)::after { content: ''; flex: 1; height: 2px; background: #E5E7EB; border-radius: 2px; }
.us-step--done:not(:last-child)::after { background: #6EE7B7; }
.us-step--done { cursor: pointer; color: #059669; }
.us-step--active { color: #B1121B; }
.us-step-dot { width: 30px; height: 30px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; font-size: .78rem; background: #fff; border: 2px solid #E5E7EB; flex-shrink: 0; }
.us-step--active .us-step-dot { border-color: #B1121B; background: #B1121B; color: #fff; box-shadow: 0 0 0 4px rgba(177,18,27,.12); }
.us-step--done .us-step-dot { border-color: #10B981; background: #ECFDF5; color: #059669; }
.us-step-text { display: flex; flex-direction: column; font-size: .82rem; font-weight: 700; line-height: 1.2; white-space: nowrap; }
.us-step-text small { font-size: .62rem; font-weight: 600; letter-spacing: .06em; text-transform: uppercase; opacity: .75; }
.us-footer { justify-content: space-between; align-items: center; }
.us-footer-step { font-size: .76rem; font-weight: 600; color: #6B7280; }
.us-footer-actions { display: flex; gap: .5rem; }
.us-note { display: flex; align-items: flex-start; gap: .4rem; margin: .5rem 0 0; font-size: .76rem; color: #6B7280; line-height: 1.45; }
.us-note i { color: #94A3B8; margin-top: .12rem; }
.us-error { display: flex; align-items: flex-start; gap: .4rem; color: #B91C1C; background: #FEF2F2; border: 1px solid #FECACA; border-radius: 10px; padding: .6rem .75rem; font-size: .82rem; margin: 1rem 0 0; }
.us-error--inline { margin: .25rem 0 0; padding: .4rem .6rem; }
.us-uyari { display: flex; align-items: flex-start; gap: .4rem; color: #92400E; background: #FFFBEB; border: 1px solid #FDE68A; border-radius: 10px; padding: .6rem .75rem; font-size: .8rem; margin: .75rem 0 0; }
.us-section-title { margin: 0; font-size: .95rem; font-weight: 700; color: #111827; }
.us-section-sub { margin: .15rem 0 .75rem; font-size: .76rem; color: #6B7280; }

/* Fiyat */
.us-price { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: .5rem; padding: .75rem; border: 1px solid #E5EBF1; border-radius: 12px; background: #FAFBFC; }
.us-price div { display: flex; flex-direction: column; gap: .15rem; min-width: 0; }
.us-price span { font-size: .68rem; font-weight: 600; letter-spacing: .04em; text-transform: uppercase; color: #6B7280; }
.us-price strong { font-size: .95rem; color: #111827; }

/* Kutu — eczacı görünümüyle aynı oran ve rozet */
.us-tile { position: relative; display: flex; flex-direction: column; width: 140px; border: 1px solid #E5E7EB; border-radius: 10px; background: #fff; overflow: hidden; flex-shrink: 0; }
.us-tile img { width: 100%; aspect-ratio: 3 / 4; object-fit: cover; display: block; background: #F3F4F6; }
.us-tile-ad { padding: .35rem .45rem; font-size: .72rem; font-weight: 600; color: #374151; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.us-rozet { position: absolute; top: 6px; left: 6px; z-index: 1; padding: .12rem .45rem; border-radius: 999px; background: rgba(17,24,39,.72); color: #fff; font-size: .62rem; font-weight: 700; }
.us-tile--yukle { cursor: pointer; }
.us-tile--yukle input { display: none; }
.us-tile--yukle:hover { border-color: #B1121B; }
.us-tile--busy { opacity: .7; pointer-events: none; }
.us-tile-bos { aspect-ratio: 3 / 4; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: .35rem; color: #6B7280; font-size: .76rem; font-weight: 600; background: #FAFBFC; border-bottom: 2px dashed #E5E7EB; }
.us-tile-bos i { font-size: 1.4rem; }
.us-tile--diger { align-items: center; justify-content: center; aspect-ratio: 3 / 4.4; border-style: dashed; background: #FAFBFC; color: #9CA3AF; font-size: .72rem; font-weight: 600; }

/* Ürünler */
.us-urunler { display: flex; flex-direction: column; gap: .85rem; }
.us-urun { display: flex; gap: 1rem; padding: .85rem; border: 1px solid #E5EBF1; border-radius: 14px; background: #fff; }
.us-urun--pasif { background: #FAFBFC; }
.us-urun--pasif .us-tile { opacity: .55; }
.us-urun-alanlar { flex: 1; display: flex; flex-direction: column; gap: .35rem; min-width: 0; }
.us-urun-ust { display: flex; align-items: center; justify-content: space-between; gap: .5rem; }
.us-urun-ekle { align-self: flex-start; }

/* Hedefleme */
.us-hedef { display: flex; flex-direction: column; gap: 1rem; }
.us-hedef-tipleri { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: .6rem; }
.us-hedef-tip { display: flex; flex-direction: column; align-items: flex-start; gap: .2rem; padding: .75rem; border: 1px solid #D9E1EA; border-radius: 12px; background: #fff; text-align: left; font: inherit; cursor: pointer; color: #374151; }
.us-hedef-tip i { color: #94A3B8; }
.us-hedef-tip strong { font-size: .84rem; }
.us-hedef-tip small { font-size: .7rem; color: #6B7280; line-height: 1.35; }
.us-hedef-tip--on { border-color: #B1121B; box-shadow: 0 0 0 3px rgba(177,18,27,.1); }
.us-hedef-tip--on i { color: #B1121B; }
.us-envanter { border: 1px solid #E5EBF1; border-radius: 12px; padding: .85rem; background: #FAFBFC; }
.us-envanter-baslik { display: flex; align-items: center; gap: .4rem; font-size: .86rem; margin-bottom: .6rem; }
.us-envanter-grid { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: .5rem; margin: 0; }
.us-envanter-grid div { display: flex; flex-direction: column; gap: .1rem; }
.us-envanter-grid dt { font-size: .68rem; color: #6B7280; }
.us-envanter-grid dd { margin: 0; font-weight: 700; font-size: .95rem; color: #111827; }
.us-envanter-ana dd { color: #059669; }

/* Özet */
.us-ozet { display: flex; flex-direction: column; gap: 1.25rem; }
.us-serit { display: flex; gap: .6rem; overflow-x: auto; padding-bottom: .25rem; contain: inline-size; }
.us-ozet-liste { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .5rem 1.25rem; margin: 0; }
.us-ozet-liste div { display: flex; flex-direction: column; gap: .1rem; border-bottom: 1px solid #F1F5F9; padding-bottom: .4rem; }
.us-ozet-liste dt { font-size: .7rem; color: #6B7280; }
.us-ozet-liste dd { margin: 0; font-size: .86rem; color: #111827; }

/* Rapor */
.us-rapor { max-width: 920px; }
.us-rapor .eisa-table-wrap { min-height: 0; }
.us-rapor-kpis { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: .6rem; margin-bottom: 1rem; }
.us-rapor-kpis div { display: flex; flex-direction: column; gap: .1rem; padding: .7rem .8rem; border: 1px solid #E5EBF1; border-radius: 12px; }
.us-rapor-kpis span { font-size: .68rem; font-weight: 600; letter-spacing: .04em; text-transform: uppercase; color: #6B7280; }
.us-rapor-kpis strong { font-size: 1.1rem; color: #111827; }
.us-rapor-kpis small { font-size: .72rem; color: #6B7280; }
.us-rapor-bolum { margin-top: 1.25rem; }
.us-grafik { position: relative; display: flex; align-items: flex-end; gap: 2px; height: 160px; padding-top: 1.5rem; border-bottom: 1px solid #CBD5E1; }
.us-grafik-plan { position: absolute; left: 0; right: 0; border-top: 2px dashed #94A3B8; pointer-events: none; }
.us-grafik-sutun { position: relative; flex: 1; height: 100%; display: flex; align-items: flex-end; min-width: 0; }
.us-grafik-sutun:hover { background: rgba(148,163,184,.12); }
.us-grafik-bar { display: block; width: 100%; max-width: 28px; margin: 0 auto; min-height: 1px; border-radius: 4px 4px 0 0; background: #0D9488; }
.us-grafik-ipucu { position: absolute; bottom: calc(100% + 4px); left: 50%; transform: translateX(-50%); z-index: 2; display: flex; flex-direction: column; gap: .1rem; padding: .4rem .55rem; border-radius: 8px; background: #111827; color: #fff; font-size: .7rem; white-space: nowrap; pointer-events: none; }
.us-grafik-eksen { display: flex; justify-content: space-between; font-size: .7rem; color: #6B7280; margin-top: .25rem; }
.us-kaynak { display: flex; flex-wrap: wrap; gap: .5rem; }
.us-kaynak span { padding: .35rem .7rem; border-radius: 999px; background: #F1F5F9; font-size: .8rem; color: #334155; }
.us-rapor-bolum summary { cursor: pointer; margin-bottom: .5rem; }

@media (max-width: 760px) {
  .us-search { max-width: none; flex: 1 1 100%; }
  .us-segment { width: 100%; }
  .us-segment-btn { flex: 1 1 auto; }
  .us-price, .us-rapor-kpis, .us-hedef-tipleri, .us-envanter-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .us-ozet-liste { grid-template-columns: 1fr; }
  .us-urun { flex-direction: column; }
  .us-step-text small { display: none; }
  .us-step:not(.us-step--active) .us-step-text { display: none; }
  .us-footer { flex-wrap: wrap; gap: .5rem; }
  .us-footer-actions { flex: 1 1 100%; justify-content: flex-end; flex-wrap: wrap; }
}
</style>