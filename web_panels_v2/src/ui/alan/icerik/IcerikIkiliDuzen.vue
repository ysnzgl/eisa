<script setup>
/** Solda dar yan sütun (ör. kategori ağacı), sağda geniş içerik. Dar ekranda alt alta dizilir. */
defineProps({ yanEtiket: { type: String, default: '' } });
</script>

<template>
  <div class="ikili">
    <aside class="yan" :aria-label="yanEtiket || undefined"><slot name="yan" /></aside>
    <div class="ana"><slot /></div>
  </div>
</template>

<style scoped>
.ikili { display: grid; grid-template-columns: minmax(260px, 340px) minmax(0, 1fr); gap: var(--b6); align-items: start; }
.yan, .ana { min-width: 0; }
.ana { display: grid; gap: var(--b5); }
@media (max-width: 900px) { .ikili { grid-template-columns: minmax(0, 1fr); gap: var(--b5); } }
</style>
