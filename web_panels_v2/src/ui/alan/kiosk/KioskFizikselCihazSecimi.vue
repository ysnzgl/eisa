<script setup>
/**
 * Kayıtlı fiziksel cihaz (seri numarası) seçimi. Liste açılışta bir kez yüklenir; eczane ya da bildirilen seri değişince seçim temizlenir.
 * Yalnız aktif, eşleşmemiş ve stokta ya da o eczaneye ayrılmış cihazlar listelenir.
 */
import { computed, onMounted, ref, watch } from 'vue';
import { hataMetni, liste, uygunCihazlar } from '../../../composables/kioskCihaz';
import { listPhysicalDevices } from '../../../services/inventory';
import Alan from '../../temel/Alan.vue';

const props = defineProps({ modelValue: { type: [Number, String, null], default: null }, eczaneId: { type: [Number, String, null], default: null }, bildirilenSeri: { type: String, default: '' } });
const emit = defineEmits(['update:modelValue']);
const cihazlar = ref([]), yukleniyor = ref(true), hata = ref('');
const uygun = computed(() => uygunCihazlar(cihazlar.value, props.eczaneId, props.bildirilenSeri));
const secenekler = computed(() => uygun.value.map((d) => ({ deger: d.id, ad: [`${d.seri_no} — ${d.marka || ''} ${d.model || ''}`.trim(), ...(d.sozlesmeler ?? []).map((s) => `SZ-${s.id}`)].join(' · ') })));
watch(() => [props.eczaneId, props.bildirilenSeri], () => emit('update:modelValue', null));
onMounted(async () => {
  try { const { data } = await listPhysicalDevices({ eslesmemis: 1, sozlesme_secimi: 1 }); cihazlar.value = liste(data); } catch (e) { hata.value = hataMetni(e, 'Cihaz listesi alınamadı.'); } finally { yukleniyor.value = false; }
});
const sec = (v) => emit('update:modelValue', v === '' ? null : Number(v));
</script>

<template>
  <div class="kiosk-cihaz-secimi">
    <Alan :model-value="modelValue ?? ''" tur="secim" etiket="Kayıtlı fiziksel cihaz / seri numarası *" :yer="yukleniyor ? 'Yükleniyor…' : 'Seri numarasını seçin'" :secenekler="secenekler" :pasif="!eczaneId || yukleniyor" :hata="hata" @update:model-value="sec" />
    <small v-if="bildirilenSeri">Bildirilen seri numarası · {{ bildirilenSeri }}</small>
    <small v-if="!hata && eczaneId && !yukleniyor && !uygun.length">Uygun cihaz yok. Cihaz Tanımları ekranında seri numarasını, eczaneyi ve kiosk eşleşmesini kontrol edin.</small>
  </div>
</template>

<style scoped>
.kiosk-cihaz-secimi { display: grid; gap: var(--b1); min-width: 0; }
small { color: var(--renk-yazi-2); font-size: var(--yazi-s); }
</style>
