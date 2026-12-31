<script setup>
/**
 * Danışma ayrıntısındaki sponsorlu ürün kutuları (en çok 5, seçimi backend yapar).
 * Gösterim: kutunun en az yarısı 1 sn görünürse bir kez. Tıklama: büyük görünüm açılır.
 * Hata olursa bölüm gizlenir; satış akışını durdurmaz.
 */
import { nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { getOturumUrunKutulari, kaydetUrunKutusuGosterim, kaydetUrunKutusuTiklama } from '../../services/urunSponsorluk';
import Dugme from '../temel/Dugme.vue';

const props = defineProps({ oturumId: { type: [Number, String], required: true } });
const ORAN = 0.5, SURE = 1000;
const urunler = ref([]), kutular = ref([]), buyuk = ref(null), sayildi = new Set(), zaman = new Map();
let izleyici = null;

function temizle() { izleyici?.disconnect(); izleyici = null; zaman.forEach(clearTimeout); zaman.clear(); sayildi.clear(); }
function goruldu(id) {
  zaman.delete(id);
  if (sayildi.has(id)) return;
  if (document.visibilityState === 'hidden') { zaman.set(id, setTimeout(() => goruldu(id), SURE)); return; }
  sayildi.add(id);
  kaydetUrunKutusuGosterim(props.oturumId, id).catch(() => sayildi.delete(id));
}
function izle() {
  if (typeof IntersectionObserver === 'undefined') return;
  izleyici?.disconnect();
  izleyici = new IntersectionObserver((l) => l.forEach((g) => {
    const { urun: id } = g.target.dataset;
    if (g.isIntersecting && g.intersectionRatio >= ORAN) { if (!sayildi.has(id) && !zaman.has(id)) zaman.set(id, setTimeout(() => goruldu(id), SURE)); }
    else { clearTimeout(zaman.get(id)); zaman.delete(id); }
  }), { threshold: [0, ORAN, 1] });
  kutular.value.forEach((k) => k && izleyici.observe(k));
}
watch(() => props.oturumId, async (id) => {
  temizle(); urunler.value = []; buyuk.value = null;
  try { const { data } = await getOturumUrunKutulari(id); if (id !== props.oturumId) return; urunler.value = data?.urunler ?? []; } catch { return; }
  await nextTick(); izle();
}, { immediate: true });
onBeforeUnmount(temizle);

const eslesen = (u) => (u.etken_maddeler ?? []).filter((m) => m.eslesti).map((m) => m.ad).join(', ');
function ac(u) { buyuk.value = u; sayildi.add(String(u.id)); clearTimeout(zaman.get(String(u.id))); kaydetUrunKutusuTiklama(props.oturumId, u.id).catch(() => {}); }
async function don() { buyuk.value = null; await nextTick(); izle(); }
const gorselYok = (u) => { urunler.value = urunler.value.filter((x) => x.id !== u.id); if (buyuk.value?.id === u.id) buyuk.value = null; };
</script>

<template>
  <section v-if="urunler.length" class="sponsor">
    <h3>Sponsorlu ürünler</h3>
    <div v-if="buyuk" class="buyuk">
      <img :src="buyuk.gorsel_url" :alt="buyuk.ad" @error="gorselYok(buyuk)" />
      <div><h2>{{ buyuk.ad }}</h2>
        <template v-if="buyuk.etken_maddeler?.length"><p>İçerdiği etken maddeler</p><ul><li v-for="m in buyuk.etken_maddeler" :key="m.id" :class="{ eslesti: m.eslesti }">{{ m.ad }}<template v-if="m.eslesti">, kiosk bu hastaya önerdi</template></li></ul></template>
        <Dugme tur="bag" @click="don">Ürünlere dön</Dugme></div>
    </div>
    <div v-else class="kutular">
      <button v-for="u in urunler" :key="u.id" ref="kutular" type="button" :data-urun="u.id" :aria-label="`${u.ad}, sponsorlu ürün${eslesen(u) ? `, ${eslesen(u)} içerir` : ''}, büyüt`" @click="ac(u)">
        <img :src="u.gorsel_url" alt="" @error="gorselYok(u)" /><b>{{ u.ad }}</b><em v-if="eslesen(u)">{{ eslesen(u) }} içerir</em>
      </button>
    </div>
  </section>
</template>

<style scoped>
.kutular { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: var(--b2); margin-top: 10px; }
button { display: grid; gap: 6px; align-content: start; font-size: var(--yazi-xs); line-height: 1.25; transition: transform 140ms var(--cikis); }
button:active { transform: scale(0.97); }
.kutular img { width: 100%; aspect-ratio: 4 / 5; object-fit: contain; border-radius: var(--kose-s); background: var(--renk-dolgu); }
b { font-weight: 620; overflow-wrap: anywhere; } em { font-style: normal; font-weight: 600; color: var(--renk-vurgu); }
.buyuk { display: flex; gap: 20px; align-items: center; margin-top: 10px; }
.buyuk img { flex: none; width: 210px; max-height: 280px; object-fit: contain; border-radius: var(--kose-m); background: var(--renk-dolgu); }
p { margin-top: 6px; color: var(--renk-yazi-2); } ul { margin: 6px 0 var(--b4); } .eslesti { font-weight: 640; color: var(--renk-vurgu); }
@media (max-width: 900px) { .kutular { grid-template-columns: repeat(3, minmax(0, 1fr)); } .buyuk { align-items: flex-start; } .buyuk img { width: 130px; } }
</style>
