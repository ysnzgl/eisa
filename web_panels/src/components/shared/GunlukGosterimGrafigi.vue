<script setup>
/**
 * GunlukGosterimGrafigi — eczane paneli sponsorluk raporlarındaki günlük gösterim çubukları.
 *
 * Props:
 *   gunler: [{ gun: 'YYYY-MM-DD', deger: number, satirlar: ['525 gösterim', '3 tıklama'] }]
 * Tek seri; çubuk üzerine gelince gün ve satırlar ipucu olarak gösterilir.
 * Tablo görünümü sayfada ayrıca sunulur.
 */
import { computed, ref } from 'vue';

const props = defineProps({
  gunler: { type: Array, default: () => [] },
});

const vurgulanan = ref(null);
const tavan = computed(() => Math.max(...props.gunler.map((g) => g.deger), 1));
const gunEtiketi = (g) => new Date(`${g}T00:00:00`).toLocaleDateString('tr-TR', { day: '2-digit', month: 'short' });
</script>

<template>
  <template v-if="gunler.length">
    <div class="gg-grafik" role="img" :aria-label="`Günlük gösterim grafiği, ${gunler.length} gün`">
      <div v-for="(g, i) in gunler" :key="g.gun" class="gg-sutun" @mouseenter="vurgulanan = i" @mouseleave="vurgulanan = null">
        <span class="gg-bar" :style="{ height: `${(g.deger / tavan) * 100}%` }"></span>
        <div v-if="vurgulanan === i" class="gg-ipucu">
          <strong>{{ gunEtiketi(g.gun) }}</strong>
          <span v-for="satir in g.satirlar" :key="satir">{{ satir }}</span>
        </div>
      </div>
    </div>
    <div class="gg-eksen"><span>{{ gunEtiketi(gunler[0].gun) }}</span><span>{{ gunEtiketi(gunler[gunler.length - 1].gun) }}</span></div>
  </template>
  <p v-else class="gg-bos">Henüz gösterim yok.</p>
</template>

<style scoped>
.gg-grafik { position: relative; display: flex; align-items: flex-end; gap: 2px; height: 160px; margin-top: .75rem; padding-top: 1.5rem; border-bottom: 1px solid #CBD5E1; }
.gg-sutun { position: relative; flex: 1; height: 100%; display: flex; align-items: flex-end; min-width: 0; }
.gg-sutun:hover { background: rgba(148,163,184,.12); }
.gg-bar { display: block; width: 100%; max-width: 28px; margin: 0 auto; min-height: 1px; border-radius: 4px 4px 0 0; background: #0D9488; }
.gg-ipucu { position: absolute; bottom: calc(100% + 4px); left: 50%; transform: translateX(-50%); z-index: 2; display: flex; flex-direction: column; gap: .1rem; padding: .4rem .55rem; border-radius: 8px; background: #111827; color: #fff; font-size: .7rem; white-space: nowrap; pointer-events: none; }
.gg-eksen { display: flex; justify-content: space-between; font-size: .7rem; color: #6B7280; margin-top: .25rem; }
.gg-bos { color: #6B7280; font-size: .8rem; }
</style>