<script setup>
/**
 * HedeflemeSecici — tüm sponsorluk türlerinin ortak hedeflemesi.
 *
 * Eczane, il, ilçe ve sponsorluk bölgesi (her birinden birden fazla) seçilir. Bir eczane
 * bunlardan herhangi biriyle eşleşirse hedeftedir; bölgeye/ile sonradan eklenen eczane
 * otomatik dahil olur (kural backend'de her seferinde yeniden değerlendirilir).
 *
 * v-model:eczaneler / v-model:iller / v-model:ilceler / v-model:bolgeler → id dizileri.
 * ilceDetaylari: düzenlemede seçili ilçelerin etiketleri [{ id, ad, il_adi }].
 */
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { http } from '../../services/api';
import { listSponsorshipRegions } from '../../services/dooh';
import { getIlceler, getIller } from '../../services/lookups';
import EisaMultiLookup from './EisaMultiLookup.vue';

const props = defineProps({
  eczaneler: { type: Array, default: () => [] },
  iller: { type: Array, default: () => [] },
  ilceler: { type: Array, default: () => [] },
  bolgeler: { type: Array, default: () => [] },
  ilceDetaylari: { type: Array, default: () => [] },
  /** Hiç hedef seçilmediğinde ne olacağını anlatan not (örn. "tüm kiosklar"). */
  bosAciklama: { type: String, default: 'En az bir hedef seçin.' },
});
const emit = defineEmits(['update:eczaneler', 'update:iller', 'update:ilceler', 'update:bolgeler']);

// Seçenek listeleri bileşen açılınca bir kez yüklenir.
const onbellek = reactive({ iller: [], eczaneler: [], bolgeler: [], yuklendi: false, yukleniyor: false });
const ilceEtiketleri = reactive(new Map());
const ilceIl = ref('');

async function yukle() {
  if (onbellek.yuklendi || onbellek.yukleniyor) return;
  onbellek.yukleniyor = true;
  try {
    const liste = (r) => (Array.isArray(r?.data) ? r.data : (r?.data?.results ?? []));
    const [il, ecz, bolge] = await Promise.all([getIller(), http.get('/api/pharmacies/'), listSponsorshipRegions()]);
    onbellek.iller = (Array.isArray(il) ? il : []).map((x) => ({ id: x.id, label: x.ad }));
    onbellek.eczaneler = liste(ecz).map((e) => ({ id: e.id, label: e.ad, sub: [e.il_adi, e.ilce_adi].filter(Boolean).join(' / ') }));
    onbellek.bolgeler = liste(bolge).filter((b) => b.aktif !== false).map((b) => ({
      id: b.id, label: b.ad,
      sub: (b.kapsamlar || []).map((k) => (k.ilce_adi ? `${k.il_adi} (${k.ilce_adi})` : k.il_adi)).join(', '),
    }));
    onbellek.yuklendi = true;
  } catch { /* global toast */ } finally { onbellek.yukleniyor = false; }
}

watch(() => props.ilceDetaylari, (liste) => {
  for (const x of liste || []) ilceEtiketleri.set(x.id, { id: x.id, label: x.ad, sub: x.il_adi });
}, { immediate: true });

watch(ilceIl, async (ilId) => {
  if (!ilId) return;
  try {
    const ilAdi = onbellek.iller.find((x) => x.id === Number(ilId))?.label || '';
    for (const ilce of await getIlceler(ilId)) ilceEtiketleri.set(ilce.id, { id: ilce.id, label: ilce.ad, sub: ilAdi });
  } catch { /* global toast */ }
});
const ilceSecenekleri = computed(() => [...ilceEtiketleri.values()]);
const hedefYok = computed(() => !props.eczaneler.length && !props.iller.length && !props.ilceler.length && !props.bolgeler.length);

onMounted(yukle);
</script>

<template>
  <div class="hs">
    <div class="hs-grid">
      <div class="hs-alan">
        <span class="eisa-field-label">Bölgeler</span>
        <EisaMultiLookup :model-value="bolgeler" :options="onbellek.bolgeler" :loading="onbellek.yukleniyor"
          placeholder="Bölge ara…" @update:model-value="(v) => emit('update:bolgeler', v)" />
      </div>
      <div class="hs-alan">
        <span class="eisa-field-label">İller (ilin tamamı)</span>
        <EisaMultiLookup :model-value="iller" :options="onbellek.iller" :loading="onbellek.yukleniyor"
          placeholder="İl ara…" @update:model-value="(v) => emit('update:iller', v)" />
      </div>
      <div class="hs-alan">
        <span class="eisa-field-label">İlçeler</span>
        <select v-model="ilceIl" class="eisa-field hs-ilce-il" aria-label="İlçe listesi için il">
          <option value="">İlçe listesi için il seçin…</option>
          <option v-for="il in onbellek.iller" :key="il.id" :value="il.id">{{ il.label }}</option>
        </select>
        <EisaMultiLookup :model-value="ilceler" :options="ilceSecenekleri" placeholder="İlçe ara…"
          @update:model-value="(v) => emit('update:ilceler', v)" />
      </div>
      <div class="hs-alan">
        <span class="eisa-field-label">Eczaneler</span>
        <EisaMultiLookup :model-value="eczaneler" :options="onbellek.eczaneler" :loading="onbellek.yukleniyor"
          placeholder="Eczane, il veya ilçe ara…" :max-visible="12" @update:model-value="(v) => emit('update:eczaneler', v)" />
      </div>
    </div>
    <p class="hs-not">
      <i class="fa-solid fa-circle-info fa-fw"></i>
      <span>Seçilen bölge, il, ilçe veya eczanelerden herhangi biriyle eşleşen eczanelerde geçerlidir. Bölgeye veya ile sonradan eklenen eczaneler otomatik dahil olur.
        <strong v-if="hedefYok">{{ bosAciklama }}</strong></span>
    </p>
  </div>
</template>

<style scoped>
.hs { display: flex; flex-direction: column; gap: .5rem; }
.hs-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .75rem 1rem; }
.hs-alan { display: flex; flex-direction: column; gap: .3rem; min-width: 0; }
.hs-ilce-il { margin-bottom: .1rem; }
.hs-not { display: flex; align-items: flex-start; gap: .4rem; margin: 0; font-size: .76rem; color: #6B7280; line-height: 1.45; }
.hs-not i { color: #94A3B8; margin-top: .12rem; }
.hs-not strong { color: #374151; }
@media (max-width: 760px) {
  .hs-grid { grid-template-columns: 1fr; }
}
</style>