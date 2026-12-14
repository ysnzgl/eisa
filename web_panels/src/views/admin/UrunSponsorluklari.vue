<script setup>
/**
 * Ürün Kutucuğu Sponsorluk — eczane paneli sponsorluğu.
 *
 * Eczacının QR detayındaki 5 "Sponsorlu" ürün kutusunu tanımlar. Eczacı Ekran
 * Sponsorluk ile aynı mantık: tarih, aktiflik ve eczane/il/ilçe hedefi. Kiosk
 * sponsorluğundan ayrıdır; tarife, paket ve gösterim sözü yoktur — yalnız kaç kez
 * gösterildiği ve tıklandığı takip edilir.
 *
 * Modal adımları: 1) Bilgiler 2) Ürünler (3:4 görsel, etken madde) 3) Hedefleme
 * 4) Özet (eczacının göreceği şerit). Rapor: takip özeti, günlük gösterim, ürün ve
 * eczane kırılımı, Excel.
 *
 * Route: /admin/urun-sponsorluklari (SuperAdmin)
 */
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { toast } from 'vue-sonner';
import * as XLSX from 'xlsx';
import { http, humanError } from '../../services/api';
import { uploadMedia } from '../../services/dooh';
import { getIlceler, getIller } from '../../services/lookups';
import {
  createUrunKutusuKampanyasi, deleteUrunKutusuKampanyasi, getUrunKutusuRaporu,
  listUrunKutusuKampanyalari, updateUrunKutusuKampanyasi,
} from '../../services/urunSponsorluk';
import EisaMultiLookup from '../../components/shared/EisaMultiLookup.vue';
import DateRangePicker from '../../components/shared/DateRangePicker.vue';
import { useConfirm } from '../../composables/useConfirm.js';

const { confirm } = useConfirm();

const DURUMLAR = {
  YAYINDA: { label: 'Yayında',      cls: 'eisa-pill-success' },
  PLANLI:  { label: 'Planlı',       cls: 'eisa-pill-info' },
  BITTI:   { label: 'Süresi doldu', cls: 'eisa-pill-muted' },
  PASIF:   { label: 'Pasif',        cls: 'eisa-pill-warning' },
};
const FILTRELER = [
  { value: 'ALL', label: 'Tümü' }, { value: 'YAYINDA', label: 'Yayında' }, { value: 'PLANLI', label: 'Planlı' },
  { value: 'PASIF', label: 'Pasif' }, { value: 'BITTI', label: 'Süresi doldu' },
];
const ADIMLAR = ['Bilgiler', 'Ürünler', 'Hedefleme', 'Özet'];
const ADIM_IKONLARI = ['fa-circle-info', 'fa-box-open', 'fa-bullseye', 'fa-eye'];
const KUTU_SAYISI = 5;
const MAX_URUN = 10;
const GORSEL = { minW: 360, minH: 480, maxBytes: 500 * 1024, tipler: ['image/png', 'image/jpeg', 'image/webp'] };

const sayi = (v) => Number(v || 0).toLocaleString('tr-TR');
const yuzde = (v) => `%${(Number(v || 0) * 100).toLocaleString('tr-TR', { maximumFractionDigits: 1 })}`;
function tarih(v) {
  if (!v) return '—';
  const d = new Date(v);
  return isNaN(d) ? String(v).slice(0, 10) : d.toLocaleDateString('tr-TR', { day: '2-digit', month: 'short', year: 'numeric' });
}
function durumKodu(c) {
  if (!c.is_active) return 'PASIF';
  const simdi = Date.now();
  if (new Date(c.start_at).getTime() > simdi) return 'PLANLI';
  if (new Date(c.end_at).getTime() < simdi) return 'BITTI';
  return 'YAYINDA';
}
const durum = (c) => DURUMLAR[durumKodu(c)];
const ilkGorsel = (c) => (c.urunler || []).find((u) => u.aktif)?.gorsel_url || (c.urunler || [])[0]?.gorsel_url || '';
function hedeflemeMetni(c) {
  return [
    c.target_pharmacies?.length && `${c.target_pharmacies.length} eczane`,
    c.target_iller?.length && `${c.target_iller.length} il`,
    c.target_ilceler?.length && `${c.target_ilceler.length} ilçe`,
  ].filter(Boolean).join(' · ') || '—';
}

// ─── Liste ────────────────────────────────────────────────────────────────────
const kayitlar = ref([]);
const loading = ref(false);
const arama = ref('');
const filtre = ref('ALL');

async function yenile() {
  loading.value = true;
  try {
    const { data } = await listUrunKutusuKampanyalari();
    kayitlar.value = Array.isArray(data) ? data : (data?.results ?? []);
  } catch { /* global toast */ } finally { loading.value = false; }
}

const filtrelenmis = computed(() => {
  const q = arama.value.trim().toLocaleLowerCase('tr');
  return kayitlar.value.filter((c) => {
    if (filtre.value !== 'ALL' && durumKodu(c) !== filtre.value) return false;
    return !q || `${c.name} ${c.sponsor_adi || ''} ${(c.urunler || []).map((u) => u.ad).join(' ')}`
      .toLocaleLowerCase('tr').includes(q);
  });
});

const ozet = computed(() => {
  const gosterim = kayitlar.value.reduce((t, c) => t + (c.sayac?.gosterim || 0), 0);
  const tiklama = kayitlar.value.reduce((t, c) => t + (c.sayac?.tiklama || 0), 0);
  return {
    yayinda: kayitlar.value.filter((c) => durumKodu(c) === 'YAYINDA').length,
    gosterim, tiklama, oran: gosterim ? tiklama / gosterim : 0,
  };
});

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
    name: '', sponsor_adi: '', is_active: true, start_at: yerelTarih(bas), end_at: yerelTarih(bit),
    target_pharmacies: [], target_iller: [], target_ilceler: [], urunler: [yeniUrun()],
  };
};
const form = reactive(bosForm());

function yeniAc() {
  duzenlenenId.value = null;
  Object.assign(form, bosForm());
  adim.value = 1; adimHatasiMetni.value = ''; modalAcik.value = true;
  lookupYukle();
}

function duzenleAc(c) {
  duzenlenenId.value = c.id;
  for (const x of c.hedef_ilce_detaylari || []) ilceEtiketleri.set(x.id, { id: x.id, label: x.ad, sub: x.il_adi });
  Object.assign(form, bosForm(), {
    name: c.name, sponsor_adi: c.sponsor_adi || '', is_active: c.is_active,
    start_at: c.start_at?.slice(0, 16) ?? '', end_at: c.end_at?.slice(0, 16) ?? '',
    target_pharmacies: [...(c.target_pharmacies || [])], target_iller: [...(c.target_iller || [])],
    target_ilceler: [...(c.target_ilceler || [])],
    urunler: (c.urunler || []).map((u) => ({ ...yeniUrun(), id: u.id, ad: u.ad, gorsel_url: u.gorsel_url, object_key: u.object_key || '', etken_maddeler: [...(u.etken_maddeler || [])], aktif: u.aktif })),
  });
  adim.value = 1; adimHatasiMetni.value = ''; modalAcik.value = true;
  lookupYukle();
}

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
  if (n === 3 && !form.target_pharmacies.length && !form.target_iller.length && !form.target_ilceler.length) {
    return 'En az bir hedef seçin: eczane, il veya ilçe.';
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
    name: form.name.trim(), sponsor_adi: form.sponsor_adi.trim(), is_active: form.is_active,
    start_at: form.start_at, end_at: form.end_at,
    target_pharmacies: form.target_pharmacies, target_iller: form.target_iller, target_ilceler: form.target_ilceler,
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
    if (duzenlenenId.value) await updateUrunKutusuKampanyasi(duzenlenenId.value, payload());
    else await createUrunKutusuKampanyasi(payload());
    toast.success('Ürün kutucuğu sponsorluğu kaydedildi.');
    modalAcik.value = false;
    await yenile();
  } catch (e) {
    adimHatasiMetni.value = humanError(e);
  } finally { kaydediliyor.value = false; }
}

const onizlemeUrunu = computed(() => form.urunler.find((u) => u.aktif && u.gorsel_url));

// ─── Liste aksiyonları ────────────────────────────────────────────────────────
async function aktiflikDegistir(c) {
  try {
    await updateUrunKutusuKampanyasi(c.id, { is_active: !c.is_active });
    toast.success(c.is_active ? 'Sponsorluk pasife alındı.' : 'Sponsorluk aktifleştirildi.');
    await yenile();
  } catch (e) { toast.error(humanError(e)); }
}

async function sil(c) {
  const ok = await confirm({
    title: 'Ürün kutucuğu sponsorluğunu sil',
    message: `“${c.name}” silinecek. Gösterim kaydı olan sponsorluk silinemez; pasife alabilirsiniz.`,
    confirmLabel: 'Sil', variant: 'danger',
  });
  if (!ok) return;
  try {
    await deleteUrunKutusuKampanyasi(c.id);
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
    const { data } = await getUrunKutusuRaporu(c.id);
    rapor.veri = data;
  } catch { rapor.acik = false; } finally { rapor.yukleniyor = false; }
}

const grafikTavan = computed(() => Math.max(...(rapor.veri?.gunluk || []).map((g) => g.gosterim), 1));
const gunEtiketi = (g) => new Date(`${g}T00:00:00`).toLocaleDateString('tr-TR', { day: '2-digit', month: 'short' });

function raporExcel() {
  const v = rapor.veri;
  const c = rapor.kampanya;
  if (!v || !c) return;
  const wb = XLSX.utils.book_new();
  const sayfa = (adi, satirlar) => XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(satirlar), adi);
  sayfa('Özet', [
    ['Kampanya', c.name], ['Sponsor', c.sponsor_adi || ''], ['Başlangıç', tarih(c.start_at)], ['Bitiş', tarih(c.end_at)],
    ['Gösterim', v.ozet.gosterim], ['Tıklama', v.ozet.tiklama], ['Tıklama oranı', v.ozet.tiklama_orani],
    ['Aday olunan QR oturumu', v.ozet.uygun_oturum], ['Kutuya girdiği oturum', v.ozet.secilme], ['Kutu payı', v.ozet.kutu_payi],
    ['Etken madde eşleşmesiyle gösterim', v.kirilim.ESLESME], ['Eşit dağıtımla gösterim', v.kirilim.DAGITIM],
  ]);
  sayfa('Günlük', [['Gün', 'Gösterim', 'Tıklama'], ...v.gunluk.map((g) => [g.gun, g.gosterim, g.tiklama])]);
  sayfa('Ürünler', [['Ürün', 'Seçilme', 'Gösterim', 'Eşleşmeyle', 'Tıklama'], ...v.urunler.map((u) => [u.ad, u.secilme, u.gosterim, u.eslesme, u.tiklama])]);
  sayfa('Eczaneler', [['Eczane', 'İl', 'Gösterim', 'Tıklama'], ...v.eczaneler.map((e) => [e.ad, e.il, e.gosterim, e.tiklama])]);
  XLSX.writeFile(wb, `urun-kutucugu-${c.name.replace(/[^\p{L}\p{N}]+/gu, '-')}.xlsx`);
}

onMounted(yenile);
</script>
<template>
  <div class="eisa-page">
    <div class="eisa-page-header">
      <div>
        <p class="eisa-eyebrow">Eczane Paneli Sponsorluk</p>
        <h1 class="eisa-page-title">Ürün Kutucuğu Sponsorluk</h1>
        <p class="eisa-page-subtitle">Eczacının QR detayındaki 5 “Sponsorlu” ürün kutusunu tanımlayın; kaç kez gösterildiğini ve tıklandığını izleyin.</p>
      </div>
      <button class="eisa-btn eisa-btn-cta" @click="yeniAc">
        <i class="fa-solid fa-plus fa-fw"></i><span>Yeni Ürün Sponsorluğu</span>
      </button>
    </div>

    <div class="us-kpis">
      <div class="us-kpi"><span class="us-kpi-icon us-kpi-icon--success"><i class="fa-solid fa-circle-play"></i></span><div class="us-kpi-text"><span class="us-kpi-label">Yayında</span><strong class="us-kpi-value">{{ ozet.yayinda }}</strong></div></div>
      <div class="us-kpi"><span class="us-kpi-icon us-kpi-icon--brand"><i class="fa-solid fa-eye"></i></span><div class="us-kpi-text"><span class="us-kpi-label">Toplam Gösterim</span><strong class="us-kpi-value">{{ sayi(ozet.gosterim) }}</strong></div></div>
      <div class="us-kpi"><span class="us-kpi-icon us-kpi-icon--info"><i class="fa-solid fa-hand-pointer"></i></span><div class="us-kpi-text"><span class="us-kpi-label">Toplam Tıklama</span><strong class="us-kpi-value">{{ sayi(ozet.tiklama) }}</strong></div></div>
      <div class="us-kpi"><span class="us-kpi-icon us-kpi-icon--warning"><i class="fa-solid fa-percent"></i></span><div class="us-kpi-text"><span class="us-kpi-label">Tıklama Oranı</span><strong class="us-kpi-value">{{ yuzde(ozet.oran) }}</strong></div></div>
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
            <tr><th>Ürün Sponsorluğu</th><th>Tarih Aralığı</th><th>Hedefleme</th><th class="us-col-num">Gösterim</th><th class="us-col-num">Tıklama</th><th>Durum</th><th class="us-col-actions"></th></tr>
          </thead>
          <tbody>
            <tr v-for="c in filtrelenmis" :key="c.id">
              <td>
                <div class="us-name-cell">
                  <span class="us-thumb"><img v-if="ilkGorsel(c)" :src="ilkGorsel(c)" alt="" loading="lazy" /><i v-else class="fa-regular fa-image"></i></span>
                  <div class="us-name-meta">
                    <strong class="us-name">{{ c.name }}</strong>
                    <span class="us-sub"><i class="fa-regular fa-building fa-fw"></i>{{ c.sponsor_adi || 'Sponsor girilmedi' }} · {{ (c.urunler || []).filter((u) => u.aktif).length }} ürün</span>
                  </div>
                </div>
              </td>
              <td><span class="us-date">{{ tarih(c.start_at) }}<i class="fa-solid fa-arrow-right-long"></i>{{ tarih(c.end_at) }}</span></td>
              <td class="us-nowrap">{{ hedeflemeMetni(c) }}</td>
              <td class="us-col-num" :title="`Aday olduğu ${sayi(c.sayac?.uygun_oturum)} QR oturumunun ${yuzde(c.sayac?.kutu_payi)} kadarında kutuya girdi`">
                <strong>{{ sayi(c.sayac?.gosterim) }}</strong><span class="us-muted"> · kutu payı {{ yuzde(c.sayac?.kutu_payi) }}</span>
              </td>
              <td class="us-col-num">{{ sayi(c.sayac?.tiklama) }}<span class="us-muted"> · {{ yuzde(c.sayac?.tiklama_orani) }}</span></td>
              <td><span class="eisa-pill" :class="durum(c).cls">{{ durum(c).label }}</span></td>
              <td class="us-col-actions">
                <div class="us-actions">
                  <button class="eisa-icon-btn" title="Rapor" aria-label="Rapor" @click="raporAc(c)"><i class="fa-solid fa-chart-column"></i></button>
                  <button class="eisa-icon-btn" title="Düzenle" aria-label="Düzenle" @click="duzenleAc(c)"><i class="fa-solid fa-pen"></i></button>
                  <button class="eisa-icon-btn" :title="c.is_active ? 'Pasife al' : 'Aktifleştir'" :aria-label="c.is_active ? 'Pasife al' : 'Aktifleştir'" @click="aktiflikDegistir(c)">
                    <i class="fa-solid" :class="c.is_active ? 'fa-pause' : 'fa-play'"></i>
                  </button>
                  <button class="eisa-icon-btn danger" title="Sil" aria-label="Sil" @click="sil(c)"><i class="fa-solid fa-trash"></i></button>
                </div>
              </td>
            </tr>
            <tr v-if="!filtrelenmis.length">
              <td colspan="7">
                <div class="us-empty"><i class="fa-solid fa-box-open"></i><span>{{ kayitlar.length ? 'Filtreye uyan ürün sponsorluğu yok.' : 'Henüz ürün kutucuğu sponsorluğu tanımlanmadı.' }}</span></div>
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
                <input id="us-sponsor" v-model="form.sponsor_adi" class="eisa-field" maxlength="255" placeholder="Eczacıya gösterilmez" />
              </div>
              <div class="eisa-form-row us-aktif">
                <label class="eisa-toggle"><input v-model="form.is_active" type="checkbox" />Sponsorluk aktif</label>
              </div>
              <div class="eisa-form-row eisa-form-row-full">
                <DateRangePicker :start="form.start_at" :end="form.end_at" @update:start="(v) => (form.start_at = v)" @update:end="(v) => (form.end_at = v)" />
              </div>
              <p class="us-note eisa-form-row-full"><i class="fa-solid fa-circle-info fa-fw"></i><span>Eczane paneli sponsorluğudur: tarife ve gösterim sözü yoktur, kiosk ve QR fişinde görünmez. Gösterim (kutu eczacı ekranında en az %50 görünür olarak 1 saniye kaldığında) ve tıklama takip edilir.</span></p>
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

            <!-- 3. Hedefleme (Eczacı Ekran Sponsorluk ile aynı kural) -->
            <section v-if="adim === 3" class="eisa-form-grid">
              <p class="us-note eisa-form-row-full"><i class="fa-solid fa-circle-info fa-fw"></i><span>Seçilen eczanelerde, illerde veya ilçelerde (herhangi biriyle eşleşen) eczacılara gösterilir. En az bir hedef seçin.</span></p>
              <div class="eisa-form-row eisa-form-row-full">
                <span class="eisa-field-label">Eczaneler</span>
                <EisaMultiLookup v-model="form.target_pharmacies" :options="eczaneler" :loading="lookupYukleniyor" placeholder="Eczane, il veya ilçe ara…" :max-visible="12" />
              </div>
              <div class="eisa-form-row eisa-form-row-full">
                <span class="eisa-field-label">İller</span>
                <EisaMultiLookup v-model="form.target_iller" :options="iller" :loading="lookupYukleniyor" placeholder="İl ara…" />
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
                <EisaMultiLookup v-model="form.target_ilceler" :options="ilceSecenekleri" placeholder="İlçe ara…" />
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
                <p class="us-note"><i class="fa-solid fa-circle-info fa-fw"></i><span>Önerilen etken madde ürünle eşleşirse kutu öne alınır; eşleşmezse kutular sponsorlar arasında eşit paylaştırılır.</span></p>
              </div>
              <dl class="us-ozet-liste">
                <div><dt>Sponsor</dt><dd>{{ form.sponsor_adi || '—' }}</dd></div>
                <div><dt>Tarih</dt><dd>{{ tarih(form.start_at) }} – {{ tarih(form.end_at) }}</dd></div>
                <div><dt>Hedefleme</dt><dd>{{ hedeflemeMetni(form) }}</dd></div>
                <div><dt>Durum</dt><dd>{{ form.is_active ? 'Aktif' : 'Pasif' }}</dd></div>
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
    <!-- Takip raporu -->
    <Teleport to="body">
      <div v-if="rapor.acik" class="eisa-modal-backdrop">
        <div class="eisa-modal us-modal us-rapor" role="dialog" aria-modal="true" :aria-label="`${rapor.kampanya?.name} raporu`">
          <div class="eisa-modal-header">
            <div class="us-modal-head">
              <span class="us-modal-icon"><i class="fa-solid fa-chart-column"></i></span>
              <div><h3 class="eisa-modal-title">Gösterim Raporu</h3><p class="us-modal-sub">{{ rapor.kampanya?.name }}</p></div>
            </div>
            <button class="eisa-modal-close" aria-label="Kapat" @click="rapor.acik = false"><i class="fa-solid fa-xmark"></i></button>
          </div>
          <div class="eisa-modal-body">
            <div v-if="rapor.yukleniyor" class="us-empty"><i class="fa-solid fa-spinner fa-spin"></i><span>Yükleniyor…</span></div>
            <template v-else-if="rapor.veri">
              <div class="us-rapor-kpis">
                <div><span>Gösterim</span><strong>{{ sayi(rapor.veri.ozet.gosterim) }}</strong><small>eczacı ekranında görünür</small></div>
                <div><span>Tıklama</span><strong>{{ sayi(rapor.veri.ozet.tiklama) }}</strong><small>oran {{ yuzde(rapor.veri.ozet.tiklama_orani) }}</small></div>
                <div><span>Kutu payı</span><strong>{{ yuzde(rapor.veri.ozet.kutu_payi) }}</strong><small>{{ sayi(rapor.veri.ozet.secilme) }} / {{ sayi(rapor.veri.ozet.uygun_oturum) }} QR oturumu</small></div>
                <div><span>Eşleşmeyle</span><strong>{{ sayi(rapor.veri.kirilim.ESLESME) }}</strong><small>etken madde eşleşmesi</small></div>
              </div>

              <section class="us-rapor-bolum">
                <h4 class="us-section-title">Günlük gösterim</h4>
                <div v-if="rapor.veri.gunluk.length" class="us-grafik" role="img" :aria-label="`Günlük gösterim grafiği, ${rapor.veri.gunluk.length} gün`">
                  <div v-for="(g, i) in rapor.veri.gunluk" :key="g.gun" class="us-grafik-sutun" @mouseenter="vurgulananGun = i" @mouseleave="vurgulananGun = null">
                    <span class="us-grafik-bar" :style="{ height: `${(g.gosterim / grafikTavan) * 100}%` }"></span>
                    <div v-if="vurgulananGun === i" class="us-grafik-ipucu"><strong>{{ gunEtiketi(g.gun) }}</strong><span>{{ sayi(g.gosterim) }} gösterim</span><span>{{ sayi(g.tiklama) }} tıklama</span></div>
                  </div>
                </div>
                <div v-if="rapor.veri.gunluk.length" class="us-grafik-eksen"><span>{{ gunEtiketi(rapor.veri.gunluk[0].gun) }}</span><span>{{ gunEtiketi(rapor.veri.gunluk[rapor.veri.gunluk.length - 1].gun) }}</span></div>
                <p v-else class="us-muted">Henüz gösterim yok.</p>
              </section>

              <section class="us-rapor-bolum">
                <h4 class="us-section-title">Ürünler</h4>
                <div class="eisa-table-wrap"><table class="eisa-table">
                  <thead><tr><th>Ürün</th><th class="us-col-num">Kutuya giriş</th><th class="us-col-num">Gösterim</th><th class="us-col-num">Eşleşmeyle</th><th class="us-col-num">Tıklama</th></tr></thead>
                  <tbody>
                    <tr v-for="u in rapor.veri.urunler" :key="u.urun_id"><td>{{ u.ad }}</td><td class="us-col-num">{{ sayi(u.secilme) }}</td><td class="us-col-num">{{ sayi(u.gosterim) }}</td><td class="us-col-num">{{ sayi(u.eslesme) }}</td><td class="us-col-num">{{ sayi(u.tiklama) }}</td></tr>
                    <tr v-if="!rapor.veri.urunler.length"><td colspan="5" class="us-muted">Henüz kayıt yok.</td></tr>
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
                    <thead><tr><th>Gün</th><th class="us-col-num">Gösterim</th><th class="us-col-num">Tıklama</th></tr></thead>
                    <tbody><tr v-for="g in rapor.veri.gunluk" :key="g.gun"><td>{{ gunEtiketi(g.gun) }}</td><td class="us-col-num">{{ sayi(g.gosterim) }}</td><td class="us-col-num">{{ sayi(g.tiklama) }}</td></tr></tbody>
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
.us-aktif { justify-content: flex-end; }
.us-note { display: flex; align-items: flex-start; gap: .4rem; margin: .5rem 0 0; font-size: .76rem; color: #6B7280; line-height: 1.45; }
.us-note i { color: #94A3B8; margin-top: .12rem; }
.us-error { display: flex; align-items: flex-start; gap: .4rem; color: #B91C1C; background: #FEF2F2; border: 1px solid #FECACA; border-radius: 10px; padding: .6rem .75rem; font-size: .82rem; margin: 1rem 0 0; }
.us-error--inline { margin: .25rem 0 0; padding: .4rem .6rem; }
.us-section-title { margin: 0; font-size: .95rem; font-weight: 700; color: #111827; }
.us-section-sub { margin: .15rem 0 .75rem; font-size: .76rem; color: #6B7280; }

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

/* Özet */
.us-ozet { display: flex; flex-direction: column; gap: 1.25rem; }
/* contain: şerit dar ekranda modalı genişletmez. */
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
.us-grafik { position: relative; display: flex; align-items: flex-end; gap: 2px; height: 160px; margin-top: .75rem; padding-top: 1.5rem; border-bottom: 1px solid #CBD5E1; }
.us-grafik-sutun { position: relative; flex: 1; height: 100%; display: flex; align-items: flex-end; min-width: 0; }
.us-grafik-sutun:hover { background: rgba(148,163,184,.12); }
.us-grafik-bar { display: block; width: 100%; max-width: 28px; margin: 0 auto; min-height: 1px; border-radius: 4px 4px 0 0; background: #0D9488; }
.us-grafik-ipucu { position: absolute; bottom: calc(100% + 4px); left: 50%; transform: translateX(-50%); z-index: 2; display: flex; flex-direction: column; gap: .1rem; padding: .4rem .55rem; border-radius: 8px; background: #111827; color: #fff; font-size: .7rem; white-space: nowrap; pointer-events: none; }
.us-grafik-eksen { display: flex; justify-content: space-between; font-size: .7rem; color: #6B7280; margin-top: .25rem; }
.us-rapor-bolum summary { cursor: pointer; margin-bottom: .5rem; }

@media (max-width: 760px) {
  .us-search { max-width: none; flex: 1 1 100%; }
  .us-segment { width: 100%; }
  .us-segment-btn { flex: 1 1 auto; }
  .us-rapor-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .us-ozet-liste { grid-template-columns: 1fr; }
  .us-urun { flex-direction: column; }
  .us-step-text small { display: none; }
  .us-step:not(.us-step--active) .us-step-text { display: none; }
  .us-footer { flex-wrap: wrap; gap: .5rem; }
  .us-footer-actions { flex: 1 1 100%; justify-content: flex-end; flex-wrap: wrap; }
}
</style>