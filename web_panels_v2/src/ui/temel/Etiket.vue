<script setup>
/** Kısa durum etiketi. ton: notr | olumlu | dikkat | tehlike | vurgu */
defineProps({ metin: { type: [String, Number], required: true }, ton: { type: String, default: 'notr', validator: (v) => ['notr', 'olumlu', 'dikkat', 'tehlike', 'vurgu'].includes(v) } });
</script>

<template><span class="etiket" :class="ton">{{ metin }}</span></template>

<style scoped>
.etiket { display: inline-flex; align-items: center; min-height: 26px; padding: 3px 9px; border-radius: var(--kose-s); background: var(--renk-dolgu); color: var(--renk-yazi); font-size: var(--yazi-xs); font-weight: 640; white-space: nowrap; }
.olumlu { background: var(--renk-olumlu-zemin); color: var(--renk-olumlu); }
.dikkat { background: var(--renk-dikkat-zemin); color: var(--renk-yazi); }
.tehlike { background: var(--renk-vurgu); color: var(--renk-vurgu-yazi); }
.vurgu { background: var(--renk-sahne); color: var(--renk-sahne-yazi); }
</style>
