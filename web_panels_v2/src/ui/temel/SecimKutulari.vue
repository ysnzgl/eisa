<script setup>
/** Çoklu seçim kutuları. ogeler: [{ id, ad, not?, vurgu? }]; `salt` ise yalnız gösterir. */
const props = defineProps({ ogeler: { type: Array, required: true }, modelValue: { type: Array, default: () => [] }, salt: Boolean, etiket: { type: String, required: true } });
const emit = defineEmits(['update:modelValue']);
const degis = (id) => emit('update:modelValue', props.modelValue.includes(id) ? props.modelValue.filter((x) => x !== id) : [...props.modelValue, id]);
</script>

<template>
  <ul class="cipler" :aria-label="etiket">
    <li v-for="o in ogeler" :key="o.id ?? o.ad">
      <span v-if="salt" class="cip" :class="{ secili: o.vurgu }">{{ o.ad }}<template v-if="o.not">, {{ o.not }}</template></span>
      <button v-else type="button" class="cip" :class="{ secili: modelValue.includes(o.id) }" :aria-pressed="modelValue.includes(o.id)" :disabled="o.id === null" @click="degis(o.id)">{{ o.ad }}</button>
    </li>
  </ul>
</template>

<style scoped>
.cipler { display: flex; flex-wrap: wrap; gap: var(--b2); }
.cip { display: inline-flex; align-items: center; min-height: 42px; padding: 9px 14px; border-radius: var(--kose-s); background: var(--renk-dolgu); font-weight: 600; transition: background-color 160ms ease, color 160ms ease, transform 140ms var(--cikis); }
button.cip:active:not(:disabled) { transform: scale(0.97); }
.secili { background: var(--renk-vurgu); color: var(--renk-vurgu-yazi); }
.cip:disabled { opacity: 0.5; cursor: not-allowed; }
@media (hover: hover) { button.cip:hover:not(.secili, :disabled) { background: var(--renk-dolgu-2); } }
</style>
