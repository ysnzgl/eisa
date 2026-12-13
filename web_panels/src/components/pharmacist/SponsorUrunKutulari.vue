<script setup>
/**
 * SponsorUrunKutulari — eczacı QR detayında en fazla 5 "Sponsorlu" ürün kutusu.
 *
 * Seçim backend'de oturum başına bir kez yapılır (eşleşen etken madde önce,
 * kalan kutular adil teslimat sırasıyla). Kiosk ekranına ve QR fişine gitmez.
 *
 * Görünür gösterim: kutunun en az %50'si 1 sn ekranda kalınca bir kez bildirilir.
 * Tıklama: görsel büyük açılır ve tıklama bildirilir. Hata olursa bölüm gizlenir;
 * eczacının satış akışı etkilenmez.
 */
import { nextTick, onBeforeUnmount, ref, watch } from 'vue';
import {
  getOturumUrunKutulari, kaydetUrunKutusuGosterim, kaydetUrunKutusuTiklama,
} from '../../services/urunSponsorluk';

const props = defineProps({
  oturumId: { type: [Number, String], required: true },
});

const GORUNURLUK_ORANI = 0.5;
const GORUNURLUK_SURESI_MS = 1000;

const urunler = ref([]);
const kutular = ref([]);
const buyuk = ref(null);
const sayildi = new Set();
const zamanlayicilar = new Map();
let observer = null;

function temizle() {
  observer?.disconnect();
  observer = null;
  zamanlayicilar.forEach((t) => clearTimeout(t));
  zamanlayicilar.clear();
  sayildi.clear();
}

function gosterildi(id) {
  zamanlayicilar.delete(id);
  if (sayildi.has(id)) return;
  if (document.visibilityState === 'hidden') {
    zamanlayicilar.set(id, setTimeout(() => gosterildi(id), GORUNURLUK_SURESI_MS));
    return;
  }
  sayildi.add(id);
  kaydetUrunKutusuGosterim(props.oturumId, id).catch(() => sayildi.delete(id));
}

function izle() {
  if (typeof IntersectionObserver === 'undefined') return;
  observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      const id = entry.target.dataset.urun;
      if (sayildi.has(id)) continue;
      if (entry.isIntersecting && entry.intersectionRatio >= GORUNURLUK_ORANI) {
        if (!zamanlayicilar.has(id)) {
          zamanlayicilar.set(id, setTimeout(() => gosterildi(id), GORUNURLUK_SURESI_MS));
        }
      } else {
        clearTimeout(zamanlayicilar.get(id));
        zamanlayicilar.delete(id);
      }
    }
  }, { threshold: [0, GORUNURLUK_ORANI, 1] });
  kutular.value.forEach((el) => el && observer.observe(el));
}

async function yukle(oturumId) {
  temizle();
  urunler.value = [];
  if (!oturumId) return;
  try {
    const { data } = await getOturumUrunKutulari(oturumId);
    if (oturumId !== props.oturumId) return;
    urunler.value = data?.urunler ?? [];
  } catch {
    return;
  }
  await nextTick();
  izle();
}

function ac(urun) {
  buyuk.value = urun;
  // Tıklama backend'de görünür gösterimi de kaydeder.
  sayildi.add(urun.id);
  kaydetUrunKutusuTiklama(props.oturumId, urun.id).catch(() => {});
}

function gorselHatasi(id) {
  urunler.value = urunler.value.filter((u) => u.id !== id);
}

watch(() => props.oturumId, yukle, { immediate: true });
onBeforeUnmount(temizle);
</script>

<template>
  <div v-if="urunler.length" class="qr-result-section sk-bolum">
    <p class="qr-detail-label sk-baslik">Sponsorlu Ürünler</p>
    <div class="sk-liste" role="list">
      <button
        v-for="urun in urunler"
        :key="urun.id"
        ref="kutular"
        :data-urun="urun.id"
        type="button"
        class="sk-kutu"
        role="listitem"
        :aria-label="`${urun.ad} — sponsorlu ürün, büyüt`"
        @click="ac(urun)"
      >
        <span class="sk-rozet">Sponsorlu</span>
        <img :src="urun.gorsel_url" :alt="urun.ad" loading="lazy" @error="gorselHatasi(urun.id)" />
        <span class="sk-ad">{{ urun.ad }}</span>
      </button>
    </div>
  </div>

  <Teleport to="body">
    <div v-if="buyuk" class="eisa-modal-backdrop sk-buyuk-arkaplan">
      <div class="eisa-modal sk-buyuk" role="dialog" aria-modal="true" :aria-label="buyuk.ad">
        <div class="eisa-modal-header">
          <h3 class="eisa-modal-title">{{ buyuk.ad }}</h3>
          <button type="button" class="eisa-modal-close" aria-label="Kapat" @click="buyuk = null">
            <i class="fa-solid fa-xmark"></i>
          </button>
        </div>
        <div class="eisa-modal-body sk-buyuk-govde">
          <span class="sk-rozet">Sponsorlu</span>
          <img :src="buyuk.gorsel_url" :alt="buyuk.ad" />
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.sk-baslik { margin-bottom: .5rem; }
/* contain: şerit dar ekranda modalı genişletmez, kendi içinde yatay kayar. */
.sk-liste { display: grid; grid-template-columns: repeat(5, minmax(0, 180px)); gap: .75rem; overflow-x: auto; padding-bottom: .25rem; contain: inline-size; }
.sk-kutu { position: relative; display: flex; flex-direction: column; min-width: 0; padding: 0; border: 1px solid #E5E7EB; border-radius: 10px; background: #fff; overflow: hidden; cursor: zoom-in; text-align: left; font: inherit; transition: border-color .15s, box-shadow .15s; }
.sk-kutu:hover, .sk-kutu:focus-visible { border-color: #0D9488; box-shadow: 0 2px 8px rgba(13,148,136,.15); }
.sk-kutu img { width: 100%; aspect-ratio: 3 / 4; object-fit: cover; display: block; background: #F3F4F6; }
.sk-rozet { position: absolute; top: 6px; left: 6px; z-index: 1; padding: .12rem .45rem; border-radius: 999px; background: rgba(17,24,39,.72); color: #fff; font-size: .62rem; font-weight: 700; letter-spacing: .03em; }
.sk-ad { padding: .4rem .5rem; font-size: .74rem; font-weight: 600; color: #374151; line-height: 1.3; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.sk-buyuk-arkaplan { z-index: 12000; }
.sk-buyuk { width: calc(100vw - 2rem); max-width: 440px; }
.sk-buyuk-govde { position: relative; display: flex; justify-content: center; }
.sk-buyuk-govde .sk-rozet { top: 1.4rem; left: 1.4rem; }
.sk-buyuk-govde img { width: 100%; max-height: 72vh; aspect-ratio: 3 / 4; object-fit: contain; border-radius: 8px; background: #F3F4F6; }
@media (max-width: 720px) {
  .sk-liste { grid-template-columns: repeat(5, 140px); }
}
</style>