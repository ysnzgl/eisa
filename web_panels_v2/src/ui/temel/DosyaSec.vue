<script setup>
/** Dosya seçimi. modelValue: File, File[] (coklu) ya da null. Doğrulama sayfa mantığındadır; hata metni `hata` ile gösterilir. */
import { computed, ref, useId } from 'vue';

const props = defineProps({ modelValue: { type: [Object, Array, null], default: null }, etiket: { type: String, required: true }, kabul: { type: String, default: '' }, coklu: Boolean, pasif: Boolean, hata: { type: String, default: '' }, aciklama: { type: String, default: '' } });
const emit = defineEmits(['update:modelValue']);
const kimlik = useId(), girdi = ref(null);
const adlar = computed(() => (props.coklu ? props.modelValue ?? [] : props.modelValue ? [props.modelValue] : []).map((d) => d.name));
function sec(e) { const d = [...(e.target.files ?? [])]; emit('update:modelValue', props.coklu ? d : d[0] ?? null); e.target.value = ''; }
function temizle() { emit('update:modelValue', props.coklu ? [] : null); }
</script>

<template>
  <div class="dosya">
    <label :for="kimlik">{{ etiket }}</label>
    <div class="satir">
      <input :id="kimlik" ref="girdi" type="file" :accept="kabul || undefined" :multiple="coklu" :disabled="pasif" :aria-invalid="hata ? true : undefined" @change="sec" />
      <button type="button" class="sec" :disabled="pasif" @click="girdi.click()">{{ adlar.length ? 'Değiştir' : 'Dosya seç' }}</button>
      <span class="ad">{{ adlar.length ? adlar.join(', ') : 'Dosya seçilmedi' }}</span>
      <button v-if="adlar.length && !pasif" type="button" class="temizle" @click="temizle">Kaldır</button>
    </div>
    <p v-if="aciklama" class="aciklama">{{ aciklama }}</p>
    <p v-if="hata" class="hata" role="alert">{{ hata }}</p>
  </div>
</template>

<style scoped>
.dosya { display: grid; gap: var(--b1); min-width: 0; }
label { color: var(--ikincil); font-size: var(--yazi-s); }
input { position: absolute; opacity: 0; width: 1px; height: 1px; }
.satir { display: flex; flex-wrap: wrap; align-items: center; gap: var(--b3); min-height: 42px; }
.sec { min-height: 42px; padding: 9px var(--b4); border-radius: var(--kose-s); background: var(--dugme-zemin); color: var(--dugme-yazi); font-weight: 620; }
.sec:disabled { opacity: 0.45; cursor: not-allowed; }
.ad { min-width: 0; overflow-wrap: anywhere; color: var(--renk-yazi-2); }
.temizle { color: var(--bag); font-weight: 650; text-decoration: underline; text-underline-offset: 4px; }
.aciklama { color: var(--renk-yazi-2); font-size: var(--yazi-s); }
.hata { color: var(--renk-vurgu); font-size: var(--yazi-s); }
input:focus-visible + .sec { outline: 3px solid var(--odak); outline-offset: 2px; }
</style>
