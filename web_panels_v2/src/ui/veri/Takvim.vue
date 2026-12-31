<script setup>
import { computed } from 'vue';
import { gunYaz } from '../../yardimci/zaman';

const props = defineProps({
  ay: { type: String, required: true },
  secili: { type: Array, default: () => [] },
  bugun: { type: String, required: true },
  pasif: Boolean,
});
const emit = defineEmits(['sec']);
const gunler = computed(() => {
  const [yil, ay] = props.ay.split('-').map(Number);
  const ilk = new Date(Date.UTC(yil, ay - 1, 1));
  const bos = (ilk.getUTCDay() + 6) % 7;
  const adet = new Date(Date.UTC(yil, ay, 0)).getUTCDate();
  return [
    ...Array.from({ length: bos }, (_, i) => ({ id: `bos-${i}` })),
    ...Array.from({ length: adet }, (_, i) => ({ id: `${props.ay}-${String(i + 1).padStart(2, '0')}`, gun: i + 1 })),
  ];
});
</script>

<template>
  <div class="takvim">
    <div v-for="ad in ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz']" :key="ad" class="hafta">{{ ad }}</div>
    <template v-for="g in gunler" :key="g.id">
      <span v-if="!g.gun" aria-hidden="true"></span>
      <button v-else type="button" class="gun" :class="{ secili: secili.includes(g.id) }"
        :aria-label="gunYaz(g.id, { day: 'numeric', month: 'long', year: 'numeric' })"
        :aria-pressed="secili.includes(g.id)" :disabled="pasif || g.id < bugun" @click="emit('sec', g.id)">
        <span>{{ g.gun }}</span><small v-if="secili.includes(g.id)">Nöbet</small>
      </button>
    </template>
  </div>
</template>

<style scoped>
.takvim { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: var(--b2); }
.hafta { text-align: center; color: var(--renk-yazi-2); font-size: var(--yazi-s); }
.gun { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: var(--b1); min-height: 76px; border: 1px solid var(--renk-cizgi); border-radius: var(--kose-m); background: var(--renk-yuzey); color: var(--renk-yazi); }
.gun:disabled { opacity: 0.55; cursor: not-allowed; }
.gun.secili { background: var(--renk-vurgu); color: var(--renk-vurgu-yazi); }
.gun small { font-size: var(--yazi-xs); }
@media (max-width: 650px) {
  .takvim { gap: var(--b1); }
  .gun { min-height: 54px; }
  .gun small { font-size: var(--yazi-xs); }
}
</style>
