<script setup>
/** Etiket girişi: yazıp Enter ya da virgülle eklenir, Backspace son etiketi siler, odak çıkınca yazılan eklenir. v-model: string[] */
import { ref, useId } from 'vue';

const props = defineProps({ modelValue: { type: Array, required: true }, etiket: { type: String, required: true } });
const emit = defineEmits(['update:modelValue']);
const kimlik = useId(), girdi = ref('');
function ekle() {
  const yeni = [...props.modelValue];
  girdi.value.split(',').map((s) => s.trim()).filter(Boolean).forEach((p) => {
    if (!yeni.some((e) => e.toLocaleLowerCase('tr-TR') === p.toLocaleLowerCase('tr-TR'))) yeni.push(p);
  });
  girdi.value = '';
  if (yeni.length !== props.modelValue.length) emit('update:modelValue', yeni);
}
function tus(e) {
  if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); ekle(); }
  else if (e.key === 'Backspace' && !girdi.value && props.modelValue.length) emit('update:modelValue', props.modelValue.slice(0, -1));
}
</script>

<template>
  <div class="ws-etiket-girdi">
    <label :for="kimlik">{{ etiket }}</label>
    <div class="kutu">
      <span v-for="(e, i) in modelValue" :key="e" class="cip">{{ e }}<button type="button" :aria-label="`${e} etiketini kaldır`" @click="emit('update:modelValue', modelValue.filter((_, j) => j !== i))">×</button></span>
      <input :id="kimlik" v-model="girdi" placeholder="Etiket yazıp Enter'a basın" @keydown="tus" @blur="ekle" />
    </div>
  </div>
</template>

<style scoped>
.ws-etiket-girdi { display: grid; gap: var(--b1); }
label { color: var(--ikincil); font-size: var(--yazi-s); }
.kutu { display: flex; flex-wrap: wrap; align-items: center; gap: var(--b1); min-height: 42px; padding: 4px 6px; border: 1.5px solid var(--alan-cizgi); border-radius: var(--kose-s); background: var(--alan-zemin); }
.cip { display: inline-flex; align-items: center; gap: 2px; padding: 2px 2px 2px 8px; border-radius: var(--kose-s); background: var(--renk-dolgu); font-size: var(--yazi-s); font-weight: 600; }
.cip button { display: grid; place-items: center; width: 24px; height: 24px; border-radius: var(--kose-s); }
input { flex: 1 1 140px; min-width: 0; min-height: 32px; padding: 4px; border: 0; background: none; }
</style>
