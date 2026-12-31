<script setup>
/** Site Ayarları sosyal medya bağlantıları: sürükle-bırak sıralama, platform, adres, kaldır. v-model: [{ _key, platform, url }] */
import draggable from 'vuedraggable';
import Alan from '../../temel/Alan.vue';

const props = defineProps({ modelValue: { type: Array, required: true }, platformlar: { type: Array, required: true }, hata: { type: Function, default: () => [] } });
const emit = defineEmits(['update:modelValue']);
const kaldir = (i) => emit('update:modelValue', props.modelValue.filter((_, j) => j !== i));
</script>

<template>
  <draggable :model-value="modelValue" item-key="_key" handle=".tutamac" :animation="150" ghost-class="hayalet" class="ws-sosyal" data-alan-yolu="sosyal_linkler" @update:model-value="emit('update:modelValue', $event)">
    <template #item="{ element: s, index: i }">
      <div class="satir" :class="{ hatali: hata(i).length }">
        <span class="tutamac" title="Sürükleyerek sırala" aria-hidden="true">⋮⋮</span>
        <Alan v-model="s.platform" tur="secim" :secenekler="platformlar" :etiket="`${i + 1}. bağlantı platformu`" gizli-etiket />
        <Alan v-model="s.url" :etiket="`${i + 1}. bağlantı adresi`" gizli-etiket yer="https://…" />
        <button type="button" class="kaldir" aria-label="Kaldır" @click="kaldir(i)">Kaldır</button>
        <p v-for="m in hata(i)" :key="m" class="hata">{{ m }}</p>
      </div>
    </template>
  </draggable>
</template>

<style scoped>
.ws-sosyal { display: grid; gap: var(--b2); }
.satir { display: grid; grid-template-columns: auto minmax(120px, 180px) minmax(0, 1fr) auto; align-items: center; gap: var(--b2); }
.tutamac { padding: var(--b1); color: var(--renk-yazi-2); cursor: grab; user-select: none; }
.kaldir { min-height: 40px; padding: 4px var(--b2); border-radius: var(--kose-s); color: var(--renk-vurgu); font-weight: 620; }
.hata { grid-column: 2 / -1; color: var(--renk-vurgu); font-size: var(--yazi-s); }
.hayalet { opacity: 0.4; }
@media (max-width: 600px) { .satir { grid-template-columns: auto minmax(0, 1fr) auto; } .satir > :nth-child(3) { grid-column: 2 / -1; } }
</style>
