<script setup>
/** "Blok ekle" penceresindeki blok tipi kartları. */
import WebSitesiIkon from './WebSitesiIkon.vue';

defineProps({ tipler: { type: Array, required: true } });
const emit = defineEmits(['sec']);
</script>

<template>
  <div class="ws-blok-tipleri">
    <button v-for="t in tipler" :key="t.tip" type="button" @click="emit('sec', t)">
      <span class="ikon"><WebSitesiIkon :ad="t.ikon" :boyut="24" /></span><strong>{{ t.ad }}</strong><span>{{ t.aciklama }}</span>
    </button>
    <p v-if="!tipler.length">Eşleşen blok tipi yok.</p>
  </div>
</template>

<style scoped>
.ws-blok-tipleri { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: var(--b2); }
button { display: grid; justify-items: start; gap: var(--b1); padding: var(--b3); border: 1.5px solid var(--renk-cizgi); border-radius: var(--kose-m); text-align: left; transition: transform 140ms var(--cikis); }
button:active { transform: scale(0.98); }
button span:last-child { color: var(--renk-yazi-2); font-size: var(--yazi-s); }
.ikon { display: grid; place-items: center; width: 40px; height: 40px; border-radius: var(--kose-m); background: var(--renk-dolgu); color: var(--renk-vurgu); }
p { color: var(--renk-yazi-2); }
@media (hover: hover) { button:hover { border-color: var(--renk-vurgu); } }
@media (prefers-reduced-motion: reduce) { button { transition: none; } button:active { transform: none; } }
</style>
