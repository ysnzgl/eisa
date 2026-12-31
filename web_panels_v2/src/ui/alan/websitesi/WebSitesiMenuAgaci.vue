<script setup>
/**
 * Menü ağacı: iki seviyeli sürükle-bırak. Alt öğesi olan öğe başka bir öğenin altına taşınamaz.
 * v-model: üst seviye öğeler; alt öğeler `cocuklar` içinde yerinde güncellenir.
 */
import draggable from 'vuedraggable';

defineProps({
  modelValue: { type: Array, required: true }, secili: { type: String, default: null }, grup: { type: String, default: 'menu' },
  href: { type: Function, required: true }, yayindaDegil: { type: Function, default: () => false }, hatali: { type: Function, default: () => false },
});
const emit = defineEmits(['update:modelValue', 'sec', 'alt-ekle', 'sil']);
function hareket(e) { return !(e.to?.dataset?.seviye === '2' && e.draggedContext?.element?.cocuklar?.length); }
function altDegisti(ust, liste) {
  // eslint-disable-next-line vue/no-mutating-props
  ust.cocuklar = liste;
  ust.cocuklar.forEach((c) => { if (c.cocuklar?.length) c.cocuklar = []; });
}
function tasi(liste, i, yon, yaz) {
  const j = i + yon, yeni = [...liste];
  if (j < 0 || j >= yeni.length) return;
  [yeni[i], yeni[j]] = [yeni[j], yeni[i]];
  yaz(yeni);
}
const ustYaz = (v) => emit('update:modelValue', v);
</script>

<template>
  <draggable :model-value="modelValue" item-key="_key" handle=".tutamac" :group="{ name: grup }" :move="hareket" :animation="150" ghost-class="hayalet" class="ws-menu" data-seviye="1" @update:model-value="ustYaz">
    <template #item="{ element: o, index: i }">
      <div class="dugum">
        <div class="oge" :class="{ etkin: o._key === secili, pasif: !o.aktif, hatali: hatali(o) }" :data-menu-oge="o._key">
          <span class="tutamac" aria-hidden="true">⋮⋮</span>
          <button type="button" class="sec" :aria-pressed="o._key === secili" @click="emit('sec', o._key)">
            <strong>{{ o.etiket || '(etiketsiz)' }}</strong><code>{{ href(o) }}</code>
          </button>
          <span class="etiketler">
            <span v-if="o.cta" class="kirmizi">CTA</span>
            <span v-if="o.yeni_sekme" title="Yeni sekmede açılır">Yeni sekme</span>
            <span v-if="!o.aktif" class="gri">Pasif</span>
            <span v-if="yayindaDegil(o)" class="sari" title="Bağlı sayfa yayında değil; sitede gösterilmez">Yayında değil</span>
            <b v-if="hatali(o)" class="unlem" title="Bu öğede hata var">!</b>
          </span>
          <span class="eylem">
            <button type="button" aria-label="Yukarı taşı" :disabled="i === 0" @click="tasi(modelValue, i, -1, ustYaz)">↑</button>
            <button type="button" aria-label="Aşağı taşı" :disabled="i === modelValue.length - 1" @click="tasi(modelValue, i, 1, ustYaz)">↓</button>
            <button type="button" aria-label="Alt öğe ekle" title="Alt öğe ekle" @click="emit('alt-ekle', o)">+ Alt</button>
            <button type="button" class="sil" aria-label="Sil" @click="emit('sil', o)">Sil</button>
          </span>
        </div>
        <draggable :model-value="o.cocuklar" item-key="_key" handle=".tutamac" :group="{ name: grup }" :move="hareket" :animation="150" ghost-class="hayalet" class="alt" data-seviye="2" @update:model-value="(v) => altDegisti(o, v)">
          <template #item="{ element: c, index: j }">
            <div class="oge" :class="{ etkin: c._key === secili, pasif: !c.aktif, hatali: hatali(c) }" :data-menu-oge="c._key">
              <span class="tutamac" aria-hidden="true">⋮⋮</span>
              <button type="button" class="sec" :aria-pressed="c._key === secili" @click="emit('sec', c._key)">
                <strong>{{ c.etiket || '(etiketsiz)' }}</strong><code>{{ href(c) }}</code>
              </button>
              <span class="etiketler">
                <span v-if="c.cta" class="kirmizi">CTA</span>
                <span v-if="!c.aktif" class="gri">Pasif</span>
                <span v-if="yayindaDegil(c)" class="sari">Yayında değil</span>
                <b v-if="hatali(c)" class="unlem" title="Bu öğede hata var">!</b>
              </span>
              <span class="eylem">
                <button type="button" aria-label="Yukarı taşı" :disabled="j === 0" @click="tasi(o.cocuklar, j, -1, (v) => altDegisti(o, v))">↑</button>
                <button type="button" aria-label="Aşağı taşı" :disabled="j === o.cocuklar.length - 1" @click="tasi(o.cocuklar, j, 1, (v) => altDegisti(o, v))">↓</button>
                <button type="button" class="sil" aria-label="Sil" @click="emit('sil', c)">Sil</button>
              </span>
            </div>
          </template>
        </draggable>
      </div>
    </template>
  </draggable>
</template>

<style scoped>
.ws-menu { display: grid; gap: var(--b2); }
.dugum { display: grid; gap: var(--b1); }
.alt { display: grid; gap: var(--b1); min-height: 10px; margin-left: var(--b6); }
.oge { display: flex; flex-wrap: wrap; align-items: center; gap: var(--b1); padding: var(--b1) var(--b2); border: 1.5px solid var(--renk-cizgi); border-radius: var(--kose-m); background: var(--renk-yuzey); }
.oge.etkin { border-color: var(--renk-vurgu); background: var(--renk-zemin); }
.oge.pasif .sec { opacity: 0.55; }
.oge.hatali { border-color: var(--renk-vurgu); }
.tutamac { padding: var(--b1); color: var(--renk-yazi-2); cursor: grab; user-select: none; }
.sec { display: grid; flex: 1 1 180px; gap: 2px; min-width: 0; padding: var(--b1); text-align: left; }
code { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--renk-yazi-2); font-size: var(--yazi-xs); }
.etiketler { display: flex; flex-wrap: wrap; align-items: center; gap: var(--b1); }
.etiketler span { padding: 1px 6px; border-radius: var(--kose-s); background: var(--renk-dolgu); font-size: var(--yazi-xs); font-weight: 620; }
.etiketler .kirmizi { background: var(--renk-vurgu); color: var(--renk-vurgu-yazi); }
.etiketler .gri { color: var(--renk-yazi-2); }
.etiketler .sari { background: var(--renk-dikkat-zemin); }
.unlem { color: var(--renk-vurgu); }
.eylem { display: flex; flex-wrap: wrap; gap: 2px; margin-left: auto; }
.eylem button { min-height: 32px; padding: 2px var(--b2); border-radius: var(--kose-s); font-size: var(--yazi-xs); font-weight: 620; }
.eylem button:disabled { opacity: 0.4; cursor: not-allowed; }
.eylem .sil { color: var(--renk-vurgu); }
.hayalet { opacity: 0.4; }
@media (hover: hover) { .eylem button:hover:not(:disabled) { background: var(--renk-dolgu); } }
@media (max-width: 600px) { .alt { margin-left: var(--b4); } }
</style>
