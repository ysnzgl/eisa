<script setup>
/** Sahnenin altındaki ana sayılar. ogeler: [{ id, ad, sayi, alt?, dikkat?, tiklanir? }] */
import Sayi from '../temel/Sayi.vue';

defineProps({ ogeler: { type: Array, required: true } });
defineEmits(['sec']);
</script>

<template>
  <div class="ozet">
    <component :is="o.tiklanir ? 'button' : 'div'" v-for="o in ogeler" :key="o.id" :type="o.tiklanir ? 'button' : undefined" @click="o.tiklanir && $emit('sec', o)">
      <span>{{ o.ad }}</span><strong><Sayi :deger="o.sayi" /></strong><small v-if="o.alt" :class="{ dikkat: o.dikkat }">{{ o.alt }}</small>
    </component>
  </div>
</template>

<style scoped>
.ozet { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: var(--b5); padding: 26px var(--kenar); border-bottom: 1px solid var(--renk-cizgi); background: var(--renk-yuzey); }
.ozet > * { align-self: start; display: block; }
span { color: var(--renk-yazi-2); } strong { display: block; font-size: var(--yazi-sayi); line-height: 1.1; font-weight: 720; font-stretch: 110%; letter-spacing: -0.02em; }
strong :deep(span) { color: var(--renk-yazi); }
small { font-size: var(--yazi-s); color: var(--renk-yazi-2); } .dikkat { font-weight: 600; color: var(--renk-vurgu); }
@media (max-width: 900px) { .ozet { grid-template-columns: 1fr 1fr; } }
</style>
