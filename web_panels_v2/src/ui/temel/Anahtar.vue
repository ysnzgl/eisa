<script setup>
/** Grafik açıklaması. ogeler: [{ renk, ad }]; renk adları grafiklerle ortaktır. */
defineProps({ ogeler: { type: Array, required: true } });
</script>

<template><ul class="anahtar"><li v-for="o in ogeler" :key="o.ad"><i :class="o.renk"></i>{{ o.ad }}</li></ul></template>

<style scoped>
.anahtar { display: flex; flex-wrap: wrap; gap: 6px 26px; color: var(--ikincil); }
li { display: flex; align-items: center; gap: 9px; }
i { width: 12px; height: 12px; border-radius: 50%; }
.dolu { background: var(--renk-sahne-yazi); } .dikkat { background: var(--renk-dikkat); }
.halka { box-shadow: inset 0 0 0 2px var(--renk-halka); } .dikkat-halka { box-shadow: inset 0 0 0 2.5px var(--renk-dikkat); } .sonuk { box-shadow: inset 0 0 0 1.5px var(--renk-sahne-3); }
.vurgu { background: var(--renk-vurgu); } .soluk { background: var(--renk-soluk-seri); } .dikkat-2 { background: var(--renk-dikkat-2); }
</style>
