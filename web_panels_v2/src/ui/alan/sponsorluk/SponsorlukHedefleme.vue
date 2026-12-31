<script setup>
/**
 * Sponsorluk hedeflemesi: bölge, il, ilçe ve eczane (her birinden birden çok) seçilir.
 * Bir eczane bunlardan herhangi biriyle eşleşirse hedeftedir; bölgeye/ile sonradan eklenen eczane otomatik dahil olur.
 * v-model:eczaneler / iller / ilceler / bolgeler id dizileridir. ilceDetaylari: düzenlemede seçili ilçelerin adları [{ id, ad, il_adi }].
 */
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { http } from '../../../services/api';
import { listSponsorshipRegions } from '../../../services/dooh';
import { getIlceler, getIller } from '../../../services/lookups';
import Alan from '../../temel/Alan.vue';
import AramaliSecim from '../../temel/AramaliSecim.vue';
import Izgara from '../../yerlesim/Izgara.vue';

const props = defineProps({
  eczaneler: { type: Array, default: () => [] },
  iller: { type: Array, default: () => [] },
  ilceler: { type: Array, default: () => [] },
  bolgeler: { type: Array, default: () => [] },
  ilceDetaylari: { type: Array, default: () => [] },
  /** Hiç hedef seçilmediğinde ne olacağını anlatan not. */
  bosAciklama: { type: String, default: 'En az bir hedef seçin.' },
});
const emit = defineEmits(['update:eczaneler', 'update:iller', 'update:ilceler', 'update:bolgeler']);

const secenek = reactive({ iller: [], eczaneler: [], bolgeler: [], yukleniyor: false });
const ilceAdlari = reactive(new Map());
const ilceIl = ref('');
const liste = (r) => (Array.isArray(r?.data) ? r.data : (r?.data?.results ?? []));

async function yukle() {
  secenek.yukleniyor = true;
  try {
    const [il, ecz, bolge] = await Promise.all([getIller(), http.get('/api/pharmacies/'), listSponsorshipRegions()]);
    secenek.iller = (Array.isArray(il) ? il : []).map((x) => ({ deger: x.id, ad: x.ad }));
    secenek.eczaneler = liste(ecz).map((e) => ({ deger: e.id, ad: e.ad, alt: [e.il_adi, e.ilce_adi].filter(Boolean).join(' / ') }));
    secenek.bolgeler = liste(bolge).filter((b) => b.aktif !== false).map((b) => ({
      deger: b.id, ad: b.ad, alt: (b.kapsamlar || []).map((k) => (k.ilce_adi ? `${k.il_adi} (${k.ilce_adi})` : k.il_adi)).join(', '),
    }));
  } catch { /* hata bildirimi api.js içinde gösterilir */ } finally { secenek.yukleniyor = false; }
}

watch(() => props.ilceDetaylari, (l) => { for (const x of l || []) ilceAdlari.set(x.id, { deger: x.id, ad: x.ad, alt: x.il_adi }); }, { immediate: true });
watch(ilceIl, async (ilId) => {
  if (!ilId) return;
  try {
    const ilAdi = secenek.iller.find((x) => String(x.deger) === String(ilId))?.ad || '';
    for (const ilce of await getIlceler(ilId)) ilceAdlari.set(ilce.id, { deger: ilce.id, ad: ilce.ad, alt: ilAdi });
  } catch { /* hata bildirimi api.js içinde gösterilir */ }
});
const ilceSecenekleri = computed(() => [...ilceAdlari.values()]);
const hedefYok = computed(() => !props.eczaneler.length && !props.iller.length && !props.ilceler.length && !props.bolgeler.length);
onMounted(yukle);
</script>

<template>
  <div class="hedefleme">
    <Izgara>
      <AramaliSecim :model-value="bolgeler" :secenekler="secenek.bolgeler" etiket="Bölgeler" yer="Bölge ara" coklu :yukleniyor="secenek.yukleniyor" @update:model-value="emit('update:bolgeler', $event)" />
      <AramaliSecim :model-value="iller" :secenekler="secenek.iller" etiket="İller (ilin tamamı)" yer="İl ara" coklu :yukleniyor="secenek.yukleniyor" @update:model-value="emit('update:iller', $event)" />
      <div class="ilce">
        <Alan v-model="ilceIl" tur="secim" etiket="İlçe listesi için il" yer="İlçe listesi için il seçin" :secenekler="secenek.iller" />
        <AramaliSecim :model-value="ilceler" :secenekler="ilceSecenekleri" etiket="İlçeler" yer="İlçe ara" coklu @update:model-value="emit('update:ilceler', $event)" />
      </div>
      <AramaliSecim :model-value="eczaneler" :secenekler="secenek.eczaneler" etiket="Eczaneler" yer="Eczane, il veya ilçe ara" coklu :yukleniyor="secenek.yukleniyor" @update:model-value="emit('update:eczaneler', $event)" />
    </Izgara>
    <p class="not">Seçilen bölge, il, ilçe veya eczanelerden herhangi biriyle eşleşen eczanelerde geçerlidir. Bölgeye veya ile sonradan eklenen eczaneler otomatik dahil olur.
      <b v-if="hedefYok">{{ bosAciklama }}</b></p>
  </div>
</template>

<style scoped>
.hedefleme { display: grid; gap: var(--b3); }
.hedefleme :deep(.izgara) { gap: var(--b4) var(--b5); }
.ilce { display: grid; gap: var(--b2); }
.not { color: var(--renk-yazi-2); font-size: var(--yazi-s); }
.not b { color: var(--renk-yazi); font-weight: 640; }
</style>
