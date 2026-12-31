<script setup>
/** Sayfalı listelerin altı. `sayfa` 1'den başlar; v-model:sayfa ile kullanılır. */
import { computed } from 'vue';
import Dugme from '../temel/Dugme.vue';

const props = defineProps({ sayfa: { type: Number, required: true }, toplam: { type: Number, default: 0 }, boyut: { type: Number, default: 50 }, birim: { type: String, default: 'kayıt' }, pasif: Boolean });
const emit = defineEmits(['update:sayfa']);
const son = computed(() => Math.max(1, Math.ceil(props.toplam / props.boyut)));
</script>

<template>
  <nav class="sayfalama" aria-label="Sayfalar">
    <span>{{ toplam.toLocaleString('tr-TR') }} {{ birim }}</span>
    <div v-if="son > 1">
      <Dugme :pasif="pasif || sayfa <= 1" @click="emit('update:sayfa', sayfa - 1)">Önceki</Dugme>
      <span aria-live="polite">{{ sayfa }} / {{ son }}</span>
      <Dugme :pasif="pasif || sayfa >= son" @click="emit('update:sayfa', sayfa + 1)">Sonraki</Dugme>
    </div>
  </nav>
</template>

<style scoped>
.sayfalama { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: var(--b3); padding-top: var(--b4); color: var(--renk-yazi-2); }
div { display: flex; align-items: center; gap: var(--b3); }
</style>
