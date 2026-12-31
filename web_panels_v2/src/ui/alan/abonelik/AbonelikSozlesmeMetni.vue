<script setup>
/**
 * Sözleşme metni (eski SozlesmeMatbu): Ana sözleşme + Ek-1 ve Ek-2 sekmeleri, Word/PDF çıktısı, imzalı taramalar
 * ve eczacının SMS kodlu onayı. Ana sözleşme onayı `approve` olayıyla üst ekrana bırakılır; Ek-2 onayı burada yapılır.
 */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { http, humanError } from '../../../services/api';
import { downloadGeneratedContract, getIslakImzaUrl, requestContractCode } from '../../../services/abonelik';
import { isSmsContract } from '../../../services/contractForm';
import logo from '../../../varlik/eisa_logo.svg';
import Alan from '../../temel/Alan.vue';
import Dugme from '../../temel/Dugme.vue';
import Durum from '../../temel/Durum.vue';
import Etiket from '../../temel/Etiket.vue';
import Isaret from '../../temel/Isaret.vue';
import Metin from '../../temel/Metin.vue';
import Secim from '../../temel/Secim.vue';

const props = defineProps({
  sozlesme: { type: Object, required: true },
  approving: { type: Boolean, default: false },
  showApproveButton: { type: Boolean, default: false },
  // 'admin' → /sozlesmeler/{id}/metin, 'eczaci' → /sozlesmelerim/{id}/metin
  role: { type: String, default: 'admin' },
});
const emit = defineEmits(['approve']);

const SEKMELER = [{ deger: 'EK1', ad: 'Ana Sözleşme ve Ek-1' }, { deger: 'EK2', ad: 'Ek-2 Teslim Tutanağı' }];
const html = ref(''), loading = ref(false), dondurulmus = ref(false), belgeSeti = ref(false), belgeSurumu = ref(''), belgeTuru = ref('EK1');
const eksikAlanlar = ref([]), error = ref(''), downloading = ref(false), eksikAcik = ref(false);
const smsOnay = computed(() => isSmsContract(props.sozlesme?.sozlesme_surumu));
const official = computed(() => belgeSeti.value || smsOnay.value || props.sozlesme?.sozlesme_surumu === '2026-EK1');
const belgeHash = ref(''), deliverySms = ref(false), deliveryApproved = ref(''), deliveryBusy = ref(false);
const deliveryTab = computed(() => belgeTuru.value === 'EK2');
const approvalVisible = computed(() => (deliveryTab.value
  ? props.role === 'eczaci' && deliverySms.value && !deliveryApproved.value
  : smsOnay.value && props.showApproveButton && !props.sozlesme?.eczaci_onay_tarihi
    && (!props.sozlesme.imza_tipi || props.sozlesme.imza_tipi === 'DIJITAL')));
const approvalData = () => (deliveryTab.value
  ? { belge_turu: 'EK2', belge_hash: belgeHash.value, teslim_okundu: true }
  : { belge_hash: belgeHash.value, onemli_hukumler_okundu: true });

const onemliHukumler = ref(false), smsKod = ref(''), smsGonderiliyor = ref(false), smsGonderildi = ref(false), smsTelefon = ref(''), smsHata = ref(''), tekrarSaniye = ref(0);
const kodGecerli = computed(() => /^\d{6}$/.test(smsKod.value));
let smsTimer, smsRequestNumber = 0, requestNumber = 0;
function resetApproval() {
  smsRequestNumber++; smsGonderiliyor.value = false; smsTelefon.value = '';
  onemliHukumler.value = false; smsKod.value = ''; smsGonderildi.value = false;
  smsHata.value = ''; tekrarSaniye.value = 0; clearInterval(smsTimer);
}
onBeforeUnmount(() => { clearInterval(smsTimer); requestNumber++; smsRequestNumber++; });

async function fetchMetin() {
  if (!props.sozlesme?.id) return;
  loading.value = true; error.value = '';
  const current = ++requestNumber;
  try {
    const url = props.role === 'eczaci' ? `/api/abonelik/sozlesmelerim/${props.sozlesme.id}/metin/` : `/api/abonelik/sozlesmeler/${props.sozlesme.id}/metin/`;
    const { data } = official.value || belgeTuru.value !== 'EK1' ? await http.get(url, { params: { belge_turu: belgeTuru.value } }) : await http.get(url);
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
      try { smsHata.value = JSON.parse(await e.response.data.text()).detail || 'Belge indirilemedi.'; } catch { smsHata.value = 'Belge indirilemedi.'; }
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
  } catch (e) { if (current === smsRequestNumber) smsHata.value = humanError(e); } finally { if (current === smsRequestNumber) smsGonderiliyor.value = false; }
}

async function approve() {
  if (!onemliHukumler.value || !kodGecerli.value || loading.value || error.value) return;
  const payload = { kod: smsKod.value, ...approvalData() };
  if (!deliveryTab.value) { emit('approve', payload); return; }
  if (deliveryBusy.value) return;
  deliveryBusy.value = true;
  try {
    await http.post(`/api/abonelik/sozlesmelerim/${props.sozlesme.id}/onayla/`, payload);
    resetApproval();
    await fetchMetin();
  } catch (e) { smsHata.value = humanError(e); } finally { deliveryBusy.value = false; }
}

const pdfUrl = ref('');
function closePdf() { if (pdfUrl.value) URL.revokeObjectURL(pdfUrl.value); pdfUrl.value = ''; }
watch([belgeTuru, () => props.sozlesme?.id], closePdf);
onBeforeUnmount(closePdf);
async function yazdir(kind) {
  const current = requestNumber;
  downloading.value = true; smsHata.value = '';
  try {
    const { data } = await downloadGeneratedContract(props.sozlesme.id, kind, props.role, 'pdf');
    if (current !== requestNumber) return;
    closePdf();
    pdfUrl.value = URL.createObjectURL(data);
  } catch { smsHata.value = 'PDF hazırlanamadı. Lütfen belgeyi kontrol edin.'; } finally { downloading.value = false; }
}
const smsDugmesi = computed(() => (smsGonderiliyor.value ? 'Gönderiliyor…' : tekrarSaniye.value > 0 ? `Tekrar gönder (${tekrarSaniye.value} sn)` : smsGonderildi.value ? 'Yeni SMS Kodu Gönder' : 'SMS Kodu Gönder'));
</script>

<template>
  <div class="sozlesme-metni">
    <div class="arac">
      <Secim v-model="belgeTuru" etiket="Belge" :secenekler="SEKMELER" />
      <div class="sag">
        <Etiket v-if="dondurulmus" ton="olumlu" metin="Onaylı — değişmez metin" />
        <Metin v-if="belgeSurumu || sozlesme.metin_tarihi" ton="soluk" kucuk>Sürüm {{ belgeSurumu || sozlesme.sozlesme_surumu }}</Metin>
        <Dugme v-if="sozlesme.islak_imza_url" :href="getIslakImzaUrl(sozlesme.id)" yeni-sekme>İmzalı Sözleşme / Ek-1</Dugme>
        <Dugme v-if="sozlesme.ek2_islak_imza_url" :href="getIslakImzaUrl(sozlesme.id, 'EK2')" yeni-sekme>İmzalı Ek-2</Dugme>
        <Dugme v-if="official" :pasif="loading || downloading || !!error" @click="download">{{ downloading ? 'Hazırlanıyor…' : 'Word İndir' }}</Dugme>
        <Dugme :pasif="loading || downloading || !!error || (!official && belgeTuru === 'EK2')" @click="yazdir(belgeTuru)">Yazdır / PDF</Dugme>
        <Dugme v-if="official" :pasif="loading || downloading" @click="yazdir('TUM')">Tümünü yazdır / PDF</Dugme>
        <template v-if="pdfUrl"><Dugme :href="pdfUrl" yeni-sekme>PDF’yi aç</Dugme><Dugme @click="closePdf">Metne dön</Dugme></template>
      </div>
    </div>

    <iframe v-if="pdfUrl" class="pdf" title="Yazdırılabilir sözleşme" :src="pdfUrl"></iframe>
    <Durum v-else-if="loading" tur="yukleniyor" metin="Yükleniyor…" />
    <Durum v-else-if="error" tur="hata" :metin="error"><Dugme @click="fetchMetin">Tekrar dene</Dugme></Durum>
    <div v-else class="govde" tabindex="0" role="document" aria-label="Sözleşme metni">
      <img :src="logo" alt="e-isa" class="logo" />
      <!-- Sunucunun güvenli ürettiği sözleşme HTML'i -->
      <div v-html="html"></div>
    </div>
    <div v-if="official && eksikAlanlar.length" class="eksik">
      <Dugme tur="bag" :aria-expanded="eksikAcik" @click="eksikAcik = !eksikAcik">Tamamlanması gereken alanlar ({{ eksikAlanlar.length }})</Dugme>
      <ul v-if="eksikAcik"><li v-for="field in eksikAlanlar" :key="field">{{ field }}</li></ul>
    </div>
    <Metin v-if="smsHata" ton="hata">{{ smsHata }}</Metin>

    <Metin v-if="deliveryTab && deliveryApproved" ton="olumlu">Teslim tutanağı SMS ile onaylandı.</Metin>
    <div v-if="approvalVisible" class="onay">
      <Metin v-if="!deliveryTab" ton="soluk" kucuk>Ana sözleşme ve Ek-1'i, özellikle Bölüm J'de ayrıca belirtilen hükümleri okuyun. Onay kodu kayıtlı cep telefonunuza gönderilir.</Metin>
      <Isaret v-model="onemliHukumler" :etiket="deliveryTab ? 'Teslim tutanağını okudum ve onaylıyorum.' : 'Önemli hükümleri okudum, anladım ve kabul ediyorum (Ek-1 Bölüm J).'" :pasif="loading || !!error || approving" />
      <div class="sms">
        <Dugme :pasif="!onemliHukumler || loading || !!error || smsGonderiliyor || tekrarSaniye > 0 || approving" @click="sendCode">{{ smsDugmesi }}</Dugme>
        <template v-if="smsGonderildi">
          <Alan v-model="smsKod" :etiket="`${smsTelefon} numarasına gönderilen kod (5 dakika geçerli)`" otomatik="one-time-code" yer="6 haneli kod" :pasif="approving" />
          <Dugme tur="ana" :pasif="!onemliHukumler || !kodGecerli || approving || deliveryBusy || loading || !!error" :bekliyor="approving || deliveryBusy" @click="approve">{{ approving ? 'Onaylanıyor…' : 'SMS Koduyla Onayla' }}</Dugme>
        </template>
      </div>
    </div>

    <div v-if="!official && belgeTuru === 'EK1' && showApproveButton && !sozlesme?.eczaci_onay_tarihi" class="onay">
      <Metin ton="soluk" kucuk>Bu sözleşmeyi yukarıdaki tüm maddeleriyle okudum, anladım ve kabul ediyorum.</Metin>
      <Dugme tur="ana" :bekliyor="approving" @click="emit('approve')">{{ approving ? 'Onaylanıyor…' : 'Okudum, Anladım, Onaylıyorum' }}</Dugme>
    </div>
  </div>
</template>

<style scoped>
.sozlesme-metni { display: grid; gap: var(--b4); min-width: 0; }
.arac { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--b3); }
.sag { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: var(--b2); }
.pdf { width: 100%; height: 56vh; border: 0; border-radius: var(--kose-s); background: var(--renk-dolgu); }
.govde { max-height: 55vh; overflow-y: auto; padding: var(--b4); border: 1px solid var(--renk-cizgi); border-radius: var(--kose-m); background: var(--renk-yuzey); font-size: var(--yazi-s); line-height: 1.55; overflow-wrap: anywhere; }
.govde:focus-visible { outline: 2px solid var(--odak); outline-offset: 2px; }
.logo { width: 22mm; height: auto; margin-bottom: 4mm; }
.govde :deep(.sz-official-document) { max-width: 900px; margin: 0 auto; }
.govde :deep(.sz-official-document img) { max-width: 100%; max-height: 100mm; margin: auto; }
.govde :deep(table) { width: 100%; border-collapse: collapse; margin: var(--b2) 0; }
.govde :deep(td), .govde :deep(th) { border: 1px solid var(--renk-cizgi); padding: var(--b1) var(--b2); text-align: left; vertical-align: top; overflow-wrap: anywhere; }
.govde :deep(table[data-border="none"] td), .govde :deep(table[data-border="none"] th) { border: none; background: transparent; }
.govde :deep(h1) { font-size: var(--yazi-l); text-align: center; margin: 0 0 var(--b1); }
.govde :deep(h2) { font-size: var(--yazi-m); font-weight: 700; margin: var(--b4) 0 var(--b1); }
.govde :deep(h3) { font-size: var(--yazi-s); font-weight: 700; margin: var(--b3) 0 var(--b1); }
.govde :deep(p) { margin: var(--b1) 0; }
.govde :deep(.sz-head) { text-align: center; border-bottom: 2px solid var(--renk-yazi); padding-bottom: var(--b3); margin-bottom: var(--b4); }
.govde :deep(.sz-no), .govde :deep(.sz-imza-not) { font-size: var(--yazi-xs); color: var(--renk-yazi-2); }
.govde :deep(.sz-imza) { margin-top: var(--b5); padding-top: var(--b3); border-top: 1px dashed var(--renk-alan-cizgi); }
.govde :deep(.sz-imza--onayli) { padding: var(--b3); border: 1px solid var(--renk-olumlu); border-radius: var(--kose-s); background: var(--renk-olumlu-zemin); }
.govde :deep(.sz-onay-baslik) { color: var(--renk-olumlu); font-weight: 700; }
.govde :deep(.sz-onay-bekliyor) { font-weight: 600; }
.eksik { padding: var(--b3) var(--b4); border: 1px solid var(--renk-cizgi); border-radius: var(--kose-s); color: var(--renk-yazi-2); font-size: var(--yazi-s); }
.eksik ul { margin: var(--b2) 0 0; padding-left: var(--b5); }
.onay { display: grid; gap: var(--b3); padding-top: var(--b4); border-top: 1px dashed var(--renk-cizgi); }
.sms { display: flex; flex-wrap: wrap; align-items: flex-end; gap: var(--b3); }
</style>
