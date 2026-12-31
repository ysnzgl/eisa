<script setup>
/**
 * Bütün eczane paneli sponsorluklarının ortak hedeflemesi: bölge, il, ilçe ve eczane (her birinden birden çok).
 * Eczane bunlardan biriyle eşleşirse hedeftedir; bölgeye veya ile sonradan eklenen eczane otomatik dahil olur.
 * v-model:eczaneler / iller / ilceler / bolgeler: id dizileri. ilceDetaylari: düzenlemede seçili ilçelerin adları [{ id, ad, il_adi }].
 */
import { computed, onMounted, watch } from 'vue';
import { useHedeflemeSecenekleri } from '../../../composables/eczaneSponsor';
import Alan from '../../temel/Alan.vue';
import AramaliSecim from '../../temel/AramaliSecim.vue';

const props = defineProps({
  eczaneler: { type: Array, default: () => [] },
  iller: { type: Array, default: () => [] },
  ilceler: { type: Array, default: () => [] },
  bolgeler: { type: Array, default: () => [] },
  ilceDetaylari: { type: Array, default: () => [] },
  bosAciklama: { type: String, default: 'En az bir hedef seçin.' },
});
const emit = defineEmits(['update:eczaneler', 'update:iller', 'update:ilceler', 'update:bolgeler']);
const { iller: ilListesi, eczaneler: eczaneListesi, bolgeler: bolgeListesi, ilceler: ilceListesi, yukleniyor, ilceIl, yukle, ilceDetaylariEkle, ilceIliSec } = useHedeflemeSecenekleri();
const ilSecenekleri = computed(() => ilListesi.value.map((x) => ({ deger: String(x.deger), ad: x.ad })));
const bos = computed(() => !props.eczaneler.length && !props.iller.length && !props.ilceler.length && !props.bolgeler.length);
watch(() => props.ilceDetaylari, ilceDetaylariEkle, { immediate: true });
onMounted(yukle);
</script>

<template>
  <div class="es-hedef">
    <div class="es-hedef-alanlar">
      <AramaliSecim coklu etiket="Bölgeler" yer="Bölge ara" :model-value="bolgeler" :secenekler="bolgeListesi" :yukleniyor="yukleniyor" @update:model-value="(v) => emit('update:bolgeler', v)" />
      <AramaliSecim coklu etiket="İller (ilin tamamı)" yer="İl ara" :model-value="iller" :secenekler="ilListesi" :yukleniyor="yukleniyor" @update:model-value="(v) => emit('update:iller', v)" />
      <div class="es-hedef-ilce">
        <Alan tur="secim" etiket="İlçe listesi için il" yer="İlçe listesi için il seçin" :model-value="ilceIl" :secenekler="ilSecenekleri" @update:model-value="ilceIliSec" />
        <AramaliSecim coklu etiket="İlçeler" yer="İlçe ara" :model-value="ilceler" :secenekler="ilceListesi" @update:model-value="(v) => emit('update:ilceler', v)" />
      </div>
      <AramaliSecim coklu etiket="Eczaneler" yer="Eczane, il veya ilçe ara" :model-value="eczaneler" :secenekler="eczaneListesi" :yukleniyor="yukleniyor" @update:model-value="(v) => emit('update:eczaneler', v)" />
    </div>
    <p class="es-hedef-not">Seçilen bölge, il, ilçe veya eczanelerden herhangi biriyle eşleşen eczanelerde geçerlidir. Bölgeye veya ile sonradan eklenen eczaneler otomatik dahil olur.
      <strong v-if="bos">{{ bosAciklama }}</strong></p>
  </div>
</template>

<style scoped>
.es-hedef { display: grid; gap: var(--b3); }
.es-hedef-alanlar { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--b4); align-items: start; }
.es-hedef-ilce { display: grid; gap: var(--b2); min-width: 0; }
.es-hedef-not { color: var(--renk-yazi-2); font-size: var(--yazi-s); }
.es-hedef-not strong { color: var(--renk-yazi); font-weight: 640; }
@media (max-width: 900px) { .es-hedef-alanlar { grid-template-columns: minmax(0, 1fr); } }
</style>
