<script setup>
/** Ad ve değer çiftleri. ogeler: [{ ad, deger }] */
defineProps({ ogeler: { type: Array, required: true } });
</script>

<template><dl><div v-for="o in ogeler" :key="o.ad"><dt>{{ o.ad }}</dt><dd>{{ o.deger || 'Yok' }}</dd></div></dl></template>

<style scoped>
dl { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 14px; }
dt { font-size: var(--yazi-s); color: var(--renk-yazi-2); } dd { font-weight: 620; overflow-wrap: anywhere; }
</style>
