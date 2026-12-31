<script setup>
/** Çok adımlı formun adım göstergesi. adimlar: ['Bilgiler', ...]; aktif 0'dan başlar. `gecilebilir` ise tamamlanan adıma dönülebilir. */
defineProps({ adimlar: { type: Array, required: true }, aktif: { type: Number, required: true }, gecilebilir: Boolean });
defineEmits(['sec']);
</script>

<template>
  <ol class="adimlar">
    <li v-for="(ad, i) in adimlar" :key="ad" :class="{ aktif: i === aktif, bitti: i < aktif }" :aria-current="i === aktif ? 'step' : undefined">
      <button v-if="gecilebilir && i < aktif" type="button" @click="$emit('sec', i)"><b>{{ i + 1 }}</b>{{ ad }}</button>
      <span v-else><b>{{ i + 1 }}</b>{{ ad }}</span>
    </li>
  </ol>
</template>

<style scoped>
.adimlar { display: flex; flex-wrap: wrap; gap: var(--b2); }
li > * { display: inline-flex; align-items: center; gap: var(--b2); min-height: 38px; padding: 6px 12px 6px 6px; border-radius: var(--kose-tam); background: var(--renk-dolgu); color: var(--renk-yazi-2); font-weight: 620; }
b { display: inline-grid; place-items: center; width: 26px; height: 26px; border-radius: 50%; background: var(--renk-yuzey); font-size: var(--yazi-xs); }
.aktif > * { background: var(--renk-vurgu); color: var(--renk-vurgu-yazi); }
.aktif b { color: var(--renk-vurgu); }
.bitti > * { color: var(--renk-yazi); }
</style>
