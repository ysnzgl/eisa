<script setup>
/** Eczanenin diğer eczaneler arasındaki yeri. */
import { computed } from 'vue';

const props = defineProps({ ad: { type: String, required: true }, sira: { type: Number, required: true }, toplam: { type: Number, required: true } });
const yer = computed(() => (props.toplam > 1 ? ((props.sira - 1) / (props.toplam - 1)) * 100 : 0));
</script>

<template><div class="sira"><p>{{ ad }} <b>{{ sira }}. sıradasınız</b></p><div class="cetvel"><i :style="{ left: `calc(${yer}% - ${yer * 0.04}px)` }"></i></div><div class="uc"><span>1.</span><span>{{ toplam }}.</span></div></div></template>

<style scoped>
.sira { padding: 6px 0 18px; }
p { font-size: var(--yazi-l); } b { font-weight: 700; }
.cetvel { position: relative; height: 12px; margin-top: var(--b3); background: repeating-linear-gradient(90deg, var(--renk-soluk-seri) 0 1px, transparent 1px calc(100% / 53)); }
i { position: absolute; top: -6px; bottom: -6px; width: 4px; border-radius: var(--kose-s); background: var(--renk-vurgu); }
.uc { display: flex; justify-content: space-between; margin-top: var(--b2); font-size: var(--yazi-xs); color: var(--renk-yazi-2); }
</style>
