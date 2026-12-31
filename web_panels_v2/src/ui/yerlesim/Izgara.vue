<script setup>
/** Bölümleri yan yana dizer. duzen: esit2 | esit3 | esit4 | genisDar | satir (yatay) | yigin (dikey) */
defineProps({ duzen: { type: String, default: 'esit2', validator: (v) => ['esit2', 'esit3', 'esit4', 'genisDar', 'satir', 'yigin'].includes(v) } });
</script>

<template><div class="izgara" :class="duzen"><slot /></div></template>

<style scoped>
.izgara { display: grid; gap: var(--b7) 60px; }
.izgara > :deep(*) { min-width: 0; }
.esit2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.esit3 { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 36px; }
.esit4 { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 36px; }
.genisDar { grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr); }
.satir { display: flex; flex-wrap: wrap; align-items: end; gap: var(--b3); }
.yigin { gap: var(--b4); }
@media (max-width: 1240px) { .esit4 { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 1100px) { .genisDar, .esit3 { grid-template-columns: minmax(0, 1fr); } }
@media (max-width: 900px) { .esit2, .esit4 { grid-template-columns: minmax(0, 1fr); } }
</style>
