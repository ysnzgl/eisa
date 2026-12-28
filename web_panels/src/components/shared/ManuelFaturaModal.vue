<script setup>
import { computed, reactive, ref, watch } from 'vue';
import { createManuelFatura } from '../../services/abonelik';
import EisaLookup from './EisaLookup.vue';

const props = defineProps({
  contracts: { type: Array, required: true },
  contractId: Number,
  source: Object,
});
const emit = defineEmits(['close', 'saved']);
const saving = ref(false);
const error = ref('');
const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' });
const [year, monthNumber, day] = today.split('-').map(Number);
const defaultIssueMonth = new Date(Date.UTC(year, monthNumber - 1 + (day > 15 ? 1 : 0), 15)).toISOString().slice(0, 7);
const money = value => value.toLocaleString('tr-TR', { style: 'currency', currency: 'TRY' });
const selected = ref(props.contractId ?? (props.contracts.length === 1 ? props.contracts[0].id : null));
const options = computed(() => props.contracts.map(s => ({
  id: s.id, label: `${s.eczane_ad} · #${s.id}`, sub: `${s.baslangic_tarihi} – ${s.bitis_tarihi}`,
})));
const contract = computed(() => props.contracts.find(s => s.id === selected.value));
const plans = computed(() => (contract.value?.cihaz_planlari || []).filter(p =>
  ['SATILIK', 'KIRALIK'].includes(p.tip) && p.durum !== 'IPTAL'));
const planId = ref(null);
const plan = computed(() => plans.value.find(p => p.id === planId.value));
const source = computed(() => props.source?.sozlesme === selected.value ? props.source : null);
const kind = ref('abonelik');
const month = ref('');
const issueMonth = ref(defaultIssueMonth);
const issued = computed(() => issueMonth.value ? `${issueMonth.value}-15` : '');
const due = computed(() => issueMonth.value ? `${issueMonth.value}-25` : '');
const note = ref('');
const lines = reactive([
  { key: 'abonelik', label: 'Abonelik' },
  { key: 'cihaz', label: 'Cihaz' },
]);
const visibleLines = computed(() => lines.filter(l => kind.value === 'birlesik' || l.key === kind.value));
const hasDevice = computed(() => kind.value !== 'abonelik');
const oldDevice = computed(() => source.value?.kalemler?.find(k => ['CIHAZ_TAKSIT', 'CIHAZ_KIRA'].includes(k.tip)));

function fillDevice() {
  const p = plan.value;
  const old = oldDevice.value;
  const original = old && (old.cihaz_plani ?? null) === planId.value ? old : null;
  Object.assign(lines[1], {
    matrah: original?.matrah ?? (p?.tip === 'KIRALIK' ? p.toplam_tutar : p?.taksit_tutari) ?? '',
    kdv_orani: original?.kdv_orani ?? p?.cihaz_kdv_orani ?? 0,
    tevkifat_orani: original?.tevkifat_orani ?? p?.tevkifat_orani ?? '',
  });
}

watch(selected, () => {
  const s = contract.value;
  const f = source.value;
  const old = f?.kalemler?.find(k => k.tip === 'ABONELIK');
  kind.value = f?.tip === 'BIRLESIK' ? 'birlesik' : f?.tip?.startsWith('CIHAZ_') ? 'cihaz' : 'abonelik';
  planId.value = oldDevice.value?.cihaz_plani ?? f?.cihaz_plani ?? plans.value[0]?.id ?? null;
  const start = (s?.kullanim_bedeli_baslangic || s?.baslangic_tarihi || today).slice(0, 7);
  month.value = f?.donem || (today.slice(0, 7) < start ? start : today.slice(0, 7));
  issueMonth.value = f?.kesim_tarihi?.slice(0, 7) || defaultIssueMonth;
  note.value = f?.manuel ? f.aciklama : '';
  error.value = '';
  Object.assign(lines[0], {
    matrah: old?.matrah ?? s?.aylik_kullanim_bedeli ?? '',
    kdv_orani: old?.kdv_orani ?? s?.kdv_orani ?? 0,
    tevkifat_orani: old?.tevkifat_orani ?? s?.tevkifat_orani ?? '',
  });
  fillDevice();
}, { immediate: true });

// Sunucudaki Decimal hesabı gibi yarım kuruşta çift sayıya yuvarla.
function roundRatio(n, d) {
  const whole = Math.floor(n / d);
  return (n % d) * 2 === d ? whole + whole % 2 : Math.round(n / d);
}
const totals = computed(() => {
  let base = 0, tax = 0, withheld = 0;
  for (const line of visibleLines.value) {
    const cents = Math.round(Number(line.matrah || 0) * 100);
    const vat = roundRatio(cents * line.kdv_orani, 100);
    const [n, d] = (line.tevkifat_orani || '0/1').split('/').map(Number);
    base += cents;
    tax += vat;
    withheld += roundRatio(vat * n, d);
  }
  return { base: base / 100, tax: tax / 100, withheld: withheld / 100, total: (base + tax - withheld) / 100 };
});

async function save() {
  if (saving.value || !contract.value) return;
  error.value = '';
  if (!month.value || !issued.value || !due.value || due.value < issued.value) {
    error.value = 'Dönemi ve tarihleri kontrol edin. Son ödeme tarihi kesimden önce olamaz.';
    return;
  }
  const body = { sozlesme: selected.value, donem: month.value, kesim_tarihi: issued.value,
    vade_tarihi: due.value, aciklama: note.value.trim() };
  if (kind.value !== 'cihaz' && source.value?.donem === month.value &&
      (source.value.tip === 'KULLANIM_BEDELI' || source.value.kalemler?.some(k => k.tip === 'ABONELIK'))) {
    body.kaynak_fatura = source.value.id;
  }
  if (hasDevice.value && planId.value) body.cihaz_plani = planId.value;
  for (const { key, label, matrah, kdv_orani, tevkifat_orani } of visibleLines.value) {
    if (!(Number(matrah) > 0)) {
      error.value = `${label} bedeli sıfırdan büyük olmalı.`;
      return;
    }
    body[key] = { matrah: Number(matrah).toFixed(2), kdv_orani, tevkifat_orani };
  }
  saving.value = true;
  try {
    const { data } = await createManuelFatura(body);
    emit('saved', data);
  } catch (e) {
    const data = e?.response?.data;
    error.value = data?.detail || data?.non_field_errors?.[0] || data?.donem?.[0] ||
      data?.abonelik?.matrah?.[0] || data?.cihaz?.matrah?.[0] || 'Manuel fatura oluşturulamadı.';
  } finally { saving.value = false; }
}
</script>

<template>
  <Teleport to="body">
    <div class="eisa-modal-backdrop" @keydown.esc="!saving && emit('close')">
      <form class="eisa-modal eisa-modal--medium" role="dialog" aria-modal="true"
            aria-labelledby="manual-invoice-title" @submit.prevent="save">
        <div class="eisa-modal-header">
          <h3 id="manual-invoice-title" class="eisa-modal-title">Manuel Fatura Ekle</h3>
          <button type="button" class="eisa-modal-close" aria-label="Kapat" :disabled="saving" @click="emit('close')">×</button>
        </div>
        <div class="eisa-modal-body">
          <p v-if="!contracts.length">Fatura eklenebilecek aktif bir standart sözleşme bulunamadı.</p>
          <fieldset v-else :disabled="saving" class="manual-fields">
            <div class="manual-head">
              <div>
                <span class="eisa-field-label">Sözleşme</span>
                <EisaLookup v-model="selected" :options="options" placeholder="Eczane veya sözleşme no ara…" />
              </div>
              <label><span class="eisa-field-label">Fatura tipi</span>
                <select v-model="kind" class="eisa-field" name="tip">
                  <option value="abonelik">Abonelik</option>
                  <option value="cihaz">Cihaz</option>
                  <option value="birlesik">Birleşik (abonelik + cihaz)</option>
                </select>
              </label>
            </div>
            <p v-if="source" class="manual-info">#{{ source.id }} numaralı faturanın bilgileriyle başlıyorsunuz. Kaydettiğinizde yeni bir fatura numarası verilir.</p>
            <div class="manual-grid">
              <label><span class="eisa-field-label">Dönem</span>
                <input v-model="month" name="donem" type="month" class="eisa-field" placeholder="YYYY-AA" required />
              </label>
              <label><span class="eisa-field-label">Kesim ayı (ayın 15’i)</span>
                <input v-model="issueMonth" name="kesim_ayi" type="month" class="eisa-field" required />
              </label>
              <label><span class="eisa-field-label">Son ödeme tarihi</span>
                <input :value="due" name="vade_tarihi" type="date" class="eisa-field" readonly />
              </label>
            </div>
            <label v-if="hasDevice && plans.length"><span class="eisa-field-label">Cihaz planı</span>
              <select v-model="planId" name="cihaz_plani" class="eisa-field" required @change="fillDevice">
                <option v-for="p in plans" :key="p.id" :value="p.id">
                  #{{ p.id }} · {{ p.cihaz_bilgisi || p.adet + ' cihaz' }} · {{ p.tip === 'KIRALIK' ? 'Kira' : p.taksit_sayisi + ' taksit' }} · Başlangıç {{ p.ilk_taksit_tarihi || p.baslangic_tarihi }}
                </option>
              </select>
            </label>
            <div v-for="line in visibleLines" :key="line.key" class="manual-grid">
              <label><span class="eisa-field-label">{{ line.label }} (KDV hariç, TL)</span>
                <input type="number" class="eisa-field" :name="line.key" min="0.01" max="9999999999.99" step="0.01" v-model="line.matrah" required />
              </label>
              <label><span class="eisa-field-label">KDV</span>
                <select class="eisa-field" :name="line.key + '_kdv'" v-model="line.kdv_orani">
                  <option v-for="rate in [0, 1, 10, 20]" :key="rate" :value="rate">%{{ rate }}</option>
                </select>
              </label>
              <label><span class="eisa-field-label">Tevkifat</span>
                <select class="eisa-field" :name="line.key + '_tevkifat'" v-model="line.tevkifat_orani">
                  <option value="">Yok</option>
                  <option v-for="rate in [2, 3, 4, 5, 7, 9]" :key="rate" :value="rate + '/10'">{{ rate }}/10</option>
                </select>
              </label>
            </div>
            <label><span class="eisa-field-label">Açıklama (isteğe bağlı)</span>
              <input v-model="note" name="aciklama" maxlength="255" class="eisa-field" placeholder="Faturada görünecek açıklama" />
            </label>
            <dl class="manual-summary" aria-live="polite">
              <div><dt>Matrah</dt><dd>{{ money(totals.base) }}</dd></div>
              <div><dt>KDV</dt><dd>{{ money(totals.tax) }}</dd></div>
              <div><dt>Tevkifat</dt><dd>{{ money(totals.withheld) }}</dd></div>
              <div><dt>Ödenecek tutar</dt><dd>{{ money(totals.total) }}</dd></div>
            </dl>
            <p v-if="due && due < today" class="manual-info">Son ödeme tarihi geçmiş. Fatura gecikmiş borç olarak kaydedilecek.</p>
          </fieldset>
          <p v-if="error" role="alert">{{ error }}</p>
        </div>
        <div class="eisa-modal-footer">
          <button type="button" class="eisa-btn eisa-btn-ghost" :disabled="saving" @click="emit('close')">Vazgeç</button>
          <button type="submit" class="eisa-btn eisa-btn-cta" :disabled="saving || !contract">
            {{ saving ? 'Kaydediliyor…' : 'Faturayı Oluştur' }}
          </button>
        </div>
      </form>
    </div>
  </Teleport>
</template>

<style scoped>
.manual-fields, .manual-head, .manual-grid { display:grid; gap:1rem; min-width:0; border:0; padding:0; margin:0; }
.manual-head { grid-template-columns:minmax(0, 1.5fr) minmax(0, 1fr); }
.manual-grid { grid-template-columns:repeat(3, minmax(0, 1fr)); }
.manual-summary { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:1rem; border-radius:10px; padding:1rem; background:var(--surface-muted, #f8fafc); }
.manual-info, .manual-summary dt { font-size:.82rem; color:var(--text-secondary); }
.manual-summary dd { margin:0; font-weight:700; font-variant-numeric:tabular-nums; }
.manual-summary div:last-child dd { color:var(--eisa-red); font-size:1.1rem; }
[role="alert"] { color:var(--eisa-red); margin-top:.75rem; }
@media (max-width:640px) {
  .manual-head, .manual-grid { grid-template-columns:repeat(2, minmax(0, 1fr)); gap:.65rem; }
  .manual-head > *, .manual-grid > :first-child { grid-column:1 / -1; }
}
</style>
