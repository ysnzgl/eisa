<script setup>
/** Web sitesi ikon adını (Phosphor, PascalCase) çizer. Bilinmeyen ad için Sparkle (site ile aynı). */
import { computed } from 'vue';
import { IKON_YOLLARI } from './ikonYollari';

const props = defineProps({ ad: { type: String, default: '' }, boyut: { type: [Number, String], default: 20 } });
const yollar = computed(() => IKON_YOLLARI[props.ad] ?? IKON_YOLLARI.Sparkle);
</script>

<template>
  <svg class="ws-ikon" viewBox="0 0 256 256" :width="boyut" :height="boyut" fill="currentColor" aria-hidden="true" focusable="false">
    <path v-for="(y, i) in yollar" :key="i" :d="y[0]" :opacity="y[1]" />
  </svg>
</template>

<style scoped>
.ws-ikon { flex: none; }
</style>
