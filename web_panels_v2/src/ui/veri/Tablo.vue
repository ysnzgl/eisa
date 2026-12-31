<script setup>
/**
 * Bütün listelerin tablosu.
 * sutunlar: [{ anahtar, ad, sag?, vurgu?, yaz?: (satir) => metin, dikkat?: (satir) => bool }]
 * Hücreyi bileşenle çizmek için: <template #hucre-anahtar="{ satir }">. Satır düğmeleri: #eylem="{ satir }".
 */
import Durum from '../temel/Durum.vue';

defineProps({ sutunlar: { type: Array, required: true }, satirlar: { type: Array, required: true }, anahtar: { type: String, default: 'id' }, yukleniyor: Boolean, hata: { type: String, default: '' }, bos: { type: String, default: 'Kayıt yok.' }, etiket: { type: String, required: true } });
const deger = (s, c) => { const v = c.yaz ? c.yaz(s) : s[c.anahtar]; return v === null || v === undefined || v === '' ? 'Yok' : v; };
</script>

<template>
  <Durum v-if="hata" tur="hata" :metin="hata" />
  <Durum v-else-if="yukleniyor && !satirlar.length" tur="yukleniyor" metin="Yükleniyor" />
  <Durum v-else-if="!satirlar.length" :metin="bos" />
  <div v-else class="kap" tabindex="0" role="region" :aria-label="etiket">
    <table :aria-busy="yukleniyor || undefined">
      <thead><tr><th v-for="c in sutunlar" :key="c.anahtar" scope="col" :class="{ sag: c.sag }">{{ c.ad }}</th><th v-if="$slots.eylem"><span class="gizli">İşlem</span></th></tr></thead>
      <tbody>
        <tr v-for="s in satirlar" :key="s[anahtar]">
          <td v-for="c in sutunlar" :key="c.anahtar" :class="{ sag: c.sag, vurgu: c.vurgu, dikkat: c.dikkat?.(s) }"><slot :name="`hucre-${c.anahtar}`" :satir="s">{{ deger(s, c) }}</slot></td>
          <td v-if="$slots.eylem" class="eylem"><slot name="eylem" :satir="s" /></td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped>
.kap { overflow-x: auto; }
table { width: 100%; border-collapse: collapse; }
th { padding: 0 14px 10px 0; text-align: left; font-weight: 600; color: var(--renk-yazi-2); white-space: nowrap; }
td { padding: 13px 14px 13px 0; border-top: 1px solid var(--renk-cizgi); }
th:last-child, td:last-child { padding-right: 0; }
.sag { text-align: right; }
.vurgu { font-weight: 640; }
.dikkat { font-weight: 640; color: var(--renk-vurgu); }
.eylem { text-align: right; white-space: nowrap; }
.eylem > :deep(* + *) { margin-left: var(--b3); }
</style>
