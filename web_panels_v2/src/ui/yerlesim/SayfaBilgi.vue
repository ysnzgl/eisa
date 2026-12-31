<script setup>
/** Tek mesajlık sayfa: bulunamadı, henüz taşınmadı. */
defineProps({ baslik: { type: String, required: true }, metin: { type: String, required: true } });
</script>

<template><section class="bilgi"><h1>{{ baslik }}</h1><p>{{ metin }}</p><div><slot /></div></section></template>

<style scoped>
.bilgi { display: grid; align-content: center; gap: var(--b4); min-height: 60dvh; padding: var(--b6) var(--kenar); max-width: 760px; }
p { font-size: var(--yazi-l); color: var(--renk-yazi-2); max-width: 60ch; }
div { display: flex; flex-wrap: wrap; gap: 10px; margin-top: var(--b2); }
</style>
