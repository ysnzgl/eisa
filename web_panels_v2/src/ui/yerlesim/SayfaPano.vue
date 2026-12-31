<script setup>
/** Ana sayfa şablonu: koyu sahnede grafik, altında uyarı, özet ve bölümler. */
import Sahne from './Sahne.vue';

defineProps({ baslik: { type: String, required: true }, alt: { type: String, default: '' } });
</script>

<template>
  <div>
    <Sahne :baslik="baslik" :alt="alt">
      <template v-if="$slots.alt" #alt><slot name="alt" /></template>
      <template v-if="$slots.eylemler" #eylemler><slot name="eylemler" /></template>
      <template v-if="$slots.araclar" #araclar><slot name="araclar" /></template>
      <template v-if="$slots.araclarSag" #araclarSag><slot name="araclarSag" /></template>
      <slot name="sahne" />
    </Sahne>
    <slot name="serit" />
    <div class="govde"><slot /></div>
  </div>
</template>

<style scoped>
.govde { display: grid; gap: var(--b7); padding: var(--kenar) var(--kenar) 56px; }
</style>
