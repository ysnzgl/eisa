<script setup>
/**
 * Panelin imza grafiği: her kayıt bir noktadır, görünüm değişince aynı nokta yeni yerine gider.
 *   duzen="zaman": noktalar { id, renk, etiket, saat, serit }, seritler [{ id, ad, not?, son? }], aralik [bas, son], simdi
 *   duzen="sutun": noktalar { id, renk, etiket, sutun }, sutunlar [{ etiket, baslik }]; sütuna basınca `sutunSec`
 *   duzen="grup":  noktalar { id, renk, etiket, grup }, grupSirasi [ad]
 * renk: dolu | halka | dikkat | dikkat-halka | sonuk. Noktaya basınca #balon="{ nokta, kapat }" açılır.
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { grupYerleri, sutunYerleri, zamanYerleri } from './noktaYerlesimi';

const props = defineProps({ noktalar: { type: Array, required: true }, duzen: { type: String, required: true }, seritler: { type: Array, default: () => [] }, sutunlar: { type: Array, default: () => [] }, grupSirasi: { type: Array, default: () => [] }, aralik: { type: Array, default: () => [8, 20] }, simdi: { type: Number, default: null }, etiket: { type: String, required: true } });
const emit = defineEmits(['sutunSec']);
const el = ref(null), G = ref(0), seciliId = ref(null), EKSEN = 28;
let izleyici;

const Y = computed(() => (props.duzen === 'zaman' ? (props.seritler.length > 1 ? props.seritler.length * 106 : 150) : 196));
const saatler = computed(() => { const [b, s] = props.aralik, adim = G.value < 600 ? 4 : 2, l = []; for (let x = Math.ceil(b); x <= s; x += adim) l.push(x); return l; });
const oran = (s) => ((s - props.aralik[0]) / (props.aralik[1] - props.aralik[0])) * 100;
const gruplar = computed(() => {
  const m = new Map(props.grupSirasi.map((a) => [a, []]));
  for (const n of props.noktalar) { if (!m.has(n.grup)) m.set(n.grup, []); m.get(n.grup).push(n); }
  return [...m].filter(([, l]) => l.length).map(([ad, noktalar]) => ({ ad, noktalar }));
});
const yerlesim = computed(() => {
  if (!G.value) return { yer: new Map(), etiketler: [], yukseklik: Y.value };
  if (props.duzen === 'grup') return grupYerleri(gruplar.value, { G: G.value });
  const yer = props.duzen === 'zaman' ? zamanYerleri(props.noktalar, props.seritler, { G: G.value, Y: Y.value, bas: props.aralik[0], son: props.aralik[1] }) : sutunYerleri(props.noktalar, props.sutunlar.length, { G: G.value, Y: Y.value });
  return { yer, etiketler: [], yukseklik: Y.value + EKSEN };
});
const cizilen = computed(() => props.noktalar.filter((n) => yerlesim.value.yer.has(n.id)));
const stil = (n, i) => { const p = yerlesim.value.yer.get(n.id); return { transform: `translate(${p.x}px, ${p.y}px) scale(${p.olcek})`, transitionDelay: `${(i % 12) * 12}ms` }; };
const secili = computed(() => cizilen.value.find((n) => n.id === seciliId.value) ?? null);
const balon = computed(() => { if (!secili.value) return null; const p = yerlesim.value.yer.get(secili.value.id), sol = Math.max(0, Math.min(p.x - 131, G.value - 276)); return { left: `${sol}px`, top: `${p.y + 26}px`, transformOrigin: `${p.x - sol + 7}px -8px` }; });

const kapat = (odakla = false) => { const id = seciliId.value; seciliId.value = null; if (odakla === true && id !== null) nextTick(() => el.value?.querySelector(`[data-id="${CSS.escape(String(id))}"]`)?.focus()); };
const sec = (n) => { seciliId.value = seciliId.value === n.id ? null : n.id; };
const disari = (e) => { if (!e.target.closest?.('.nokta, .balon')) kapat(); };
/* Noktalar tek sekme durağıdır; içeride ok tuşlarıyla gezilir. */
const gez = (e) => {
  if (e.key === 'Escape') { if (seciliId.value !== null) kapat(true); return; }
  const yon = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!yon || !e.target.classList.contains('nokta')) return;
  e.preventDefault(); const l = [...el.value.querySelectorAll('.nokta')]; l[(l.indexOf(e.target) + yon + l.length) % l.length].focus();
};
watch(() => props.duzen, () => kapat());
onMounted(() => { G.value = el.value.clientWidth; izleyici = new ResizeObserver(() => { G.value = el.value?.clientWidth ?? G.value; }); izleyici.observe(el.value); document.addEventListener('click', disari); });
onBeforeUnmount(() => { izleyici?.disconnect(); document.removeEventListener('click', disari); });
</script>

<template>
  <div ref="el" class="alan" role="group" :aria-label="`${etiket}. Noktalar arasında ok tuşlarıyla gezin.`" :style="{ height: `${yerlesim.yukseklik}px` }" @keydown="gez">
    <template v-if="duzen === 'zaman'">
      <div v-for="(s, i) in seritler" :key="s.id" class="serit" :style="{ top: `${(Y - 6) / seritler.length * (i + 1) - 26}px`, width: `${oran(s.son ?? simdi ?? aralik[1])}%` }"><span>{{ s.ad }}</span><span v-if="s.not" class="not">{{ s.not }}</span></div>
      <span v-for="s in saatler" :key="s" class="eksen" :class="{ ilk: s === aralik[0], son: s === aralik[1] }" :style="{ left: `${oran(s)}%` }">{{ s }}:00</span>
      <div v-if="simdi !== null && simdi >= aralik[0] && simdi <= aralik[1]" class="simdi" :style="{ left: `${oran(simdi)}%` }"></div>
    </template>
    <template v-else-if="duzen === 'sutun'">
      <button v-for="(s, i) in sutunlar" :key="i" type="button" class="sutun" :style="{ left: `${(i / sutunlar.length) * 100}%`, width: `${100 / sutunlar.length}%` }" :title="s.baslik" :aria-label="s.baslik" @click="emit('sutunSec', s)"><span :class="{ ara: sutunlar.length > 7 && i % 5 }">{{ s.etiket }}</span></button>
    </template>
    <span v-for="g in yerlesim.etiketler" v-else :key="g.ad" class="grup" :style="{ transform: `translate(${g.x}px, ${g.y}px)` }">{{ g.ad }} <small>{{ g.sayi }}</small></span>

    <!-- Etiket düzene göre değişmez; değişseydi nokta yeniden yaratılır ve hareket kaybolurdu. -->
    <component :is="$slots.balon ? 'button' : 'span'" v-for="(n, i) in cizilen" :key="n.id" class="nokta" :class="[n.renk, { secili: n.id === seciliId, sabit: duzen === 'sutun' }]" :style="stil(n, i)" :data-id="n.id"
      v-bind="$slots.balon && duzen !== 'sutun' ? { type: 'button', tabindex: i ? -1 : 0, 'aria-label': n.etiket, onClick: () => sec(n) } : { 'aria-hidden': true, tabindex: -1 }" />
    <div v-if="secili" :key="secili.id" class="balon" :style="balon"><slot name="balon" :nokta="secili" :kapat="kapat" /></div>
  </div>
</template>

<style scoped>
.alan { position: relative; margin-top: 20px; }
.nokta { position: absolute; left: 0; top: 0; width: 14px; height: 14px; border-radius: 50%; opacity: 1; transition: transform 620ms var(--gecis), opacity 260ms ease; }
@starting-style { .nokta { opacity: 0; } }
.nokta::after { content: ''; position: absolute; inset: 0; border-radius: 50%; transition: background-color 200ms ease, box-shadow 200ms ease; }
.dolu::after { background: var(--renk-sahne-yazi); } .dikkat::after { background: var(--renk-dikkat); }
.halka::after { box-shadow: inset 0 0 0 2px var(--renk-halka); } .dikkat-halka::after { box-shadow: inset 0 0 0 2.5px var(--renk-dikkat); } .sonuk::after { box-shadow: inset 0 0 0 1.5px var(--renk-sahne-3); }
.secili::after { box-shadow: 0 0 0 3px var(--renk-sahne), 0 0 0 5px var(--renk-sahne-yazi); }
span.nokta, .sabit { pointer-events: none; }
.serit { position: absolute; left: 0; display: flex; justify-content: space-between; gap: var(--b3); padding-top: 5px; border-top: 2px solid var(--renk-sahne-2); font-size: var(--yazi-s); color: var(--renk-sahne-yazi-2); white-space: nowrap; }
.serit span { position: relative; z-index: 1; padding-right: 6px; background: var(--renk-sahne); }
.serit .not { color: var(--renk-dikkat); }
.eksen { position: absolute; bottom: 0; transform: translateX(-50%); font-size: var(--yazi-xs); color: var(--renk-sahne-yazi-2); }
.ilk { transform: none; } .eksen.son { transform: translateX(-100%); }
.simdi { position: absolute; top: 0; bottom: 26px; width: 2px; background: var(--renk-dikkat); }
.sutun { position: absolute; top: 0; bottom: 0; display: grid; align-items: end; justify-items: center; border-radius: var(--kose-s); font-size: var(--yazi-xs); color: var(--renk-sahne-yazi-2); white-space: nowrap; }
.grup { position: absolute; left: 0; top: 0; font-weight: 620; white-space: nowrap; } .grup small { font-size: inherit; font-weight: 450; color: var(--renk-sahne-yazi-2); }
.balon { position: absolute; z-index: 20; display: grid; gap: var(--b3); width: 276px; padding: var(--b4) 18px; border-radius: var(--kose-m); background: var(--renk-yuzey); color: var(--renk-yazi); box-shadow: var(--golge-acilir); transition: opacity 170ms var(--cikis), transform 170ms var(--cikis);
  --dugme-zemin: var(--renk-dolgu); --dugme-zemin-2: var(--renk-dolgu-2); --dugme-yazi: var(--renk-yazi); --ikincil: var(--renk-yazi-2); --bag: var(--renk-vurgu); --odak: var(--renk-vurgu); }
@starting-style { .balon { opacity: 0; transform: scale(0.95); } }
@media (hover: hover) { .sutun:hover { background: var(--renk-parlak); } }
@media (max-width: 900px) { .ara { visibility: hidden; } }
@media (prefers-reduced-motion: reduce) { .nokta { transition: opacity 260ms ease; } @starting-style { .balon { transform: none; } } }
</style>
