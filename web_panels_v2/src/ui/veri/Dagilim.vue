<script setup>
/** Sıralı dağılım. satirlar: [{ id, ad, sayi }]; satıra basınca `sec` olayı satırı verir. */
import { computed } from 'vue';
import Durum from '../temel/Durum.vue';

const props = defineProps({ baslik: { type: String, required: true }, satirlar: { type: Array, required: true }, sinir: { type: Number, default: 10 }, yukleniyor: Boolean });
defineEmits(['sec']);
const liste = computed(() => props.satirlar.slice(0, props.sinir));
const enCok = computed(() => Math.max(1, ...liste.value.map((s) => s.sayi)));
</script>

<template>
  <div class="dagilim">
    <h3>{{ baslik }}</h3>
    <Durum v-if="!liste.length" :tur="yukleniyor ? 'yukleniyor' : 'bos'" :metin="yukleniyor ? 'Yükleniyor' : 'Henüz veri yok.'" />
    <ol v-else><li v-for="s in liste" :key="s.id ?? s.ad"><button type="button" @click="$emit('sec', s)"><span class="ad"><span :title="s.ad">{{ s.ad }}</span><b>{{ s.sayi.toLocaleString('tr-TR') }}</b></span><i :style="{ transform: `scaleX(${s.sayi / enCok})` }"></i></button></li></ol>
  </div>
</template>

<style scoped>
h3 { margin-bottom: var(--b2); }
button { display: block; width: 100%; padding: 7px 0; }
.ad { display: flex; justify-content: space-between; gap: 10px; font-size: var(--yazi-s); }
.ad > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
b { font-weight: 640; }
i { display: block; height: 7px; margin-top: 5px; border-radius: var(--kose-s); background: var(--renk-halka); transform-origin: left; transition: transform 320ms var(--cikis); }
li:first-child i { background: var(--renk-vurgu); }
@media (hover: hover) { button:hover .ad > span { text-decoration: underline; text-underline-offset: 3px; } }
@media (prefers-reduced-motion: reduce) { i { transition: none; } }
</style>
