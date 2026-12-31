<script setup>
/** Sayfa Editörü blok listesi: sürükle-bırak sıralama, seçim, göster/gizle, kopyala, sil. v-model: blok dizisi. */
import draggable from 'vuedraggable';
import { blokOzeti } from '../../../composables/webSitesiForm';
import WebSitesiIkon from './WebSitesiIkon.vue';

const props = defineProps({ modelValue: { type: Array, required: true }, tipler: { type: Object, required: true }, secili: { type: String, default: null }, hatali: { type: Function, default: () => false } });
const emit = defineEmits(['update:modelValue', 'sec', 'gorunurluk', 'kopyala', 'sil']);
const ad = (b) => props.tipler[b.tip]?.ad || b.tip;
function tasi(i, yon) {
  const j = i + yon, yeni = [...props.modelValue];
  if (j < 0 || j >= yeni.length) return;
  [yeni[i], yeni[j]] = [yeni[j], yeni[i]];
  emit('update:modelValue', yeni);
}
</script>

<template>
  <draggable :model-value="modelValue" item-key="_key" handle=".tutamac" :animation="150" ghost-class="hayalet" tag="ul" class="ws-bloklar" aria-label="Bloklar" @update:model-value="emit('update:modelValue', $event)">
    <template #item="{ element: b, index: i }">
      <li class="ws-blok" :class="{ etkin: b._key === secili, gizli: !b.gorunur, hatali: hatali(b) }" :data-blok="b._key">
        <span class="tutamac" title="Sürükleyerek sırala" aria-hidden="true">⋮⋮</span>
        <button type="button" class="sec" :aria-pressed="b._key === secili" @click="emit('sec', b._key)">
          <span class="ikon"><WebSitesiIkon :ad="tipler[b.tip]?.ikon" :boyut="18" /></span>
          <span class="metin">
            <span class="ad"><span class="sira">{{ i + 1 }}.</span> {{ ad(b) }}<b v-if="hatali(b)" class="unlem" title="Bu blokta hata var">!</b></span>
            <span class="ozet">{{ blokOzeti(b.veri, tipler[b.tip]) || '—' }}</span>
            <span v-if="b.anchor_id || !b.gorunur" class="etiketler"><span v-if="b.anchor_id">#{{ b.anchor_id }}</span><span v-if="!b.gorunur" class="gri">Gizli</span></span>
          </span>
        </button>
        <span class="eylem">
          <button type="button" :aria-label="`${i + 1}. bloğu yukarı taşı`" title="Yukarı taşı" :disabled="i === 0" @click="tasi(i, -1)">↑</button>
          <button type="button" :aria-label="`${i + 1}. bloğu aşağı taşı`" title="Aşağı taşı" :disabled="i === modelValue.length - 1" @click="tasi(i, 1)">↓</button>
          <button type="button" :aria-label="b.gorunur ? 'Gizle' : 'Göster'" @click="emit('gorunurluk', b)">{{ b.gorunur ? 'Gizle' : 'Göster' }}</button>
          <button type="button" aria-label="Kopyala" @click="emit('kopyala', b)">Kopyala</button>
          <button type="button" class="sil" aria-label="Sil" @click="emit('sil', b)">Sil</button>
        </span>
      </li>
    </template>
  </draggable>
</template>

<style scoped>
.ws-bloklar { display: grid; gap: var(--b2); }
.ws-blok { display: flex; flex-wrap: wrap; align-items: center; gap: var(--b1); padding: var(--b1) var(--b2); border: 1.5px solid var(--renk-cizgi); border-radius: var(--kose-m); background: var(--renk-yuzey); }
.ws-blok.etkin { border-color: var(--renk-vurgu); background: var(--renk-zemin); }
.ws-blok.gizli .metin { opacity: 0.55; }
.ws-blok.hatali { border-color: var(--renk-vurgu); }
.tutamac { padding: var(--b1); color: var(--renk-yazi-2); cursor: grab; user-select: none; }
.sec { display: flex; flex: 1 1 200px; align-items: flex-start; gap: var(--b2); min-width: 0; padding: var(--b1); text-align: left; }
.ikon { display: grid; place-items: center; flex: none; width: 32px; height: 32px; border-radius: var(--kose-s); background: var(--renk-dolgu); color: var(--renk-vurgu); }
.metin { display: grid; gap: 2px; min-width: 0; }
.ad { font-weight: 650; }
.sira { color: var(--renk-yazi-2); font-variant-numeric: tabular-nums; }
.unlem { margin-left: var(--b1); color: var(--renk-vurgu); }
.ozet { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--renk-yazi-2); font-size: var(--yazi-s); }
.etiketler { display: flex; flex-wrap: wrap; gap: var(--b1); }
.etiketler span { padding: 1px 6px; border-radius: var(--kose-s); background: var(--renk-dolgu); font-size: var(--yazi-xs); font-weight: 620; }
.etiketler .gri { color: var(--renk-yazi-2); }
.eylem { display: flex; flex-wrap: wrap; gap: 2px; margin-left: auto; }
.eylem button { min-height: 32px; padding: 2px var(--b2); border-radius: var(--kose-s); font-size: var(--yazi-xs); font-weight: 620; }
.eylem button:disabled { opacity: 0.4; cursor: not-allowed; }
.eylem .sil { color: var(--renk-vurgu); }
.hayalet { opacity: 0.4; }
@media (hover: hover) { .eylem button:hover:not(:disabled) { background: var(--renk-dolgu); } }
</style>
