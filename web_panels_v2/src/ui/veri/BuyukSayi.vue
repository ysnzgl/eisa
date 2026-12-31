<script setup>
/** Tek büyük sayı ve açıklaması. */
import Sayi from '../temel/Sayi.vue';

defineProps({ sayi: { type: [Number, String], required: true }, ad: { type: String, required: true }, alt: { type: String, default: '' } });
</script>

<template><div><strong><Sayi :deger="sayi" /></strong><p>{{ ad }}</p><p v-if="alt" class="alt">{{ alt }}</p></div></template>

<style scoped>
strong { display: block; font-size: var(--yazi-buyuk-sayi); line-height: 1; font-weight: 720; font-stretch: 112%; letter-spacing: -0.03em; }
.alt { margin-top: var(--b3); font-weight: 640; }
</style>
