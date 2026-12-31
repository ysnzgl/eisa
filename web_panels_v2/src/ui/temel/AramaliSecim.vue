<script setup>
/**
 * Aranabilir seçim: eczane, kiosk, il gibi uzun listeler. secenekler: [{ deger, ad, alt? }].
 * `coklu` ise modelValue dizidir ve seçilenler altta silinebilir olarak görünür.
 */
import { computed, nextTick, ref, useId } from 'vue';

const props = defineProps({
  modelValue: { type: [String, Number, Array, null], default: null },
  secenekler: { type: Array, required: true },
  etiket: { type: String, required: true },
  yer: { type: String, default: 'Arayın' },
  coklu: Boolean, pasif: Boolean, yukleniyor: Boolean, gizliEtiket: Boolean,
  temizlenir: { type: Boolean, default: true },
  hata: { type: String, default: '' },
  enCok: { type: Number, default: 80 },
});
const emit = defineEmits(['update:modelValue', 'ara']);
const kimlik = useId(), acik = ref(false), metin = ref(''), etkin = ref(0), girdi = ref(null);
const kucuk = (s) => String(s ?? '').toLocaleLowerCase('tr-TR');
const secili = computed(() => (props.coklu ? (props.modelValue ?? []) : props.modelValue === null || props.modelValue === '' || props.modelValue === undefined ? [] : [props.modelValue]).map(String));
const secilenler = computed(() => secili.value.map((d) => props.secenekler.find((s) => String(s.deger) === d) ?? { deger: d, ad: d }));
const tekAd = computed(() => (!props.coklu && secilenler.value[0] ? secilenler.value[0].ad : ''));
const liste = computed(() => {
  const q = kucuk(metin.value).trim();
  return props.secenekler.filter((s) => !q || kucuk(s.ad).includes(q) || kucuk(s.alt).includes(q)).slice(0, props.enCok);
});
function ac() { if (props.pasif) return; acik.value = true; etkin.value = 0; }
function kapat() { acik.value = false; metin.value = ''; }
function sec(s) {
  const d = s.deger;
  if (props.coklu) { const v = props.modelValue ?? []; emit('update:modelValue', v.map(String).includes(String(d)) ? v.filter((x) => String(x) !== String(d)) : [...v, d]); metin.value = ''; nextTick(() => girdi.value?.focus()); }
  else { emit('update:modelValue', d); kapat(); }
}
function cikar(d) { emit('update:modelValue', (props.modelValue ?? []).filter((x) => String(x) !== String(d))); }
function tus(e) {
  if (e.key === 'ArrowDown') { e.preventDefault(); if (!acik.value) ac(); else etkin.value = Math.min(etkin.value + 1, liste.value.length - 1); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); etkin.value = Math.max(etkin.value - 1, 0); }
  else if (e.key === 'Enter' && acik.value && liste.value[etkin.value]) { e.preventDefault(); sec(liste.value[etkin.value]); }
  else if (e.key === 'Escape' && acik.value) { e.stopPropagation(); e.preventDefault(); kapat(); }
}
function yaz(e) { metin.value = e.target.value; etkin.value = 0; acik.value = true; emit('ara', metin.value); }
function odakKaybi(e) { if (!e.currentTarget.contains(e.relatedTarget)) kapat(); }
</script>

<template>
  <div class="aramali" @focusout="odakKaybi">
    <label :for="kimlik" :class="{ gizli: gizliEtiket }">{{ etiket }}</label>
    <div class="kutu">
      <input :id="kimlik" ref="girdi" role="combobox" autocomplete="off" :aria-expanded="acik" :aria-controls="`${kimlik}-l`"
        :aria-activedescendant="acik && liste[etkin] ? `${kimlik}-${etkin}` : undefined" :aria-invalid="hata ? true : undefined"
        :value="acik ? metin : tekAd" :placeholder="tekAd || yer" :disabled="pasif" @focus="ac" @click="ac" @input="yaz" @keydown="tus" />
      <button v-if="temizlenir && !coklu && secili.length && !pasif" type="button" class="temizle" :aria-label="`${etiket} seçimini temizle`" @click="emit('update:modelValue', null)">Temizle</button>
      <ul v-if="acik" :id="`${kimlik}-l`" class="liste" role="listbox" :aria-multiselectable="coklu || undefined" :aria-label="etiket">
        <li v-if="yukleniyor" class="bilgi">Yükleniyor</li>
        <li v-else-if="!liste.length" class="bilgi">Sonuç yok</li>
        <li v-for="(s, i) in liste" :id="`${kimlik}-${i}`" :key="s.deger" role="option" :aria-selected="secili.includes(String(s.deger))" :class="{ etkin: i === etkin }"
          tabindex="-1" @mousedown.prevent @click="sec(s)" @mousemove="etkin = i">
          <span>{{ s.ad }}</span><small v-if="s.alt">{{ s.alt }}</small>
        </li>
      </ul>
    </div>
    <ul v-if="coklu && secilenler.length" class="secilen" :aria-label="`Seçilen ${etiket}`">
      <li v-for="s in secilenler" :key="s.deger"><span>{{ s.ad }}</span><button v-if="!pasif" type="button" :aria-label="`${s.ad} seçimini kaldır`" @click="cikar(s.deger)">×</button></li>
    </ul>
    <p v-if="hata" class="hata" role="alert">{{ hata }}</p>
  </div>
</template>

<style scoped>
.aramali { display: grid; gap: var(--b1); min-width: 0; }
label { color: var(--ikincil); font-size: var(--yazi-s); }
.kutu { position: relative; }
input { width: 100%; min-height: 42px; padding: 9px 86px 9px 11px; border: 1.5px solid var(--alan-cizgi); border-radius: var(--kose-s); background: var(--alan-zemin); }
input::placeholder { color: var(--alan-yer); opacity: 1; }
.temizle { position: absolute; right: 6px; top: 6px; bottom: 6px; padding: 0 var(--b2); border-radius: var(--kose-s); font-size: var(--yazi-s); font-weight: 620; color: var(--ikincil); }
.liste { position: absolute; z-index: 20; left: 0; right: 0; top: calc(100% + 4px); max-height: 300px; overflow: auto; padding: var(--b1); border-radius: var(--kose-m); background: var(--renk-yuzey); color: var(--renk-yazi); box-shadow: var(--golge-acilir); }
.liste li { display: grid; gap: 2px; padding: 9px 11px; border-radius: var(--kose-s); cursor: pointer; }
.liste li.etkin { background: var(--renk-dolgu); }
.liste li[aria-selected='true'] { font-weight: 660; color: var(--renk-vurgu); }
.liste small { color: var(--renk-yazi-2); font-size: var(--yazi-xs); }
.liste .bilgi { color: var(--renk-yazi-2); cursor: default; }
.secilen { display: flex; flex-wrap: wrap; gap: var(--b1); margin-top: var(--b1); }
.secilen li { display: inline-flex; align-items: center; gap: var(--b1); padding: 4px 4px 4px 10px; border-radius: var(--kose-s); background: var(--renk-dolgu); font-size: var(--yazi-s); font-weight: 600; }
.secilen button { display: grid; place-items: center; width: 26px; height: 26px; border-radius: var(--kose-s); font-size: var(--yazi-l); }
.hata { color: var(--renk-vurgu); font-size: var(--yazi-s); }
</style>
