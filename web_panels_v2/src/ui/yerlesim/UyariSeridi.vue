<script setup>
/** Sahnenin altındaki sarı bilgi satırı. */
defineProps({ metin: { type: String, required: true } });
</script>

<template><div class="uyari" role="status"><p>{{ metin }}</p><div><slot /></div></div></template>

<style scoped>
.uyari { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: var(--b2) var(--b5); padding: 14px var(--kenar); background: var(--renk-dikkat-zemin); }
p { font-weight: 640; }
div > div { display: flex; flex-wrap: wrap; gap: var(--b2) 28px; }
</style>
