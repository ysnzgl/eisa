<script setup>
/**
 * Sözleşme formu (eski SozlesmeForm). `form` nesnesi yerinde güncellenir; kaydetmeyi üst ekran yapar.
 * Onaylanmış ya da ıslak imzalı güncel sözleşmede alanlar kilitlidir; kullanım faturası önizlemesi yine görünür.
 */
import { computed, onMounted, ref, watch } from 'vue';
import { http } from '../../../services/api';
import { listPhysicalDevices } from '../../../services/inventory';
import { devicePrices, deviceTermLabel, deviceTerms, firstInvoiceDate, isSmsContract } from '../../../services/contractForm';
import Alan from '../../temel/Alan.vue';
import AramaliSecim from '../../temel/AramaliSecim.vue';
import Dugme from '../../temel/Dugme.vue';
import Etiket from '../../temel/Etiket.vue';
import Metin from '../../temel/Metin.vue';
import Bolum from '../../yerlesim/Bolum.vue';

const props = defineProps({
  form: { type: Object, required: true },
});

const KDV = [{ deger: '0', ad: '%0 (KDV Yok)' }, { deger: '1', ad: '%1' }, { deger: '10', ad: '%10' }, { deger: '20', ad: '%20' }];
const TEVKIFAT = [{ deger: '', ad: 'Yok' }, ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => ({ deger: `${n}/10`, ad: `${n}/10` }))];

const isDemo = computed(() => props.form.tur === 'DEMO');
const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' });
const isV2 = computed(() => !props.form.sozlesme_surumu || isSmsContract(props.form.sozlesme_surumu));
const kilitli = computed(() => isV2.value && !!(props.form.eczaci_onay_tarihi || props.form.islak_imza_url));

const sureSecenekleri = computed(() => [...(isV2.value ? [] : [12]), 24, ...(isV2.value ? [] : [36])].map((a) => ({ deger: String(a), ad: `${a} Ay` })));
const otelemeSecenekleri = computed(() => {
  const o = Number(props.form.oteleme_ay) || 0, eski = props.form.id && (o === 1 || o === 2 || o > 6);
  const liste = [{ deger: '0', ad: 'Yok' }, ...[3, 4, 5, 6].map((a) => ({ deger: String(a), ad: `${a} ay` }))];
  if (eski) liste.splice(o > 6 ? liste.length : 1, 0, { deger: String(o), ad: `${o} ay (eski kayıt)` });
  return liste;
});
function cihazOtelemeSecenekleri(p) {
  const liste = [{ deger: '0', ad: 'Yok' }, ...Array.from({ length: 34 }, (_, i) => ({ deger: String(i + 3), ad: `${i + 3} ay` }))];
  if (p.id && [1, 2].includes(Number(p.oteleme_ay))) liste.splice(1, 0, { deger: String(p.oteleme_ay), ad: `${p.oteleme_ay} ay (eski kayıt)` });
  return liste;
}
function taksitSecenekleri(p) {
  const liste = deviceTerms.map((t) => ({ deger: String(t), ad: deviceTermLabel(t) }));
  if (p.id && Number(p.taksit_sayisi) > 6) liste.push({ deger: String(p.taksit_sayisi), ad: `${p.taksit_sayisi} taksit (eski kayıt)` });
  return liste;
}
const tipSecenekleri = (p) => [{ deger: 'TAHSIS', ad: 'Tahsis' }, { deger: 'SATILIK', ad: 'Satılık' }, ...(p.tip === 'KIRALIK' ? [{ deger: 'KIRALIK', ad: 'Kiralık (eski kayıt)' }] : [])];
function yaz(nesne, alan, deger, sayi = false) { nesne[alan] = sayi ? Number(deger) : deger; }
const metin = (v) => (v === null || v === undefined ? '' : String(v));

const defaultsError = ref('');
const matrix = ref({});
watch(() => [props.form.baslangic_tarihi, props.form.cihaz_fiyatlari_snapshot], async ([date, snapshot], _, cleanup) => {
  if (snapshot && Object.keys(snapshot).length) { matrix.value = snapshot; return; }
  matrix.value = {};
  if (!date || !isV2.value) return;
  let active = true;
  cleanup(() => { active = false; });
  try {
    const { data } = await http.get('/api/abonelik/fiyatlar/aktif/', { params: { tarih: date }, __silent: true });
    if (!active) return;
    defaultsError.value = '';
    matrix.value = data?.cihaz_fiyatlari || {};
    if (!snapshot && data?.abonelik_bedeli != null && !isDemo.value) {
      props.form.aylik_kullanim_bedeli = data.abonelik_bedeli;
      props.form.kdv_orani = data.abonelik_kdv_orani;
      props.form.cihaz_kdv_orani = data.cihaz_kdv_orani;
    }
  } catch {
    if (active) defaultsError.value = 'Tarihli fiyat tanımı yüklenemedi. Tutarları kontrol edin.';
  }
}, { immediate: true });

const quote = ref(null), quoteError = ref(''), quoting = ref(false);
const billingInput = computed(() => {
  const f = props.form;
  if (isDemo.value || !f.baslangic_tarihi || !f.sozlesme_tipi_ay) return null;
  return {
    id: f.id || null, baslangic_tarihi: f.baslangic_tarihi,
    sozlesme_tipi_ay: f.sozlesme_tipi_ay, oteleme_ay: f.oteleme_ay || 0,
    aylik_kullanim_bedeli: String(f.aylik_kullanim_bedeli || 0),
    kdv_orani: Number(f.kdv_orani || 0), tevkifat_orani: f.tevkifat_orani || '',
  };
});
const trDate = (value) => value?.split('-').reverse().join('.');
watch(billingInput, (data, _, onCleanup) => {
  quote.value = null; quoteError.value = ''; quoting.value = !!data;
  if (!data) return;
  const controller = new AbortController();
  const timer = setTimeout(async () => {
    try {
      const result = await http.post('/api/abonelik/sozlesmeler/fatura-onizleme/', data, { signal: controller.signal });
      if (!controller.signal.aborted) quote.value = result.data.fatura;
    } catch (e) {
      if (!controller.signal.aborted) {
        const errors = e.response?.data;
        quoteError.value = errors?.oteleme_ay?.[0] || errors?.detail || 'Fatura önizlemesi alınamadı.';
      }
    } finally {
      if (!controller.signal.aborted) quoting.value = false;
    }
  }, 300);
  onCleanup(() => { clearTimeout(timer); controller.abort(); });
}, { immediate: true });

const physicalDevices = ref([]), inventoryLoading = ref(false), inventoryError = ref(''), secimUyarisi = ref({});
const planlar = computed(() => props.form.cihaz_planlari || []);
function deviceOptions(plan) {
  return physicalDevices.value.map((device) => {
    const other = device.sozlesmeler?.find((s) => String(s.id) !== String(props.form.id));
    const used = planlar.value.some((p) => p !== plan && p.cihazlar?.includes(device.id));
    const elsewhere = device.eczane && String(device.eczane) !== String(props.form.eczane);
    const reason = other ? `${other.eczane_ad} · SZ-${other.id} sözleşmesine bağlı`
      : used ? 'Bu sözleşmede başka bir planda seçildi'
        : !device.aktif ? 'Pasif cihaz'
          : elsewhere ? `${device.eczane_ad} eczanesine kayıtlı` : '';
    return {
      deger: device.id, ad: device.seri_no, kapali: !!reason,
      alt: [device.marka, device.model, '·', reason ? `Seçilemez: ${reason}` : device.eczane_ad || 'Stokta', device.kiosk_ad, device.kiosk_mac].filter(Boolean).join(' '),
    };
  }).sort((a, b) => Number(a.kapali) - Number(b.kapali));
}
onMounted(async () => {
  inventoryLoading.value = true;
  try {
    const { data } = await listPhysicalDevices({ sozlesme_secimi: 1 });
    physicalDevices.value = Array.isArray(data) ? data : data.results || [];
  } catch { inventoryError.value = 'Cihaz kayıtları yüklenemedi. Cihaz Tanımları ekranını kontrol edin.'; } finally { inventoryLoading.value = false; }
});
const selectedDevices = (plan) => physicalDevices.value.filter((d) => plan.cihazlar?.includes(d.id));
function inventoryLabel(plan) {
  const labels = selectedDevices(plan).map((d) => [d.marka, d.model, d.ekran_boyutu].filter(Boolean).join(' '));
  return [...new Set(labels)].join('; ');
}
function selectDevices(plan, i, ids) {
  // Başka sözleşmeye bağlı, pasif ya da başka eczanedeki cihaz yeni seçilemez.
  const kapali = new Set(deviceOptions(plan).filter((o) => o.kapali).map((o) => String(o.deger)));
  const onceki = (plan.cihazlar || []).map(String);
  const reddedilen = ids.filter((id) => kapali.has(String(id)) && !onceki.includes(String(id)));
  secimUyarisi.value = { ...secimUyarisi.value, [i]: reddedilen.length ? 'Bu cihaz seçilemez. Nedeni listede yazıyor.' : '' };
  plan.cihazlar = ids.filter((id) => !reddedilen.includes(id)).map(Number);
  plan.adet = plan.cihazlar.length;
  plan.cihaz_bilgisi = inventoryLabel(plan);
}

const toplamAy = computed(() => (Number(props.form.sozlesme_tipi_ay) || 0) + (Number(props.form.oteleme_ay) || 0));
const kesir = (oran) => { if (!oran) return 0; const [p, d] = oran.split('/'); return Number(p) / Number(d); };
const abKdv = computed(() => (Number(props.form.aylik_kullanim_bedeli) || 0) * (Number(props.form.kdv_orani) || 0) / 100);
const abKdvDahil = computed(() => (Number(props.form.aylik_kullanim_bedeli) || 0) + abKdv.value);
const abTevkifat = computed(() => abKdv.value * kesir(props.form.tevkifat_orani));
const abNet = computed(() => abKdvDahil.value - abTevkifat.value);
const hasAbKdv = computed(() => !isDemo.value && Number(props.form.kdv_orani) > 0);

const deviceUnitPrice = (p) => devicePrices(inventoryLabel(p), matrix.value)?.[Number(p.taksit_sayisi) || 1];
function planToplam(p) {
  if (p.tip === 'TAHSIS') return 0;
  if (p.tip === 'KIRALIK') return (Number(p.aylik_kira_bedeli) || 0) * (Number(p.adet) || 1);
  if (isV2.value) return (p.cihazlar?.length || 0) * Number(deviceUnitPrice(p) || 0);
  return (Number(p.adet) || 1) * (Number(p.pesin_fiyat) || 0) * (1 + (Number(p.vade_farki_orani) || 0) / 100);
}
const planKdvTutari = (p) => planToplam(p) * (Number(p.cihaz_kdv_orani) || 0) / 100;
const planKdvDahil = (p) => planToplam(p) + planKdvTutari(p);
const planTevkifat = (p) => planKdvTutari(p) * kesir(p.tevkifat_orani);
const planNet = (p) => planKdvDahil(p) - planTevkifat(p);
const planTaksit = (p) => (p.tip === 'KIRALIK' ? planKdvDahil(p) : planKdvDahil(p) / Math.max(1, Number(p.taksit_sayisi) || 1));
const toplamSatilikKdvDahil = computed(() => planlar.value.filter((p) => p.tip === 'SATILIK').reduce((s, p) => s + planKdvDahil(p), 0));
const toplamKiralikAylik = computed(() => planlar.value.filter((p) => p.tip === 'KIRALIK').reduce((s, p) => s + planKdvDahil(p), 0));

const emptyPlan = () => ({
  tip: 'TAHSIS', adet: 0, cihaz_bilgisi: '', cihazlar: [],
  pesin_fiyat: '', vade_farki_orani: '0.00', taksit_sayisi: 1,
  aylik_kira_bedeli: '', tahsis_bedeli: '', donanim_degeri: '',
  cihaz_kdv_orani: props.form.cihaz_kdv_orani ?? 0, tevkifat_orani: '',
  oteleme_ay: 0, baslangic_tarihi: props.form.baslangic_tarihi || '',
});
function addPlan() {
  if (!props.form.cihaz_planlari) props.form.cihaz_planlari = [];
  props.form.cihaz_planlari.push(emptyPlan());
}
function removePlan(idx) { props.form.cihaz_planlari.splice(idx, 1); secimUyarisi.value = {}; }

// Sözleşme başlangıcı değişince bütün cihaz planlarının fatura tarihi de aynı tarihe gelir.
watch(() => props.form.baslangic_tarihi, (val) => {
  if (!val) return;
  props.form.cihaz_baslangic_tarihi = val;
  (props.form.cihaz_planlari || []).forEach((p) => { p.baslangic_tarihi = val; });
}, { immediate: true });

const fmtTL = (v) => `${Number(v || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}\u202f\u20ba`;
const abonelikKalemleri = computed(() => [
  { ad: 'Matrah', deger: fmtTL(props.form.aylik_kullanim_bedeli) },
  ...(hasAbKdv.value ? [{ isaret: '+', ad: `KDV (%${props.form.kdv_orani})`, deger: fmtTL(abKdv.value) }, { isaret: '=', ad: 'KDV Dahil', deger: fmtTL(abKdvDahil.value), vurgu: true }] : []),
  ...(props.form.tevkifat_orani ? [{ isaret: '−', ad: `Tevkifat (${props.form.tevkifat_orani})`, deger: fmtTL(abTevkifat.value) }, { isaret: '=', ad: 'Net Ödeme', deger: fmtTL(abNet.value), vurgu: true }] : []),
]);
const planKalemleri = (p) => [
  { ad: p.tip === 'KIRALIK' ? 'Aylık' : 'Toplam', deger: fmtTL(planToplam(p)) },
  ...(Number(p.cihaz_kdv_orani) > 0 ? [{ isaret: '+', ad: `KDV (%${p.cihaz_kdv_orani})`, deger: fmtTL(planKdvTutari(p)) }, { isaret: '=', ad: 'KDV Dahil', deger: fmtTL(planKdvDahil(p)), vurgu: true }] : []),
  ...(p.tevkifat_orani ? [{ isaret: '−', ad: `Tevkifat (${p.tevkifat_orani})`, deger: fmtTL(planTevkifat(p)) }, { isaret: '=', ad: 'Net', deger: fmtTL(planNet(p)), vurgu: true }] : []),
  ...(p.tip === 'SATILIK' && Number(p.taksit_sayisi) > 1 ? [{ isaret: `÷${p.taksit_sayisi}`, ad: 'Aylık Taksit', deger: fmtTL(planTaksit(p)), vurgu: true }] : []),
];
const ozetKalemleri = computed(() => [
  { ad: 'Aylık Abonelik (KDV dahil)', deger: fmtTL(hasAbKdv.value ? abKdvDahil.value : props.form.aylik_kullanim_bedeli), vurgu: true },
  ...(toplamKiralikAylik.value > 0 ? [{ ad: 'Kiralık Cihaz Toplam / Ay', deger: fmtTL(toplamKiralikAylik.value), vurgu: true }] : []),
  ...(toplamSatilikKdvDahil.value > 0 ? [{ ad: 'Satın Alınan Cihaz Toplam', deger: fmtTL(toplamSatilikKdvDahil.value), vurgu: true }] : []),
]);
const faturaKalemleri = computed(() => (quote.value ? [
  { ad: 'Kesim', deger: trDate(quote.value.kesim_tarihi) },
  { ad: 'Son ödeme', deger: trDate(quote.value.vade_tarihi) },
  { ad: 'Matrah', deger: fmtTL(quote.value.matrah) },
  { ad: 'Ödenecek tutar', deger: fmtTL(quote.value.tutar), vurgu: true },
] : []));
</script>

<template>
  <div class="sozlesme-formu">
    <Bolum baslik="Sözleşme Bilgileri">
      <Metin v-if="kilitli" ton="dikkat" kucuk>Sözleşme onaylandığı ya da ıslak imzası yüklendiği için alanlar değiştirilemez.</Metin>
      <Metin v-if="defaultsError" ton="hata">{{ defaultsError }}</Metin>
      <div class="izgara">
        <Alan :model-value="form.tur" tur="secim" etiket="Tür" :secenekler="[{ deger: 'STANDART', ad: 'Standart' }, { deger: 'DEMO', ad: 'Demo' }]" :pasif="kilitli" @update:model-value="yaz(form, 'tur', $event)" />
        <Alan v-if="isDemo" :model-value="form.demo_gun" tur="sayi" etiket="Demo Süresi (gün, ≤30)" en-az="1" en-cok="30" :pasif="kilitli" @update:model-value="yaz(form, 'demo_gun', $event, true)" />
        <Alan v-else :model-value="metin(form.sozlesme_tipi_ay)" tur="secim" etiket="Süre" :secenekler="sureSecenekleri" :pasif="kilitli" @update:model-value="yaz(form, 'sozlesme_tipi_ay', $event, true)" />
        <Alan :model-value="form.baslangic_tarihi" tur="tarih" :etiket="isV2 ? 'Aktivasyon Tarihi' : 'Başlangıç Tarihi'" :pasif="kilitli" @update:model-value="yaz(form, 'baslangic_tarihi', $event)" />
        <Alan v-if="!isDemo" :model-value="metin(form.oteleme_ay ?? 0)" tur="secim" etiket="Kullanım Bedeli Öteleme (ay)" :secenekler="otelemeSecenekleri" :pasif="kilitli" @update:model-value="yaz(form, 'oteleme_ay', $event, true)" />
        <Alan v-if="!isDemo" :model-value="firstInvoiceDate(form.baslangic_tarihi, form.oteleme_ay)" tur="tarih" etiket="İlk Fatura Tarihi" pasif />
        <Alan v-if="isV2" :model-value="form.depozito" tur="sayi" etiket="Depozito (TL, yoksa 0)" en-az="0" :pasif="kilitli" @update:model-value="yaz(form, 'depozito', $event)" />
      </div>
      <Alan :model-value="form.notlar" tur="uzun" :satir="2" etiket="Notlar" :pasif="kilitli" @update:model-value="yaz(form, 'notlar', $event)" />
      <Metin v-if="isV2 && !form.eczaci_onay_tarihi && !form.islak_imza_url" ton="soluk" kucuk>
        Ek-1 için eczane kartındaki bilgiler ve e-isa’nın tahsilat hesabı kullanılır. Teslim bilgilerini kayıt sonrasında Sözleşmeler → Teslim formu oluştur adımında girin.
      </Metin>
      <Metin v-if="!isDemo" kucuk>Toplam süre: {{ toplamAy }} ay (öteleme dahil).</Metin>
    </Bolum>

    <Bolum v-if="!isDemo" baslik="Abonelik ve Ödeme">
      <div class="izgara">
        <Alan :model-value="form.aylik_kullanim_bedeli" tur="sayi" etiket="Aylık Kullanım Bedeli (₺)" en-az="0" :pasif="kilitli" @update:model-value="yaz(form, 'aylik_kullanim_bedeli', $event)" />
        <Alan :model-value="metin(form.kdv_orani ?? 0)" tur="secim" etiket="KDV Oranı" :secenekler="KDV" :pasif="kilitli" @update:model-value="yaz(form, 'kdv_orani', $event, true)" />
        <Alan v-if="form.kdv_orani > 0" :model-value="form.tevkifat_orani || ''" tur="secim" etiket="Tevkifat Oranı" :secenekler="TEVKIFAT" :pasif="kilitli" @update:model-value="yaz(form, 'tevkifat_orani', $event)" />
      </div>
      <Metin ton="soluk" kucuk>Erken fesih cezası sözleşmedeki kalan ücretli süre ve 2–12 aylık sınırla hesaplanır.</Metin>
      <dl class="tutar" aria-label="Abonelik tutarı"><div v-for="k in abonelikKalemleri" :key="k.ad" :class="{ vurgu: k.vurgu }"><span v-if="k.isaret" class="isaret" aria-hidden="true">{{ k.isaret }}</span><dt>{{ k.ad }}</dt><dd>{{ k.deger }}</dd></div></dl>
    </Bolum>

    <Bolum baslik="Cihazlar">
      <template #araclar><Etiket :metin="`${planlar.length} plan`" ton="vurgu" /></template>
      <Metin ton="soluk" kucuk>Abonelik ve cihaz ötelemesi ayrı uygulanır. Tahsis, ödeme sıklığı belirlenmedikçe cihaz faturası üretmez.</Metin>
      <article v-for="(p, i) in planlar" :key="i" class="plan" :aria-label="`Cihaz ${i + 1}`">
        <header>
          <strong>Cihaz {{ i + 1 }}</strong>
          <Etiket :metin="p.tip === 'TAHSIS' ? 'Tahsis' : p.tip === 'KIRALIK' ? 'Kiralık (eski)' : 'Satılık'" :ton="p.tip === 'TAHSIS' ? 'dikkat' : 'vurgu'" />
          <Dugme tur="bag" :pasif="kilitli" :aria-label="`Cihaz ${i + 1} planını kaldır`" @click="removePlan(i)">Kaldır</Dugme>
        </header>
        <div class="izgara">
          <Alan :model-value="p.tip" tur="secim" etiket="Tip" :secenekler="tipSecenekleri(p)" :pasif="kilitli" @update:model-value="yaz(p, 'tip', $event)" />
        </div>
        <AramaliSecim :model-value="p.cihazlar || []" coklu etiket="Fiziksel cihazlar / seri numaraları" yer="Kayıtlı seri numarasını seçin…" :secenekler="deviceOptions(p)"
          :en-cok="Math.max(80, physicalDevices.length)" :yukleniyor="inventoryLoading" :pasif="kilitli" :hata="secimUyarisi[i] || ''" @update:model-value="selectDevices(p, i, $event)" />
        <Metin v-if="p.cihazlar?.length" ton="olumlu" kucuk>{{ p.cihazlar.length }} cihaz · {{ inventoryLabel(p) || 'Envanter bilgisi bekleniyor' }}</Metin>
        <Metin v-else-if="p.id" ton="hata" kucuk>Bu plana seri numarası bağlı değil. Kaydetmeden önce kayıtlı cihaz seçin.</Metin>
        <Metin v-else ton="soluk" kucuk>Her plan için en az bir seri numarası seçin. Yeni cihazları önce Cihaz Tanımları ekranında kaydedin.</Metin>
        <Metin v-if="inventoryError" ton="hata" kucuk>{{ inventoryError }}</Metin>
        <div class="izgara">
          <template v-if="p.tip === 'SATILIK'">
            <Alan v-if="!isV2" :model-value="p.pesin_fiyat" tur="sayi" etiket="Birim Peşin Fiyat (₺)" en-az="0" :pasif="kilitli" @update:model-value="yaz(p, 'pesin_fiyat', $event)" />
            <Alan v-if="!isV2" :model-value="p.vade_farki_orani" tur="sayi" etiket="Vade Farkı (%)" en-az="0" :pasif="kilitli || Number(p.taksit_sayisi) <= 1" @update:model-value="yaz(p, 'vade_farki_orani', $event)" />
            <Alan :model-value="metin(p.taksit_sayisi ?? 1)" tur="secim" etiket="Ödeme şekli" :secenekler="taksitSecenekleri(p)" :pasif="kilitli" @update:model-value="yaz(p, 'taksit_sayisi', $event, true)" />
            <Alan v-if="isV2" :model-value="p.ilk_taksit_tarihi" tur="tarih" etiket="İlk taksit tarihi" :en-az="form.baslangic_tarihi || undefined" :pasif="kilitli" @update:model-value="yaz(p, 'ilk_taksit_tarihi', $event)" />
            <Alan v-if="isV2 && Number(p.taksit_sayisi) > 1" :model-value="p.taksit_gunu" tur="sayi" etiket="Sonraki taksitler ayın kaçıncı günü?" en-az="1" en-cok="31" :pasif="kilitli" @update:model-value="yaz(p, 'taksit_gunu', $event, true)" />
          </template>
          <Alan v-else-if="p.tip === 'TAHSIS'" :model-value="p.tahsis_bedeli" tur="sayi" etiket="Tahsis Bedeli (₺)" en-az="0" :pasif="kilitli" @update:model-value="yaz(p, 'tahsis_bedeli', $event)" />
          <Alan :model-value="metin(p.oteleme_ay ?? 0)" tur="secim" etiket="Cihaz Öteleme (ay)" :secenekler="cihazOtelemeSecenekleri(p)" :pasif="kilitli" @update:model-value="yaz(p, 'oteleme_ay', $event, true)" />
          <Alan v-if="p.tip === 'SATILIK'" :model-value="metin(p.cihaz_kdv_orani ?? 0)" tur="secim" etiket="Cihaz KDV Oranı" :secenekler="KDV" :pasif="kilitli" @update:model-value="yaz(p, 'cihaz_kdv_orani', $event, true)" />
          <Alan v-if="p.cihaz_kdv_orani > 0" :model-value="p.tevkifat_orani || ''" tur="secim" etiket="Cihaz Tevkifat Oranı" :secenekler="TEVKIFAT" :pasif="kilitli" @update:model-value="yaz(p, 'tevkifat_orani', $event)" />
        </div>
        <template v-if="p.tip === 'SATILIK'">
          <Metin v-if="isV2 && deviceUnitPrice(p)" ton="soluk" kucuk>Cihaz başına toplam satış bedeli {{ fmtTL(deviceUnitPrice(p)) }} + KDV.</Metin>
          <Metin v-else-if="isV2 && inventoryLabel(p) && !inventoryLoading" ton="hata">Bu cihazın {{ deviceTermLabel(p.taksit_sayisi) }} fiyatı tanımlı değil. Fiyat Tanımları’nı kontrol edin.</Metin>
        </template>
        <Metin v-if="p.tip === 'TAHSIS' && p.cihazlar?.length" kucuk>
          Envanterdeki donanım değeri: {{ selectedDevices(p).map((d) => `${d.seri_no} · ${d.donanim_degeri == null ? 'Tanımlanmamış' : fmtTL(d.donanim_degeri)}`).join(', ') }}
        </Metin>
        <dl v-if="p.tip === 'SATILIK' && (!isV2 || deviceUnitPrice(p))" class="tutar" :aria-label="`Cihaz ${i + 1} tutarı`"><div v-for="k in planKalemleri(p)" :key="k.ad" :class="{ vurgu: k.vurgu }"><span v-if="k.isaret" class="isaret" aria-hidden="true">{{ k.isaret }}</span><dt>{{ k.ad }}</dt><dd>{{ k.deger }}</dd></div></dl>
        <Metin ton="soluk" kucuk>{{ Number(p.oteleme_ay) > 0 ? `İlk cihaz faturası sözleşme başlangıcından ${p.oteleme_ay} ay sonra kesilir.` : 'İlk cihaz faturası sözleşme tarihiyle aynı dönemde kesilir.' }}</Metin>
      </article>
      <Dugme genis :pasif="kilitli" @click="addPlan">+ Cihaz Ekle</Dugme>
    </Bolum>

    <Bolum v-if="!isDemo && (planlar.length > 0 || Number(form.aylik_kullanim_bedeli) > 0)" baslik="Toplam Özet">
      <dl class="tutar" aria-label="Toplam özet"><div v-for="k in ozetKalemleri" :key="k.ad" :class="{ vurgu: k.vurgu }"><dt>{{ k.ad }}</dt><dd>{{ k.deger }}</dd></div></dl>
    </Bolum>

    <Bolum v-if="!isDemo" baslik="Kullanım faturası">
      <Metin ton="soluk" kucuk>Kesim ayın 15’inde, son ödeme 25’indedir. Öteleme yoksa ilk fatura aktivasyondan sonraki ay kesilir. Ötelemede aktivasyon ayı ilk ay sayılır.</Metin>
      <Metin v-if="form.id" ton="soluk" kucuk>Kesilmiş faturalar ve onaylı belgeler korunur.</Metin>
      <div class="fatura" aria-live="polite">
        <Metin v-if="quoting" ton="soluk">Hesaplanıyor…</Metin>
        <Metin v-else-if="quoteError" ton="hata">{{ quoteError }}</Metin>
        <template v-else-if="quote">
          <Metin v-if="quote.vade_tarihi && quote.vade_tarihi < today" ton="dikkat" kucuk>Geçmiş ayların faturaları kendi kesim ve son ödeme tarihleriyle kaydedilir. Vadesi geçmiş borç oluşabilir.</Metin>
          <Metin v-if="quote.fatura_sayisi > 1" ton="dikkat" kucuk>Geçmiş dönemler dahil {{ quote.fatura_sayisi }} aylık fatura oluşturulacak. Toplam {{ fmtTL(quote.toplam_tutar) }}. İlk faturanın ayrıntıları aşağıda.</Metin>
          <dl class="tutar" aria-label="İlk kullanım faturası"><div v-for="k in faturaKalemleri" :key="k.ad" :class="{ vurgu: k.vurgu }"><dt>{{ k.ad }}</dt><dd>{{ k.deger }}</dd></div></dl>
          <Metin kucuk>{{ quote.aciklama }}</Metin>
        </template>
        <Metin v-else-if="billingInput" ton="soluk">Faturalanacak kullanım dönemi kalmadı.</Metin>
      </div>
    </Bolum>
  </div>
</template>

<style scoped>
.sozlesme-formu { display: grid; gap: var(--b5); }
.sozlesme-formu > :deep(.bolum) { display: grid; gap: var(--b3); padding-bottom: var(--b5); border-bottom: 1px solid var(--renk-cizgi); }
.sozlesme-formu > :deep(.bolum:last-child) { border-bottom: 0; }
.sozlesme-formu :deep(.bolum .ust) { margin-bottom: 0; }
.izgara { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: var(--b3) var(--b4); }
.plan { display: grid; gap: var(--b3); padding: var(--b4); border: 1px solid var(--renk-cizgi); border-radius: var(--kose-m); background: var(--renk-yuzey); }
.plan header { display: flex; flex-wrap: wrap; align-items: center; gap: var(--b2) var(--b3); }
.plan header > :last-child { margin-left: auto; }
.tutar { display: flex; flex-wrap: wrap; gap: var(--b3) var(--b5); margin: 0; padding: var(--b3) var(--b4) var(--b3) var(--b5); border-radius: var(--kose-s); background: var(--renk-dolgu); }
.tutar div { position: relative; display: grid; gap: 2px; }
.tutar dt { color: var(--renk-yazi-2); font-size: var(--yazi-xs); }
.tutar dd { margin: 0; font-weight: 620; font-variant-numeric: tabular-nums; }
.tutar .vurgu dd { color: var(--renk-vurgu); font-weight: 700; }
.isaret { position: absolute; right: calc(100% + 6px); bottom: 0; color: var(--renk-yazi-2); font-weight: 600; }
.fatura { display: grid; gap: var(--b2); }
</style>
