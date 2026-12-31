<script setup>
/** Birkaç görünümden birini seçtirir. secenekler: [{ deger, ad }] */
import { computed } from 'vue';

const props = defineProps({ modelValue: { type: String, required: true }, secenekler: { type: Array, required: true }, etiket: { type: String, required: true } });
defineEmits(['update:modelValue']);
const sira = computed(() => Math.max(0, props.secenekler.findIndex((s) => s.deger === props.modelValue)));
</script>

<template>
  <div class="kaydir">
    <div class="secim" role="group" :aria-label="etiket">
      <i :style="{ width: `calc((100% - 8px) / ${secenekler.length})`, transform: `translateX(${sira * 100}%)` }"></i>
      <button v-for="s in secenekler" :key="s.deger" type="button" :aria-pressed="s.deger === modelValue" @click="$emit('update:modelValue', s.deger)">{{ s.ad }}</button>
    </div>
  </div>
</template>

<style scoped>
.kaydir { max-width: 100%; overflow-x: auto; }
.secim { position: relative; display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; width: max-content; padding: 4px; border-radius: var(--kose-m); background: var(--dugme-zemin); }
i { position: absolute; inset: 4px auto 4px 4px; border-radius: var(--kose-s); background: var(--renk-yuzey); transition: transform 240ms var(--gecis); }
button { position: relative; min-width: 84px; padding: 8px 14px; border-radius: var(--kose-s); text-align: center; font-weight: 620; white-space: nowrap; color: var(--dugme-yazi); transition: color 200ms ease; }
button[aria-pressed='true'] { color: var(--renk-sahne); }
@media (prefers-reduced-motion: reduce) { i { transition: none; } }
</style>
