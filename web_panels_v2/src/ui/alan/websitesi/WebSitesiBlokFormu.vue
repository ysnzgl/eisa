<script setup>
/** Sayfa Editörü: seçili bloğun şemadan üretilen formu. `blok` nesnesi yerinde güncellenir (veri, anchor_id). */
import { computed } from 'vue';
import { altHata, hataMesajlari } from '../../../composables/webSitesiForm';
import WebSitesiAlan from './WebSitesiAlan.vue';
import WebSitesiIkon from './WebSitesiIkon.vue';

const props = defineProps({ blok: { type: Object, required: true }, tipTanimi: { type: Object, default: null }, hata: { type: [Object, Array], default: null }, anchorHatasi: { type: String, default: '' } });
const alanlar = computed(() => props.tipTanimi?.alanlar || []);
const anchorMesajlari = computed(() => { const m = hataMesajlari(altHata(props.hata, 'anchor_id')); return props.anchorHatasi ? [props.anchorHatasi, ...m] : m; });
const genel = computed(() => hataMesajlari(props.hata));
// eslint-disable-next-line vue/no-mutating-props
function alanGuncelle(ad, v) { props.blok.veri[ad] = v; }
// Anchor yalnız küçük harf, rakam ve tire içerir.
// eslint-disable-next-line vue/no-mutating-props
function anchorGuncelle(e) { props.blok.anchor_id = e.target.value.toLowerCase().replace(/\s+/g, '-'); }
</script>

<template>
  <div class="ws-blok-formu" data-blok-formu>
    <header>
      <span class="ikon"><WebSitesiIkon :ad="tipTanimi?.ikon" :boyut="22" /></span>
      <div><h3>{{ tipTanimi?.ad || blok.tip }}</h3><p v-if="tipTanimi?.aciklama">{{ tipTanimi.aciklama }}</p></div>
    </header>
    <p v-if="!tipTanimi" class="uyari">"{{ blok.tip }}" blok tipi sunucu şemasında bulunamadı. Bu blok düzenlenemez; silebilir veya olduğu gibi bırakabilirsiniz.</p>
    <p v-for="m in genel" :key="m" class="hata">{{ m }}</p>
    <div class="ws-alan" :class="{ 'ws-alan--hatali': anchorMesajlari.length }" data-alan-yolu="anchor_id">
      <label :for="`anchor-${blok._key}`">Bölüm bağlantısı (anchor)</label>
      <span class="onek"><b aria-hidden="true">#</b><input :id="`anchor-${blok._key}`" :value="blok.anchor_id" maxlength="60" placeholder="ör. nasil-calisir" @input="anchorGuncelle" /></span>
      <p class="yardim">Menüden veya butonlardan bu bloğa doğrudan gitmek için kullanılır. Küçük harf, rakam ve tire.</p>
      <p v-for="m in anchorMesajlari" :key="m" class="hata">{{ m }}</p>
    </div>
    <WebSitesiAlan v-for="alan in alanlar" :key="`${blok._key}-${alan.ad}`" :alan="alan" :model-value="blok.veri[alan.ad]" :hata="altHata(hata, alan.ad)"
      :yol="`b${blok._key}`" @update:model-value="(v) => alanGuncelle(alan.ad, v)" />
  </div>
</template>

<style scoped>
.ws-blok-formu { display: grid; gap: var(--b4); }
header { display: flex; align-items: flex-start; gap: var(--b3); }
.ikon { display: grid; place-items: center; width: 40px; height: 40px; border-radius: var(--kose-m); background: var(--renk-dolgu); color: var(--renk-vurgu); }
h3 { font-size: var(--yazi-l); }
header p, .yardim { color: var(--renk-yazi-2); font-size: var(--yazi-s); }
.uyari { padding: var(--b3) var(--b4); border-radius: var(--kose-s); background: var(--renk-dikkat-zemin); }
.ws-alan { display: grid; gap: var(--b1); border-radius: var(--kose-s); }
.ws-alan--arama-vurgu { outline: 3px solid var(--renk-dikkat); outline-offset: 4px; }
label { color: var(--ikincil); font-size: var(--yazi-s); }
.onek { display: flex; align-items: center; border: 1.5px solid var(--alan-cizgi); border-radius: var(--kose-s); background: var(--alan-zemin); }
.ws-alan--hatali .onek { border-color: var(--renk-vurgu); }
.onek b { padding: 0 var(--b1) 0 11px; color: var(--renk-yazi-2); }
.onek input { flex: 1; min-width: 0; min-height: 39px; padding: 8px 11px 8px 2px; border: 0; background: none; }
.hata { color: var(--renk-vurgu); font-size: var(--yazi-s); }
</style>
