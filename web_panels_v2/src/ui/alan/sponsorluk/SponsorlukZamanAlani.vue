<script setup>
/** Saat (SS:DD) ya da tarih ve saat alanı. Alan bileşeni bu iki türü desteklemediği için sponsorluk ekranlarında kullanılır. tur: saat | tarihSaat */
import { useId } from 'vue';

defineProps({
  modelValue: { type: String, default: '' },
  etiket: { type: String, required: true },
  tur: { type: String, default: 'saat', validator: (v) => ['saat', 'tarihSaat'].includes(v) },
  gizliEtiket: Boolean,
  pasif: Boolean,
  salt: Boolean,
  enAz: { type: String, default: undefined },
  enCok: { type: String, default: undefined },
  hata: { type: String, default: '' },
});
const emit = defineEmits(['update:modelValue']);
const kimlik = useId();
</script>

<template>
  <div class="zaman-alani">
    <label :for="kimlik" :class="{ gizli: gizliEtiket }">{{ etiket }}</label>
    <input :id="kimlik" :type="tur === 'saat' ? 'time' : 'datetime-local'" :value="modelValue" :min="enAz" :max="enCok" :disabled="pasif" :readonly="salt" :tabindex="salt ? -1 : undefined"
      :aria-invalid="hata ? true : undefined" :aria-describedby="hata ? `${kimlik}-h` : undefined" @input="emit('update:modelValue', $event.target.value)" />
    <p v-if="hata" :id="`${kimlik}-h`" class="hata">{{ hata }}</p>
  </div>
</template>

<style scoped>
.zaman-alani { display: grid; gap: var(--b1); min-width: 0; }
label { color: var(--ikincil); font-size: var(--yazi-s); }
input { width: 100%; min-height: 42px; padding: 9px 11px; border: 1.5px solid var(--alan-cizgi); border-radius: var(--kose-s); background: var(--alan-zemin); }
input[readonly] { background: var(--renk-dolgu); color: var(--renk-yazi-2); cursor: default; }
input:disabled { opacity: 0.55; cursor: not-allowed; }
.hata { color: var(--renk-vurgu); font-size: var(--yazi-s); }
</style>
