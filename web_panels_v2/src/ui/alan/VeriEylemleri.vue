<script setup>
/** Ana sayfaların ortak düğmeleri: Excel indir, PDF rapor, yenile. filtre: { il_id, eczane_id } */
import { ref } from 'vue';
import { getCampaignImpressions, getKioskActivities } from '../../services/analytics';
import AcilirMenu from '../temel/AcilirMenu.vue';
import Dugme from '../temel/Dugme.vue';
import RaporPenceresi from './RaporPenceresi.vue';

const props = defineProps({ filtre: { type: Object, default: () => ({}) }, onek: { type: String, required: true }, eczaneler: { type: Array, default: () => [] }, yenileniyor: Boolean });
defineEmits(['yenile']);
const hazirlaniyor = ref(false), rapor = ref(false);
const EXCEL = [{ ad: 'Danışmalar', deger: 'oturumlar' }, { ad: 'Satışlar', deger: 'satislar' }, { ad: 'Gösterimler', deger: 'gosterimler' }];
async function indir(t) {
  hazirlaniyor.value = true;
  try {
    // Excel kütüphanesi büyüktür; yalnız istenince yüklenir.
    const x = (await import('../../composables/useExcelExport')).useExcelExport(), ad = (s) => `${props.onek}-${s}.xlsx`;
    if (t === 'oturumlar') await x.exportSessions(getKioskActivities, props.filtre, ad(t));
    else if (t === 'satislar') await x.exportSales(getKioskActivities, props.filtre, ad(t));
    else await x.exportImpressions(getCampaignImpressions, props.filtre, ad(t));
  } catch { /* hata bildirimi api.js içinde gösterilir */ } finally { hazirlaniyor.value = false; }
}
</script>

<template>
  <div class="eylemler">
    <AcilirMenu etiket="Excel indir" :bekliyor="hazirlaniyor" :ogeler="EXCEL" @sec="indir" />
    <Dugme @click="rapor = true">PDF rapor</Dugme>
    <Dugme :bekliyor="yenileniyor" @click="$emit('yenile')">Yenile</Dugme>
    <RaporPenceresi :acik="rapor" :eczaneler="eczaneler" :eczane="filtre.eczane_id ?? null" @kapat="rapor = false" />
  </div>
</template>

<style scoped>
.eylemler { display: flex; flex-wrap: wrap; gap: var(--b2); }
</style>
