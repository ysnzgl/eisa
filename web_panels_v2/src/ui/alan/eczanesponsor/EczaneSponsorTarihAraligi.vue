<script setup>
/**
 * Saatli tarih aralığı (datetime-local). `sureli` ise bitiş, başlangıç + süre (gün/ay/yıl) ile otomatik hesaplanır;
 * değilse iki tarih de elle girilir. Kayıt yüklemek değişiklik yayınlamaz.
 */
import { ref, useId, watch } from 'vue';
import { addDateDuration, dateDuration } from '../../../lib/dateTime';

const props = defineProps({
  baslangic: { type: String, default: '' },
  bitis: { type: String, default: '' },
  sureli: Boolean,
  baslangicEtiketi: { type: String, default: 'Başlangıç *' },
  bitisEtiketi: { type: String, default: 'Bitiş *' },
  pasif: Boolean,
});
const emit = defineEmits(['update:baslangic', 'update:bitis']);
const k = useId();
const sure = ref(10), birim = ref('days');
const BIRIMLER = [{ deger: 'days', ad: 'Gün' }, { deger: 'months', ad: 'Ay' }, { deger: 'years', ad: 'Yıl' }];

function hesapla(bas = props.baslangic) {
  const son = addDateDuration(bas, sure.value, birim.value);
  if (son) emit('update:bitis', son);
}
function basDegisti(e) { emit('update:baslangic', e.target.value); if (props.sureli) hesapla(e.target.value); }
function sureDegisti(e) { sure.value = Number(e.target.value); if (sure.value > 0) hesapla(); }
function birimDegisti(e) { birim.value = e.target.value; hesapla(); }

watch(() => [props.baslangic, props.bitis], ([b, s]) => {
  if (!props.sureli || addDateDuration(b, sure.value, birim.value) === s) return;
  const d = dateDuration(b, s);
  sure.value = d?.value ?? 10; birim.value = d?.unit ?? 'days';
}, { immediate: true });
</script>

<template>
  <div class="es-tarih" :class="{ sureli }">
    <div class="es-tarih-alan">
      <label :for="`${k}-b`">{{ baslangicEtiketi }}</label>
      <input :id="`${k}-b`" type="datetime-local" :value="baslangic" :disabled="pasif" @input="basDegisti" />
    </div>
    <div v-if="sureli" class="es-tarih-alan">
      <label :for="`${k}-s`">Süre *</label>
      <span class="es-tarih-sure">
        <input :id="`${k}-s`" type="number" :value="sure" :min="birim === 'days' ? 0.000001 : 1" :step="birim === 'days' ? 'any' : 1" :disabled="pasif" @input="sureDegisti" />
        <select :value="birim" aria-label="Süre birimi" :disabled="pasif" @change="birimDegisti">
          <option v-for="b in BIRIMLER" :key="b.deger" :value="b.deger">{{ b.ad }}</option>
        </select>
      </span>
    </div>
    <div class="es-tarih-alan">
      <label :for="`${k}-e`">{{ sureli ? 'Bitiş (otomatik)' : bitisEtiketi }}</label>
      <input :id="`${k}-e`" type="datetime-local" :value="bitis" :readonly="sureli" :disabled="pasif" @input="emit('update:bitis', $event.target.value)" />
    </div>
  </div>
</template>

<style scoped>
.es-tarih { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--b4); }
.es-tarih.sureli { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.es-tarih-alan { display: grid; gap: var(--b1); min-width: 0; align-content: start; }
label { color: var(--ikincil); font-size: var(--yazi-s); }
input, select { width: 100%; min-height: 42px; padding: 9px 11px; border: 1.5px solid var(--alan-cizgi); border-radius: var(--kose-s); background: var(--alan-zemin); }
input[readonly] { background: var(--renk-dolgu); color: var(--renk-yazi-2); }
option { color: var(--renk-yazi); background: var(--renk-yuzey); }
.es-tarih-sure { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: var(--b2); }
@media (max-width: 900px) { .es-tarih, .es-tarih.sureli { grid-template-columns: minmax(0, 1fr); } }
</style>
