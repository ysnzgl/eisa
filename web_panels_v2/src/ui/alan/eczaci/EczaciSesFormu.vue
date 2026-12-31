<script setup>
/**
 * Kiosk sesi ekleme ve düzenleme çekmecesi (eczacı ve yönetici ortak).
 * ses: düzenlenen kayıt, null ise yeni ses. kaydet(alanlar) Promise döner; başarılıysa çekmece kapanır.
 */
import { useId, watch } from 'vue';
import { useSesFormu } from '../../../composables/eczaciSesleri';
import { EN_FAZLA_ARALIK, GUNLER, MODLAR, enFazlaAdet, saatYaz } from '../../../lib/sesPlani';
import Cekmece from '../../katman/Cekmece.vue';
import Alan from '../../temel/Alan.vue';
import DosyaSec from '../../temel/DosyaSec.vue';
import Dugme from '../../temel/Dugme.vue';
import SecimKutulari from '../../temel/SecimKutulari.vue';

const props = defineProps({ acik: Boolean, ses: { type: Object, default: null }, baslik: { type: String, required: true }, kaydet: { type: Function, required: true } });
const emit = defineEmits(['kapat']);
const { form, hata, kaydediliyor, saatliMi, onizleme, doldur, aralikEkle, aralikDegistir, gonder } = useSesFormu();
watch(() => props.acik, (a) => { if (a) doldur(props.ses); }, { immediate: true });

const kimlik = useId();
const BASLANGICLAR = Array.from({ length: 24 }, (_, s) => ({ deger: s, ad: saatYaz(s) }));
const bitisler = (b) => Array.from({ length: 24 - b }, (_, i) => ({ deger: b + 1 + i, ad: saatYaz(b + 1 + i) }));
const adetler = (a) => Array.from({ length: enFazlaAdet(a) }, (_, i) => ({ deger: i + 1, ad: `${i + 1} kez` }));
const GUN_OGELERI = GUNLER.map((g) => ({ id: g.no, ad: g.ad }));
async function kaydetVeKapat() { if (await gonder(props.kaydet)) emit('kapat'); }
</script>

<template>
  <Cekmece :acik="acik" :baslik="baslik" :kilitli="kaydediliyor" @kapat="$emit('kapat')">
    <div class="form">
      <DosyaSec v-if="!ses" v-model="form.dosya" etiket="Ses dosyası" kabul=".mp3,.wav,.ogg,audio/mpeg,audio/wav,audio/ogg" aciklama="MP3, WAV veya OGG; en fazla 20 MB." :pasif="kaydediliyor" />
      <Alan v-model="form.ad" etiket="Ad" :pasif="kaydediliyor" />
      <fieldset>
        <legend>Ne zaman çalsın?</legend>
        <label v-for="m in MODLAR" :key="m.kod" class="mod" :class="{ secili: form.mod === m.kod }">
          <input v-model="form.mod" type="radio" :name="`${kimlik}-mod`" :value="m.kod" :disabled="kaydediliyor" />
          <span><b>{{ m.ad }}</b><small>{{ m.aciklama }}</small></span>
        </label>
      </fieldset>
      <template v-if="saatliMi">
        <fieldset>
          <legend>Günler</legend>
          <SecimKutulari v-model="form.gunler" etiket="Çalacağı günler" :ogeler="GUN_OGELERI" />
        </fieldset>
        <fieldset>
          <legend>Hangi saatler arasında, kaç kez?</legend>
          <div v-for="(a, i) in form.araliklar" :key="i" class="aralik">
            <Alan :model-value="a.baslangic" tur="secim" :etiket="`${i + 1}. aralık başlangıcı`" :secenekler="BASLANGICLAR" @update:model-value="aralikDegistir(a, 'baslangic', $event)" />
            <Alan :model-value="a.bitis" tur="secim" :etiket="`${i + 1}. aralık bitişi`" :secenekler="bitisler(a.baslangic)" @update:model-value="aralikDegistir(a, 'bitis', $event)" />
            <Alan :model-value="a.adet" tur="secim" :etiket="`${i + 1}. aralıkta kaç kez`" :secenekler="adetler(a)" @update:model-value="aralikDegistir(a, 'adet', $event)" />
            <Dugme tur="bag" :pasif="form.araliklar.length === 1" :aria-label="`${i + 1}. aralığı kaldır`" @click="form.araliklar.splice(i, 1)">Kaldır</Dugme>
          </div>
          <div><Dugme :pasif="form.araliklar.length >= EN_FAZLA_ARALIK" @click="aralikEkle">Aralık Ekle</Dugme></div>
          <p v-if="onizleme" class="onizleme">{{ onizleme }}</p>
        </fieldset>
      </template>
    </div>
    <template #eylemler>
      <Dugme tur="ana" :bekliyor="kaydediliyor" @click="kaydetVeKapat">{{ kaydediliyor ? 'Kaydediliyor…' : 'Kaydet' }}</Dugme>
      <Dugme :pasif="kaydediliyor" @click="$emit('kapat')">Vazgeç</Dugme>
      <p v-if="hata" role="alert" class="hata">{{ hata }}</p>
    </template>
  </Cekmece>
</template>

<style scoped>
.form { display: grid; gap: var(--b5); padding: 20px 0; }
fieldset { display: grid; gap: var(--b2); min-width: 0; margin: 0; padding: 0; border: 0; }
legend { margin-bottom: var(--b2); font-weight: 640; }
.mod { display: flex; align-items: flex-start; gap: var(--b3); padding: 12px 14px; border: 1px solid var(--renk-cizgi); border-radius: var(--kose-s); cursor: pointer; transition: background-color 160ms ease; }
.mod.secili { border-color: var(--renk-vurgu); background: var(--renk-dolgu); }
.mod input { margin-top: 4px; accent-color: var(--renk-vurgu); }
.mod b, .mod small { display: block; } .mod small { margin-top: 2px; color: var(--renk-yazi-2); font-size: var(--yazi-xs); }
.aralik { display: grid; grid-template-columns: 1fr 1fr 1fr auto; align-items: end; gap: var(--b2) var(--b3); padding-bottom: var(--b3); border-bottom: 1px solid var(--renk-cizgi); }
.onizleme { color: var(--renk-yazi-2); font-variant-numeric: tabular-nums; }
.hata { color: var(--renk-vurgu); font-weight: 620; }
@media (max-width: 560px) { .aralik { grid-template-columns: 1fr 1fr; } }
@media (prefers-reduced-motion: reduce) { .mod { transition: none; } }
</style>
