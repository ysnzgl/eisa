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
 * Ürünün etken maddelerinden kioskun bu hastaya önerdikleriyle eşleşenler kutuda
 * vurgulanır; büyük görünümde tüm etken maddeler (eşleşenler işaretli) listelenir.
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

const eslesenler = (urun) => (urun.etken_maddeler || []).filter((em) => em.eslesti).map((em) => em.ad);

function kutuEtiketi(urun) {
  const eslesen = eslesenler(urun);
  return `${urun.ad} — sponsorlu ürün${eslesen.length ? `, önerilen etken maddeyle eşleşiyor: ${eslesen.join(', ')}` : ''}, büyüt`;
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
        :class="{ 'sk-kutu--eslesme': eslesenler(urun).length }"
        role="listitem"
        :aria-label="kutuEtiketi(urun)"
        @click="ac(urun)"
      >
        <span class="sk-gorsel">
          <span class="sk-rozet">Sponsorlu</span>
          <img :src="urun.gorsel_url" :alt="urun.ad" loading="lazy" @error="gorselHatasi(urun.id)" />
          <span v-if="eslesenler(urun).length" class="sk-eslesme" :title="`Önerilen etken madde: ${eslesenler(urun).join(', ')}`">
            <i class="fa-solid fa-circle-check"></i><span>{{ eslesenler(urun).join(', ') }}</span>
          </span>
        </span>
        <span class="sk-ad">{{ urun.ad }}</span>
      </button>
    </div>
  </div>

  <Teleport to="body">
    <div v-if="buyuk" class="eisa-modal-backdrop sk-buyuk-arkaplan">
      <div class="eisa-modal sk-buyuk" :class="{ 'sk-buyuk--tek': !buyuk.etken_maddeler?.length }" role="dialog" aria-modal="true" :aria-label="buyuk.ad">
        <div class="eisa-modal-header">
          <h3 class="eisa-modal-title">{{ buyuk.ad }}</h3>
          <button type="button" class="eisa-modal-close" aria-label="Kapat" @click="buyuk = null">
            <i class="fa-solid fa-xmark"></i>
          </button>
        </div>
        <div class="eisa-modal-body sk-buyuk-govde">
          <div class="sk-buyuk-gorsel">
            <span class="sk-rozet">Sponsorlu</span>
            <img :src="buyuk.gorsel_url" :alt="buyuk.ad" />
          </div>
          <section v-if="buyuk.etken_maddeler?.length" class="sk-icerik" aria-label="İçerdiği etken maddeler">
            <p class="sk-icerik-baslik">İçerdiği etken maddeler</p>
            <ul class="sk-cipler">
              <li v-for="em in buyuk.etken_maddeler" :key="em.id" class="sk-cip" :class="{ 'sk-cip--eslesme': em.eslesti }">
                <i v-if="em.eslesti" class="fa-solid fa-check" aria-hidden="true"></i>
                <span>{{ em.ad }}</span>
                <span v-if="em.eslesti" class="sk-gizli"> (önerilenle eşleşiyor)</span>
              </li>
            </ul>
            <p v-if="eslesenler(buyuk).length" class="sk-icerik-not">
              <i class="fa-solid fa-circle-check"></i>
              <span>İşaretli olanlar kioskun bu hastaya önerdiği etken maddelerle eşleşiyor.</span>
            </p>
          </section>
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
.sk-gorsel { position: relative; display: block; }
.sk-kutu img { width: 100%; aspect-ratio: 3 / 4; object-fit: cover; display: block; background: #F3F4F6; }
/* Kiosk önerisiyle eşleşen ürün: turkuaz çerçeve + görselin altına oturan etiket */
.sk-kutu--eslesme, .sk-kutu--eslesme:hover { border-color: #0D9488; box-shadow: 0 0 0 2px rgba(13,148,136,.18), 0 4px 12px rgba(13,148,136,.16); }
/* Beyaz zemin: görselin rengi ne olursa olsun okunur. */
.sk-eslesme { position: absolute; left: 6px; right: 6px; bottom: 6px; display: flex; align-items: center; gap: .3rem; padding: .28rem .55rem; border-radius: 999px; border: 1px solid rgba(13,148,136,.35); background: rgba(255,255,255,.96); color: #0F766E; font-size: .66rem; font-weight: 700; line-height: 1.2; box-shadow: 0 2px 8px rgba(15,23,42,.22); }
.sk-eslesme i { flex-shrink: 0; font-size: .74rem; color: #0D9488; }
.sk-eslesme span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sk-rozet { position: absolute; top: 6px; left: 6px; z-index: 1; padding: .12rem .45rem; border-radius: 999px; background: rgba(17,24,39,.72); color: #fff; font-size: .62rem; font-weight: 700; letter-spacing: .03em; }
.sk-ad { padding: .4rem .5rem; font-size: .74rem; font-weight: 600; color: #374151; line-height: 1.3; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.sk-buyuk-arkaplan { z-index: 12000; }
.sk-buyuk { width: calc(100vw - 2rem); max-width: 720px; }
.sk-buyuk-govde { display: flex; gap: 1.25rem; align-items: flex-start; }
.sk-buyuk-gorsel { position: relative; flex: 0 0 auto; width: min(320px, 100%); }
/* Etken madde tanımlı değilse yalnız görsel: dar pencere, ortalı. */
.sk-buyuk--tek { max-width: 440px; }
.sk-buyuk--tek .sk-buyuk-govde { justify-content: center; }
.sk-buyuk--tek .sk-buyuk-gorsel { width: 100%; }
.sk-buyuk-gorsel img { width: 100%; max-height: 72vh; aspect-ratio: 3 / 4; object-fit: contain; border-radius: 10px; background: #F3F4F6; display: block; }
.sk-icerik { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: .6rem; }
.sk-icerik-baslik { margin: 0; font-size: .72rem; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: #6B7280; }
.sk-cipler { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: .4rem; }
.sk-cip { display: inline-flex; align-items: center; gap: .35rem; padding: .35rem .7rem; border-radius: 999px; border: 1px solid #E5E7EB; background: #F9FAFB; color: #374151; font-size: .82rem; font-weight: 600; }
.sk-cip--eslesme { border-color: #0D9488; background: #0D9488; color: #fff; box-shadow: 0 2px 6px rgba(13,148,136,.25); }
.sk-cip--eslesme i { font-size: .72rem; }
.sk-icerik-not { display: flex; align-items: flex-start; gap: .4rem; margin: .15rem 0 0; font-size: .76rem; color: #0F766E; line-height: 1.4; }
.sk-icerik-not i { margin-top: .12rem; }
.sk-gizli { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
@media (max-width: 720px) {
  .sk-liste { grid-template-columns: repeat(5, 140px); }
  .sk-buyuk-govde { flex-direction: column; align-items: stretch; }
  .sk-buyuk-gorsel { width: 100%; }
  .sk-buyuk-gorsel img { max-height: 55vh; }
}
</style>