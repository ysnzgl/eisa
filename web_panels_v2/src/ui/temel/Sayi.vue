<script setup>
/** Değişince eskisi yukarı çıkan, yenisi alttan gelen sayı. */
import { computed } from 'vue';

const props = defineProps({ deger: { type: [Number, String], default: 0 } });
const metin = computed(() => (typeof props.deger === 'number' ? props.deger.toLocaleString('tr-TR') : props.deger));
</script>

<template><span class="sayi"><Transition name="don"><span :key="metin">{{ metin }}</span></Transition></span></template>

<style scoped>
.sayi { display: inline-grid; }
.sayi > span { grid-area: 1 / 1; }
.don-enter-active, .don-leave-active { transition: transform 240ms var(--cikis), opacity 240ms var(--cikis); }
.don-enter-from { transform: translateY(60%); opacity: 0; }
.don-leave-to { transform: translateY(-60%); opacity: 0; }
@media (prefers-reduced-motion: reduce) { .don-enter-from, .don-leave-to { transform: none; } }
</style>
