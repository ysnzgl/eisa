<script setup>
/**
 * Kioskun günlük yayın akışı: 24 saatlik doluluk ısı haritası, seçilen saatin dakika şeridi ve yayın listesi.
 * saatler: [{ hour, utilization, item_count }], ogeler: [{ hour, offset, duration, start, end, campaign_name, media_url }]
 * simdi: seçili saat şimdiki saatse dakika şeridindeki yüzde konumu. Saate basınca `sec` olayı saati verir.
 */
import { computed } from 'vue';
import { hourTimeline } from '../../../composables/useSponsorship';
import Medya from '../../veri/Medya.vue';

const props = defineProps({ saatler: { type: Array, required: true }, ogeler: { type: Array, default: () => [] }, seciliSaat: { type: Number, default: null }, simdi: { type: Number, default: null } });
defineEmits(['sec']);
const iki = (s) => String(s).padStart(2, '0');
const seviye = (u) => { const d = Number(u) || 0; return d <= 0 ? 'd0' : d < 0.25 ? 'd1' : d < 0.5 ? 'd2' : d < 0.75 ? 'd3' : d < 0.95 ? 'd4' : 'd5'; };
const renkler = computed(() => { const m = new Map(); for (const o of props.ogeler) if (!m.has(o.campaign_name)) m.set(o.campaign_name, `r${m.size % 8}`); return m; });
const akis = computed(() => (props.seciliSaat === null ? [] : hourTimeline(props.ogeler, props.seciliSaat)));
const baslik = (h) => `${iki(h.hour)}:00, %${Math.round((h.utilization || 0) * 100)} doluluk, ${h.item_count || 0} öğe`;
</script>

<template>
  <div class="akis">
    <div class="isi" role="group" aria-label="Saatlik doluluk">
      <button v-for="h in saatler" :key="h.hour" type="button" class="saat" :class="[seviye(h.utilization), { secili: seciliSaat === h.hour }]" :title="baslik(h)" :aria-label="baslik(h)" :aria-pressed="seciliSaat === h.hour" @click="$emit('sec', h.hour)">
        <span>{{ iki(h.hour) }}</span>
      </button>
    </div>
    <div class="olcek" aria-hidden="true"><span>Boş</span><i class="d1"></i><i class="d2"></i><i class="d3"></i><i class="d4"></i><i class="d5"></i><span>Dolu</span></div>

    <div v-if="seciliSaat !== null" class="dakika">
      <h3>{{ iki(seciliSaat) }}:00 – {{ iki(seciliSaat) }}:59</h3>
      <div class="serit">
        <i v-for="(o, i) in akis" :key="i" class="blok" :class="renkler.get(o.campaign_name)" :style="{ left: `${o.leftPct}%`, width: `${o.widthPct}%` }" :title="`${o.start} – ${o.end} · ${o.campaign_name} · ${o.duration} sn`"></i>
        <i v-if="simdi !== null" class="simdi" :style="{ left: `${simdi}%` }" title="Şimdi"></i>
      </div>
      <ul class="liste">
        <li v-for="(o, i) in akis" :key="`s${i}`">
          <i class="nokta" :class="renkler.get(o.campaign_name)" aria-hidden="true"></i>
          <span class="zaman">{{ o.start }} – {{ o.end }}</span>
          <Medya :kaynak="o.media_url" :ad="o.campaign_name" oran="1/1" kucuk />
          <span class="ad"><b>{{ o.campaign_name }}</b><small>{{ o.duration }} sn</small></span>
        </li>
        <li v-if="!akis.length" class="bos">Bu saatte öğe yok.</li>
      </ul>
    </div>
    <p v-else class="ipucu">Dakika dağılımını görmek için bir saate tıklayın.</p>
  </div>
</template>

<style scoped>
.akis { display: grid; gap: var(--b4); }
.isi { display: grid; grid-template-columns: repeat(24, minmax(0, 1fr)); gap: 3px; }
.saat { display: flex; align-items: flex-end; justify-content: center; height: 48px; padding-bottom: 3px; border-radius: var(--kose-s); font-size: var(--yazi-xs); font-weight: 620; transition: transform 140ms var(--cikis); }
.saat:active { transform: scale(0.95); }
.saat.secili { outline: 2px solid var(--renk-yazi); outline-offset: 1px; }
.d0 { background: var(--renk-dolgu); color: var(--renk-yazi-2); }
.d1 { background: color-mix(in srgb, var(--renk-olumlu) 22%, var(--renk-yuzey)); }
.d2 { background: color-mix(in srgb, var(--renk-olumlu) 48%, var(--renk-yuzey)); }
.d3 { background: var(--renk-dikkat); }
.d4 { background: color-mix(in srgb, var(--renk-vurgu) 45%, var(--renk-dikkat-2)); }
.d5 { background: var(--renk-vurgu); color: var(--renk-vurgu-yazi); }
.olcek { display: flex; align-items: center; gap: var(--b1); color: var(--renk-yazi-2); font-size: var(--yazi-xs); }
.olcek i { width: 22px; height: 10px; border-radius: var(--kose-s); }
.dakika { display: grid; gap: var(--b3); }
.serit { position: relative; height: 30px; overflow: hidden; border-radius: var(--kose-s); background: var(--renk-dolgu); }
.blok { position: absolute; top: 0; bottom: 0; min-width: 2px; }
.simdi { position: absolute; top: 0; bottom: 0; width: 2px; background: var(--renk-yazi); }
.liste li { display: flex; align-items: center; gap: var(--b3); padding: var(--b2) 0; border-top: 1px solid var(--renk-cizgi); }
.liste .bos { color: var(--renk-yazi-2); }
.nokta { flex: none; width: 12px; height: 12px; border-radius: var(--kose-s); }
.zaman { flex: none; width: 150px; font-size: var(--yazi-s); }
.liste :deep(.medya) { flex: none; width: 48px; }
.ad { display: grid; min-width: 0; } .ad small { color: var(--renk-yazi-2); font-size: var(--yazi-xs); }
.ipucu { color: var(--renk-yazi-2); }
.r0 { background: var(--renk-vurgu); } .r1 { background: var(--renk-olumlu); } .r2 { background: var(--renk-sahne-3); } .r3 { background: var(--renk-dikkat-2); }
.r4 { background: var(--renk-halka); } .r5 { background: var(--renk-yazi-2); } .r6 { background: var(--renk-sahne); } .r7 { background: var(--renk-soluk-seri); }
@media (max-width: 900px) { .isi { grid-template-columns: repeat(12, minmax(0, 1fr)); } .zaman { width: auto; } }
@media (prefers-reduced-motion: reduce) { .saat { transition: none; } .saat:active { transform: none; } }
</style>
