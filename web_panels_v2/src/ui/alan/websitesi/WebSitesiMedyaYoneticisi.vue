<script setup>
/**
 * Web sitesi medya kütüphanesi: ızgara, arama, sayfalama, sürükle-bırak çoklu yükleme, alt metin, bağlantı kopyalama, silme.
 * `secimModu` iken ayrıntıda "Bu görseli kullan" çıkar, çift tıklama doğrudan seçer: emit('sec', medya).
 */
import { ref } from 'vue';
import { boyutYaz, useWebSitesiMedya } from '../../../composables/useWebSitesiMedya';
import { IZINLI_MEDYA_TIPLERI, tarihFormat } from '../../../composables/webSitesiForm';
import { medyaUrl } from '../../../services/website';
import Alan from '../../temel/Alan.vue';
import Dugme from '../../temel/Dugme.vue';
import Durum from '../../temel/Durum.vue';
import BilgiListesi from '../../veri/BilgiListesi.vue';
import Medya from '../../veri/Medya.vue';
import Sayfalama from '../../veri/Sayfalama.vue';

const props = defineProps({ secimModu: Boolean, seciliId: { type: [Number, String], default: null }, boyut: { type: Number, default: 24 }, baslangicArama: { type: String, default: '' } });
const emit = defineEmits(['sec']);
const m = useWebSitesiMedya(props);
const { q, sayfa, toplam, sonuclar, yukleniyor, yuklemeler, detay, altMetin, altKaydediliyor, altDegisti } = m;
const dosyaGirdi = ref(null), uzerinde = ref(false);
const kabul = IZINLI_MEDYA_TIPLERI.join(',');
function birak(e) { uzerinde.value = false; m.dosyalariYukle(e.dataTransfer?.files); }
function ustunde(e) { if (Array.from(e.dataTransfer?.types || []).includes('Files')) uzerinde.value = true; }
function secildi(e) { m.dosyalariYukle(e.target.files); e.target.value = ''; }
const bilgi = (d) => [
  { ad: 'Dosya', deger: d.dosya_adi }, { ad: 'Boyut', deger: boyutYaz(d.boyut) },
  { ad: 'Ölçü', deger: d.genislik && d.yukseklik ? `${d.genislik}×${d.yukseklik}` : '' },
  { ad: 'Tür', deger: d.mime }, { ad: 'Yüklenme', deger: tarihFormat(d.olusturulma_tarihi) },
];
defineExpose({ yukle: m.yukle });
</script>

<template>
  <div class="ws-medya" @dragover.prevent="ustunde" @dragleave.self="uzerinde = false" @drop.prevent="birak">
    <div class="ust">
      <Alan v-model="q" tur="arama" etiket="Görsel ara" gizli-etiket yer="Dosya adı veya alt metin ara…" />
      <Dugme tur="ana" @click="dosyaGirdi.click()">Görsel Yükle</Dugme>
      <input ref="dosyaGirdi" type="file" multiple :accept="kabul" hidden data-test="medya-dosya" @change="secildi" />
    </div>
    <button type="button" class="birak" :class="{ uzerinde }" @click="dosyaGirdi.click()">
      <b>Görselleri buraya sürükleyip bırakın veya tıklayıp seçin</b>
      <small>JPEG, PNG, WEBP, GIF, AVIF · en fazla 10 MB · SVG kabul edilmez</small>
    </button>
    <ul v-if="yuklemeler.length" class="yuklemeler" aria-label="Yüklemeler">
      <li v-for="(y, i) in yuklemeler" :key="i" :class="{ hata: y.hata }">
        <span class="ad">{{ y.ad }}</span>
        <span v-if="y.hata" class="mesaj">{{ y.hata }}</span>
        <span v-else class="cubuk" role="progressbar" :aria-valuenow="y.ilerleme" aria-valuemin="0" aria-valuemax="100" :aria-label="`${y.ad} yükleniyor`"><i :style="{ transform: `scaleX(${y.ilerleme / 100})` }"></i></span>
        <Dugme v-if="y.hata" tur="bag" @click="yuklemeler.splice(i, 1)">Kapat</Dugme>
      </li>
    </ul>
    <div class="govde" :class="{ detayli: detay }">
      <div>
        <Durum v-if="yukleniyor && !sonuclar.length" tur="yukleniyor" metin="Yükleniyor" />
        <Durum v-else-if="!sonuclar.length" :metin="q ? 'Aramaya uygun görsel bulunamadı.' : 'Henüz görsel yüklenmemiş.'" />
        <div v-else class="izgara" :aria-busy="yukleniyor || undefined">
          <button v-for="g in sonuclar" :key="g.id" type="button" class="kart"
            :class="{ etkin: detay?.id === g.id, secili: seciliId && String(seciliId) === String(g.id) }" :aria-pressed="detay?.id === g.id"
            :title="g.dosya_adi || g.alt" @click="m.detaySec(g)" @dblclick="secimModu && emit('sec', g)">
            <img :src="medyaUrl(g.yol)" :alt="g.alt || ''" loading="lazy" />
            <span class="kart-ad">{{ g.dosya_adi || g.alt || `#${g.id}` }}</span>
            <span v-if="!g.alt" class="altyok" title="Alt metin eksik">Alt metin yok</span>
          </button>
        </div>
        <Sayfalama v-model:sayfa="sayfa" :toplam="toplam" :boyut="boyut" birim="görsel" :pasif="yukleniyor" />
      </div>
      <aside v-if="detay" class="detay" aria-label="Görsel ayrıntısı">
        <Medya :kaynak="medyaUrl(detay.yol)" :ad="detay.alt || detay.dosya_adi || 'Görsel'" tur="gorsel" oran="4/3" />
        <BilgiListesi :ogeler="bilgi(detay)" />
        <Alan v-model="altMetin" tur="uzun" :satir="2" etiket="Alt metin (erişilebilirlik / SEO)" yer="Görseli kısaca tarif edin"
          :hata="altMetin.length > 250 ? 'En fazla 250 karakter olabilir.' : ''" />
        <div class="eylem">
          <Dugme :pasif="altKaydediliyor || !altDegisti || altMetin.length > 250" :bekliyor="altKaydediliyor" @click="m.altKaydet">Alt metni kaydet</Dugme>
          <Dugme @click="m.urlKopyala(detay)">URL kopyala</Dugme>
          <Dugme dikkat @click="m.sil(detay)">Sil</Dugme>
        </div>
        <Dugme v-if="secimModu" tur="ana" genis @click="emit('sec', detay)">Bu görseli kullan</Dugme>
      </aside>
    </div>
  </div>
</template>

<style scoped>
.ws-medya { display: grid; gap: var(--b4); }
.ust { display: flex; flex-wrap: wrap; gap: var(--b3); align-items: end; }
.ust > :first-child { flex: 1 1 240px; }
.birak { display: grid; gap: var(--b1); justify-items: center; padding: var(--b5) var(--b4); border: 1.5px dashed var(--alan-cizgi); border-radius: var(--kose-m); background: var(--renk-zemin); text-align: center; transition: transform 160ms var(--cikis), background-color 160ms ease; }
.birak small { color: var(--renk-yazi-2); font-size: var(--yazi-s); }
.birak.uzerinde { border-color: var(--renk-vurgu); background: var(--renk-dolgu); transform: scale(1.01); }
.yuklemeler { display: grid; gap: var(--b2); }
.yuklemeler li { display: flex; flex-wrap: wrap; align-items: center; gap: var(--b3); }
.yuklemeler .ad { min-width: 0; overflow-wrap: anywhere; font-weight: 600; }
.yuklemeler .mesaj { color: var(--renk-vurgu); font-size: var(--yazi-s); }
.cubuk { flex: 1 1 120px; height: 6px; overflow: hidden; border-radius: var(--kose-tam); background: var(--renk-dolgu); }
.cubuk i { display: block; height: 100%; background: var(--renk-vurgu); transform-origin: left; transition: transform 200ms ease; }
.govde { display: grid; gap: var(--b5); }
.govde.detayli { grid-template-columns: minmax(0, 1fr) minmax(260px, 320px); }
.izgara { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: var(--b3); }
.izgara[aria-busy] { opacity: 0.6; }
.kart { position: relative; display: grid; gap: var(--b1); padding: var(--b1); border: 2px solid transparent; border-radius: var(--kose-m); background: var(--renk-dolgu); text-align: left; }
.kart img { width: 100%; aspect-ratio: 4/3; object-fit: cover; border-radius: var(--kose-s); background: var(--renk-yuzey); }
.kart-ad { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: var(--yazi-xs); }
.kart.etkin { border-color: var(--renk-vurgu); }
.kart.secili { background: var(--renk-dikkat-zemin); }
.altyok { position: absolute; top: var(--b2); left: var(--b2); padding: 2px 6px; border-radius: var(--kose-s); background: var(--renk-dikkat); font-size: var(--yazi-xs); font-weight: 650; }
.detay { display: grid; align-content: start; gap: var(--b3); }
.eylem { display: flex; flex-wrap: wrap; gap: var(--b2); }
@media (max-width: 900px) { .govde.detayli { grid-template-columns: minmax(0, 1fr); } }
@media (prefers-reduced-motion: reduce) { .birak, .cubuk i { transition: none; } .birak.uzerinde { transform: none; } }
</style>
