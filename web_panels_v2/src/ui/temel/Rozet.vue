<script setup>
/** Bekleyen iş sayısı. Sıfırsa görünmez. */
defineProps({ sayi: { type: Number, default: 0 } });
</script>

<template><span v-if="sayi > 0" class="rozet" :aria-label="`${sayi} bekliyor`">{{ sayi > 99 ? '99+' : sayi }}</span></template>

<style scoped>
.rozet { display: inline-grid; place-items: center; min-width: 21px; height: 21px; padding: 0 6px; border-radius: var(--kose-tam); background: var(--renk-vurgu); color: var(--renk-vurgu-yazi); font-size: var(--yazi-xs); font-weight: 650; line-height: 1; }
</style>
