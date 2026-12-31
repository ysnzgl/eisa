<script setup>
/** Bütün form alanları. tur: metin | arama | sifre | tarih | ay | sayi | eposta | uzun | secim */
import { computed, ref, useId } from 'vue';

const props = defineProps({
  modelValue: { type: [String, Number, null], default: '' },
  etiket: { type: String, required: true },
  tur: { type: String, default: 'metin' },
  gizliEtiket: Boolean,
  yer: { type: String, default: '' },
  /** secim: [{ deger, ad }] */
  secenekler: { type: Array, default: () => [] },
  /** Yazarken önerilen metinler */
  oneriler: { type: Array, default: () => [] },
  hata: { type: String, default: '' },
  otomatik: { type: String, default: 'off' },
  enAz: { type: String, default: undefined },
  enCok: { type: String, default: undefined },
  satir: { type: Number, default: 3 },
  pasif: Boolean,
  odaklan: Boolean,
});
const emit = defineEmits(['update:modelValue']);
const kimlik = useId(), acik = ref(false);
const tip = computed(() => ({ arama: 'search', sifre: acik.value ? 'text' : 'password', tarih: 'date', ay: 'month', sayi: 'number', eposta: 'email' })[props.tur] ?? 'text');
const yaz = (e) => emit('update:modelValue', e.target.value);
const vOdak = { mounted: (el, b) => { if (b.value) el.focus(); } };
</script>

<template>
  <div class="alan" :class="tur">
    <label :for="kimlik" :class="{ gizli: gizliEtiket }">{{ etiket }}</label>
    <select v-if="tur === 'secim'" :id="kimlik" :value="modelValue ?? ''" :disabled="pasif" @change="yaz">
      <option v-if="yer" value="">{{ yer }}</option>
      <option v-for="s in secenekler" :key="s.deger" :value="s.deger">{{ s.ad }}</option>
    </select>
    <textarea v-else-if="tur === 'uzun'" :id="kimlik" :value="modelValue" :rows="satir" :placeholder="yer" :disabled="pasif" @input="yaz"></textarea>
    <span v-else class="kutu">
      <input :id="kimlik" v-odak="odaklan" :type="tip" :value="modelValue" :placeholder="yer" :autocomplete="otomatik" :min="enAz" :max="enCok" :disabled="pasif"
        :list="oneriler.length ? `${kimlik}-l` : undefined" :aria-invalid="hata ? true : undefined" :aria-describedby="hata ? `${kimlik}-h` : undefined" @input="yaz" />
      <button v-if="tur === 'sifre'" type="button" class="goster" @click="acik = !acik">{{ acik ? 'Gizle' : 'Göster' }}</button>
      <datalist v-if="oneriler.length" :id="`${kimlik}-l`"><option v-for="o in oneriler" :key="o" :value="o"></option></datalist>
    </span>
    <p v-if="hata" :id="`${kimlik}-h`" class="hata">{{ hata }}</p>
  </div>
</template>

<style scoped>
.alan { display: grid; gap: var(--b1); min-width: 0; }
label { color: var(--ikincil); font-size: var(--yazi-s); }
.kutu { position: relative; display: block; }
input, select, textarea { width: 100%; min-height: 42px; padding: 9px 11px; border: 1.5px solid var(--alan-cizgi); border-radius: var(--kose-s); background: var(--alan-zemin); }
textarea { resize: vertical; }
input::placeholder, textarea::placeholder { color: var(--alan-yer); opacity: 1; }
option { color: var(--renk-yazi); background: var(--renk-yuzey); }
.sifre input { padding-right: 78px; }
.goster { position: absolute; right: 6px; top: 6px; bottom: 6px; padding: 0 var(--b2); border-radius: var(--kose-s); font-size: var(--yazi-s); font-weight: 620; color: var(--ikincil); }
.hata { color: var(--renk-vurgu); font-size: var(--yazi-s); }
</style>
