<script setup>
/**
 * Eczacı ekran sponsorluğu: menünün altındaki şerit ve 90 sn hareketsizlikte açılan bekleme ekranı.
 * PanelKabugu kaydırma alanının dışına yerleştirir; şerit bu yüzden her ekranda görünür kalır. Sayfalar kullanmaz.
 */
import { useSponsorDongusu } from '../../composables/useSponsorDongusu';

const { simdiki, bekleme } = useSponsorDongusu();
</script>

<template>
  <div v-if="simdiki" class="serit" aria-label="Sponsorlu alan" role="region"><Transition name="gec"><img :key="simdiki.id" :src="simdiki.media_url" :alt="simdiki.name" /></Transition></div>
  <Teleport to="body">
    <Transition name="gec">
      <div v-if="bekleme && simdiki" class="bekleme" role="button" tabindex="0" aria-label="Devam etmek için dokunun">
        <img :src="simdiki.media_url" :alt="simdiki.name" /><p>Devam etmek için dokunun</p>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.serit { display: grid; place-items: center; height: 288px; overflow: hidden; background: var(--renk-sahne); }
.serit img { grid-area: 1 / 1; width: 100%; height: 288px; object-fit: contain; }
.bekleme { position: fixed; inset: 0; z-index: 40; display: grid; place-content: center; justify-items: center; gap: 22px; background: var(--renk-perde-koyu); color: var(--renk-sahne-yazi); cursor: pointer; }
.bekleme img { max-width: min(86vw, 1180px); max-height: 72dvh; object-fit: contain; }
.bekleme p { font-size: var(--yazi-l); }
.gec-enter-active, .gec-leave-active { transition: opacity 260ms ease; }
.gec-enter-from, .gec-leave-to { opacity: 0; }
@media (max-width: 900px) { .serit, .serit img { height: 150px; } }
</style>
