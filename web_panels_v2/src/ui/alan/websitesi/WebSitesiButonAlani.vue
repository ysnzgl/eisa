<script setup>
/** CONTRACT §2 Buton: { etiket, href, stil }. Opsiyonel buton tamamen boşaltılırsa null verir (backend boş nesneyi reddeder). */
import { computed } from 'vue';
import { altHata, BUTON_STILLERI, hataMesajlari } from '../../../composables/webSitesiForm';

const props = defineProps({ modelValue: { type: Object, default: null }, hata: { type: [Object, Array], default: null }, kimlik: { type: String, default: 'btn' }, zorunlu: Boolean });
const emit = defineEmits(['update:modelValue']);
const deger = computed(() => ({ etiket: '', href: '', stil: 'birincil', ...(props.modelValue || {}) }));
function guncelle(anahtar, v) {
  const yeni = { ...deger.value, [anahtar]: v };
  emit('update:modelValue', !props.zorunlu && !yeni.etiket.trim() && !yeni.href.trim() ? null : yeni);
}
const hEtiket = computed(() => hataMesajlari(altHata(props.hata, 'etiket')));
const hHref = computed(() => hataMesajlari(altHata(props.hata, 'href')));
const hStil = computed(() => hataMesajlari(altHata(props.hata, 'stil')));
</script>

<template>
  <div class="ws-buton">
    <div class="satir">
      <label class="etiket-alani"><span>Etiket</span>
        <input :id="`${kimlik}-etiket`" :class="{ hatali: hEtiket.length }" :value="deger.etiket" maxlength="60" placeholder="ör. Pilot Süreci İncele" @input="guncelle('etiket', $event.target.value)" />
      </label>
      <label><span>Stil</span>
        <select :id="`${kimlik}-stil`" :value="deger.stil" @change="guncelle('stil', $event.target.value)">
          <option v-for="s in BUTON_STILLERI" :key="s.deger" :value="s.deger">{{ s.etiket }}</option>
        </select>
      </label>
    </div>
    <label><span>Bağlantı</span>
      <input :id="`${kimlik}-href`" :class="{ hatali: hHref.length }" :value="deger.href" placeholder="/#pilot, /iletisim, https://…, mailto:…, tel:…" @input="guncelle('href', $event.target.value)" />
    </label>
    <p v-for="m in [...hEtiket, ...hHref, ...hStil]" :key="m" class="hata">{{ m }}</p>
  </div>
</template>

<style scoped>
.ws-buton { display: grid; gap: var(--b2); padding: var(--b3); border-radius: var(--kose-m); background: var(--renk-zemin); }
.satir { display: grid; grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr); gap: var(--b2); }
label { display: grid; gap: 2px; }
label span { color: var(--renk-yazi-2); font-size: var(--yazi-xs); }
input, select { width: 100%; min-height: 40px; padding: 8px 11px; border: 1.5px solid var(--alan-cizgi); border-radius: var(--kose-s); background: var(--alan-zemin); }
.hatali { border-color: var(--renk-vurgu); }
.hata { color: var(--renk-vurgu); font-size: var(--yazi-s); }
@media (max-width: 600px) { .satir { grid-template-columns: minmax(0, 1fr); } }
</style>
