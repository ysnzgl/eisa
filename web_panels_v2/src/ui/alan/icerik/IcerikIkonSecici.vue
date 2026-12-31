<script setup>
/** Kategori ikonu seçimi. Değer Font Awesome sınıfıdır (kiosk aynı sınıfı kullanır); liste data/healthIcons.js içindedir. */
import { computed, ref } from 'vue';
import { HEALTH_ICONS } from '../../../data/healthIcons.js';
import Pencere from '../../katman/Pencere.vue';
import Dugme from '../../temel/Dugme.vue';

const props = defineProps({ modelValue: { type: String, default: '' }, etiket: { type: String, default: 'İkon Seç' }, varsayilan: { type: String, default: '' }, pasif: Boolean });
const emit = defineEmits(['update:modelValue']);
const acik = ref(false);
const deger = computed(() => props.modelValue || props.varsayilan);
const ad = computed(() => HEALTH_ICONS.find((i) => i.cls === deger.value)?.label ?? (deger.value || 'Seçilmedi'));
function sec(cls) { emit('update:modelValue', cls); acik.value = false; }
</script>

<template>
  <div class="ikon-alani">
    <span class="baslik">{{ etiket }}</span>
    <div class="satir">
      <span class="onizleme" aria-hidden="true"><i :class="deger"></i></span>
      <span class="ad">{{ ad }}</span>
      <Dugme :pasif="pasif" @click="acik = true">İkon Seç</Dugme>
    </div>
    <Pencere :acik="acik" baslik="İkon Seç" genis @kapat="acik = false">
      <p class="not">Kategori için bir sağlık ikonu seçin</p>
      <ul class="izgara">
        <li v-for="i in HEALTH_ICONS" :key="i.cls">
          <button type="button" :aria-pressed="i.cls === deger" :title="i.cls" @click="sec(i.cls)"><i :class="i.cls" aria-hidden="true"></i><span>{{ i.label }}</span></button>
        </li>
      </ul>
      <template #eylemler><p class="not">Mevcut: {{ deger || '—' }}</p><Dugme @click="acik = false">Kapat</Dugme></template>
    </Pencere>
  </div>
</template>

<style scoped>
.ikon-alani { display: grid; gap: var(--b1); min-width: 0; }
.baslik { color: var(--ikincil); font-size: var(--yazi-s); }
.satir { display: flex; flex-wrap: wrap; align-items: center; gap: var(--b3); min-height: 42px; }
.onizleme { display: grid; place-items: center; width: 42px; height: 42px; border-radius: var(--kose-s); background: var(--renk-dolgu); color: var(--renk-vurgu); font-size: var(--yazi-l); }
.ad { flex: 1; min-width: 0; font-weight: 620; overflow-wrap: anywhere; }
.not { flex: 1 1 100%; color: var(--renk-yazi-2); font-size: var(--yazi-s); overflow-wrap: anywhere; }
.izgara { display: grid; grid-template-columns: repeat(auto-fill, minmax(104px, 1fr)); gap: var(--b2); }
.izgara button { display: grid; place-items: center; gap: var(--b1); width: 100%; min-height: 76px; padding: var(--b2); border-radius: var(--kose-s); background: var(--renk-dolgu); text-align: center; transition: background-color 160ms ease, transform 140ms var(--cikis); }
.izgara button:active { transform: scale(0.97); }
.izgara i { font-size: var(--yazi-xl); }
.izgara span { font-size: var(--yazi-xs); overflow-wrap: anywhere; }
.izgara button[aria-pressed='true'] { background: var(--renk-vurgu); color: var(--renk-vurgu-yazi); }
.izgara button:focus-visible { outline: 3px solid var(--odak); outline-offset: 2px; }
@media (hover: hover) { .izgara button:not([aria-pressed='true']):hover { background: var(--renk-dolgu-2); } }
@media (prefers-reduced-motion: reduce) { .izgara button { transition: none; } .izgara button:active { transform: none; } }
</style>
