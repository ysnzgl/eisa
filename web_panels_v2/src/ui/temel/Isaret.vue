<script setup>
/** Tek açık/kapalı seçimi. `anahtar` ise kaydırmalı düğme olarak görünür. */
import { useId } from 'vue';

defineProps({ modelValue: Boolean, etiket: { type: String, required: true }, aciklama: { type: String, default: '' }, pasif: Boolean, anahtar: Boolean });
defineEmits(['update:modelValue']);
const kimlik = useId();
</script>

<template>
  <label class="isaret" :class="{ anahtar, pasif }" :for="kimlik">
    <input :id="kimlik" type="checkbox" :role="anahtar ? 'switch' : undefined" :checked="modelValue" :disabled="pasif" @change="$emit('update:modelValue', $event.target.checked)" />
    <span class="kutu" aria-hidden="true"><i></i></span>
    <span class="yazi"><span>{{ etiket }}</span><small v-if="aciklama">{{ aciklama }}</small></span>
  </label>
</template>

<style scoped>
.isaret { display: inline-flex; align-items: flex-start; gap: var(--b3); min-height: 42px; padding: 9px 0; cursor: pointer; }
.pasif { opacity: 0.5; cursor: not-allowed; }
input { position: absolute; opacity: 0; width: 1px; height: 1px; }
.kutu { flex: none; display: grid; place-items: center; width: 22px; height: 22px; margin-top: 1px; border: 1.5px solid var(--alan-cizgi); border-radius: var(--kose-s); background: var(--alan-zemin); transition: background-color 160ms ease, border-color 160ms ease; }
.kutu i { width: 10px; height: 6px; border: solid var(--renk-vurgu-yazi); border-width: 0 0 2px 2px; transform: rotate(-45deg) scale(0); transition: transform 160ms var(--cikis); }
input:checked + .kutu { background: var(--renk-vurgu); border-color: var(--renk-vurgu); }
input:checked + .kutu i { transform: rotate(-45deg) scale(1); }
.anahtar .kutu { width: 42px; border-radius: var(--kose-tam); place-items: center start; padding: 0 3px; }
.anahtar .kutu i { width: 14px; height: 14px; border: 0; border-radius: 50%; background: var(--renk-yazi-2); transform: none; transition: transform 180ms var(--cikis), background-color 160ms ease; }
.anahtar input:checked + .kutu i { background: var(--renk-vurgu-yazi); transform: translateX(18px); }
input:focus-visible + .kutu { outline: 3px solid var(--odak); outline-offset: 2px; }
.yazi { display: grid; gap: 2px; }
small { color: var(--renk-yazi-2); font-size: var(--yazi-s); }
@media (prefers-reduced-motion: reduce) { .kutu i, .anahtar .kutu i { transition: none; } }
</style>
