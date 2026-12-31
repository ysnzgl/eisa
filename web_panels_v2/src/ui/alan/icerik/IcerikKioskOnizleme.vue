<script setup>
/** Kiosk bekleme ekranı içeriğinin 1080×1920 oranlı önizlemesi. ikon: kategori ikonunun Font Awesome sınıfı. */
defineProps({ baslik: { type: String, default: '' }, metin: { type: String, default: '' }, ikon: { type: String, default: '' }, kategoriVar: Boolean });
</script>

<template>
  <figure class="onizleme">
    <figcaption>Önizleme (1080×1920)</figcaption>
    <div class="ekran">
      <span v-if="kategoriVar" class="ikon" aria-hidden="true"><i :class="ikon || 'fa-solid fa-heart'"></i></span>
      <p class="baslik">{{ baslik || 'Başlık' }}</p>
      <span class="kalp" aria-hidden="true"><i class="fa-solid fa-heart-pulse"></i></span>
      <p class="metin">{{ metin || 'Metin buraya daktilo animasyonuyla yazılır.' }}</p>
      <p class="cagri">Size özel öneriler için <b>DOKUNUN</b></p>
      <p class="sponsor">Bu alana sponsor olabilirsiniz</p>
    </div>
  </figure>
</template>

<style scoped>
.onizleme { display: grid; gap: var(--b2); justify-items: center; }
figcaption { justify-self: start; color: var(--ikincil); font-size: var(--yazi-s); }
.ekran { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: var(--b3); width: min(100%, 250px); aspect-ratio: 1080 / 1920; padding: var(--b5) var(--b4); overflow: hidden; border-radius: var(--kose-l); background: var(--renk-sahne); color: var(--renk-sahne-yazi); text-align: center; }
.ikon { display: grid; place-items: center; width: 44px; height: 44px; border-radius: 50%; background: var(--renk-sahne-2); font-size: var(--yazi-l); }
.baslik { font-size: var(--yazi-l); font-weight: 700; overflow-wrap: anywhere; }
.kalp { color: var(--renk-halka); }
.metin { color: var(--renk-sahne-yazi-2); font-size: var(--yazi-xs); overflow-wrap: anywhere; }
.cagri { margin-top: auto; font-size: var(--yazi-xs); }
.cagri b { color: var(--renk-dikkat); }
.sponsor { color: var(--renk-sahne-yazi-2); font-size: var(--yazi-xs); opacity: 0.8; }
</style>
