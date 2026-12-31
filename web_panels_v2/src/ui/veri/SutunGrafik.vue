<script setup>
/**
 * Günlük sütun grafiği. seriler: [{ anahtar, ad, renk: vurgu | soluk | dikkat-2 }], sutunlar: [{ id, etiket, baslik, degerler }].
 * `yigin` serileri üst üste, değilse yan yana çizer. Sütuna basınca `sec` olayı sütunu verir.
 */
import { computed } from 'vue';
import Anahtar from '../temel/Anahtar.vue';
import Durum from '../temel/Durum.vue';

const props = defineProps({ seriler: { type: Array, required: true }, sutunlar: { type: Array, required: true }, yigin: Boolean, yukleniyor: Boolean, hata: { type: String, default: '' } });
defineEmits(['sec']);
const toplam = (c) => props.seriler.reduce((t, s) => t + (c.degerler[s.anahtar] ?? 0), 0);
const enCok = computed(() => Math.max(1, ...props.sutunlar.map((c) => (props.yigin ? toplam(c) : Math.max(...props.seriler.map((s) => c.degerler[s.anahtar] ?? 0))))));
const oku = (c) => `${c.baslik}: ${props.seriler.map((s) => `${(c.degerler[s.anahtar] ?? 0).toLocaleString('tr-TR')} ${s.ad.toLocaleLowerCase('tr-TR')}`).join(', ')}`;
const etiketGoster = (i) => props.sutunlar.length <= 7 || i % 2 === 0;
</script>

<template>
  <div>
    <Anahtar :ogeler="seriler" />
    <Durum v-if="hata" tur="hata" :metin="hata" />
    <Durum v-else-if="!sutunlar.length" tur="yukleniyor" metin="Yükleniyor" />
    <div v-else class="grafik" :class="{ uzun: sutunlar.length > 7 }" :aria-busy="yukleniyor || undefined">
      <button v-for="(c, i) in sutunlar" :key="i" type="button" :title="oku(c)" :aria-label="oku(c)" @click="$emit('sec', c)">
        <span v-if="yigin" class="kule" :style="{ transform: `scaleY(${toplam(c) / enCok})` }"><i v-for="s in [...seriler].reverse()" :key="s.anahtar" :class="s.renk" :style="{ flex: `${c.degerler[s.anahtar] ?? 0} 0 0` }"></i></span>
        <span v-else class="yan"><i v-for="s in seriler" :key="s.anahtar" :class="s.renk" :style="{ transform: `scaleY(${(c.degerler[s.anahtar] ?? 0) / enCok})` }"></i></span>
        <small :class="{ ara: i % 10 !== 0 }">{{ etiketGoster(i) ? c.etiket : '' }}</small>
      </button>
    </div>
  </div>
</template>

<style scoped>
.grafik { display: flex; gap: 5px; height: 214px; margin-top: 18px; }
button { flex: 1 1 0; min-width: 0; display: grid; grid-template-rows: minmax(0, 1fr) 22px; gap: 6px; border-radius: var(--kose-s); }
.kule { display: flex; flex-direction: column; gap: 1px; width: min(78%, 40px); margin: 0 auto; transform-origin: bottom; transition: transform 320ms var(--cikis); }
.yan { display: flex; justify-content: center; align-items: flex-end; gap: 2px; }
.yan i { width: min(42%, 18px); height: 100%; transform-origin: bottom; transition: transform 320ms var(--cikis); }
small { text-align: center; font-size: var(--yazi-xs); color: var(--renk-yazi-2); white-space: nowrap; }
.vurgu { background: var(--renk-vurgu); } .soluk { background: var(--renk-soluk-seri); } .dikkat-2 { background: var(--renk-dikkat-2); }
@media (hover: hover) { button:hover { background: var(--renk-dolgu); } }
@media (max-width: 900px) { .grafik { gap: 1px; height: 180px; } .uzun .ara { visibility: hidden; } }
@media (prefers-reduced-motion: reduce) { .kule, .yan i { transition: none; } }
</style>
