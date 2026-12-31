<script setup>
/** useConfirm ile sorulan onay penceresi. Onay isteyen yönetim ekranı bunu bir kez yerleştirir. */
import { onBeforeUnmount } from 'vue';
import { useConfirm } from '../../../composables/useConfirm.js';
import Pencere from '../../katman/Pencere.vue';
import Dugme from '../../temel/Dugme.vue';

const { confirmState: istek, _doConfirm: onayla, _doCancel: vazgec } = useConfirm();
onBeforeUnmount(() => { if (istek.open) vazgec(); });
</script>

<template>
  <Pencere :acik="istek.open" :baslik="istek.title" role="alertdialog" @kapat="vazgec">
    <p class="mesaj">{{ istek.message }}</p>
    <template #eylemler>
      <Dugme @click="vazgec">Vazgeç</Dugme>
      <Dugme tur="ana" @click="onayla">{{ istek.confirmLabel }}</Dugme>
    </template>
  </Pencere>
</template>

<style scoped>
.mesaj { color: var(--renk-yazi); line-height: 1.55; overflow-wrap: anywhere; }
</style>
