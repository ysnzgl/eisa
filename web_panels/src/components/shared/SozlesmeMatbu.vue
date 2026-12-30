<script setup>
import { computed, ref, watch, onMounted, onBeforeUnmount } from 'vue';
import { http, humanError } from '../../services/api';
import { getIslakImzaUrl, downloadGeneratedContract, requestContractCode } from '../../services/abonelik';

import { isSmsContract } from '../../services/contractForm';

const props = defineProps({
  sozlesme: { type: Object, required: true },
  approving: { type: Boolean, default: false },
  showApproveButton: { type: Boolean, default: false },
  // 'admin' → /sozlesmeler/{id}/metin, 'eczaci' → /sozlesmelerim/{id}/metin
  role: { type: String, default: 'admin' },
});
const emit = defineEmits(['approve']);

const html = ref('');
const loading = ref(false);
const dondurulmus = ref(false);
const belgeSeti = ref(false);
const belgeSurumu = ref('');
const belgeTuru = ref('EK1');
const eksikAlanlar = ref([]);
const error = ref('');
const downloading = ref(false);
const smsOnay = computed(() => isSmsContract(props.sozlesme?.sozlesme_surumu));
const official = computed(() => belgeSeti.value || smsOnay.value || props.sozlesme?.sozlesme_surumu === '2026-EK1');
const belgeHash = ref('');
const deliverySms = ref(false);
const deliveryApproved = ref('');
const deliveryBusy = ref(false);
const deliveryTab = computed(() => belgeTuru.value === 'EK2');
const approvalVisible = computed(() => deliveryTab.value
  ? props.role === 'eczaci' && deliverySms.value && !deliveryApproved.value
  : smsOnay.value && props.showApproveButton && !props.sozlesme?.eczaci_onay_tarihi
    && (!props.sozlesme.imza_tipi || props.sozlesme.imza_tipi === 'DIJITAL'));
function approvalData() {
  return deliveryTab.value
    ? { belge_turu: 'EK2', belge_hash: belgeHash.value, teslim_okundu: true }
    : { belge_hash: belgeHash.value, onemli_hukumler_okundu: true };
}
const onemliHukumler = ref(false);
const smsKod = ref('');
const smsGonderiliyor = ref(false);
const smsGonderildi = ref(false);
const smsTelefon = ref('');
const smsHata = ref('');
const tekrarSaniye = ref(0);
let smsTimer;
let smsRequestNumber = 0;
function resetApproval() {
  smsRequestNumber++; smsGonderiliyor.value = false; smsTelefon.value = '';
  onemliHukumler.value = false; smsKod.value = ''; smsGonderildi.value = false;
  smsHata.value = ''; tekrarSaniye.value = 0; clearInterval(smsTimer);
}
onBeforeUnmount(() => { clearInterval(smsTimer); requestNumber++; smsRequestNumber++; });
let requestNumber = 0;

async function fetchMetin() {
  if (!props.sozlesme?.id) return;
  loading.value = true;
  error.value = '';
  const current = ++requestNumber;
  try {
    const url = props.role === 'eczaci'
      ? `/api/abonelik/sozlesmelerim/${props.sozlesme.id}/metin/`
      : `/api/abonelik/sozlesmeler/${props.sozlesme.id}/metin/`;
    const response = official.value || belgeTuru.value !== 'EK1'
      ? await http.get(url, { params: { belge_turu: belgeTuru.value } }) : await http.get(url);
    const { data } = response;
    if (current !== requestNumber) return;
    html.value = data.html || '';
    dondurulmus.value = !!data.dondurulmus;
    belgeSeti.value = !!data.belge_seti;
    belgeSurumu.value = data.belge_surumu || '';
    eksikAlanlar.value = data.eksik_alanlar || [];
    deliverySms.value = !!data.ek2_sms;
    deliveryApproved.value = data.ek2_onay || '';
    if (belgeTuru.value === 'EK1' || data.ek2_sms) {
      if (belgeHash.value !== (data.belge_hash || '')) resetApproval();
      belgeHash.value = data.belge_hash || '';
    }
  } catch (e) {
    if (current !== requestNumber) return;
    html.value = ''; error.value = humanError(e);
  } finally { if (current === requestNumber) loading.value = false; }
}

watch(() => props.sozlesme?.id, () => { resetApproval(); belgeTuru.value = 'EK1'; fetchMetin(); });
watch(belgeTuru, () => { resetApproval(); deliverySms.value = false; deliveryApproved.value = ''; fetchMetin(); });
onMounted(fetchMetin);

async function download() {
  downloading.value = true;
  try {
    const { data } = await downloadGeneratedContract(props.sozlesme.id, belgeTuru.value, props.role);
    const href = URL.createObjectURL(data);
    const link = document.createElement('a'); link.href = href;
    link.download = `sozlesme-${props.sozlesme.id}-${belgeTuru.value.toLowerCase()}.docx`;
    document.body.appendChild(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(href), 1000);
  } catch (e) {
    if (e?.response?.data instanceof Blob) {
      try { smsHata.value = JSON.parse(await e.response.data.text()).detail || 'Belge indirilemedi.'; }
      catch { smsHata.value = 'Belge indirilemedi.'; }
    } else smsHata.value = humanError(e);
  } finally { downloading.value = false; }
}

async function sendCode() {
  if (!onemliHukumler.value || loading.value || error.value || !belgeHash.value) return;
  const current = ++smsRequestNumber;
  smsGonderiliyor.value = true; smsHata.value = '';
  try {
    const { data } = await requestContractCode(props.sozlesme.id, approvalData());
    if (current !== smsRequestNumber) return;
    smsGonderildi.value = true; smsTelefon.value = data.telefon; smsKod.value = '';
    tekrarSaniye.value = data.tekrar_gonder_saniye || 60;
    clearInterval(smsTimer);
    smsTimer = setInterval(() => { if (tekrarSaniye.value > 0) tekrarSaniye.value--; else clearInterval(smsTimer); }, 1000);
  } catch (e) { if (current === smsRequestNumber) smsHata.value = humanError(e); }
  finally { if (current === smsRequestNumber) smsGonderiliyor.value = false; }
}

async function approve() {
  if (!onemliHukumler.value || !/^\d{6}$/.test(smsKod.value) || loading.value || error.value) return;
  const payload = { kod: smsKod.value, ...approvalData() };
  if (!deliveryTab.value) return emit('approve', payload);
  if (deliveryBusy.value) return;
  deliveryBusy.value = true;
  try {
    await http.post(`/api/abonelik/sozlesmelerim/${props.sozlesme.id}/onayla/`, payload);
    resetApproval();
    await fetchMetin();
  } catch (e) { smsHata.value = humanError(e); }
  finally { deliveryBusy.value = false; }
}

const pdfUrl = ref('');
function closePdf() {
  if (pdfUrl.value) URL.revokeObjectURL(pdfUrl.value);
  pdfUrl.value = '';
}
watch([belgeTuru, () => props.sozlesme?.id], closePdf);
onBeforeUnmount(closePdf);
async function yazdir(kind) {
  const current = requestNumber;
  downloading.value = true;
  smsHata.value = '';
  try {
    const { data } = await downloadGeneratedContract(props.sozlesme.id, kind, props.role, 'pdf');
    if (current !== requestNumber) return;
    closePdf();
    pdfUrl.value = URL.createObjectURL(data);
  } catch { smsHata.value = 'PDF hazırlanamadı. Lütfen belgeyi kontrol edin.'; }
  finally { downloading.value = false; }
}
</script>

<template>
  <div class="sozlesme-matbu">
    <div class="matbu-toolbar">
      <div class="eisa-header-actions matbu-document-tabs"><button class="eisa-btn eisa-btn--sm" :class="belgeTuru === 'EK1' ? 'eisa-btn-cta' : 'eisa-btn-ghost'" @click="belgeTuru = 'EK1'">Ana Sözleşme ve Ek-1</button><button class="eisa-btn eisa-btn--sm" :class="belgeTuru === 'EK2' ? 'eisa-btn-cta' : 'eisa-btn-ghost'" @click="belgeTuru = 'EK2'">Ek-2 Teslim Tutanağı</button></div>
      <span v-if="dondurulmus" class="eisa-pill eisa-pill-success" style="margin-right:auto;">
        <i class="fa-solid fa-lock"></i> Onaylı — değişmez metin
      </span>
      <span v-if="belgeSurumu || sozlesme.metin_tarihi" class="matbu-note">Sürüm {{ belgeSurumu || sozlesme.sozlesme_surumu }}</span>
      <a v-if="sozlesme.islak_imza_url" :href="getIslakImzaUrl(sozlesme.id)" target="_blank" rel="noopener" class="eisa-btn eisa-btn-ghost">İmzalı Sözleşme / Ek-1</a>
      <a v-if="sozlesme.ek2_islak_imza_url" :href="getIslakImzaUrl(sozlesme.id, 'EK2')" target="_blank" rel="noopener" class="eisa-btn eisa-btn-ghost">İmzalı Ek-2</a>
      <button v-if="official" class="eisa-btn eisa-btn-ghost" :disabled="loading || downloading || !!error" @click="download"><i class="fa-solid fa-file-word"></i>{{ downloading ? 'Hazırlanıyor…' : 'Word İndir' }}</button>
      <button class="eisa-btn eisa-btn-ghost" :disabled="loading || downloading || !!error || (!official && belgeTuru === 'EK2')" @click="yazdir(belgeTuru)">
        <i class="fa-solid fa-print"></i> Yazdır / PDF
      </button>
      <button v-if="official" class="eisa-btn eisa-btn-ghost" :disabled="loading || downloading" @click="yazdir('TUM')">Tümünü yazdır / PDF</button>
      <template v-if="pdfUrl"><a :href="pdfUrl" target="_blank" rel="noopener">PDF’yi aç</a><button class="eisa-btn eisa-btn-ghost" @click="closePdf">Metne dön</button></template>
    </div>

    <iframe v-if="pdfUrl" title="Yazdırılabilir sözleşme" :src="pdfUrl" style="width:100%;height:56vh;border:0"></iframe>
    <div v-else-if="loading" class="empty-row">Yükleniyor…</div>
    <div v-else-if="error" class="eisa-error-banner" role="alert">{{ error }}<button class="eisa-btn eisa-btn-ghost eisa-btn--sm" @click="fetchMetin">Tekrar dene</button></div>
    <!-- Backend tarafından güvenli üretilen sözleşme HTML'i -->
    <div v-else class="matbu-body sz-contract">
      <img src="../../assets/belge-logo.png" alt="e-isa" class="matbu-logo" />
      <div v-html="html"></div>
    </div>
    <details v-if="official && eksikAlanlar.length" class="matbu-missing"><summary>Tamamlanması gereken alanlar ({{ eksikAlanlar.length }})</summary><ul><li v-for="field in eksikAlanlar" :key="field">{{ field }}</li></ul></details>
    <p v-if="smsHata" class="eisa-error-banner" role="alert">{{ smsHata }}</p>

    <p v-if="deliveryTab && deliveryApproved">Teslim tutanağı SMS ile onaylandı.</p>
    <div v-if="approvalVisible" class="matbu-footer">
      <p v-if="!deliveryTab" class="matbu-note">Ana sözleşme ve Ek-1'i, özellikle Bölüm J'de ayrıca belirtilen hükümleri okuyun. Onay kodu kayıtlı cep telefonunuza gönderilir.</p>
      <label class="matbu-ack"><input v-model="onemliHukumler" type="checkbox" :disabled="loading || !!error || approving" /> {{ deliveryTab ? 'Teslim tutanağını okudum ve onaylıyorum.' : 'Önemli hükümleri okudum, anladım ve kabul ediyorum (Ek-1 Bölüm J).' }}</label>
      <div class="matbu-sms">
        <button class="eisa-btn eisa-btn-ghost" :disabled="!onemliHukumler || loading || !!error || smsGonderiliyor || tekrarSaniye > 0 || approving" @click="sendCode">
          {{ smsGonderiliyor ? 'Gönderiliyor…' : tekrarSaniye > 0 ? `Tekrar gönder (${tekrarSaniye} sn)` : smsGonderildi ? 'Yeni SMS Kodu Gönder' : 'SMS Kodu Gönder' }}
        </button>
        <template v-if="smsGonderildi">
          <label class="eisa-form-row"><span class="eisa-field-label">{{ smsTelefon }} numarasına gönderilen kod (5 dakika geçerli)</span><input v-model="smsKod" class="eisa-field" aria-label="SMS doğrulama kodu" inputmode="numeric" autocomplete="one-time-code" maxlength="6" :disabled="approving" /></label>
          <button class="eisa-btn eisa-btn-cta" :disabled="!onemliHukumler || !/^\d{6}$/.test(smsKod) || approving || deliveryBusy || loading || !!error" @click="approve">{{ approving ? 'Onaylanıyor…' : 'SMS Koduyla Onayla' }}</button>
        </template>
      </div>
    </div>

    <div v-if="!official && belgeTuru === 'EK1' && showApproveButton && !sozlesme?.eczaci_onay_tarihi" class="matbu-footer">
      <p class="matbu-note">
        Bu sözleşmeyi yukarıdaki tüm maddeleriyle okudum, anladım ve kabul ediyorum.
      </p>
      <button class="eisa-btn eisa-btn-cta" :disabled="approving" @click="emit('approve')">
        <i :class="approving ? 'fa-solid fa-circle-notch fa-spin' : 'fa-solid fa-signature'"></i>
        {{ approving ? 'Onaylanıyor…' : 'Okudum, Anladım, Onaylıyorum' }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.sozlesme-matbu { font-family: 'Figtree', sans-serif; }
.matbu-toolbar { display:flex; flex-wrap:wrap; align-items:center; justify-content:flex-end; gap:.5rem; padding:.5rem 0 .75rem; }
.matbu-toolbar .matbu-document-tabs { display:flex; flex-wrap:wrap; gap:.4rem; margin-right:auto; }
.matbu-missing { margin-top:.8rem; padding:.7rem .9rem; border:1px solid var(--border-default); border-radius:var(--radius-badge); color:var(--text-secondary); font-size:.78rem; }
.matbu-missing summary { cursor:pointer; }
.matbu-body :deep(.sz-official-document) { max-width:900px; margin:0 auto; padding:1rem; background:var(--surface-card); }
.matbu-body :deep(.sz-official-document img) { max-width:100%; max-height:100mm; margin:auto; }
.matbu-body :deep(.sz-official-document table) { width:100%; border-collapse:collapse; }
.matbu-body :deep(.sz-official-document td),.matbu-body :deep(.sz-official-document th) { border:1px solid #c9d5df; padding:4px; overflow-wrap:anywhere; vertical-align:top; }
.matbu-logo { width: 22.225mm; height: auto; margin-bottom: 4mm; }
.matbu-body { padding: 0 .25rem; max-height: 55vh; overflow-y: auto; font-size: .85rem; line-height: 1.55; color: #374151; }
.matbu-footer { border-top:1px dashed #E5E7EB; padding-top:1rem; margin-top:1rem; text-align:center; }
.matbu-note { font-size:.82rem; color:#6B7280; line-height:1.5; margin-bottom:.75rem; }
.matbu-ack { display:flex; align-items:flex-start; gap:.5rem; text-align:left; font-size:.9rem; }
.matbu-sms { display:flex; flex-wrap:wrap; align-items:end; gap:.75rem; margin-top:1rem; }

.matbu-body :deep(h1) { font-size:1.05rem; text-align:center; margin:0 0 .3rem; color:#1F2937; }
.matbu-body :deep(h2) { font-size:.85rem; font-weight:700; margin:1rem 0 .3rem; color:#1F2937; }
.matbu-body :deep(h3) { font-size:.82rem; font-weight:700; margin:.75rem 0 .3rem; color:#374151; }
.matbu-body :deep(.sz-head) { text-align:center; border-bottom:2px solid #1F2937; padding-bottom:.75rem; margin-bottom:1rem; }
.matbu-body :deep(.sz-no) { font-size:.72rem; color:#6B7280; }
.matbu-body :deep(p) { margin:.35rem 0; }
.matbu-body :deep(.sz-table) { width:100%; border-collapse:collapse; margin:.5rem 0; font-size:.78rem; }
.matbu-body :deep(.sz-table th), .matbu-body :deep(.sz-table td) { border:1px solid #E5E7EB; padding:.25rem .5rem; text-align:left; }
.matbu-body :deep(.sz-imza) { margin-top:1.25rem; padding-top:.75rem; border-top:1px dashed #D1D5DB; }
.matbu-body :deep(.sz-imza--onayli) { background:#F0FDF4; border:1px solid #86EFAC; border-radius:8px; padding:.75rem; }
.matbu-body :deep(.sz-onay-baslik) { color:#065F46; font-weight:700; font-size:.95rem; }
.matbu-body :deep(.sz-onay-bekliyor) { color:#92400E; font-weight:600; }
.matbu-body :deep(.sz-imza-not) { font-size:.72rem; color:#6B7280; }
.matbu-body :deep(table[data-border="none"] td), .matbu-body :deep(table[data-border="none"] th) { border: none; background: transparent; }
</style>
