<script setup>
/** Liste ve yönetim ekranlarının şablonu: başlık, süzgeçler, tablo. Kayıt düzenleme Cekmece içinde yapılır. */
import Sahne from './Sahne.vue';

defineProps({ baslik: { type: String, required: true }, alt: { type: String, default: '' } });
</script>

<template>
  <div>
    <Sahne :baslik="baslik" :alt="alt">
      <template v-if="$slots.eylemler" #eylemler><slot name="eylemler" /></template>
      <template v-if="$slots.araclar" #araclar><slot name="araclar" /></template>
      <template v-if="$slots.araclarSag" #araclarSag><slot name="araclarSag" /></template>
    </Sahne>
    <slot name="serit" />
    <div class="govde"><slot /></div>
  </div>
</template>

<style scoped>
.govde { display: grid; gap: var(--b6); padding: 30px var(--kenar) 56px; }
</style>
