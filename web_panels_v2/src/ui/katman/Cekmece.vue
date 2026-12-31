<script setup>
/** Sağdan açılan ayrıntı penceresi. `kilitli` ise yalnız içindeki karar düğmesi kapatır. */
import { ref, useId, watch } from 'vue';
import Dugme from '../temel/Dugme.vue';

const props = defineProps({ acik: Boolean, baslik: { type: String, required: true }, alt: { type: String, default: '' }, kilitli: Boolean });
const emit = defineEmits(['kapat']);
const el = ref(null), kimlik = useId(), dolu = ref(false);
let bosalt;
// Kapanırken içerik, çekmece kayıp gidene kadar yerinde kalır.
watch(() => props.acik, (a) => { clearTimeout(bosalt); if (a) dolu.value = true; else bosalt = setTimeout(() => { dolu.value = false; }, 320); }, { immediate: true });
watch([() => props.acik, el], ([a, e]) => { if (!e) return; if (a && !e.open) e.showModal(); else if (!a && e.open) e.close(); }, { flush: 'post', immediate: true });
const iptal = (e) => { e.preventDefault(); if (!props.kilitli) emit('kapat'); };
</script>

<template>
  <Teleport to="body">
    <dialog ref="el" class="cekmece" :aria-labelledby="kimlik" :closedby="kilitli ? 'none' : 'closerequest'" @cancel="iptal">
      <div v-if="dolu" class="ic">
        <header><div><h2 :id="kimlik">{{ baslik }}</h2><p v-if="alt">{{ alt }}</p></div><Dugme v-if="!kilitli" @click="$emit('kapat')">Kapat</Dugme></header>
        <div class="orta"><slot /></div>
        <footer v-if="$slots.eylemler"><slot name="eylemler" /></footer>
      </div>
    </dialog>
  </Teleport>
</template>

<style scoped>
.cekmece { margin: 0 0 0 auto; width: min(600px, 100vw); height: 100dvh; max-width: none; max-height: none; transform: translateX(100%); transition: transform 300ms var(--cekmece), display 300ms allow-discrete, overlay 300ms allow-discrete; }
.cekmece[open] { transform: none; }
@starting-style { .cekmece[open] { transform: translateX(100%); } }
.cekmece::backdrop { background: var(--renk-perde); }
.ic { display: grid; grid-template-rows: auto minmax(0, 1fr) auto; height: 100%; }
header { display: flex; justify-content: space-between; align-items: flex-start; gap: var(--b4); padding: var(--b5) 28px 18px; background: var(--renk-sahne); color: var(--renk-sahne-yazi); --dugme-zemin: var(--renk-sahne-2); --dugme-zemin-2: var(--renk-sahne-3); --dugme-yazi: var(--renk-sahne-yazi); --odak: var(--renk-dikkat); }
header p { margin-top: 4px; color: var(--renk-sahne-yazi-2); }
.orta { overflow: auto; padding: 0 28px var(--b5); }
footer { display: flex; flex-wrap: wrap; gap: 10px; padding: var(--b4) 28px 20px; border-top: 1px solid var(--renk-cizgi); }
footer > :deep(.dugme) { flex: 1 1 160px; min-height: 48px; }
footer > :deep(p) { flex: 1 1 100%; color: var(--renk-yazi-2); font-size: var(--yazi-s); }
@media (max-width: 900px) { header, .orta, footer { padding-inline: 18px; } }
@media (prefers-reduced-motion: reduce) { .cekmece { transform: none; transition: none; } @starting-style { .cekmece[open] { transform: none; } } }
</style>
