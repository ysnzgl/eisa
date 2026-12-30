<script setup>
/**
 * SesFormu — kiosk sesi ekleme / düzenleme penceresi (eczacı ve yönetici ortak).
 *
 * Props: ses (düzenlenen kayıt; null = yeni ses), baslik, kaydet(alanlar) → Promise
 * Emits: kapat — vazgeçildi ya da kayıt tamamlandı
 */
import { computed, reactive, ref } from 'vue';
import {
  aralikHatasi, calmaSaatleri, EN_FAZLA_ARALIK, enFazlaAdet, GUNLER, MODLAR, saatYaz,
} from '../../lib/sesPlani';

const props = defineProps({
  ses: { type: Object, default: null },
  baslik: { type: String, required: true },
  kaydet: { type: Function, required: true },
});
const emit = defineEmits(['kapat']);

const EN_BUYUK_DOSYA = 20 * 1024 * 1024;
const BASLANGICLAR = Array.from({ length: 24 }, (_, saat) => saat);
const bitisler = (baslangic) => Array.from({ length: 24 - baslangic }, (_, sira) => baslangic + 1 + sira);
const yeniAralik = () => ({ baslangic: 9, bitis: 19, adet: 1 });

const form = reactive({
  ad: props.ses?.ad ?? '',
  dosya: null,
  mod: props.ses?.mod ?? 'SAATLI',
  araliklar: props.ses?.araliklar.length ? props.ses.araliklar.map((aralik) => ({ ...aralik })) : [yeniAralik()],
  gunler: props.ses?.gunler.length ? [...props.ses.gunler] : GUNLER.map((gun) => gun.no),
});
const hata = ref('');
const kaydediliyor = ref(false);
const saatliMi = computed(() => form.mod !== 'DONGU');

const onizleme = computed(() => {
  if (aralikHatasi(form.araliklar)) return '';
  const saatler = calmaSaatleri(form.araliklar);
  const ilkler = saatler.slice(0, 8).join(', ');
  return `Günde ${saatler.length} kez çalar: ${ilkler}${saatler.length > 8 ? ' …' : ''}`;
});

function dosyaSec(event) {
  const dosya = event.target.files?.[0] ?? null;
  hata.value = '';
  form.dosya = null;
  if (dosya && dosya.size > EN_BUYUK_DOSYA) {
    hata.value = "Ses dosyası 20 MB'dan büyük olamaz.";
    event.target.value = '';
    return;
  }
  form.dosya = dosya;
  if (dosya && !form.ad.trim()) form.ad = dosya.name.replace(/\.[^.]+$/, '').slice(0, 100);
}

function gunDegistir(no) {
  form.gunler = form.gunler.includes(no)
    ? form.gunler.filter((gun) => gun !== no)
    : [...form.gunler, no].sort();
}

function aralikEkle() {
  const sonBitis = Math.max(0, ...form.araliklar.map((aralik) => aralik.bitis));
  form.araliklar.push(sonBitis < 24
    ? { baslangic: sonBitis, bitis: sonBitis + 1, adet: 1 }
    : { baslangic: 0, bitis: 1, adet: 1 });
}

/** Bitiş başlangıcın önünde kalmaz; adet aralığın alabileceği sayıya iner (saatte en fazla 2). */
function araligiDuzelt(aralik) {
  aralik.bitis = Math.max(aralik.bitis, aralik.baslangic + 1);
  aralik.adet = Math.min(aralik.adet, enFazlaAdet(aralik));
}

function eksikAlan() {
  if (!props.ses && !form.dosya) return 'Ses dosyası seçin.';
  if (!form.ad.trim()) return 'Sese bir ad verin.';
  if (!saatliMi.value) return '';
  return aralikHatasi(form.araliklar) || (form.gunler.length ? '' : 'En az bir gün seçin.');
}

async function gonder() {
  hata.value = eksikAlan();
  if (hata.value) return;
  kaydediliyor.value = true;
  const alanlar = { ad: form.ad.trim(), mod: form.mod };
  // Karışık seçilince önceki plan silinmez; geri dönülürse yerinde durur.
  if (saatliMi.value) Object.assign(alanlar, { araliklar: form.araliklar, gunler: form.gunler });
  if (!props.ses) alanlar.dosya = form.dosya;
  try {
    await props.kaydet(alanlar);
    emit('kapat');
  } catch { /* hata mesajını istek katmanı gösterir */ } finally {
    kaydediliyor.value = false;
  }
}
</script>

<template>
  <Teleport to="body">
    <div class="eisa-modal-backdrop">
      <form class="eisa-modal ses-pencere" role="dialog" aria-modal="true" aria-labelledby="ses-form-baslik" @submit.prevent="gonder">
        <div class="eisa-modal-header">
          <h3 id="ses-form-baslik" class="eisa-modal-title">{{ baslik }}</h3>
          <button type="button" class="eisa-modal-close" aria-label="Kapat" :disabled="kaydediliyor" @click="emit('kapat')"><i class="fa-solid fa-xmark"></i></button>
        </div>
        <div class="eisa-modal-body ses-form">
          <div v-if="!ses">
            <label class="eisa-field-label" for="ses-dosya">Ses dosyası</label>
            <input id="ses-dosya" type="file" class="eisa-field" accept=".mp3,.wav,.ogg,audio/mpeg,audio/wav,audio/ogg" @change="dosyaSec">
            <small class="eisa-form-note">MP3, WAV veya OGG; en fazla 20 MB.</small>
          </div>
          <div>
            <label class="eisa-field-label" for="ses-ad">Ad</label>
            <input id="ses-ad" v-model="form.ad" type="text" maxlength="100" class="eisa-field">
          </div>
          <fieldset class="ses-alan">
            <legend class="eisa-field-label">Ne zaman çalsın?</legend>
            <label v-for="mod in MODLAR" :key="mod.kod" class="ses-mod" :class="{ secili: form.mod === mod.kod }">
              <input v-model="form.mod" type="radio" name="ses-mod" :value="mod.kod">
              <span><strong>{{ mod.ad }}</strong><small>{{ mod.aciklama }}</small></span>
            </label>
          </fieldset>
          <template v-if="saatliMi">
            <fieldset class="ses-alan">
              <legend class="eisa-field-label">Günler</legend>
              <div class="ses-gunler">
                <button
                  v-for="gun in GUNLER" :key="gun.no" type="button" class="ses-gun"
                  :class="{ secili: form.gunler.includes(gun.no) }" :aria-pressed="form.gunler.includes(gun.no)"
                  @click="gunDegistir(gun.no)"
                >{{ gun.ad }}</button>
              </div>
            </fieldset>
            <fieldset class="ses-alan">
              <legend class="eisa-field-label">Hangi saatler arasında, kaç kez?</legend>
              <div v-for="(aralik, index) in form.araliklar" :key="index" class="ses-aralik">
                <div class="ses-cift">
                  <select v-model.number="aralik.baslangic" class="eisa-field" :aria-label="`${index + 1}. aralık başlangıcı`" @change="araligiDuzelt(aralik)">
                    <option v-for="saat in BASLANGICLAR" :key="saat" :value="saat">{{ saatYaz(saat) }}</option>
                  </select>
                  <span>–</span>
                  <select v-model.number="aralik.bitis" class="eisa-field" :aria-label="`${index + 1}. aralık bitişi`" @change="araligiDuzelt(aralik)">
                    <option v-for="saat in bitisler(aralik.baslangic)" :key="saat" :value="saat">{{ saatYaz(saat) }}</option>
                  </select>
                </div>
                <select v-model.number="aralik.adet" class="eisa-field ses-adet" :aria-label="`${index + 1}. aralıkta kaç kez`">
                  <option v-for="adet in enFazlaAdet(aralik)" :key="adet" :value="adet">{{ adet }} kez</option>
                </select>
                <button
                  type="button" class="eisa-icon-btn danger" title="Aralığı kaldır" :aria-label="`${index + 1}. aralığı kaldır`"
                  :disabled="form.araliklar.length === 1" @click="form.araliklar.splice(index, 1)"
                ><i class="fa-solid fa-xmark"></i></button>
              </div>
              <button type="button" class="eisa-btn eisa-btn-ghost" :disabled="form.araliklar.length >= EN_FAZLA_ARALIK" @click="aralikEkle">
                <i class="fa-solid fa-plus"></i> Aralık Ekle
              </button>
              <p v-if="onizleme" class="ses-onizleme">{{ onizleme }}</p>
            </fieldset>
          </template>
          <p v-if="hata" class="ses-hata" role="alert">{{ hata }}</p>
        </div>
        <div class="eisa-modal-footer">
          <button type="button" class="eisa-btn eisa-btn-ghost" :disabled="kaydediliyor" @click="emit('kapat')">Vazgeç</button>
          <button type="submit" class="eisa-btn eisa-btn-cta" :disabled="kaydediliyor">
            <i v-if="kaydediliyor" class="fa-solid fa-circle-notch fa-spin"></i>
            {{ kaydediliyor ? 'Kaydediliyor…' : 'Kaydet' }}
          </button>
        </div>
      </form>
    </div>
  </Teleport>
</template>

<style scoped>
.ses-pencere { max-width: 620px; }
.ses-form { display: flex; flex-direction: column; gap: 1.1rem; }
.ses-alan { margin: 0; padding: 0; border: 0; min-width: 0; }
.ses-mod { display: flex; align-items: flex-start; gap: .65rem; padding: .65rem .8rem; border: 1px solid var(--border); border-radius: 9px; cursor: pointer; }
.ses-mod + .ses-mod { margin-top: .45rem; }
.ses-mod.secili { border-color: #B1121B; background: #FEF2F2; }
.ses-mod input { margin-top: .2rem; accent-color: #B1121B; }
.ses-mod strong, .ses-mod small { display: block; }
.ses-mod strong { font-size: .88rem; }
.ses-mod small { margin-top: .1rem; color: var(--text-secondary); font-size: .78rem; }
.ses-gunler { display: grid; grid-template-columns: repeat(7, 1fr); gap: .4rem; }
.ses-gun { min-height: 40px; border: 1px solid var(--border); border-radius: 8px; background: #fff; color: #4B5563; font-size: .8rem; font-weight: 650; cursor: pointer; }
.ses-gun.secili { background: #B1121B; border-color: #B1121B; color: #fff; }
.ses-gun:focus-visible { outline: 3px solid rgba(177, 18, 27, .25); outline-offset: 2px; }
.ses-aralik { display: grid; grid-template-columns: 1fr 130px auto; align-items: center; gap: .5rem .9rem; margin-bottom: .6rem; }
.ses-cift { display: flex; align-items: center; gap: .4rem; min-width: 0; }
.ses-cift .eisa-field { flex: 1; min-width: 0; }
.ses-onizleme { margin: .7rem 0 0; color: var(--text-secondary); font-size: .82rem; line-height: 1.5; font-variant-numeric: tabular-nums; }
.ses-hata { margin: 0; color: #B91C1C; font-size: .85rem; }
@media (max-width: 560px) {
  .ses-aralik { grid-template-columns: 1fr auto; padding-bottom: .7rem; border-bottom: 1px solid var(--border); }
  .ses-aralik .ses-cift, .ses-aralik .ses-adet { grid-column: 1; }
  .ses-aralik .eisa-icon-btn { grid-column: 2; grid-row: 1; }
}
</style>
