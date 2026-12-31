<script setup>
/** Kısa liste. ogeler: [{ id, on?, baslik, alt?, son? }]. Sağdaki düğme: #eylem="{ oge }". Yeni gelen satır yukarıdan girer. */
defineProps({ ogeler: { type: Array, required: true } });
</script>

<template>
  <TransitionGroup tag="ul" name="satir" class="liste">
    <li v-for="o in ogeler" :key="o.id"><span v-if="o.on" class="on">{{ o.on }}</span><div><b>{{ o.baslik }}</b><span v-if="o.alt">{{ o.alt }}</span></div><b v-if="o.son" class="son">{{ o.son }}</b><slot name="eylem" :oge="o" /></li>
  </TransitionGroup>
</template>

<style scoped>
.liste { position: relative; }
li { display: flex; align-items: center; gap: var(--b3); padding: 12px 0; border-top: 1px solid var(--renk-cizgi); background: var(--renk-zemin); }
.on { flex: none; width: 50px; }
div { flex: 1; min-width: 0; }
b { display: block; font-weight: 640; }
span { color: var(--renk-yazi-2); }
.son { flex: none; }
.satir-move, .satir-enter-active { transition: transform 240ms var(--cikis), opacity 240ms var(--cikis); }
.satir-leave-active { position: absolute; width: 100%; transition: opacity 160ms ease; }
.satir-enter-from { opacity: 0; transform: translateY(-12px); } .satir-leave-to { opacity: 0; }
@media (prefers-reduced-motion: reduce) { .satir-move { transition: none; } .satir-enter-from { transform: none; } }
</style>
