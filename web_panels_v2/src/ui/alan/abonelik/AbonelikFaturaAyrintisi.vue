<script setup>
/** Yönetici fatura ayrıntısı: kalemler, işlem geçmişi ve orijinal PDF ekleme, değiştirme, indirme. */
import { computed, ref, watch } from 'vue';
import { toast } from 'vue-sonner';
import { getFaturaAdmin, uploadFaturaPdf } from '../../../services/abonelik';
import { tarihSaat, tl } from '../../../composables/abonelikBicim';
import Cekmece from '../../katman/Cekmece.vue';
import DosyaSec from '../../temel/DosyaSec.vue';
import Dugme from '../../temel/Dugme.vue';
import Durum from '../../temel/Durum.vue';
import Metin from '../../temel/Metin.vue';
import BilgiListesi from '../../veri/BilgiListesi.vue';
import Tablo from '../../veri/Tablo.vue';
import AbonelikFaturaPdfIndir from './AbonelikFaturaPdfIndir.vue';

const props = defineProps({ fatura: { type: Object, default: null } });
const emit = defineEmits(['kapat', 'guncellendi']);
const hedef = ref(null), yukleniyor = ref(false), dosya = ref(null), dosyaHata = ref(''), kaydediliyor = ref(false);
let istek = 0;

watch(() => props.fatura, async (f) => {
  const sira = ++istek;
  dosya.value = null; dosyaHata.value = ''; hedef.value = null;
  if (!f) return;
  yukleniyor.value = true;
  try {
    const { data } = await getFaturaAdmin(f.id);
    if (sira === istek) hedef.value = data;
  } catch (e) {
    if (sira !== istek) return;
    hedef.value = f;
    toast.error(e?.response?.data?.detail || 'Fatura detayı yüklenemedi.');
  } finally { if (sira === istek) yukleniyor.value = false; }
}, { immediate: true });

function kapat() { if (kaydediliyor.value) return; istek++; emit('kapat'); }
function sec(file) {
  dosyaHata.value = ''; dosya.value = null;
  if (!file) return;
  if (!/\.pdf$/i.test(file.name) || !file.size || file.size > 10 * 1024 * 1024) { dosyaHata.value = 'En fazla 10 MB boyutunda, boş olmayan bir PDF seçin.'; toast.error(dosyaHata.value); return; }
  dosya.value = file;
}
async function kaydet() {
  const f = hedef.value;
  if (!f?.surum || !dosya.value || kaydediliyor.value) return;
  kaydediliyor.value = true;
  try {
    const { data } = await uploadFaturaPdf(f, dosya.value);
    hedef.value = data; dosya.value = null;
    emit('guncellendi', data);
    toast.success('Fatura PDF’si kaydedildi. Eczane artık indirebilir.');
  } catch (e) {
    const body = e.response?.data;
    toast.error(body?.detail || body?.belge?.[0] || 'Fatura PDF’si yüklenemedi.');
  } finally { kaydediliyor.value = false; }
}

const bilgiler = computed(() => {
  const f = hedef.value;
  if (!f) return [];
  return [
    { ad: 'No', deger: `#${f.id}` }, { ad: 'Dönem', deger: f.donem }, { ad: 'Eczane', deger: f.eczane_ad }, { ad: 'Tip', deger: f.tip_display },
    { ad: 'Kesim', deger: f.kesim_tarihi || '—' }, { ad: 'Son ödeme', deger: f.vade_tarihi || '—' },
    { ad: 'Durum', deger: f.silinme_tarihi ? 'Silindi' : f.durum_display },
    ...(f.manuel ? [{ ad: 'Manuel fatura', deger: f.aciklama || 'Evet' }] : []),
    ...(f.iptal_nedeni ? [{ ad: 'İptal nedeni', deger: f.iptal_nedeni }] : []),
  ];
});
const pdfAlani = computed(() => hedef.value?.surum && !hedef.value.silinme_tarihi && (hedef.value.durum !== 'IPTAL' || hedef.value.orijinal_pdf));
const kalemler = computed(() => {
  const f = hedef.value;
  if (!f) return [];
  if (Array.isArray(f.kalemler) && f.kalemler.length) return f.kalemler;
  return [{ id: 'tek-kalem', tip_display: f.tip_display, aciklama: f.aciklama || 'Fatura kalemi', tutar: f.tutar }];
});
const SUTUNLAR = [{ anahtar: 'tip_display', ad: 'Kalem' }, { anahtar: 'aciklama', ad: 'Açıklama' }, { anahtar: 'tutar', ad: 'Tutar', sag: true, yaz: (k) => tl(k.tutar) }];
const islemler = computed(() => (hedef.value?.islemler ?? []).map((i) => ({ ...i, ozet: `${tl(i.onceki?.tutar)} → ${tl(i.sonraki?.tutar)} · ${i.onceki?.durum} → ${i.sonraki?.durum}` })));
const ISLEM_SUTUNLARI = [{ anahtar: 'islem_display', ad: 'İşlem' }, { anahtar: 'olusturulma_tarihi', ad: 'Tarih', yaz: (i) => tarihSaat(i.olusturulma_tarihi) }, { anahtar: 'yapan', ad: 'Yapan' }, { anahtar: 'neden', ad: 'Neden' }, { anahtar: 'ozet', ad: 'Değişim' }];
</script>

<template>
  <Cekmece :acik="!!fatura" baslik="Fatura detayı" :alt="hedef ? `Portal kaydı · #${hedef.id}` : ''" :kilitli="kaydediliyor" @kapat="kapat">
    <div class="govde">
      <Durum v-if="yukleniyor" tur="yukleniyor" metin="Yükleniyor…" />
      <template v-else-if="hedef">
        <BilgiListesi :ogeler="bilgiler" />
        <section v-if="pdfAlani" class="pdf" aria-label="Orijinal fatura PDF’si">
          <Metin kalin>Orijinal fatura PDF’si</Metin>
          <Metin v-if="hedef.orijinal_pdf" ton="soluk" kucuk>{{ tarihSaat(hedef.orijinal_pdf.olusturulma_tarihi) }} tarihinde yüklendi · {{ Math.ceil(hedef.orijinal_pdf.boyut / 1024) }} KB</Metin>
          <Metin v-else ton="soluk" kucuk>Muhasebe programından aldığınız PDF’yi seçin (en fazla 10 MB).</Metin>
          <div class="satir">
            <AbonelikFaturaPdfIndir v-if="hedef.orijinal_pdf" :fatura-id="hedef.id" admin />
          </div>
          <DosyaSec v-if="hedef.durum !== 'IPTAL'" :model-value="dosya" :etiket="hedef.orijinal_pdf ? 'Yeni PDF seç' : 'PDF seç'" kabul=".pdf,application/pdf" :pasif="kaydediliyor" :hata="dosyaHata" @update:model-value="sec" />
          <template v-if="dosya">
            <Metin kucuk>Kaydettiğinizde {{ hedef.eczane_ad }} bu belgeyi indirebilir.<template v-if="hedef.orijinal_pdf"> Önceki PDF arşivlenecek.</template></Metin>
            <div class="satir">
              <Dugme :pasif="kaydediliyor" @click="dosya = null">Vazgeç</Dugme>
              <Dugme tur="ana" :bekliyor="kaydediliyor" @click="kaydet">{{ kaydediliyor ? 'Yükleniyor…' : hedef.orijinal_pdf ? 'PDF’yi değiştir' : 'PDF’yi kaydet' }}</Dugme>
            </div>
          </template>
        </section>
        <Tablo :sutunlar="SUTUNLAR" :satirlar="kalemler" etiket="Fatura kalemleri" />
        <Metin kalin>Toplam: {{ tl(hedef.tutar) }}</Metin>
        <section v-if="islemler.length" class="pdf" aria-label="Fatura işlem geçmişi">
          <Metin kalin>İşlem Geçmişi</Metin>
          <Tablo :sutunlar="ISLEM_SUTUNLARI" :satirlar="islemler" etiket="Fatura işlem geçmişi" />
        </section>
      </template>
    </div>
    <template #eylemler><Dugme :pasif="kaydediliyor" @click="kapat">Kapat</Dugme></template>
  </Cekmece>
</template>

<style scoped>
.govde { display: grid; gap: var(--b4); padding-top: var(--b4); }
.pdf { display: grid; gap: var(--b2); padding: var(--b4); border: 1px solid var(--renk-cizgi); border-radius: var(--kose-m); }
.satir { display: flex; flex-wrap: wrap; gap: var(--b2); }
</style>
