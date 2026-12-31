<script setup>
/** PDF gibi tarayıcının kendisi gösterebildiği belgeyi pencere içinde açar. kaynak: blob veya dosya adresi. */
defineProps({ kaynak: { type: String, required: true }, baslik: { type: String, required: true } });
</script>

<template><iframe class="cerceve" :src="kaynak" :title="baslik"></iframe></template>

<style scoped>
.cerceve { display: block; width: 100%; height: 70dvh; border: 0; border-radius: var(--kose-s); background: var(--renk-dolgu); }
</style>
