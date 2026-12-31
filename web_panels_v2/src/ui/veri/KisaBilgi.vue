<script setup>
/** Balon ve kartlarda başlık + açıklama satırları. */
defineProps({ baslik: { type: String, required: true }, satirlar: { type: Array, default: () => [] } });
</script>

<template><div><h3>{{ baslik }}</h3><p v-for="s in satirlar" :key="s">{{ s }}</p></div></template>

<style scoped>
p { margin-top: 2px; color: var(--ikincil); }
</style>
