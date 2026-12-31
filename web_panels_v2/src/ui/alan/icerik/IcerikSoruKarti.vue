<script setup>
/** Açılır kayıt kartı (ör. algoritma sorusu). Başlığa basınca gövde açılır; rozetler ve düğmeler başlık satırındadır. */
import { useId } from 'vue';

defineProps({ baslik: { type: String, required: true }, sira: { type: [Number, String], default: '' }, acik: Boolean });
defineEmits(['ac']);
const kimlik = useId();
</script>

<template>
  <article class="kart" :class="{ acik }">
    <div class="ust">
      <button type="button" class="baslik" :aria-expanded="acik" :aria-controls="kimlik" @click="$emit('ac')">
        <span class="sira">{{ sira }}</span><span class="metin">{{ baslik }}</span><i class="ok" aria-hidden="true"></i>
      </button>
      <div v-if="$slots.rozetler" class="rozetler"><slot name="rozetler" /></div>
      <div v-if="$slots.eylemler" class="eylemler"><slot name="eylemler" /></div>
    </div>
    <Transition name="govde"><div v-if="acik" :id="kimlik" class="govde"><slot /></div></Transition>
  </article>
</template>

<style scoped>
.kart { border-top: 1px solid var(--renk-cizgi); }
.ust { display: flex; flex-wrap: wrap; align-items: center; gap: var(--b2) var(--b3); padding: var(--b2) 0; }
.baslik { flex: 1 1 320px; min-width: 0; display: flex; align-items: center; gap: var(--b3); padding: var(--b2) 0; text-align: left; border-radius: var(--kose-s); }
.baslik:focus-visible { outline: 3px solid var(--odak); outline-offset: 2px; }
.sira { flex: none; min-width: 28px; color: var(--renk-yazi-2); font-weight: 640; font-variant-numeric: tabular-nums; }
.metin { flex: 1; min-width: 0; font-weight: 620; overflow-wrap: anywhere; }
.ok { flex: none; width: 8px; height: 8px; margin: 0 var(--b2); border: solid var(--renk-yazi-2); border-width: 0 2px 2px 0; transform: rotate(45deg); transition: transform 180ms var(--cikis); }
.acik .ok { transform: rotate(225deg); }
.rozetler, .eylemler { display: flex; flex-wrap: wrap; align-items: center; gap: var(--b2); }
.govde { margin: 0 0 var(--b4) 40px; padding: var(--b4); border-radius: var(--kose-m); background: var(--renk-dolgu); }
.govde-enter-active, .govde-leave-active { transition: opacity 200ms var(--cikis), transform 200ms var(--cikis); }
.govde-enter-from, .govde-leave-to { opacity: 0; transform: translateY(-6px); }
@media (max-width: 900px) { .govde { margin-left: 0; } }
@media (prefers-reduced-motion: reduce) { .ok { transition: none; } .govde-enter-from, .govde-leave-to { transform: none; } }
</style>
