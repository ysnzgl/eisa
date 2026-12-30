<script setup>
import { computed, ref, watch, onMounted } from 'vue';
import EisaMultiLookup from './EisaMultiLookup.vue';
import { listPhysicalDevices } from '../../services/inventory';
import { http } from '../../services/api';
import { getOdemeBilgileri } from '../../services/sirket';
import { isSmsContract, devicePrices, defaultPaymentDate } from '../../services/contractForm';

const props = defineProps({
  form: { type: Object, required: true },
  showPharmacyFields: { type: Boolean, default: true },
});

const KDV_SECENEKLER = [
  { value: 0, label: '%0 (KDV Yok)' },
  { value: 1, label: '%1' },
  { value: 10, label: '%10' },
  { value: 20, label: '%20' },
];
const TEVKIFAT_SECENEKLER = [
  { value: '', label: 'Yok' },
  ...['1','2','3','4','5','6','7','8','9'].map(n => ({ value: `${n}/10`, label: `${n}/10` })),
];

const isDemo = computed(() => props.form.tur === 'DEMO');
const isV2 = computed(() => !props.form.sozlesme_surumu || isSmsContract(props.form.sozlesme_surumu));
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
const automaticDue = computed(() => defaultPaymentDate(props.form.baslangic_tarihi, props.form.oteleme_ay));
const customDue = computed(() => !!props.form.ilk_fatura_odeme_tarihi &&
  props.form.ilk_fatura_odeme_tarihi !== automaticDue.value);
const firstIssue = computed(() => {
  const due = props.form.ilk_fatura_odeme_tarihi || automaticDue.value;
  if (!due) return '';
  const date = new Date(due + 'T00:00:00Z');
  date.setUTCDate(date.getUTCDate() - 10);
  return date.toISOString().slice(0, 10);
});
function resetPaymentDate() {
  props.form.ilk_fatura_odeme_tarihi = automaticDue.value || null;
}
watch([automaticDue, isDemo], ([due, demo], previous) => {
  const f = props.form;
  if (demo) f.ilk_fatura_odeme_tarihi = null;
  else if (!f.ilk_fatura_odeme_tarihi || f.ilk_fatura_odeme_tarihi === previous?.[0]) {
    f.ilk_fatura_odeme_tarihi = due || null;
  }
}, { immediate: true });
const quote = ref(null);
const quoteError = ref('');
const quoting = ref(false);
const billingInput = computed(() => {
  const f = props.form;
  if (isDemo.value || !f.baslangic_tarihi || !f.sozlesme_tipi_ay) return null;
  return {
    id: f.id || null, baslangic_tarihi: f.baslangic_tarihi,
    sozlesme_tipi_ay: f.sozlesme_tipi_ay, oteleme_ay: f.oteleme_ay || 0,
    ilk_fatura_odeme_tarihi: f.ilk_fatura_odeme_tarihi || null,
    aylik_kullanim_bedeli: String(f.aylik_kullanim_bedeli || 0),
    kdv_orani: Number(f.kdv_orani || 0), tevkifat_orani: f.tevkifat_orani || '',
  };
});
const trDate = value => value?.split('-').reverse().join('.');
watch(billingInput, (data, _, onCleanup) => {
  quote.value = null;
  quoteError.value = '';
  quoting.value = !!data;
  if (!data) return;
  const controller = new AbortController();
  const timer = setTimeout(async () => {
    try {
      const result = await http.post('/api/abonelik/sozlesmeler/fatura-onizleme/', data, { signal: controller.signal });
      if (!controller.signal.aborted) quote.value = result.data.fatura;
    } catch (e) {
      if (!controller.signal.aborted) {
        const errors = e.response?.data;
        quoteError.value = errors?.ilk_fatura_odeme_tarihi?.[0] || errors?.detail || 'Fatura önizlemesi alınamadı.';
      }
    } finally {
      if (!controller.signal.aborted) quoting.value = false;
    }
  }, 300);
  onCleanup(() => { clearTimeout(timer); controller.abort(); });
}, { immediate: true });
watch(() => props.form.eczane, async (id, previous, onCleanup) => {
  if (!props.showPharmacyFields || !id || !isV2.value || props.form.id) return;
  let cancelled = false;
  onCleanup(() => { cancelled = true; });
  try {
    const { data } = await http.get(`/api/pharmacies/${id}/`);
    if (cancelled) return;
    const digits = (data.telefon || '').replace(/[\s()+-]/g, '');
    const mobile = /^(?:0090|90|0)?5\d{9}$/.test(digits) ? data.telefon : '';
    for (const [field, value] of Object.entries({ eczaci_sms_telefon: mobile, eczane_unvani: data.ad, eczane_adresi: data.adres, eczaci_adi: data.sahip_adi })) {
      if (previous || !props.form[field]) props.form[field] = value || '';
    }
  } catch { if (!cancelled) defaultsError.value = 'Eczane bilgileri alınamadı; alanları elle doldurabilirsiniz.'; }
}, { immediate: true });
onMounted(async () => {
  if (!isV2.value || props.form.id || props.form.odeme_iban) return;
  try {
    const bank = (await getOdemeBilgileri())?.banka_hesabi;
    if (bank && !props.form.odeme_iban) { props.form.odeme_iban = bank.iban; props.form.odeme_banka = bank.banka_adi; }
  } catch { defaultsError.value = 'Banka bilgileri alınamadı; ödeme IBAN’ını girin.'; }
});
const physicalDevices = ref([]);
const inventoryLoading = ref(false);
const inventoryError = ref('');
function deviceOptions(plan) {
  return physicalDevices.value.map(device => {
    const other = device.sozlesmeler?.find(s => String(s.id) !== String(props.form.id));
    const used = planlar.value.some(p => p !== plan && p.cihazlar?.includes(device.id));
    const elsewhere = device.eczane && String(device.eczane) !== String(props.form.eczane);
    const reason = other ? `${other.eczane_ad} · SZ-${other.id} sözleşmesine bağlı`
      : used ? 'Bu sözleşmede başka bir planda seçildi'
      : !device.aktif ? 'Pasif cihaz'
      : elsewhere ? `${device.eczane_ad} eczanesine kayıtlı` : '';
    return {
      id: device.id, label: device.seri_no, disabled: !!reason,
      sub: [device.marka, device.model, '·', reason || device.eczane_ad || 'Stokta', device.kiosk_ad, device.kiosk_mac].filter(Boolean).join(' '),
    };
  }).sort((a,b) => Number(a.disabled) - Number(b.disabled));
}
onMounted(async () => {
  inventoryLoading.value = true;
  try {
    const { data } = await listPhysicalDevices({ sozlesme_secimi: 1 });
    physicalDevices.value = Array.isArray(data) ? data : data.results || [];
  } catch { inventoryError.value = 'Cihaz kayıtları yüklenemedi. Cihaz Tanımları ekranını kontrol edin.'; }
  finally { inventoryLoading.value = false; }
});
function selectedDevices(plan) {
  return physicalDevices.value.filter(d => plan.cihazlar?.includes(d.id));
}
function inventoryLabel(plan) {
  const labels = selectedDevices(plan).map(d => [d.marka, d.model, d.ekran_boyutu].filter(Boolean).join(' '));
  return [...new Set(labels)].join('; ');
}
function selectDevices(plan, ids) {
  plan.cihazlar = ids;
  plan.adet = ids.length;
  plan.cihaz_bilgisi = inventoryLabel(plan);
}
const toplamAy = computed(() =>
  (Number(props.form.sozlesme_tipi_ay) || 0) + (Number(props.form.oteleme_ay) || 0));

const abKdv = computed(() => (Number(props.form.aylik_kullanim_bedeli) || 0) * (Number(props.form.kdv_orani) || 0) / 100);
const abKdvDahil = computed(() => (Number(props.form.aylik_kullanim_bedeli) || 0) + abKdv.value);
const abTevkifatKesri = computed(() => {
  if (!props.form.tevkifat_orani) return 0;
  const [p, d] = props.form.tevkifat_orani.split('/');
  return Number(p) / Number(d);
});
const abTevkifat = computed(() => abKdv.value * abTevkifatKesri.value);
const abNet = computed(() => abKdvDahil.value - abTevkifat.value);
const hasAbKdv = computed(() => !isDemo.value && Number(props.form.kdv_orani) > 0);

function planToplamSatilik(p) {
  if (isV2.value) return (p.cihazlar?.length || 0) * Number(devicePrices(inventoryLabel(p), matrix.value)?.[Number(p.taksit_sayisi) || 1] || p.birim_satis_bedeli || 0);
  return (Number(p.adet) || 1) * (Number(p.pesin_fiyat) || 0) * (1 + (Number(p.vade_farki_orani) || 0) / 100);
}
function planToplamKiralik(p) {
  return (Number(p.aylik_kira_bedeli) || 0) * (Number(p.adet) || 1);
}
function planToplam(p) { return p.tip === 'TAHSIS' ? 0 : (p.tip === 'KIRALIK' ? planToplamKiralik(p) : planToplamSatilik(p)); }
function planKdvTutari(p) { return planToplam(p) * (Number(p.cihaz_kdv_orani) || 0) / 100; }
function planKdvDahil(p) { return planToplam(p) + planKdvTutari(p); }
function planTevkifatKesri(p) {
  if (!p.tevkifat_orani) return 0;
  const [a, b] = p.tevkifat_orani.split('/');
  return Number(a) / Number(b);
}
function planTevkifat(p) { return planKdvTutari(p) * planTevkifatKesri(p); }
function planNet(p) { return planKdvDahil(p) - planTevkifat(p); }
function planTaksit(p) {
  if (p.tip === 'KIRALIK') return planKdvDahil(p);
  const n = Math.max(1, Number(p.taksit_sayisi) || 1);
  return planKdvDahil(p) / n;
}

const planlar = computed(() => props.form.cihaz_planlari || []);
const toplamSatilikKdvDahil = computed(() => planlar.value.filter(p => p.tip === 'SATILIK').reduce((s, p) => s + planKdvDahil(p), 0));
const toplamKiralikAylik = computed(() => planlar.value.filter(p => p.tip === 'KIRALIK').reduce((s, p) => s + planKdvDahil(p), 0));

const emptyPlan = () => ({
  tip: 'TAHSIS', adet: 0, cihaz_bilgisi: '',
  cihazlar: [],
  pesin_fiyat: '', vade_farki_orani: '0.00', taksit_sayisi: 1,
  aylik_kira_bedeli: '', tahsis_bedeli: '', donanim_degeri: '',
  cihaz_kdv_orani: props.form.cihaz_kdv_orani ?? 0, tevkifat_orani: '',
  oteleme_ay: 0,
  baslangic_tarihi: props.form.baslangic_tarihi || '',
});

function addPlan() {
  if (!props.form.cihaz_planlari) props.form.cihaz_planlari = [];
  props.form.cihaz_planlari.push(emptyPlan());
}
function removePlan(idx) { props.form.cihaz_planlari.splice(idx, 1); }

// Sözleşme başlangıcı değişince tüm cihaz planların fatura tarihi de aynı tarihe senkronlanır.
watch(() => props.form.baslangic_tarihi, (val) => {
  if (!val) return;
  props.form.cihaz_baslangic_tarihi = val;
  (props.form.cihaz_planlari || []).forEach(p => { p.baslangic_tarihi = val; });
}, { immediate: true });

function fmtTL(v) {
  return Number(v || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '\u202f\u20ba';
}
</script>
<template>
  <fieldset class="sf-wrapper" :disabled="isV2 && !!form.eczaci_onay_tarihi">
    <div v-if="isV2" class="sf-section">
      <div class="sf-section-header"><i class="fa-solid fa-building"></i> Ek-1 Bilgileri</div>
      <div class="eisa-form-grid sf-section-body">
        <p v-if="defaultsError" class="eisa-form-note eisa-form-row-full" role="alert">{{ defaultsError }}</p>
        <template v-if="showPharmacyFields">
          <label class="eisa-form-row"><span class="eisa-field-label">Eczane unvanı</span><input v-model="form.eczane_unvani" class="eisa-field" /></label>
          <label class="eisa-form-row"><span class="eisa-field-label">Eczacı adı soyadı</span><input v-model="form.eczaci_adi" class="eisa-field" /></label>
          <label class="eisa-form-row eisa-form-row-full"><span class="eisa-field-label">Eczane tam adresi</span><textarea v-model="form.eczane_adresi" class="eisa-field" rows="2"></textarea></label>
          <label class="eisa-form-row"><span class="eisa-field-label">Eczacının cep telefonu</span><input v-model="form.eczaci_sms_telefon" type="tel" class="eisa-field" placeholder="05xx xxx xx xx" /></label>
        </template>
        <label class="eisa-form-row"><span class="eisa-field-label">Depozito (TL, yoksa 0)</span><input v-model="form.depozito" type="number" min="0" step="0.01" class="eisa-field" /></label>
        <label class="eisa-form-row"><span class="eisa-field-label">Ödeme IBAN’ı</span><input v-model="form.odeme_iban" class="eisa-field" placeholder="TR…" /></label>
        <label class="eisa-form-row"><span class="eisa-field-label">Banka adı</span><input v-model="form.odeme_banka" class="eisa-field" /></label>
        <p class="eisa-form-note eisa-form-row-full">Teslim bilgilerini kayıt sonrasında Sözleşmeler → Teslim formu oluştur adımında girin.</p>
      </div>
    </div>
    <!-- ━━ BÖLÜM 1: SÖZLEŞME ━━ -->
    <div class="sf-section">
      <div class="sf-section-header"><i class="fa-solid fa-file-contract"></i> Sözleşme Bilgileri</div>
      <div class="eisa-form-grid sf-section-body">
        <label class="eisa-form-row"><span class="eisa-field-label">Tür</span>
          <select v-model="form.tur" class="eisa-field"><option value="STANDART">Standart</option><option value="DEMO">Demo</option></select>
        </label>
        <label v-if="isDemo" class="eisa-form-row"><span class="eisa-field-label">Demo Süresi (gün, ≤30)</span>
          <input type="number" min="1" max="30" v-model.number="form.demo_gun" class="eisa-field" />
        </label>
        <label v-else class="eisa-form-row"><span class="eisa-field-label">Süre</span>
          <select v-model.number="form.sozlesme_tipi_ay" class="eisa-field">
            <option v-if="!isV2" :value="12">12 Ay</option><option :value="24">24 Ay</option><option v-if="!isV2" :value="36">36 Ay</option>
          </select>
        </label>
        <label class="eisa-form-row"><span class="eisa-field-label">{{ isV2 ? 'Aktivasyon Tarihi' : 'Başlangıç Tarihi' }}</span>
          <input type="date" name="baslangic_tarihi" v-model="form.baslangic_tarihi" class="eisa-field" />
        </label>
        <label v-if="!isDemo" class="eisa-form-row"><span class="eisa-field-label">Kullanım Bedeli Öteleme (ay)</span>
          <input type="number" min="0" :max="isV2 ? 6 : 36" v-model.number="form.oteleme_ay" class="eisa-field" />
        </label>
        <label class="eisa-form-row eisa-form-row-full"><span class="eisa-field-label">Notlar</span>
          <textarea v-model="form.notlar" rows="2" class="eisa-field"></textarea>
        </label>
        <p v-if="!isDemo" class="eisa-reset-info eisa-form-row-full">
          <i class="fa-solid fa-circle-info"></i> Toplam süre: <strong>{{ toplamAy }} ay</strong> (öteleme dahil).
        </p>
      </div>
    </div>
    <!-- ━━ BÖLÜM 2: ABONELK & ÖDEME ━━ -->
    <div v-if="!isDemo" class="sf-section">
      <div class="sf-section-header"><i class="fa-solid fa-receipt"></i> Abonelik &amp; Ödeme</div>
      <div class="eisa-form-grid sf-section-body">
        <label class="eisa-form-row"><span class="eisa-field-label">Aylık Kullanım Bedeli</span>
          <div class="eisa-input-group"><input type="number" step="0.01" min="0" v-model="form.aylik_kullanim_bedeli" class="eisa-field" /><span class="eisa-input-suffix">₺</span></div>
        </label>
        <label class="eisa-form-row"><span class="eisa-field-label">KDV Oranı</span>
          <select v-model.number="form.kdv_orani" class="eisa-field">
            <option v-for="k in KDV_SECENEKLER" :key="k.value" :value="k.value">{{ k.label }}</option>
          </select>
        </label>
        <label v-if="form.kdv_orani > 0" class="eisa-form-row"><span class="eisa-field-label">Tevkifat Oranı</span>
          <select v-model="form.tevkifat_orani" class="eisa-field">
            <option v-for="t in TEVKIFAT_SECENEKLER" :key="t.value" :value="t.value">{{ t.label }}</option>
          </select>
        </label>
        <p class="eisa-reset-info eisa-form-row"><i class="fa-solid fa-scale-balanced"></i>
          Erken fesih cezası sözleşmedeki kalan ücretli süre ve 2–12 aylık sınırla hesaplanır.</p>
        <div class="sf-tutar-grid eisa-form-row-full">
          <div class="sf-tutar-kalem"><span>Matrah</span><strong>{{ fmtTL(form.aylik_kullanim_bedeli) }}</strong></div>
          <template v-if="hasAbKdv">
            <div class="sf-tutar-sep">+</div>
            <div class="sf-tutar-kalem"><span>KDV (%{{ form.kdv_orani }})</span><strong>{{ fmtTL(abKdv) }}</strong></div>
            <div class="sf-tutar-sep">=</div>
            <div class="sf-tutar-kalem sf-tutar-accent"><span>KDV Dahil</span><strong>{{ fmtTL(abKdvDahil) }}</strong></div>
          </template>
          <template v-if="form.tevkifat_orani">
            <div class="sf-tutar-sep">−</div>
            <div class="sf-tutar-kalem"><span>Tevkifat ({{ form.tevkifat_orani }})</span><strong>{{ fmtTL(abTevkifat) }}</strong></div>
            <div class="sf-tutar-sep">=</div>
            <div class="sf-tutar-kalem sf-tutar-accent"><span>Net Ödeme</span><strong>{{ fmtTL(abNet) }}</strong></div>
          </template>
        </div>
      </div>
    </div>
    <!-- ━━ BÖLÜM 3: CİHAZLAR ━━ -->
    <div class="sf-section">
      <div class="sf-section-header">
        <i class="fa-solid fa-display"></i> Cihazlar
        <span class="sf-section-badge">{{ (form.cihaz_planlari || []).length }} plan</span>
      </div>
      <div class="sf-section-body">
        <p class="eisa-reset-info" style="margin:0 0 .6rem;">
          <i class="fa-solid fa-circle-info"></i>
          Abonelik ve cihaz ötelemesi ayrı uygulanır. Tahsis, ödeme sıklığı belirlenmedikçe cihaz faturası üretmez.
        </p>
        <div v-for="(p, i) in form.cihaz_planlari" :key="i" class="sf-plan-card">
          <div class="sf-plan-card-header">
            <span>
              <i class="fa-solid fa-display"></i> Cihaz {{ i + 1 }}
              <span class="eisa-pill" :class="p.tip === 'TAHSIS' ? 'eisa-pill-warning' : 'eisa-pill-info'" style="margin-left:.4rem;font-size:.72rem;">{{ p.tip === 'TAHSIS' ? 'Tahsis' : p.tip === 'KIRALIK' ? 'Kiralık (eski)' : 'Satılık' }}</span>
            </span>
            <button type="button" class="sf-plan-remove" @click="removePlan(i)"><i class="fa-solid fa-xmark"></i></button>
          </div>
          <div class="eisa-form-grid" style="margin:0;">
            <label class="eisa-form-row"><span class="eisa-field-label">Tip</span>
              <select v-model="p.tip" class="eisa-field"><option value="TAHSIS">Tahsis</option><option value="SATILIK">Satılık</option><option v-if="p.tip === 'KIRALIK'" value="KIRALIK">Kiralık (eski kayıt)</option></select>
            </label>
            <div class="eisa-form-row eisa-form-row-full"><span class="eisa-field-label">Fiziksel cihazlar / seri numaraları</span>
              <EisaMultiLookup :model-value="p.cihazlar || []" :options="deviceOptions(p)" :max-visible="physicalDevices.length" :loading="inventoryLoading" placeholder="Kayıtlı seri numarasını seçin…" @update:model-value="selectDevices(p, $event)" />
              <div v-if="p.cihazlar?.length" class="sf-inventory">
                <strong>{{ p.cihazlar.length }} cihaz</strong>
                <span>{{ inventoryLabel(p) || 'Envanter bilgisi bekleniyor' }}</span>
              </div>
              <span v-else-if="p.id" class="eisa-form-note" role="alert">Bu plana seri numarası bağlı değil. Kaydetmeden önce kayıtlı cihaz seçin.</span>
              <span v-else class="eisa-form-note">Her plan için en az bir seri numarası seçin. Yeni cihazları önce Cihaz Tanımları ekranında kaydedin.</span>
              <span v-if="inventoryError" class="eisa-form-note" role="alert">{{ inventoryError }}</span>
            </div>
            <template v-if="p.tip === 'SATILIK'">
              <label v-if="!isV2" class="eisa-form-row"><span class="eisa-field-label">Birim Peşin Fiyat</span>
                <div class="eisa-input-group sf-pesin-group"><input type="number" step="0.01" min="0" v-model="p.pesin_fiyat" class="eisa-field" /><span class="eisa-input-suffix">₺</span></div>
              </label>
              <label v-if="!isV2" class="eisa-form-row"><span class="eisa-field-label">Vade Farkı</span>
                <div class="eisa-input-group"><input type="number" step="0.01" min="0" v-model="p.vade_farki_orani" class="eisa-field" :disabled="Number(p.taksit_sayisi) <= 1" /><span class="eisa-input-suffix">%</span></div>
              </label>
              <label class="eisa-form-row"><span class="eisa-field-label">Ödeme şekli</span>
                <select v-if="isV2" v-model.number="p.taksit_sayisi" class="eisa-field"><option :value="1">Peşin satış</option><option :value="2">2 ay vadeli satış</option><option :value="4">4 ay vadeli satış</option></select>
                <input v-else type="number" min="0" max="12" v-model.number="p.taksit_sayisi" class="eisa-field" />
              </label>
              <p v-if="isV2" class="eisa-form-note">Birim bedel tarihli fiyat tanımından alınır: {{ fmtTL(devicePrices(inventoryLabel(p), matrix)?.[Number(p.taksit_sayisi) || 1]) }}</p>
              <label v-if="isV2" class="eisa-form-row"><span class="eisa-field-label">İlk taksit tarihi</span><input v-model="p.ilk_taksit_tarihi" type="date" :min="form.baslangic_tarihi" class="eisa-field" /></label>
              <label v-if="isV2 && Number(p.taksit_sayisi) > 1" class="eisa-form-row"><span class="eisa-field-label">Sonraki taksitler ayın kaçıncı günü?</span><input v-model.number="p.taksit_gunu" type="number" min="1" max="31" class="eisa-field" /></label>
            </template>
            <template v-else-if="p.tip === 'TAHSIS'">
              <label class="eisa-form-row"><span class="eisa-field-label">Tahsis Bedeli</span>
                <div class="eisa-input-group"><input type="number" step="0.01" min="0" v-model="p.tahsis_bedeli" class="eisa-field" /><span class="eisa-input-suffix">₺</span></div>
              </label>
              <div class="eisa-form-row" v-if="p.cihazlar?.length">
                <span class="eisa-field-label">Envanterdeki donanım değeri</span>
                <span v-for="device in selectedDevices(p)" :key="device.id">
                  {{ device.seri_no }} · {{ device.donanim_degeri == null ? 'Tanımlanmamış' : fmtTL(device.donanim_degeri) }}
                </span>
              </div>
            </template>
            <label class="eisa-form-row"><span class="eisa-field-label">Cihaz Öteleme (ay)</span>
              <input type="number" min="0" max="36" v-model.number="p.oteleme_ay" class="eisa-field" />
            </label>
            <label v-if="p.tip === 'SATILIK'" class="eisa-form-row"><span class="eisa-field-label">KDV Oranı</span>
              <select v-model.number="p.cihaz_kdv_orani" class="eisa-field">
                <option v-for="k in KDV_SECENEKLER" :key="k.value" :value="k.value">{{ k.label }}</option>
              </select>
            </label>
            <label v-if="p.cihaz_kdv_orani > 0" class="eisa-form-row"><span class="eisa-field-label">Tevkifat Oranı</span>
              <select v-model="p.tevkifat_orani" class="eisa-field">
                <option v-for="t in TEVKIFAT_SECENEKLER" :key="t.value" :value="t.value">{{ t.label }}</option>
              </select>
            </label>
          </div>
          <div v-if="p.tip === 'SATILIK'" class="sf-tutar-grid" style="margin-top:.5rem;">
            <div class="sf-tutar-kalem">
              <span>{{ p.tip === 'KIRALIK' ? 'Aylık' : 'Toplam' }}</span>
              <strong>{{ fmtTL(planToplam(p)) }}</strong>
            </div>
            <template v-if="Number(p.cihaz_kdv_orani) > 0">
              <div class="sf-tutar-sep">+</div>
              <div class="sf-tutar-kalem"><span>KDV (%{{ p.cihaz_kdv_orani }})</span><strong>{{ fmtTL(planKdvTutari(p)) }}</strong></div>
              <div class="sf-tutar-sep">=</div>
              <div class="sf-tutar-kalem sf-tutar-accent"><span>{{ p.tip === 'KIRALIK' ? 'KDV Dahil' : 'KDV Dahil' }}</span><strong>{{ fmtTL(planKdvDahil(p)) }}</strong></div>
            </template>
            <template v-if="p.tevkifat_orani">
              <div class="sf-tutar-sep">−</div>
              <div class="sf-tutar-kalem"><span>Tevkifat ({{ p.tevkifat_orani }})</span><strong>{{ fmtTL(planTevkifat(p)) }}</strong></div>
              <div class="sf-tutar-sep">=</div>
              <div class="sf-tutar-kalem sf-tutar-accent"><span>Net</span><strong>{{ fmtTL(planNet(p)) }}</strong></div>
            </template>
            <template v-if="p.tip === 'SATILIK' && Number(p.taksit_sayisi) > 1">
              <div class="sf-tutar-sep">÷{{ p.taksit_sayisi }}</div>
              <div class="sf-tutar-kalem sf-tutar-accent"><span>Aylık Taksit</span><strong>{{ fmtTL(planTaksit(p)) }}</strong></div>
            </template>
          </div>
          <p class="eisa-reset-info" style="margin:.4rem 0 0;font-size:.72rem;">
            <i class="fa-solid fa-circle-info"></i>
            {{ Number(p.oteleme_ay) > 0
              ? `İlk cihaz faturası sözleşme başlangıcından ${p.oteleme_ay} ay sonra kesilir.`
              : 'İlk cihaz faturası sözleşme tarihiyle aynı dönemde kesilir.' }}
          </p>
        </div>
        <button type="button" class="sf-add-plan" @click="addPlan">
          <i class="fa-solid fa-plus-circle"></i> Cihaz Ekle
        </button>
      </div>
    </div>
    <!-- ━━ TOPLAM ÖZET ━━ -->
    <div v-if="!isDemo && (planlar.length > 0 || Number(form.aylik_kullanim_bedeli) > 0)" class="sf-section">
      <div class="sf-section-header"><i class="fa-solid fa-calculator"></i> Toplam Özet</div>
      <div class="eisa-form-grid sf-section-body">
        <div class="sf-tutar-kalem">
          <span>Aylık Abonelik (KDV dahil)</span>
          <strong style="font-size:1rem;">{{ fmtTL(hasAbKdv ? abKdvDahil : form.aylik_kullanim_bedeli) }}</strong>
        </div>
        <div v-if="toplamKiralikAylik > 0" class="sf-tutar-kalem">
          <span>Kiralık Cihaz Toplam / Ay</span>
          <strong style="font-size:1rem;">{{ fmtTL(toplamKiralikAylik) }}</strong>
        </div>
        <div v-if="toplamSatilikKdvDahil > 0" class="sf-tutar-kalem">
          <span>Satın Alınan Cihaz Toplam</span>
          <strong style="font-size:1rem;">{{ fmtTL(toplamSatilikKdvDahil) }}</strong>
        </div>
      </div>
    </div>
  </fieldset>
  <section v-if="!isDemo" class="sf-section sf-billing">
    <div class="sf-section-header"><i class="fa-solid fa-calendar-days"></i> Kullanım faturası</div>
    <div class="sf-section-body">
      <div class="sf-billing-dates">
        <label class="eisa-form-row">
          <span class="eisa-field-label">İlk fatura kesim tarihi</span>
          <input :value="firstIssue" name="ilk_fatura_kesim_tarihi" type="date" class="eisa-field" readonly />
        </label>
        <label class="eisa-form-row">
          <span class="eisa-field-label">İlk faturanın son ödeme tarihi</span>
          <input v-model="form.ilk_fatura_odeme_tarihi" name="ilk_fatura_odeme_tarihi" type="date" class="eisa-field"
            @blur="!form.ilk_fatura_odeme_tarihi && resetPaymentDate()" />
        </label>
      </div>
      <template v-if="customDue">
        <button v-if="automaticDue" type="button" class="eisa-btn eisa-btn-ghost eisa-btn--sm sf-default-date" @click="resetPaymentDate">
          <i class="fa-solid fa-rotate-left" aria-hidden="true"></i>
          Varsayılana dön ({{ trDate(automaticDue) }})
        </button>
        <p class="eisa-form-note">Kesim, seçilen son ödeme tarihinden 10 gün öncedir. Gün farkı peşin aylık bedelle birlikte hesaplanır. Sonraki aylarda aynı ödeme günü kullanılır.</p>
        <p v-if="!form.oteleme_ay && firstIssue.slice(0, 7) === form.baslangic_tarihi?.slice(0, 7)" class="eisa-form-note">
          <strong>İlk kesim aktivasyon ayında. Bu ayın kullanımı aktivasyon gününden itibaren ücretlendirilir.</strong>
        </p>
      </template>
      <p v-else class="eisa-form-note">Varsayılan kesim ayın 15’i, son ödeme ayın 25’idir. Öteleme yoksa aktivasyon ayı ücretsizdir. Ötelemede bu ay ilk ay sayılır. Son ödeme tarihini değiştirebilirsiniz.</p>
      <p v-if="form.id" class="eisa-form-note">Kesilmiş faturalar ve onaylı belgeler korunur.</p>
      <div aria-live="polite">
        <p v-if="quoting" class="eisa-form-note">Hesaplanıyor…</p>
        <p v-else-if="quoteError" class="eisa-error-banner">{{ quoteError }}</p>
        <template v-else-if="quote">
          <p v-if="quote.planlanan_kesim && quote.planlanan_kesim < quote.kesim_tarihi" class="eisa-form-note">
            Planlanan kesim {{ trDate(quote.planlanan_kesim) }}. Geçmiş dönemler bugün kesilir ve ödeme için 10 gün verilir.
          </p>
          <p v-if="quote.fatura_sayisi > 1" class="eisa-form-note">
            Bugün {{ quote.fatura_sayisi }} kullanım faturası kesilecek. Toplam {{ fmtTL(quote.toplam_tutar) }}. İlk faturanın ayrıntıları aşağıda.
          </p>
          <div class="sf-tutar-grid">
            <div class="sf-tutar-kalem"><span>Kesim</span><strong>{{ trDate(quote.kesim_tarihi) }}</strong></div>
            <div class="sf-tutar-kalem"><span>Son ödeme</span><strong>{{ trDate(quote.vade_tarihi) }}</strong></div>
            <div class="sf-tutar-kalem"><span>Matrah</span><strong>{{ fmtTL(quote.matrah) }}</strong></div>
            <div class="sf-tutar-kalem sf-tutar-accent"><span>Ödenecek tutar</span><strong>{{ fmtTL(quote.tutar) }}</strong></div>
          </div>
          <p class="eisa-form-note">{{ quote.aciklama }}</p>
        </template>
        <p v-else-if="billingInput" class="eisa-form-note">Faturalanacak kullanım dönemi kalmadı.</p>
      </div>
    </div>
  </section>
</template>
<style scoped>
.sf-inventory { display:flex; flex-wrap:wrap; gap:.6rem; padding:.55rem .75rem; color:#075f59; background:#ecf8f6; border-radius:8px; font-size:.84rem; }
.sf-billing { margin-top:.75rem; }
.sf-billing-dates { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,15rem),1fr)); gap:.75rem; }
.sf-billing-dates input[readonly] { background:#f4f7fa; color:#526071; }
.sf-default-date { justify-self:end; max-width:100%; white-space:normal; }
.sf-billing .sf-section-body { display:grid; gap:.6rem; }
.sf-billing p { margin:0; }
.sf-wrapper { display:flex; flex-direction:column; gap:.75rem; border:0; padding:0; margin:0; min-width:0; }
.sf-section { border:1px solid var(--border); border-radius:12px; overflow:hidden; }
.sf-section-header {
  display:flex; align-items:center; gap:.5rem;
  padding:.6rem 1rem; background:#F8FAFC;
  border-bottom:1px solid var(--border);
  font-size:.78rem; font-weight:700; text-transform:uppercase;
  letter-spacing:.05em; color:#4B5563;
}
.sf-section-header i { color:var(--primary); font-size:.85rem; }
.sf-section-badge { margin-left:auto; background:#E0E7FF; color:#3730A3; padding:.1rem .5rem; border-radius:99px; font-size:.72rem; font-weight:600; }
.sf-section-body { padding:.875rem 1rem; }

/* Tutar özet satırı */
.sf-tutar-grid { display:flex; align-items:center; flex-wrap:wrap; gap:.35rem .5rem; padding:.6rem .75rem; background:#F0F9FF; border-radius:8px; }
.sf-tutar-kalem { display:flex; flex-direction:column; align-items:flex-start; }
.sf-tutar-kalem span { font-size:.68rem; color:#6B7280; }
.sf-tutar-kalem strong { font-size:.82rem; color:#1F2937; }
.sf-tutar-sep { color:#9CA3AF; font-size:.95rem; font-weight:600; align-self:flex-end; padding-bottom:.1rem; }
.sf-tutar-accent strong { color:var(--primary); font-weight:700; }

/* Cihaz plan kartı */
.sf-plan-list { display:flex; flex-direction:column; gap:.625rem; }
.sf-plan-card { border:1px solid var(--border); border-radius:10px; padding:.75rem; background:#fff; }
.sf-plan-card-header { display:flex; justify-content:space-between; align-items:center; margin-bottom:.6rem; font-size:.8rem; font-weight:700; color:#374151; }
.sf-plan-card-header i { color:var(--primary); margin-right:.3rem; }
.sf-plan-remove { border:none; background:none; cursor:pointer; color:#EF4444; font-size:.9rem; padding:.15rem .4rem; border-radius:4px; }
.sf-plan-remove:hover { background:#FEF2F2; }
.sf-add-plan {
  display:flex; align-items:center; gap:.4rem; justify-content:center;
  border:2px dashed var(--border); border-radius:10px; padding:.625rem;
  background:none; cursor:pointer; color:var(--primary); font-size:.82rem; font-weight:600;
  width:100%; transition:background .15s;
}
.sf-add-plan:hover { background:#EFF6FF; }

.sf-wrapper :deep(.sf-pesin-group) {
  border: 1px solid var(--border-default);
}
</style>
