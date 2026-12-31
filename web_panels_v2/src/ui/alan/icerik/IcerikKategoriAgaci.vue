<script setup>
/**
 * İki seviyeli kategori ağacı. ogeler: [{ id, ad, ust, aktif?, rozetler?: [{ metin, ton }] }]
 * Alt kategorisi olan ana kategoriler açık gelir; alt kategori seçilince üstü açılır.
 */
import { computed, ref, watch } from 'vue';
import Etiket from '../../temel/Etiket.vue';

const props = defineProps({
  ogeler: { type: Array, required: true },
  secili: { type: [Number, String, null], default: null },
  etiket: { type: String, required: true },
  duzenlenir: Boolean,
  bos: { type: String, default: 'Henüz kategori yok.' },
});
const emit = defineEmits(['sec', 'duzenle']);
const acik = ref(new Set());
const kokler = computed(() => props.ogeler.filter((o) => !o.ust));
const cocuklar = (id) => props.ogeler.filter((o) => o.ust === id);
const ac = (id) => { if (!acik.value.has(id)) acik.value = new Set([...acik.value, id]); };
function degistir(id) { const s = new Set(acik.value); if (s.has(id)) s.delete(id); else s.add(id); acik.value = s; }

watch(() => props.ogeler, (liste) => { liste.filter((o) => !o.ust && liste.some((c) => c.ust === o.id)).forEach((o) => ac(o.id)); }, { immediate: true });
watch(() => props.secili, (id) => { const o = props.ogeler.find((x) => x.id === id); if (o?.ust) ac(o.ust); }, { immediate: true });
</script>

<template>
  <nav class="agac" :aria-label="etiket">
    <p v-if="!ogeler.length" class="bos">{{ bos }}</p>
    <ul v-else>
      <li v-for="k in kokler" :key="k.id">
        <div class="satir kok" :class="{ secili: k.id === secili }">
          <button v-if="cocuklar(k.id).length" type="button" class="ok" :class="{ acik: acik.has(k.id) }" :aria-expanded="acik.has(k.id)" :aria-label="`${k.ad} ${acik.has(k.id) ? 'daralt' : 'genişlet'}`" @click="degistir(k.id)"><i aria-hidden="true"></i></button>
          <span v-else class="ok" aria-hidden="true"></span>
          <button type="button" class="ad" :aria-current="k.id === secili ? 'true' : undefined" @click="emit('sec', k.id)">
            <span class="yazi">{{ k.ad }}</span>
            <span class="ek">
              <Etiket v-if="k.aktif === false" metin="pasif" />
              <Etiket v-if="cocuklar(k.id).length" :metin="`${cocuklar(k.id).length} alt`" />
              <Etiket v-for="r in k.rozetler ?? []" :key="r.metin" :metin="r.metin" :ton="r.ton ?? 'notr'" />
            </span>
          </button>
          <button v-if="duzenlenir" type="button" class="duzenle" :aria-label="`${k.ad} düzenle`" @click="emit('duzenle', k.id)">Düzenle</button>
        </div>
        <ul v-if="acik.has(k.id) && cocuklar(k.id).length" class="alt">
          <li v-for="c in cocuklar(k.id)" :key="c.id">
            <div class="satir" :class="{ secili: c.id === secili }">
              <button type="button" class="ad" :aria-current="c.id === secili ? 'true' : undefined" @click="emit('sec', c.id)">
                <span class="yazi">{{ c.ad }}</span>
                <span class="ek">
                  <Etiket v-if="c.aktif === false" metin="pasif" />
                  <Etiket v-for="r in c.rozetler ?? []" :key="r.metin" :metin="r.metin" :ton="r.ton ?? 'notr'" />
                </span>
              </button>
              <button v-if="duzenlenir" type="button" class="duzenle" :aria-label="`${c.ad} düzenle`" @click="emit('duzenle', c.id)">Düzenle</button>
            </div>
          </li>
        </ul>
      </li>
    </ul>
  </nav>
</template>

<style scoped>
.agac ul { display: grid; gap: var(--b1); }
.bos { padding: var(--b4) 0; color: var(--renk-yazi-2); }
.satir { display: flex; align-items: center; gap: var(--b1); border-radius: var(--kose-s); transition: background-color 160ms ease; }
.satir.secili { background: var(--renk-dolgu); }
.ok { flex: none; display: grid; place-items: center; width: 28px; height: 28px; border-radius: var(--kose-s); color: var(--renk-yazi-2); }
.ok i { width: 8px; height: 8px; border: solid currentColor; border-width: 0 2px 2px 0; transform: rotate(-45deg); transition: transform 180ms var(--cikis); }
.ok.acik i { transform: rotate(45deg); }
.ad { flex: 1; min-width: 0; display: grid; gap: var(--b1); padding: 9px var(--b2); text-align: left; border-radius: var(--kose-s); }
.kok .ad .yazi { font-weight: 640; }
.secili .ad .yazi { color: var(--renk-vurgu); }
.yazi { overflow-wrap: anywhere; }
.ek { display: flex; flex-wrap: wrap; gap: var(--b1); }
.ek:empty { display: none; }
.duzenle { flex: none; padding: 6px var(--b2); border-radius: var(--kose-s); color: var(--bag); font-size: var(--yazi-s); font-weight: 650; text-decoration: underline; text-underline-offset: 4px; }
.alt { margin: var(--b1) 0 var(--b2) 13px; padding-left: var(--b3); border-left: 2px solid var(--renk-cizgi); }
.alt .ad { font-size: var(--yazi-s); }
.ad:focus-visible, .ok:focus-visible, .duzenle:focus-visible { outline: 3px solid var(--odak); outline-offset: 2px; }
@media (hover: hover) { .satir:not(.secili):hover { background: var(--renk-dolgu); } }
@media (prefers-reduced-motion: reduce) { .ok i { transition: none; } }
</style>
