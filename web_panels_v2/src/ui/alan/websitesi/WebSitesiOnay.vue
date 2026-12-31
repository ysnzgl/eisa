<script setup>
/** useConfirm ile istenen onayı ortada gösterir. Onay isteyen web sitesi ekranları bunu bir kez koyar. */
import { useConfirm } from '../../../composables/useConfirm';
import Pencere from '../../katman/Pencere.vue';
import Dugme from '../../temel/Dugme.vue';
import Metin from '../../temel/Metin.vue';

const { confirmState: d, _doConfirm: evet, _doCancel: hayir } = useConfirm();
</script>

<template>
  <Pencere :acik="d.open" :baslik="d.title" role="alertdialog" @kapat="hayir">
    <Metin satirlar>{{ d.message }}</Metin>
    <template #eylemler>
      <Dugme @click="hayir">Vazgeç</Dugme>
      <Dugme tur="ana" @click="evet">{{ d.confirmLabel }}</Dugme>
    </template>
  </Pencere>
</template>
