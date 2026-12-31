<script setup>
/**
 * Yöneticinin sözleşme görüntüleyicisi: ana sözleşme ve Ek-1 ile Ek-2 metni, Word ve PDF çıktısı, ıslak imzalı taramalar.
 * Metin sunucuda güvenli üretilir; onaylı metin "değişmez" olarak işaretlenir ve burada düzenlenmez.
 */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { http, humanError } from '../../../services/api';
import { downloadGeneratedContract, getIslakImzaUrl } from '../../../services/abonelik';
import { isSmsContract } from '../../../services/contractForm';
import Dugme from '../../temel/Dugme.vue';
import Etiket from '../../temel/Etiket.vue';
import Durum from '../../temel/Durum.vue';
import Secim from '../../temel/Secim.vue';
import logo from './belge-logo.png';

const props = defineProps({ sozlesme: { type: Object, required: true } });
const html = ref(''), yukleniyor = ref(false), dondurulmus = ref(false), belgeSeti = ref(false), belgeSurumu = ref('');
const belgeTuru = ref('EK1'), eksikAlanlar = ref([]), hata = ref(''), islemHatasi = ref(''), hazirlaniyor = ref(false);
const teslimOnayi = ref(''), pdf = ref('');
const resmi = computed(() => belgeSeti.value || isSmsContract(props.sozlesme?.sozlesme_surumu) || props.sozlesme?.sozlesme_surumu === '2026-EK1');
const TURLER = [{ deger: 'EK1', ad: 'Ana Sözleşme ve Ek-1' }, { deger: 'EK2', ad: 'Ek-2 Teslim Tutanağı' }];
let istek = 0;

async function getir() {
  if (!props.sozlesme?.id) return;
  const sira = ++istek;
  yukleniyor.value = true; hata.value = '';
  try {
    const adres = `/api/abonelik/sozlesmeler/${props.sozlesme.id}/metin/`;
    const { data } = resmi.value || belgeTuru.value !== 'EK1' ? await http.get(adres, { params: { belge_turu: belgeTuru.value } }) : await http.get(adres);
    if (sira !== istek) return;
    html.value = data.html || ''; dondurulmus.value = !!data.dondurulmus; belgeSeti.value = !!data.belge_seti;
    belgeSurumu.value = data.belge_surumu || ''; eksikAlanlar.value = data.eksik_alanlar || []; teslimOnayi.value = data.ek2_onay || '';
  } catch (e) {
    if (sira === istek) { html.value = ''; hata.value = humanError(e); }
  } finally { if (sira === istek) yukleniyor.value = false; }
}
function pdfKapat() { if (pdf.value) URL.revokeObjectURL(pdf.value); pdf.value = ''; }
watch(() => props.sozlesme?.id, () => { belgeTuru.value = 'EK1'; pdfKapat(); getir(); });
watch(belgeTuru, () => { teslimOnayi.value = ''; pdfKapat(); getir(); });
onMounted(getir);
onBeforeUnmount(() => { istek++; pdfKapat(); });

async function blobHatasi(e, varsayilan) {
  const v = e?.response?.data;
  if (v instanceof Blob) { try { return JSON.parse(await v.text()).detail || varsayilan; } catch { return varsayilan; } }
  return e?.response ? humanError(e) : varsayilan;
}
async function wordIndir() {
  hazirlaniyor.value = true; islemHatasi.value = '';
  try {
    const { data } = await downloadGeneratedContract(props.sozlesme.id, belgeTuru.value, 'admin');
    const adres = URL.createObjectURL(data), a = document.createElement('a');
    a.href = adres; a.download = `sozlesme-${props.sozlesme.id}-${belgeTuru.value.toLowerCase()}.docx`;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(adres), 1000);
  } catch (e) { islemHatasi.value = await blobHatasi(e, 'Belge indirilemedi.'); } finally { hazirlaniyor.value = false; }
}
async function yazdir(tur) {
  const sira = istek;
  hazirlaniyor.value = true; islemHatasi.value = '';
  try {
    const { data } = await downloadGeneratedContract(props.sozlesme.id, tur, 'admin', 'pdf');
    if (sira !== istek) return;
    pdfKapat(); pdf.value = URL.createObjectURL(data);
  } catch { islemHatasi.value = 'PDF hazırlanamadı. Lütfen belgeyi kontrol edin.'; } finally { hazirlaniyor.value = false; }
}
</script>

<template>
  <div class="gorunum">
    <div class="ust">
      <Secim v-model="belgeTuru" etiket="Belge" :secenekler="TURLER" />
      <div class="isaretler">
        <Etiket v-if="dondurulmus" ton="olumlu" metin="Onaylı, değişmez metin" />
        <span v-if="belgeSurumu || sozlesme.metin_tarihi" class="not">Sürüm {{ belgeSurumu || sozlesme.sozlesme_surumu }}</span>
      </div>
    </div>
    <div class="eylemler">
      <Dugme v-if="sozlesme.islak_imza_url" :href="getIslakImzaUrl(sozlesme.id)" yeni-sekme>İmzalı Sözleşme / Ek-1</Dugme>
      <Dugme v-if="sozlesme.ek2_islak_imza_url" :href="getIslakImzaUrl(sozlesme.id, 'EK2')" yeni-sekme>İmzalı Ek-2</Dugme>
      <Dugme v-if="resmi" :pasif="yukleniyor || !!hata" :bekliyor="hazirlaniyor" @click="wordIndir">{{ hazirlaniyor ? 'Hazırlanıyor' : 'Word İndir' }}</Dugme>
      <Dugme :pasif="yukleniyor || hazirlaniyor || !!hata || (!resmi && belgeTuru === 'EK2')" @click="yazdir(belgeTuru)">Yazdır / PDF</Dugme>
      <Dugme v-if="resmi" :pasif="yukleniyor || hazirlaniyor" @click="yazdir('TUM')">Tümünü yazdır / PDF</Dugme>
      <template v-if="pdf"><Dugme :href="pdf" yeni-sekme>PDF’yi aç</Dugme><Dugme @click="pdfKapat">Metne dön</Dugme></template>
    </div>
    <iframe v-if="pdf" class="pdf" title="Yazdırılabilir sözleşme" :src="pdf"></iframe>
    <Durum v-else-if="yukleniyor" tur="yukleniyor" metin="Yükleniyor" />
    <Durum v-else-if="hata" tur="hata" :metin="hata"><Dugme @click="getir">Tekrar dene</Dugme></Durum>
    <div v-else class="metin">
      <img :src="logo" alt="e-isa" class="logo" />
      <!-- Sunucunun güvenli ürettiği sözleşme HTML'i -->
      <div v-html="html"></div>
    </div>
    <details v-if="resmi && eksikAlanlar.length" class="eksik"><summary>Tamamlanması gereken alanlar ({{ eksikAlanlar.length }})</summary><ul><li v-for="a in eksikAlanlar" :key="a">{{ a }}</li></ul></details>
    <p v-if="islemHatasi" class="hata" role="alert">{{ islemHatasi }}</p>
    <p v-if="belgeTuru === 'EK2' && teslimOnayi" class="not">Teslim tutanağı SMS ile onaylandı.</p>
  </div>
</template>

<style scoped>
.gorunum { display: grid; gap: var(--b3); }
.ust { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: var(--b3); }
.isaretler, .eylemler { display: flex; flex-wrap: wrap; align-items: center; gap: var(--b2); }
.not { color: var(--renk-yazi-2); font-size: var(--yazi-s); }
.hata { color: var(--renk-vurgu); font-size: var(--yazi-s); }
.pdf { width: 100%; height: 60dvh; border: 0; border-radius: var(--kose-s); }
.metin { max-height: 58dvh; overflow-y: auto; padding: var(--b4); background: var(--renk-yuzey); border: 1px solid var(--renk-cizgi); border-radius: var(--kose-m); font-size: var(--yazi-s); line-height: 1.55; color: var(--renk-yazi); }
.logo { width: 22.225mm; height: auto; margin-bottom: 4mm; }
.metin :deep(.sz-official-document) { max-width: 900px; margin: 0 auto; }
.metin :deep(img) { max-width: 100%; max-height: 100mm; margin: auto; }
.metin :deep(table) { width: 100%; border-collapse: collapse; margin: var(--b2) 0; font-size: var(--yazi-xs); }
.metin :deep(td), .metin :deep(th) { border: 1px solid var(--renk-cizgi); padding: var(--b1) var(--b2); text-align: left; vertical-align: top; overflow-wrap: anywhere; }
.metin :deep(table[data-border="none"] td), .metin :deep(table[data-border="none"] th) { border: none; background: transparent; }
.metin :deep(h1) { font-size: var(--yazi-l); text-align: center; margin: 0 0 var(--b1); }
.metin :deep(h2) { font-size: var(--yazi-m); font-weight: 700; margin: var(--b4) 0 var(--b1); }
.metin :deep(h3) { font-size: var(--yazi-s); font-weight: 700; margin: var(--b3) 0 var(--b1); }
.metin :deep(p) { margin: var(--b1) 0; }
.metin :deep(.sz-head) { text-align: center; border-bottom: 2px solid var(--renk-yazi); padding-bottom: var(--b3); margin-bottom: var(--b4); }
.metin :deep(.sz-no), .metin :deep(.sz-imza-not) { font-size: var(--yazi-xs); color: var(--renk-yazi-2); }
.metin :deep(.sz-imza) { margin-top: var(--b5); padding-top: var(--b3); border-top: 1px dashed var(--renk-alan-cizgi); }
.metin :deep(.sz-imza--onayli) { background: var(--renk-olumlu-zemin); border: 1px solid var(--renk-olumlu); border-radius: var(--kose-m); padding: var(--b3); }
.metin :deep(.sz-onay-baslik) { color: var(--renk-olumlu); font-weight: 700; }
.metin :deep(.sz-onay-bekliyor) { color: var(--renk-vurgu-2); font-weight: 600; }
.eksik { padding: var(--b3) var(--b4); border: 1px solid var(--renk-cizgi); border-radius: var(--kose-m); color: var(--renk-yazi-2); font-size: var(--yazi-s); }
.eksik summary { cursor: pointer; }
.eksik ul { margin-top: var(--b2); padding-left: var(--b5); list-style: disc; }
</style>
