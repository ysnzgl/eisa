<script setup>
/** Sayfa içindeki düz metin. ton: normal | soluk | dikkat | hata | olumlu; `kalin` vurgular, `kucuk` küçültür, `satirlar` satır sonlarını korur. */
defineProps({ ton: { type: String, default: 'normal', validator: (v) => ['normal', 'soluk', 'dikkat', 'hata', 'olumlu'].includes(v) }, kalin: Boolean, kucuk: Boolean, satirlar: Boolean });
</script>

<template><p class="metin" :class="[ton, { kalin, kucuk, satirlar }]" :role="ton === 'hata' ? 'alert' : undefined"><slot /></p></template>

<style scoped>
.metin { overflow-wrap: anywhere; }
.soluk { color: var(--renk-yazi-2); }
.dikkat { padding: var(--b3) var(--b4); border-radius: var(--kose-s); background: var(--renk-dikkat-zemin); }
.hata { color: var(--renk-vurgu); font-weight: 620; }
.olumlu { color: var(--renk-olumlu); font-weight: 620; }
.kalin { font-weight: 660; }
.kucuk { font-size: var(--yazi-s); }
.satirlar { white-space: pre-line; }
</style>
