<script setup>
/** Eczane durum raporu: dönem seçilir, PDF hazırlanır, yazdırılır ya da indirilir. Yöneticide eczane de seçilir. */
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { http } from '../../services/api';
import { useAuthStore } from '../../stores/auth';
import Pencere from '../katman/Pencere.vue';
import Alan from '../temel/Alan.vue';
import Dugme from '../temel/Dugme.vue';
import Secim from '../temel/Secim.vue';
import Izgara from '../yerlesim/Izgara.vue';
import EczaneSec from './EczaneSec.vue';

const props = defineProps({ acik: Boolean, eczaneler: { type: Array, default: () => [] }, eczane: { type: Number, default: null } });
defineEmits(['kapat']);
const yonetici = computed(() => useAuthStore().role === 'superadmin');
const bas = ref(''), bit = ref(''), kapsam = ref('tum'), secilen = ref(null), hazirlaniyor = ref(false), hata = ref(''), pdf = ref(''), yuklendi = ref(false), cerceve = ref(null);
let istek = null;

const temizle = () => { if (pdf.value) URL.revokeObjectURL(pdf.value); pdf.value = ''; yuklendi.value = false; };
watch(() => props.acik, (a) => { istek?.abort(); temizle(); hata.value = ''; if (a) { secilen.value = props.eczane; kapsam.value = props.eczane ? 'tek' : 'tum'; } });
onBeforeUnmount(() => { istek?.abort(); temizle(); });

async function hazirla() {
  istek = new AbortController(); const { signal } = istek;
  hazirlaniyor.value = true; hata.value = '';
  try {
    const params = { download: 'pdf', ...(bas.value && { start_date: bas.value }), ...(bit.value && { end_date: bit.value }), ...(yonetici.value && kapsam.value === 'tek' && { eczane_id: secilen.value }) };
    const { data } = await http.get('/api/analytics/pharmacy-report/', { params, responseType: 'blob', signal, __silent: true });
    if (!signal.aborted) pdf.value = URL.createObjectURL(data);
  } catch (e) {
    if (signal.aborted) return;
    const g = e.response?.data;
    hata.value = (g instanceof Blob ? await g.text().then((t) => JSON.parse(t).detail).catch(() => '') : g?.detail) || 'Rapor hazırlanamadı. Tekrar deneyin.';
  } finally { hazirlaniyor.value = false; }
}
function yazdir() { try { cerceve.value.contentWindow.print(); } catch { hata.value = "PDF'yi yeni sekmede açıp oradan yazdırın."; } }
const kisayol = (e) => { if (pdf.value && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p') { e.preventDefault(); if (yuklendi.value && !e.repeat) yazdir(); } };
</script>

<template>
  <Pencere :acik="acik" baslik="Eczane durum raporu" :genis="Boolean(pdf)" @kapat="$emit('kapat')" @keydown="kisayol">
    <iframe v-if="pdf" ref="cerceve" :src="pdf" title="Eczane durum raporu" @load="yuklendi = true"></iframe>
    <Izgara v-else duzen="yigin">
      <template v-if="yonetici"><Secim v-model="kapsam" etiket="Kapsam" :secenekler="[{ deger: 'tum', ad: 'Tüm eczaneler' }, { deger: 'tek', ad: 'Tek eczane' }]" /><EczaneSec v-if="kapsam === 'tek'" v-model="secilen" :eczaneler="eczaneler" /></template>
      <Izgara duzen="satir"><Alan v-model="bas" tur="tarih" etiket="Başlangıç" :en-cok="bit || undefined" /><Alan v-model="bit" tur="tarih" etiket="Bitiş" :en-az="bas || undefined" /></Izgara>
      <p>Tarih seçmezseniz rapor bütün kayıtları kapsar.</p>
    </Izgara>
    <p v-if="hata" role="alert" class="hata">{{ hata }}</p>
    <template #eylemler>
      <template v-if="pdf"><Dugme tur="ana" :pasif="!yuklendi" @click="yazdir">Yazdır</Dugme><Dugme :href="pdf" indir="eczane-durum-raporu.pdf">İndir</Dugme><Dugme :href="pdf" yeni-sekme>Yeni sekmede aç</Dugme><Dugme @click="temizle">Tarihleri değiştir</Dugme></template>
      <Dugme v-else tur="ana" :bekliyor="hazirlaniyor" :pasif="yonetici && kapsam === 'tek' && !secilen" @click="hazirla">{{ hazirlaniyor ? 'Hazırlanıyor' : 'Raporu hazırla' }}</Dugme>
    </template>
  </Pencere>
</template>

<style scoped>
iframe { display: block; width: 100%; height: 66dvh; border: 1px solid var(--renk-cizgi); }
p { color: var(--renk-yazi-2); } .hata { margin-top: var(--b3); color: var(--renk-vurgu); font-weight: 620; }
</style>
