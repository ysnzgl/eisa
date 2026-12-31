<script setup>
/** Form alanı: MediaRef ya da null (CONTRACT §2). Önizleme, Görsel seç / Değiştir / Kaldır; seçim medya kütüphanesinden yapılır. */
import { ref } from 'vue';
import { medyaRef } from '../../../composables/webSitesiForm';
import { medyaUrl } from '../../../services/website';
import Dugme from '../../temel/Dugme.vue';
import WebSitesiMedyaPenceresi from './WebSitesiMedyaPenceresi.vue';

defineProps({ modelValue: { type: Object, default: null }, hatali: Boolean, kaldirilabilir: { type: Boolean, default: true }, etiket: { type: String, default: '' } });
const emit = defineEmits(['update:modelValue']);
const acik = ref(false);
</script>

<template>
  <div class="ws-medya-secici" :class="{ hatali }">
    <span v-if="etiket" class="etiket">{{ etiket }}</span>
    <div class="satir">
      <img v-if="modelValue?.yol" class="onizleme" :src="medyaUrl(modelValue.yol)" :alt="modelValue.alt || ''" />
      <button v-else type="button" class="bos" @click="acik = true">Görsel seçilmedi</button>
      <div class="bilgi">
        <span v-if="modelValue?.yol" class="alt">{{ modelValue.alt || 'Alt metin yok' }}<template v-if="modelValue.genislik"> · {{ modelValue.genislik }}×{{ modelValue.yukseklik }}</template></span>
        <div class="eylem">
          <Dugme @click="acik = true">{{ modelValue ? 'Değiştir' : 'Görsel seç' }}</Dugme>
          <Dugme v-if="modelValue && kaldirilabilir" tur="bag" @click="emit('update:modelValue', null)">Kaldır</Dugme>
        </div>
      </div>
    </div>
    <WebSitesiMedyaPenceresi :acik="acik" :secili-id="modelValue?.id" @kapat="acik = false" @sec="(m) => emit('update:modelValue', medyaRef(m))" />
  </div>
</template>

<style scoped>
.ws-medya-secici { display: grid; gap: var(--b1); }
.etiket { color: var(--ikincil); font-size: var(--yazi-s); }
.satir { display: flex; flex-wrap: wrap; align-items: center; gap: var(--b3); padding: var(--b2); border: 1.5px solid var(--alan-cizgi); border-radius: var(--kose-m); }
.hatali .satir { border-color: var(--renk-vurgu); }
.onizleme, .bos { width: 120px; aspect-ratio: 4/3; border-radius: var(--kose-s); background: var(--renk-dolgu); }
.onizleme { object-fit: cover; }
.bos { color: var(--renk-yazi-2); font-size: var(--yazi-xs); }
.bilgi { display: grid; gap: var(--b2); flex: 1 1 180px; }
.alt { color: var(--renk-yazi-2); font-size: var(--yazi-s); overflow-wrap: anywhere; }
.eylem { display: flex; flex-wrap: wrap; align-items: center; gap: var(--b3); }
</style>
