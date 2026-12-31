<script setup>
/** Yönetici ve editör yan menüsü. Açık gruplar tarayıcıda hatırlanır, bulunulan ekranın grubu kendiliğinden açılır. */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import { sayaclar } from '../../composables/useKabuk';
import { aktifMi } from '../../menu';
import logo from '../../varlik/eisa_logo.svg';
import Dugme from '../temel/Dugme.vue';
import Rozet from '../temel/Rozet.vue';
import MenuBagi from './MenuBagi.vue';

const props = defineProps({ gruplar: { type: Array, required: true }, rol: { type: String, required: true }, yardimYeni: Boolean });
defineEmits(['yardim', 'cikis']);
const ANAHTAR = 'eisa-nav-acik-gruplar', route = useRoute(), mobilAcik = ref(false);
const oku = () => { try { return JSON.parse(localStorage.getItem(ANAHTAR) || '[]'); } catch { return []; } };
const acik = ref(new Set(oku()));
const degis = (ad, ac = !acik.value.has(ad)) => {
  const y = new Set(acik.value); if (ac) y.add(ad); else y.delete(ad); acik.value = y;
  try { localStorage.setItem(ANAHTAR, JSON.stringify([...y])); } catch { /* gizli pencere */ }
};
watch(() => route.path, (yol) => { mobilAcik.value = false; const g = props.gruplar.find((x) => x.ad && x.ogeler.some((o) => aktifMi(o, yol))); if (g && !acik.value.has(g.ad)) degis(g.ad, true); }, { immediate: true });
const rozet = (g) => g.ogeler.reduce((t, o) => t + (sayaclar[o.rozet] ?? 0), 0);
const toplam = computed(() => props.gruplar.reduce((t, g) => t + rozet(g), 0));
const tus = (e) => { if (e.key === 'Escape') mobilAcik.value = false; };
onMounted(() => window.addEventListener('keydown', tus));
onBeforeUnmount(() => window.removeEventListener('keydown', tus));
</script>

<template>
  <div class="tutucu">
    <header><img :src="logo" alt="e-isa" /><Dugme :aria-expanded="mobilAcik" @click="mobilAcik = !mobilAcik">Menü<Rozet :sayi="toplam" /></Dugme></header>
    <div v-if="mobilAcik" class="perde" @click="mobilAcik = false"></div>
    <aside :class="{ acik: mobilAcik }">
      <RouterLink to="/" class="logo"><img :src="logo" alt="e-isa ana sayfa" /></RouterLink>
      <nav aria-label="Menü">
        <template v-for="(g, i) in gruplar" :key="i">
          <div v-if="g.ad" class="grup" :class="{ acik: acik.has(g.ad) }">
            <button type="button" :aria-expanded="acik.has(g.ad)" @click="degis(g.ad)"><span>{{ g.ad }}</span><Rozet v-if="!acik.has(g.ad)" :sayi="rozet(g)" /><svg viewBox="0 0 10 6" aria-hidden="true"><path d="m1 1 4 4 4-4" /></svg></button>
            <div class="ic"><div><MenuBagi v-for="o in g.ogeler" :key="o.yol" :oge="o" :aktif="aktifMi(o, route.path)" /></div></div>
          </div>
          <template v-else><MenuBagi v-for="o in g.ogeler" :key="o.yol" :oge="o" :aktif="aktifMi(o, route.path)" /></template>
        </template>
      </nav>
      <div class="alt"><p>{{ rol }}</p><Dugme @click="$emit('yardim')">Yardım<i v-if="yardimYeni" class="yeni"><span class="gizli">yenilik var</span></i></Dugme><Dugme @click="$emit('cikis')">Çıkış</Dugme></div>
    </aside>
  </div>
</template>

<style scoped>
.tutucu { display: contents; }
header { display: none; }
aside { display: grid; grid-template-rows: auto minmax(0, 1fr) auto; height: 100dvh; background: var(--renk-yuzey); border-right: 1px solid var(--renk-cizgi); }
.logo { padding: 20px 22px 14px; } .logo img { display: block; width: 104px; }
nav { overflow: auto; padding: 0 12px var(--b4); }
.grup > button { display: flex; align-items: center; gap: 10px; width: 100%; min-height: 42px; padding: 9px 10px; border-radius: var(--kose-s); font-weight: 620; } .grup > button > span:first-child { flex: 1; }
svg { width: 10px; fill: none; stroke: currentColor; stroke-width: 1.8; transition: transform 200ms var(--cikis); } .acik > button svg { transform: rotate(180deg); }
.ic { display: grid; grid-template-rows: 0fr; visibility: hidden; transition: grid-template-rows 220ms var(--cikis), visibility 220ms; } .acik > .ic { grid-template-rows: 1fr; visibility: visible; }
.ic > div { overflow: hidden; padding-left: var(--b2); }
.alt { display: grid; grid-template-columns: 1fr 1fr; gap: var(--b2); padding: 14px var(--b4) 18px; border-top: 1px solid var(--renk-cizgi); } .alt p { grid-column: 1 / -1; font-weight: 620; }
.yeni { width: 8px; height: 8px; border-radius: 50%; background: var(--renk-vurgu); }
@media (hover: hover) { .grup > button:hover { background: var(--renk-dolgu); } }
@media (max-width: 900px) {
  header { display: flex; align-items: center; justify-content: space-between; padding: 9px var(--kenar); background: var(--renk-yuzey); } header img { width: 88px; }
  .perde { position: fixed; inset: 0; z-index: 29; background: var(--renk-perde); }
  aside { position: fixed; inset: 0 auto 0 0; z-index: 30; width: min(300px, 86vw); transform: translateX(-100%); visibility: hidden; transition: transform 280ms var(--cekmece), visibility 280ms; } aside.acik { transform: none; visibility: visible; }
}
@media (prefers-reduced-motion: reduce) { .ic, svg, aside { transition: none; } }
</style>
