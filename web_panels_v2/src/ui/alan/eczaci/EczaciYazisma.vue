<script setup>
/** Destek talebinin yazışması. mesajlar: [{ id, yazar, tarih, metin, destek }]; destek: e-isa ekibinin yanıtı. */
import { anYaz } from '../../../yardimci/zaman';
import Etiket from '../../temel/Etiket.vue';

defineProps({ mesajlar: { type: Array, required: true } });
</script>

<template>
  <ol class="yazisma" aria-label="Yazışma">
    <li v-for="m in mesajlar" :key="m.id" :class="{ destek: m.destek }">
      <div class="ust"><b>{{ m.yazar }}</b><Etiket v-if="m.destek" metin="e-isa Destek" ton="vurgu" /><time :datetime="m.tarih">{{ anYaz(m.tarih) }}</time></div>
      <p>{{ m.metin }}</p>
    </li>
  </ol>
</template>

<style scoped>
.yazisma { display: grid; gap: var(--b3); padding: 20px 0; }
li { padding: 12px 16px; border: 1px solid var(--renk-cizgi); border-radius: var(--kose-m); background: var(--renk-yuzey); }
li.destek { border-color: var(--renk-dolgu-2); background: var(--renk-dolgu); }
.ust { display: flex; flex-wrap: wrap; align-items: center; gap: var(--b2); margin-bottom: 6px; }
time { color: var(--renk-yazi-2); font-size: var(--yazi-xs); }
p { white-space: pre-wrap; overflow-wrap: anywhere; }
</style>
