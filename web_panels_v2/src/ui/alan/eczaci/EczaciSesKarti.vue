<script setup>
/**
 * Tek kiosk sesinin özeti ve oynatıcısı (eczacı ve yönetici ortak). Ekrana özel düğmeler varsayılan slota yazılır.
 * dinle(id): ses dosyasının blob adresini döner.
 */
import { onBeforeUnmount, ref } from 'vue';
import { aralikOzeti, gunOzeti, modAdi } from '../../../lib/sesPlani';
import Dugme from '../../temel/Dugme.vue';
import Etiket from '../../temel/Etiket.vue';

const props = defineProps({ ses: { type: Object, required: true }, dinle: { type: Function, required: true } });
const adres = ref(''), yukleniyor = ref(false);
function kapat() { if (adres.value) URL.revokeObjectURL(adres.value); adres.value = ''; }
async function ac() {
  if (adres.value) { kapat(); return; }
  yukleniyor.value = true;
  try { adres.value = await props.dinle(props.ses.id); } catch { /* hata mesajını istek katmanı gösterir */ } finally { yukleniyor.value = false; }
}
onBeforeUnmount(kapat);
</script>

<template>
  <article class="ses" :class="{ sonuk: !ses.aktif || ses.engellendi }">
    <header>
      <div class="ad"><b>{{ ses.ad }}</b><small>{{ ses.original_name }}</small></div>
      <Etiket v-if="ses.engellendi" metin="Engellendi" ton="tehlike" />
      <Etiket v-else :metin="ses.aktif ? 'Aktif' : 'Duraklatıldı'" :ton="ses.aktif ? 'olumlu' : 'notr'" />
    </header>
    <p v-if="ses.engellendi" class="engel"><b>Gerekçe:</b> {{ ses.engel_nedeni }}</p>
    <div class="plan">
      <p>{{ modAdi(ses.mod) }}<template v-if="ses.mod !== 'DONGU'"> · {{ gunOzeti(ses.gunler ?? []) }}</template></p>
      <template v-if="ses.mod !== 'DONGU'"><p v-for="a in ses.araliklar" :key="a.baslangic" class="saat">{{ aralikOzeti(a) }}</p></template>
      <p v-if="ses.yonetici_ekledi">Yönetici ekledi</p>
    </div>
    <audio v-if="adres" :src="adres" controls autoplay :aria-label="ses.ad"></audio>
    <footer>
      <Dugme :bekliyor="yukleniyor" @click="ac">{{ adres ? 'Kapat' : 'Dinle' }}</Dugme>
      <slot />
    </footer>
  </article>
</template>

<style scoped>
.ses { display: flex; flex-direction: column; gap: var(--b3); padding: 18px 20px; border: 1px solid var(--renk-cizgi); border-radius: var(--kose-m); background: var(--renk-yuzey); }
.sonuk .ad, .sonuk .plan { opacity: 0.55; }
header { display: flex; align-items: flex-start; justify-content: space-between; gap: var(--b3); }
.ad { min-width: 0; } .ad b, .ad small { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ad small { margin-top: 2px; color: var(--renk-yazi-2); font-size: var(--yazi-xs); }
.engel { padding: 9px 12px; border-radius: var(--kose-s); background: var(--renk-dolgu); color: var(--renk-vurgu-2); overflow-wrap: anywhere; }
.plan p { color: var(--renk-yazi-2); line-height: 1.6; } .plan .saat { color: var(--renk-yazi); font-variant-numeric: tabular-nums; }
audio { width: 100%; }
footer { display: flex; flex-wrap: wrap; align-items: center; gap: var(--b2); margin-top: auto; padding-top: var(--b1); }
</style>
