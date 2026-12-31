<script setup>
/** Ürün kutucuğu sponsorluğunun eczacı QR detayında görünecek 5'li şerit önizlemesi: ilk kutu bu sponsorun ürünü, diğerleri başka sponsorlar. */
defineProps({ urun: { type: Object, default: null }, kutuSayisi: { type: Number, default: 5 } });
</script>

<template>
  <ul class="es-serit" aria-label="Eczacının göreceği şerit önizlemesi">
    <li class="es-serit-kutu">
      <span class="es-serit-rozet">Sponsorlu</span>
      <img v-if="urun?.gorsel_url" :src="urun.gorsel_url" :alt="urun.ad || 'Ürün görseli'" />
      <span v-else class="es-serit-bos">Görsel yok</span>
      <b>{{ urun?.ad || '—' }}</b>
    </li>
    <li v-for="n in kutuSayisi - 1" :key="n" class="es-serit-kutu diger"><span class="es-serit-bos">Diğer sponsor</span></li>
  </ul>
</template>

<style scoped>
.es-serit { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: var(--b2); }
.es-serit-kutu { position: relative; display: grid; gap: 6px; align-content: start; font-size: var(--yazi-xs); line-height: 1.25; }
.es-serit-kutu img, .es-serit-bos { width: 100%; aspect-ratio: 3 / 4; object-fit: contain; border-radius: var(--kose-s); background: var(--renk-dolgu); }
.es-serit-bos { display: grid; place-items: center; padding: var(--b2); text-align: center; color: var(--renk-yazi-2); }
.diger .es-serit-bos { border: 1.5px dashed var(--renk-cizgi); background: none; }
.es-serit-rozet { position: absolute; top: 6px; left: 6px; padding: 2px 6px; border-radius: var(--kose-s); background: var(--renk-vurgu); color: var(--renk-vurgu-yazi); font-weight: 640; }
b { font-weight: 620; overflow-wrap: anywhere; }
@media (max-width: 900px) { .es-serit { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
</style>
