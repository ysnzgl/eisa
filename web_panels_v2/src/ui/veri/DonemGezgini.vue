<script setup>
/** Önceki ve sonraki döneme geçiş. */
defineProps({ ad: { type: String, required: true }, geriVar: { type: Boolean, default: true }, ileriVar: Boolean });
defineEmits(['geri', 'ileri']);
</script>

<template>
  <div class="gez">
    <button type="button" aria-label="Önceki dönem" :disabled="!geriVar" @click="$emit('geri')">‹</button><b aria-live="polite">{{ ad }}</b><button type="button" aria-label="Sonraki dönem" :disabled="!ileriVar" @click="$emit('ileri')">›</button>
  </div>
</template>

<style scoped>
.gez { display: flex; align-items: center; gap: 4px; }
b { min-width: 160px; text-align: center; font-weight: 600; }
button { width: 42px; height: 42px; border-radius: var(--kose-s); text-align: center; background: var(--dugme-zemin); color: var(--dugme-yazi); transition: transform 140ms var(--cikis), background-color 160ms ease; }
button:active:not(:disabled) { transform: scale(0.95); }
button:disabled { opacity: 0.45; cursor: not-allowed; }
@media (hover: hover) { button:hover:not(:disabled) { background: var(--dugme-zemin-2); } }
</style>
