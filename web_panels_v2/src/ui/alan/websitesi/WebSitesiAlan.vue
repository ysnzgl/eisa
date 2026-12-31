<script setup>
/**
 * Blok şemasındaki tek bir alanı (CONTRACT §5 "Alan") form öğesi olarak çizer; `liste` türünde kendini iç içe kullanır.
 * hata: string[] ya da iç içe hata nesnesi (webSitesiForm). veriYolu: üst veri yolu (ör. "kartlar.1");
 * kökteki data-alan-yolu "Sitede ara" sonucundan gelinen alanı bulmak için kullanılır.
 * Liste işlemleri (ekle, sil, sırala) yeni dizi verir; öğe alanları öğe nesnesinde yerinde güncellenir.
 */
import { computed, inject, reactive, ref, toRaw, watch } from 'vue';
import draggable from 'vuedraggable';
import { altHata, blokOzeti, hataMesajlari, hataVarMi, klonla, varsayilanVeri } from '../../../composables/webSitesiForm';
import Isaret from '../../temel/Isaret.vue';
import WebSitesiButonAlani from './WebSitesiButonAlani.vue';
import WebSitesiIkonSecici from './WebSitesiIkonSecici.vue';
import WebSitesiMedyaSecici from './WebSitesiMedyaSecici.vue';
import WebSitesiZenginMetin from './WebSitesiZenginMetin.vue';

const props = defineProps({
  alan: { type: Object, required: true },
  modelValue: { type: null, default: undefined },
  hata: { type: [Array, Object, String], default: null },
  yol: { type: String, default: 'alan' },
  veriYolu: { type: String, default: '' },
});
const emit = defineEmits(['update:modelValue']);
const id = computed(() => `${props.yol}-${props.alan.ad}`.replace(/[^a-zA-Z0-9_-]/g, '-'));
const tamYol = computed(() => (props.veriYolu ? `${props.veriYolu}.${props.alan.ad}` : props.alan.ad));
const hedefYol = inject('wsHedefYol', ref(''));
const mesajlar = computed(() => hataMesajlari(props.hata));
const hataVar = computed(() => hataVarMi(props.hata));
const tur = computed(() => props.alan.tur);
const guncelle = (v) => emit('update:modelValue', v);
const uzunluk = computed(() => String(props.modelValue ?? '').length);
const sayiGuncelle = (e) => guncelle(e.target.value === '' ? null : Number(e.target.value));

const secenekler = computed(() => props.alan.secenekler || []);
const segmentli = computed(() => secenekler.value.length > 0 && secenekler.value.length <= 4);
const seciliIndeks = computed(() => secenekler.value.findIndex((s) => String(s.deger) === String(props.modelValue)));
function secimGuncelle(e) { const s = secenekler.value[e.target.selectedIndex - (props.alan.zorunlu ? 0 : 1)]; guncelle(s ? s.deger : ''); }

const anahtarlar = new WeakMap();
let sayac = 0;
function ogeAnahtari(oge) {
  const ham = toRaw(oge);
  if (!ham || typeof ham !== 'object') return `p-${sayac++}`;
  if (!anahtarlar.has(ham)) anahtarlar.set(ham, `o-${++sayac}`);
  return anahtarlar.get(ham);
}
const dizi = computed(() => (Array.isArray(props.modelValue) ? props.modelValue : []));
watch(() => [tur.value, props.modelValue], () => { if (tur.value === 'liste' && !Array.isArray(props.modelValue)) guncelle([]); }, { immediate: true });
const maxAdet = computed(() => props.alan.max_adet || null);
const eklenebilir = computed(() => !maxAdet.value || dizi.value.length < maxAdet.value);
const silinebilir = computed(() => dizi.value.length > (props.alan.min_adet || 0));
const acikOgeler = reactive(new Set());
// Az öğe varsa hepsi açık başlar; çoksa kapalı (hatalı olanlar her zaman açık).
watch(() => tur.value === 'liste' && dizi.value.length, () => {
  if (tur.value === 'liste' && !acikOgeler.size && dizi.value.length <= 2) dizi.value.forEach((o) => acikOgeler.add(ogeAnahtari(o)));
}, { immediate: true });
watch(() => [hedefYol.value, dizi.value.length], ([hedef]) => {
  if (tur.value !== 'liste' || !hedef) return;
  dizi.value.forEach((oge, i) => { const oy = `${tamYol.value}.${i}`; if (hedef === oy || hedef.startsWith(`${oy}.`)) acikOgeler.add(ogeAnahtari(oge)); });
}, { immediate: true });
const ogeHatali = (i) => hataVarMi(altHata(props.hata, i));
const ogeAcik = (oge, i) => acikOgeler.has(ogeAnahtari(oge)) || ogeHatali(i);
function ogeAcKapat(oge) { const k = ogeAnahtari(oge); if (acikOgeler.has(k)) acikOgeler.delete(k); else acikOgeler.add(k); }
function ogeEkle() {
  if (!eklenebilir.value) return;
  const yeni = varsayilanVeri(props.alan.alanlar || []);
  acikOgeler.add(ogeAnahtari(yeni));
  guncelle([...dizi.value, yeni]);
}
function ogeKopyala(i) {
  if (!eklenebilir.value) return;
  const kopya = klonla(dizi.value[i]), yeni = [...dizi.value];
  acikOgeler.add(ogeAnahtari(kopya)); yeni.splice(i + 1, 0, kopya); guncelle(yeni);
}
function ogeSil(i) { if (!silinebilir.value) return; const yeni = [...dizi.value]; yeni.splice(i, 1); guncelle(yeni); }
function ogeTasi(i, yon) {
  const j = i + yon;
  if (j < 0 || j >= dizi.value.length) return;
  const yeni = [...dizi.value]; [yeni[i], yeni[j]] = [yeni[j], yeni[i]]; guncelle(yeni);
}
function ogeAlanGuncelle(oge, ad, v) { oge[ad] = v; guncelle(dizi.value); }
const ogeOzeti = (oge) => blokOzeti(oge, { alanlar: props.alan.alanlar }, 50);
</script>

<template>
  <div class="ws-alan" :class="{ 'ws-alan--hatali': hataVar }" :data-alan="alan.ad" :data-alan-yolu="tamYol">
    <div v-if="tur !== 'bool'" class="ust">
      <label :for="id">{{ alan.etiket || alan.ad }}<span v-if="alan.zorunlu" class="zorunlu" aria-hidden="true">*</span></label>
      <span v-if="(tur === 'metin' || tur === 'uzun_metin') && alan.max_uzunluk" class="sayac" :class="{ asim: uzunluk > alan.max_uzunluk }">{{ uzunluk }}/{{ alan.max_uzunluk }}</span>
      <span v-if="tur === 'liste'" class="sayac">{{ dizi.length }}<template v-if="maxAdet"> / {{ maxAdet }}</template> öğe</span>
    </div>

    <input v-if="tur === 'metin'" :id="id" class="girdi" :class="{ hatali: hataVar }" type="text" :value="modelValue ?? ''" :maxlength="alan.max_uzunluk || undefined" :required="alan.zorunlu" @input="guncelle($event.target.value)" />
    <textarea v-else-if="tur === 'uzun_metin'" :id="id" class="girdi" :class="{ hatali: hataVar }" rows="4" :value="modelValue ?? ''" :maxlength="alan.max_uzunluk || undefined" :required="alan.zorunlu" @input="guncelle($event.target.value)"></textarea>
    <WebSitesiZenginMetin v-else-if="tur === 'zengin_metin'" :model-value="modelValue ?? ''" gorsel-ekle :etiket="alan.etiket || alan.ad" :hatali="hataVar" @update:model-value="guncelle" />
    <input v-else-if="tur === 'sayi'" :id="id" class="girdi sayi" :class="{ hatali: hataVar }" type="number" step="any" :min="alan.min ?? undefined" :max="alan.max ?? undefined" :value="modelValue ?? ''" @input="sayiGuncelle" />
    <Isaret v-else-if="tur === 'bool'" :model-value="!!modelValue" :etiket="alan.etiket || alan.ad" @update:model-value="guncelle" />
    <template v-else-if="tur === 'secim'">
      <div v-if="segmentli" :id="id" class="segment" role="radiogroup" :aria-label="alan.etiket">
        <button v-for="s in secenekler" :key="String(s.deger)" type="button" role="radio" :aria-checked="String(s.deger) === String(modelValue)" @click="guncelle(s.deger)">{{ s.etiket }}</button>
      </div>
      <select v-else :id="id" class="girdi" :class="{ hatali: hataVar }" @change="secimGuncelle">
        <option v-if="!alan.zorunlu" value="" :selected="seciliIndeks < 0">— Seçilmedi —</option>
        <option v-for="(s, i) in secenekler" :key="String(s.deger)" :selected="i === seciliIndeks">{{ s.etiket }}</option>
      </select>
    </template>
    <WebSitesiIkonSecici v-else-if="tur === 'ikon'" :kimlik="id" :model-value="modelValue || ''" :zorunlu="alan.zorunlu" :hatali="hataVar" @update:model-value="guncelle" />
    <WebSitesiMedyaSecici v-else-if="tur === 'medya'" :model-value="modelValue || null" :hatali="hataVar" @update:model-value="guncelle" />
    <WebSitesiButonAlani v-else-if="tur === 'buton'" :model-value="modelValue" :hata="hata" :kimlik="id" :zorunlu="alan.zorunlu" @update:model-value="guncelle" />
    <div v-else-if="tur === 'liste'" class="liste">
      <draggable :model-value="dizi" :item-key="ogeAnahtari" handle=".tutamac" :animation="150" ghost-class="hayalet" class="ogeler" @update:model-value="guncelle">
        <template #item="{ element: oge, index: i }">
          <div class="oge" :class="{ hatali: ogeHatali(i) }">
            <div class="oge-ust">
              <span class="tutamac" title="Sürükleyerek sırala" aria-hidden="true">⋮⋮</span>
              <button type="button" class="oge-baslik" :aria-expanded="ogeAcik(oge, i)" @click="ogeAcKapat(oge)">
                <svg :class="{ acik: ogeAcik(oge, i) }" viewBox="0 0 6 10" aria-hidden="true"><path d="m1 1 4 4-4 4" /></svg>
                <strong>#{{ i + 1 }}</strong><span>{{ ogeOzeti(oge) || 'Boş öğe' }}</span><b v-if="ogeHatali(i)" class="unlem" title="Bu öğede hata var">!</b>
              </button>
              <div class="oge-eylem">
                <button type="button" title="Yukarı taşı" aria-label="Yukarı taşı" :disabled="i === 0" @click="ogeTasi(i, -1)">↑</button>
                <button type="button" title="Aşağı taşı" aria-label="Aşağı taşı" :disabled="i === dizi.length - 1" @click="ogeTasi(i, 1)">↓</button>
                <button type="button" title="Kopyala" aria-label="Kopyala" :disabled="!eklenebilir" @click="ogeKopyala(i)">Kopyala</button>
                <button type="button" class="sil" title="Sil" aria-label="Sil" :disabled="!silinebilir" @click="ogeSil(i)">Sil</button>
              </div>
            </div>
            <div v-show="ogeAcik(oge, i)" class="oge-govde">
              <WebSitesiAlan v-for="alt in alan.alanlar || []" :key="alt.ad" :alan="alt" :model-value="oge[alt.ad]" :hata="altHata(altHata(hata, i), alt.ad)"
                :yol="`${id}-${i}`" :veri-yolu="`${tamYol}.${i}`" @update:model-value="(v) => ogeAlanGuncelle(oge, alt.ad, v)" />
            </div>
          </div>
        </template>
      </draggable>
      <p v-if="!dizi.length" class="yardim">Henüz öğe yok.</p>
      <button type="button" class="ekle" :disabled="!eklenebilir" @click="ogeEkle">+ Öğe ekle<span v-if="!eklenebilir"> (en fazla {{ maxAdet }})</span></button>
      <p v-for="m in mesajlar" :key="m" class="hata">{{ m }}</p>
    </div>
    <p v-else class="hata">Desteklenmeyen alan türü: {{ tur }}</p>

    <p v-if="alan.yardim" class="yardim">{{ alan.yardim }}</p>
    <p v-else-if="tur === 'uzun_metin'" class="yardim">Satır sonları korunur; boş satır yeni paragraf başlatır.</p>
    <template v-if="tur !== 'liste' && tur !== 'buton'"><p v-for="m in mesajlar" :key="m" class="hata">{{ m }}</p></template>
  </div>
</template>

<style scoped>
.ws-alan { display: grid; gap: var(--b1); min-width: 0; border-radius: var(--kose-s); }
.ws-alan--arama-vurgu { outline: 3px solid var(--renk-dikkat); outline-offset: 4px; }
.ust { display: flex; justify-content: space-between; align-items: baseline; gap: var(--b2); }
label { color: var(--ikincil); font-size: var(--yazi-s); }
.zorunlu { margin-left: 2px; color: var(--renk-vurgu); }
.sayac { color: var(--renk-yazi-2); font-size: var(--yazi-xs); font-variant-numeric: tabular-nums; }
.sayac.asim { color: var(--renk-vurgu); font-weight: 650; }
.girdi { width: 100%; min-height: 42px; padding: 9px 11px; border: 1.5px solid var(--alan-cizgi); border-radius: var(--kose-s); background: var(--alan-zemin); }
textarea.girdi { resize: vertical; }
.girdi.sayi { max-width: 200px; }
.girdi.hatali { border-color: var(--renk-vurgu); }
.segment { display: inline-flex; flex-wrap: wrap; gap: 2px; justify-self: start; padding: 3px; border-radius: var(--kose-m); background: var(--dugme-zemin); }
.segment button { min-height: 36px; padding: 6px var(--b3); border-radius: var(--kose-s); font-weight: 620; }
.segment button[aria-checked='true'] { background: var(--renk-yuzey); color: var(--renk-vurgu); }
.liste { display: grid; gap: var(--b2); }
.ogeler { display: grid; gap: var(--b2); }
.oge { border: 1px solid var(--renk-cizgi); border-radius: var(--kose-m); background: var(--renk-yuzey); }
.oge.hatali { border-color: var(--renk-vurgu); }
.oge-ust { display: flex; align-items: center; gap: var(--b1); padding: var(--b1) var(--b2); }
.tutamac { padding: var(--b1); color: var(--renk-yazi-2); cursor: grab; user-select: none; }
.oge-baslik { display: flex; flex: 1; align-items: center; gap: var(--b2); min-width: 0; padding: var(--b1); text-align: left; }
.oge-baslik span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--renk-yazi-2); }
.oge-baslik svg { flex: none; width: 6px; height: 10px; fill: none; stroke: currentColor; stroke-width: 1.6; transition: transform 160ms var(--cikis); }
.oge-baslik svg.acik { transform: rotate(90deg); }
.unlem { color: var(--renk-vurgu); }
.oge-eylem { display: flex; gap: 2px; }
.oge-eylem button { min-height: 32px; padding: 2px var(--b2); border-radius: var(--kose-s); font-size: var(--yazi-xs); font-weight: 620; }
.oge-eylem button:disabled { opacity: 0.4; cursor: not-allowed; }
.oge-eylem .sil { color: var(--renk-vurgu); }
.oge-govde { display: grid; gap: var(--b3); padding: var(--b2) var(--b3) var(--b3); border-top: 1px solid var(--renk-cizgi); }
.hayalet { opacity: 0.4; }
.ekle { justify-self: start; min-height: 38px; padding: 6px var(--b3); border-radius: var(--kose-s); background: var(--dugme-zemin); font-weight: 620; }
.ekle:disabled { opacity: 0.45; cursor: not-allowed; }
.yardim { color: var(--renk-yazi-2); font-size: var(--yazi-s); }
.hata { color: var(--renk-vurgu); font-size: var(--yazi-s); }
@media (hover: hover) { .oge-eylem button:hover:not(:disabled), .segment button:hover { background: var(--renk-dolgu); } }
@media (prefers-reduced-motion: reduce) { .oge-baslik svg { transition: none; } }
</style>
