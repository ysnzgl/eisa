<script setup>
/** Formlardan açılan "medya seç / yükle" penceresi. Seçimden sonra kapanır. */
import Pencere from '../../katman/Pencere.vue';
import Metin from '../../temel/Metin.vue';
import WebSitesiMedyaYoneticisi from './WebSitesiMedyaYoneticisi.vue';

defineProps({ acik: Boolean, seciliId: { type: [Number, String], default: null }, baslik: { type: String, default: 'Medya Kütüphanesi' } });
const emit = defineEmits(['kapat', 'sec']);
function sec(m) { emit('sec', m); emit('kapat'); }
</script>

<template>
  <Pencere :acik="acik" :baslik="baslik" genis @kapat="emit('kapat')">
    <Metin ton="soluk" kucuk>Bir görsele tıklayıp "Bu görseli kullan" deyin veya çift tıklayın.</Metin>
    <WebSitesiMedyaYoneticisi v-if="acik" secim-modu :secili-id="seciliId" :boyut="18" @sec="sec" />
  </Pencere>
</template>
