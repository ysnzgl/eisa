<script setup>
/** Ortada açılan pencere: rapor, duyuru, onay. */
import { ref, useId, watch } from 'vue';
import Dugme from '../temel/Dugme.vue';

defineOptions({ inheritAttrs: false });
const props = defineProps({ acik: Boolean, baslik: { type: String, required: true }, kilitli: Boolean, genis: Boolean });
const emit = defineEmits(['kapat']);
const el = ref(null), kimlik = useId();
watch([() => props.acik, el], ([a, e]) => { if (!e) return; if (a && !e.open) e.showModal(); else if (!a && e.open) e.close(); }, { flush: 'post', immediate: true });
const iptal = (e) => { e.preventDefault(); if (!props.kilitli) emit('kapat'); };
</script>

<template>
  <Teleport to="body">
    <dialog ref="el" v-bind="$attrs" class="pencere" :class="{ genis }" :aria-labelledby="kimlik" :closedby="kilitli ? 'none' : 'closerequest'" @cancel="iptal">
      <div v-if="acik" class="ic">
        <header><h2 :id="kimlik">{{ baslik }}</h2><Dugme v-if="!kilitli" @click="$emit('kapat')">Kapat</Dugme></header>
        <div class="orta"><slot /></div>
        <footer v-if="$slots.eylemler"><slot name="eylemler" /></footer>
      </div>
    </dialog>
  </Teleport>
</template>

<style scoped>
.pencere { margin: auto; width: min(560px, calc(100vw - 24px)); max-height: min(90dvh, 940px); border-radius: var(--kose-l); opacity: 0; transform: scale(0.97); transition: opacity 220ms var(--cikis), transform 220ms var(--cikis), display 220ms allow-discrete, overlay 220ms allow-discrete; }
.pencere.genis { width: min(980px, calc(100vw - 24px)); }
.pencere[open] { opacity: 1; transform: none; }
@starting-style { .pencere[open] { opacity: 0; transform: scale(0.97); } }
.pencere::backdrop { background: var(--renk-perde); }
header { display: flex; justify-content: space-between; align-items: center; gap: var(--b4); padding: 20px var(--b5) var(--b3); }
.orta { display: grid; gap: var(--b4); padding: 0 var(--b5) var(--b5); }
footer { display: flex; flex-wrap: wrap; gap: 10px; padding: var(--b4) var(--b5) 20px; border-top: 1px solid var(--renk-cizgi); }
@media (prefers-reduced-motion: reduce) { .pencere { transform: none; } @starting-style { .pencere[open] { transform: none; } } }
</style>
