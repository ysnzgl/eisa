<script setup>
/** Manuel fatura penceresi. Sözleşme, tip, dönem ve kalemler seçilir; tutar sunucudaki yuvarlamayla aynı hesaplanır. */
import { computed, reactive, ref, watch } from 'vue';
import { createManuelFatura } from '../../../services/abonelik';
import { tl } from '../../../composables/abonelikBicim';
import Pencere from '../../katman/Pencere.vue';
import Alan from '../../temel/Alan.vue';
import AramaliSecim from '../../temel/AramaliSecim.vue';
import Dugme from '../../temel/Dugme.vue';
import Metin from '../../temel/Metin.vue';
import BilgiListesi from '../../veri/BilgiListesi.vue';

const props = defineProps({ contracts: { type: Array, required: true }, contractId: { type: Number, default: null }, source: { type: Object, default: null } });
const emit = defineEmits(['close', 'saved']);
const saving = ref(false), error = ref('');
const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' });
const [year, monthNumber, day] = today.split('-').map(Number);
const defaultIssueMonth = new Date(Date.UTC(year, monthNumber - 1 + (day > 15 ? 1 : 0), 15)).toISOString().slice(0, 7);
const selected = ref(props.contractId ?? (props.contracts.length === 1 ? props.contracts[0].id : null));
const options = computed(() => props.contracts.map((s) => ({ deger: s.id, ad: `${s.eczane_ad} · #${s.id}`, alt: `${s.baslangic_tarihi} – ${s.bitis_tarihi}` })));
const contract = computed(() => props.contracts.find((s) => s.id === selected.value));
const plans = computed(() => (contract.value?.cihaz_planlari || []).filter((p) => ['SATILIK', 'KIRALIK'].includes(p.tip) && p.durum !== 'IPTAL'));
const planId = ref(null);
const plan = computed(() => plans.value.find((p) => p.id === planId.value));
const source = computed(() => (props.source?.sozlesme === selected.value ? props.source : null));
const kind = ref('abonelik'), month = ref(''), issueMonth = ref(defaultIssueMonth), note = ref('');
const issued = computed(() => (issueMonth.value ? `${issueMonth.value}-15` : ''));
const due = computed(() => (issueMonth.value ? `${issueMonth.value}-25` : ''));
const lines = reactive([{ key: 'abonelik', label: 'Abonelik' }, { key: 'cihaz', label: 'Cihaz' }]);
const visibleLines = computed(() => lines.filter((l) => kind.value === 'birlesik' || l.key === kind.value));
const hasDevice = computed(() => kind.value !== 'abonelik');
const oldDevice = computed(() => source.value?.kalemler?.find((k) => ['CIHAZ_TAKSIT', 'CIHAZ_KIRA'].includes(k.tip)));
const KDV = [0, 1, 10, 20].map((r) => ({ deger: String(r), ad: `%${r}` }));
const TEVKIFAT = [{ deger: '', ad: 'Yok' }, ...[2, 3, 4, 5, 7, 9].map((r) => ({ deger: `${r}/10`, ad: `${r}/10` }))];
const TIPLER = [{ deger: 'abonelik', ad: 'Abonelik' }, { deger: 'cihaz', ad: 'Cihaz' }, { deger: 'birlesik', ad: 'Birleşik (abonelik + cihaz)' }];
const planSecenekleri = computed(() => plans.value.map((p) => ({ deger: String(p.id), ad: `#${p.id} · ${p.cihaz_bilgisi || `${p.adet} cihaz`} · ${p.tip === 'KIRALIK' ? 'Kira' : `${p.taksit_sayisi} taksit`} · Başlangıç ${p.ilk_taksit_tarihi || p.baslangic_tarihi}` })));

function fillDevice() {
  const p = plan.value, old = oldDevice.value;
  const original = old && (old.cihaz_plani ?? null) === planId.value ? old : null;
  Object.assign(lines[1], {
    matrah: original?.matrah ?? (p?.tip === 'KIRALIK' ? p.toplam_tutar : p?.taksit_tutari) ?? '',
    kdv_orani: Number(original?.kdv_orani ?? p?.cihaz_kdv_orani ?? 0),
    tevkifat_orani: original?.tevkifat_orani ?? p?.tevkifat_orani ?? '',
  });
}
function planSec(v) { planId.value = v ? Number(v) : null; fillDevice(); }

watch(selected, () => {
  const s = contract.value, f = source.value, old = f?.kalemler?.find((k) => k.tip === 'ABONELIK');
  kind.value = f?.tip === 'BIRLESIK' ? 'birlesik' : f?.tip?.startsWith('CIHAZ_') ? 'cihaz' : 'abonelik';
  planId.value = oldDevice.value?.cihaz_plani ?? f?.cihaz_plani ?? plans.value[0]?.id ?? null;
  const start = (s?.kullanim_bedeli_baslangic || s?.baslangic_tarihi || today).slice(0, 7);
  month.value = f?.donem || (today.slice(0, 7) < start ? start : today.slice(0, 7));
  issueMonth.value = f?.kesim_tarihi?.slice(0, 7) || defaultIssueMonth;
  note.value = f?.manuel ? f.aciklama : '';
  error.value = '';
  Object.assign(lines[0], { matrah: old?.matrah ?? s?.aylik_kullanim_bedeli ?? '', kdv_orani: Number(old?.kdv_orani ?? s?.kdv_orani ?? 0), tevkifat_orani: old?.tevkifat_orani ?? s?.tevkifat_orani ?? '' });
  fillDevice();
}, { immediate: true });

// Sunucudaki Decimal hesabı gibi yarım kuruşta çift sayıya yuvarla.
function roundRatio(n, d) { const whole = Math.floor(n / d); return (n % d) * 2 === d ? whole + (whole % 2) : Math.round(n / d); }
const totals = computed(() => {
  let base = 0, tax = 0, withheld = 0;
  for (const line of visibleLines.value) {
    const cents = Math.round(Number(line.matrah || 0) * 100), vat = roundRatio(cents * line.kdv_orani, 100);
    const [n, d] = (line.tevkifat_orani || '0/1').split('/').map(Number);
    base += cents; tax += vat; withheld += roundRatio(vat * n, d);
  }
  return { base: base / 100, tax: tax / 100, withheld: withheld / 100, total: (base + tax - withheld) / 100 };
});

async function save() {
  if (saving.value || !contract.value) return;
  error.value = '';
  if (!month.value || !issued.value || !due.value || due.value < issued.value) { error.value = 'Dönemi ve tarihleri kontrol edin. Son ödeme tarihi kesimden önce olamaz.'; return; }
  const body = { sozlesme: selected.value, donem: month.value, kesim_tarihi: issued.value, vade_tarihi: due.value, aciklama: note.value.trim() };
  if (kind.value !== 'cihaz' && source.value?.donem === month.value && (source.value.tip === 'KULLANIM_BEDELI' || source.value.kalemler?.some((k) => k.tip === 'ABONELIK'))) body.kaynak_fatura = source.value.id;
  if (hasDevice.value && planId.value) body.cihaz_plani = planId.value;
  for (const { key, label, matrah, kdv_orani, tevkifat_orani } of visibleLines.value) {
    if (!(Number(matrah) > 0)) { error.value = `${label} bedeli sıfırdan büyük olmalı.`; return; }
    body[key] = { matrah: Number(matrah).toFixed(2), kdv_orani, tevkifat_orani };
  }
  saving.value = true;
  try {
    const { data } = await createManuelFatura(body);
    emit('saved', data);
  } catch (e) {
    const data = e?.response?.data;
    error.value = data?.detail || data?.non_field_errors?.[0] || data?.donem?.[0] || data?.abonelik?.matrah?.[0] || data?.cihaz?.matrah?.[0] || 'Manuel fatura oluşturulamadı.';
  } finally { saving.value = false; }
}
const ozet = computed(() => [{ ad: 'Matrah', deger: tl(totals.value.base) }, { ad: 'KDV', deger: tl(totals.value.tax) }, { ad: 'Tevkifat', deger: tl(totals.value.withheld) }, { ad: 'Ödenecek tutar', deger: tl(totals.value.total) }]);
</script>

<template>
  <Pencere acik baslik="Manuel Fatura Ekle" genis :kilitli="saving" @kapat="emit('close')">
    <Metin v-if="!contracts.length">Fatura eklenebilecek aktif bir standart sözleşme bulunamadı.</Metin>
    <div v-else class="govde">
      <div class="izgara">
        <AramaliSecim v-model="selected" etiket="Sözleşme" yer="Eczane veya sözleşme no ara…" :secenekler="options" :pasif="saving" :temizlenir="false" />
        <Alan v-model="kind" tur="secim" etiket="Fatura tipi" :secenekler="TIPLER" :pasif="saving" />
      </div>
      <Metin v-if="source" ton="dikkat" kucuk>#{{ source.id }} numaralı faturanın bilgileriyle başlıyorsunuz. Kaydettiğinizde yeni bir fatura numarası verilir.</Metin>
      <div class="izgara">
        <Alan v-model="month" tur="ay" etiket="Dönem" :pasif="saving" />
        <Alan v-model="issueMonth" tur="ay" etiket="Kesim ayı (ayın 15’i)" :pasif="saving" />
        <Alan :model-value="due" tur="tarih" etiket="Son ödeme tarihi" pasif />
      </div>
      <Alan v-if="hasDevice && plans.length" :model-value="planId == null ? '' : String(planId)" tur="secim" etiket="Cihaz planı" :secenekler="planSecenekleri" :pasif="saving" @update:model-value="planSec" />
      <div v-for="line in visibleLines" :key="line.key" class="izgara">
        <Alan v-model="line.matrah" tur="sayi" :etiket="`${line.label} (KDV hariç, TL)`" en-az="0.01" :pasif="saving" />
        <Alan :model-value="String(line.kdv_orani)" tur="secim" :etiket="`${line.label} KDV`" :secenekler="KDV" :pasif="saving" @update:model-value="line.kdv_orani = Number($event)" />
        <Alan v-model="line.tevkifat_orani" tur="secim" :etiket="`${line.label} tevkifat`" :secenekler="TEVKIFAT" :pasif="saving" />
      </div>
      <Alan v-model="note" etiket="Açıklama (isteğe bağlı)" yer="Faturada görünecek açıklama" :pasif="saving" />
      <div aria-live="polite"><BilgiListesi :ogeler="ozet" /></div>
      <Metin v-if="due && due < today" ton="dikkat" kucuk>Son ödeme tarihi geçmiş. Fatura gecikmiş borç olarak kaydedilecek.</Metin>
    </div>
    <Metin v-if="error" ton="hata">{{ error }}</Metin>
    <template #eylemler>
      <Dugme :pasif="saving" @click="emit('close')">Vazgeç</Dugme>
      <Dugme tur="ana" :pasif="!contract" :bekliyor="saving" @click="save">{{ saving ? 'Kaydediliyor…' : 'Faturayı Oluştur' }}</Dugme>
    </template>
  </Pencere>
</template>

<style scoped>
.govde { display: grid; gap: var(--b4); }
.izgara { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: var(--b3) var(--b4); align-items: end; }
</style>
