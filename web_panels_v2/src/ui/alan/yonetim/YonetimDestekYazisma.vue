<script setup>
/** Destek talebinin ilk açıklaması ve yorumları. Yönetici yanıtları "e-isa Destek" etiketiyle ayrılır. */
import { computed } from 'vue';
import { anYaz } from '../../../yardimci/zaman';

const props = defineProps({ talep: { type: Object, required: true } });
const mesajlar = computed(() => [
  { id: 'ilk', yazar: props.talep.olusturan_adi, tarih: props.talep.olusturulma_tarihi, metin: props.talep.aciklama, yonetici: false },
  ...(props.talep.yorumlar ?? []).map((y) => ({ id: y.id, yazar: y.yazar_adi, tarih: y.olusturulma_tarihi, metin: y.yorum_metni, yonetici: y.yazar_rol === 'superadmin' })),
]);
</script>

<template>
  <ol class="yazisma" aria-label="Konuşma geçmişi">
    <li v-for="m in mesajlar" :key="m.id" :class="{ yonetici: m.yonetici }">
      <p class="ust"><b>{{ m.yazar }}</b><span v-if="m.yonetici" class="rozet">e-isa Destek</span><time>{{ anYaz(m.tarih) }}</time></p>
      <p class="govde">{{ m.metin }}</p>
    </li>
  </ol>
</template>

<style scoped>
.yazisma { display: grid; gap: var(--b3); max-height: 46dvh; overflow-y: auto; padding: var(--b2); background: var(--renk-zemin); border-radius: var(--kose-m); }
li { padding: var(--b3) var(--b4); background: var(--renk-yuzey); border: 1px solid var(--renk-cizgi); border-radius: var(--kose-m); }
li.yonetici { background: var(--renk-dolgu); border-color: var(--renk-dolgu-2); }
.ust { display: flex; flex-wrap: wrap; align-items: center; gap: var(--b2); margin-bottom: var(--b1); font-size: var(--yazi-xs); }
.ust time { color: var(--renk-yazi-2); }
.rozet { padding: 1px var(--b2); border-radius: var(--kose-s); background: var(--renk-vurgu); color: var(--renk-vurgu-yazi); font-size: var(--yazi-xs); font-weight: 640; }
.govde { white-space: pre-wrap; overflow-wrap: anywhere; line-height: 1.55; }
</style>
