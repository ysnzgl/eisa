<script setup>
/** Fiyat tanımları: tarihli abonelik ve cihaz fiyatları, KDV oranları, açma/kapama bedeli ve tarihçe. */
import { reactive, ref, watch } from 'vue';
import { toast } from 'vue-sonner';
import { createFiyat, deleteFiyat, getAktifFiyat, listFiyatlar } from '../../../services/abonelik';
import { deviceTermLabel, deviceTerms } from '../../../services/contractForm';
import { bugunIst, liste, tl } from '../../../composables/abonelikBicim';
import Pencere from '../../katman/Pencere.vue';
import Alan from '../../temel/Alan.vue';
import Dugme from '../../temel/Dugme.vue';
import Metin from '../../temel/Metin.vue';
import Tablo from '../../veri/Tablo.vue';

const props = defineProps({ acik: Boolean });
const emit = defineEmits(['kapat', 'degisti']);
const VARSAYILAN_ORAN = 25;
const KDV = [0, 1, 10, 20].map((o) => ({ deger: String(o), ad: `%${o}` }));
const fiyatlar = ref([]), yukleniyor = ref(false), kaydediliyor = ref(false), silinecek = ref(null), siliniyor = ref(false), acikSatir = ref(null);
const form = reactive({ cihaz_fiyatlari: {}, abonelik_kdv_orani: 0, cihaz_kdv_orani: 0, abonelik_bedeli: '3900.00', cihaz_kira_bedeli: '0.00', acma_kapama_orani: VARSAYILAN_ORAN.toFixed(2), acma_kapama_bedeli: '0.00', gecerlilik_baslangic: bugunIst(), aciklama: '' });

const bedel = (ab, oran) => ((Number(ab) || 0) * (Number(oran) || 0) / 100).toFixed(2);
function oran(ab, ak) { const a = Number(ab) || 0, k = Number(ak) || 0; return a <= 0 || k <= 0 ? VARSAYILAN_ORAN.toFixed(2) : (k * 100 / a).toFixed(2); }
watch(() => [form.abonelik_bedeli, form.acma_kapama_orani], () => { form.acma_kapama_bedeli = bedel(form.abonelik_bedeli, form.acma_kapama_orani); }, { immediate: true });

async function aktif() { try { return (await getAktifFiyat()).data || null; } catch { return null; } }
async function tarihce() { fiyatlar.value = liste((await listFiyatlar()).data); }
async function ac() {
  yukleniyor.value = true;
  let a = null;
  try { a = await aktif(); await tarihce(); } catch (e) { toast.error(e?.response?.data?.detail || 'Fiyat tanımları yüklenemedi.'); }
  Object.assign(form, {
    cihaz_fiyatlari: JSON.parse(JSON.stringify(a?.cihaz_fiyatlari || {})),
    abonelik_kdv_orani: a?.abonelik_kdv_orani ?? 0, cihaz_kdv_orani: a?.cihaz_kdv_orani ?? 0,
    abonelik_bedeli: a?.abonelik_bedeli || '3900.00', cihaz_kira_bedeli: a?.cihaz_kira_bedeli || '0.00',
    acma_kapama_orani: oran(a?.abonelik_bedeli || '3900.00', a?.acma_kapama_bedeli || '0.00'),
    acma_kapama_bedeli: a?.acma_kapama_bedeli || '0.00', gecerlilik_baslangic: bugunIst(), aciklama: '',
  });
  yukleniyor.value = false;
}
watch(() => props.acik, (a) => { if (a) ac(); }, { immediate: true });

async function kaydet() {
  if (!Object.keys(form.cihaz_fiyatlari || {}).length) { toast.error('Cihaz fiyatları yüklenmedi. Fiyat tanımlarını yeniden açın.'); return; }
  if (!form.gecerlilik_baslangic) { toast.error('Geçerlilik tarihi girin.'); return; }
  if (Number(form.abonelik_bedeli) < 0 || Number(form.cihaz_kira_bedeli) < 0 || Number(form.acma_kapama_orani) < 0) { toast.error('Bedeller 0 veya üzeri olmalı.'); return; }
  kaydediliyor.value = true;
  try {
    await createFiyat({
      cihaz_fiyatlari: form.cihaz_fiyatlari, abonelik_kdv_orani: Number(form.abonelik_kdv_orani), cihaz_kdv_orani: Number(form.cihaz_kdv_orani),
      abonelik_bedeli: String(form.abonelik_bedeli), cihaz_kira_bedeli: String(form.cihaz_kira_bedeli), acma_kapama_bedeli: String(form.acma_kapama_bedeli),
      gecerlilik_baslangic: form.gecerlilik_baslangic, aciklama: form.aciklama,
    });
    toast.success('Fiyat tanımı kaydedildi.');
    await tarihce();
    emit('degisti');
  } catch (e) {
    toast.error(e?.response?.data?.detail || Object.values(e?.response?.data || {})?.[0]?.[0] || 'Kaydedilemedi.');
  } finally { kaydediliyor.value = false; }
}
async function sil() {
  const fp = silinecek.value;
  if (!fp) return;
  siliniyor.value = true;
  try {
    await deleteFiyat(fp.id);
    toast.success('Fiyat tanımı silindi.');
    fiyatlar.value = fiyatlar.value.filter((x) => x.id !== fp.id);
    silinecek.value = null;
    emit('degisti');
  } catch (e) { toast.error(e?.response?.data?.detail || 'Silinemedi.'); } finally { siliniyor.value = false; }
}
const cihazOzeti = (fp) => Object.entries(fp.cihaz_fiyatlari || {}).map(([boyut, satir]) => `${boyut}″${deviceTerms.map((t) => ` · ${deviceTermLabel(t)} ${satir?.[t] ? tl(satir[t]) : '—'}`).join('')}`);
const SUTUNLAR = [
  { anahtar: 'gecerlilik_baslangic', ad: 'Geçerlilik' }, { anahtar: 'abonelik_bedeli', ad: 'Abonelik', yaz: (f) => tl(f.abonelik_bedeli) },
  { anahtar: 'abonelik_kdv_orani', ad: 'Abonelik KDV', yaz: (f) => `%${f.abonelik_kdv_orani ?? 0}` }, { anahtar: 'cihaz_kira_bedeli', ad: 'Cihaz Kira', yaz: (f) => tl(f.cihaz_kira_bedeli) },
  { anahtar: 'cihaz_kdv_orani', ad: 'Cihaz KDV', yaz: (f) => `%${f.cihaz_kdv_orani ?? 0}` }, { anahtar: 'acma_kapama_bedeli', ad: 'Aç/Kapa', yaz: (f) => tl(f.acma_kapama_bedeli) },
  { anahtar: 'aciklama', ad: 'Açıklama', yaz: (f) => f.aciklama || '—' },
];
</script>

<template>
  <Pencere :acik="acik" baslik="Fiyat Tanımları" genis :kilitli="kaydediliyor" @kapat="emit('kapat')">
    <div class="govde">
      <Metin ton="soluk">Aylık abonelik ve cihaz kira bedeli — geçerlilik tarihli, tarihçeli.</Metin>
      <section class="kutu" aria-label="Cihaz satış fiyatları">
        <Metin kalin>Cihaz satış fiyatları (KDV hariç toplam TL)</Metin>
        <div v-for="(row, size) in form.cihaz_fiyatlari" :key="size" class="izgara">
          <Alan v-for="term in deviceTerms" :key="term" v-model="row[term]" tur="sayi" en-az="0.01" yer="Tanımsız" :etiket="`${size}″ · ${deviceTermLabel(term)}${[1, 2, 4].includes(term) ? ' *' : ''}`" :pasif="kaydediliyor" />
        </div>
        <Metin ton="soluk" kucuk>Her taksit seçeneği için cihazın toplam satış fiyatını girin. Peşin, 2 ve 4 taksit fiyatları zorunludur. Boş bırakılan seçeneklerle satış yapılamaz.</Metin>
      </section>
      <div class="izgara">
        <Alan v-model="form.abonelik_bedeli" tur="sayi" en-az="0" etiket="Aylık Abonelik Bedeli (TL)" :pasif="kaydediliyor" />
        <Alan v-model="form.cihaz_kira_bedeli" tur="sayi" en-az="0" etiket="Aylık Cihaz Kira Bedeli (TL)" :pasif="kaydediliyor" />
        <Alan :model-value="String(form.abonelik_kdv_orani)" tur="secim" etiket="Abonelik KDV Oranı" :secenekler="KDV" :pasif="kaydediliyor" @update:model-value="form.abonelik_kdv_orani = Number($event)" />
        <Alan :model-value="String(form.cihaz_kdv_orani)" tur="secim" etiket="Cihaz KDV Oranı" :secenekler="KDV" :pasif="kaydediliyor" @update:model-value="form.cihaz_kdv_orani = Number($event)" />
        <Alan v-model="form.acma_kapama_orani" tur="sayi" en-az="0" etiket="Açma/Kapama Oranı (Aboneliğe göre %)" :pasif="kaydediliyor" />
        <Alan :model-value="tl(form.acma_kapama_bedeli)" etiket="Açma/Kapama Bedeli (Hesaplanan TL)" pasif />
        <Alan v-model="form.gecerlilik_baslangic" tur="tarih" etiket="Geçerlilik Başlangıcı" :pasif="kaydediliyor" />
        <Alan v-model="form.aciklama" etiket="Açıklama" :pasif="kaydediliyor" />
      </div>
      <Metin ton="soluk" kucuk>Erken fesih cezası fiyat tanımından alınmaz; sözleşmedeki 2–12 aylık kural uygulanır.</Metin>
      <div><Dugme tur="ana" :bekliyor="kaydediliyor" :pasif="yukleniyor" @click="kaydet">{{ kaydediliyor ? 'Kaydediliyor…' : 'Yeni Fiyat Tanımı Ekle' }}</Dugme></div>
      <Metin kalin>Tarihçe</Metin>
      <Tablo :sutunlar="SUTUNLAR" :satirlar="fiyatlar" :yukleniyor="yukleniyor" bos="Henüz fiyat tanımı yok." etiket="Fiyat tanımı tarihçesi">
        <template #hucre-abonelik_bedeli="{ satir }">
          {{ tl(satir.abonelik_bedeli) }}
          <template v-if="satir.cihaz_fiyatlari">
            <Dugme tur="bag" :aria-expanded="acikSatir === satir.id" @click="acikSatir = acikSatir === satir.id ? null : satir.id">Cihaz fiyatları</Dugme>
            <template v-if="acikSatir === satir.id"><Metin v-for="s in cihazOzeti(satir)" :key="s" kucuk>{{ s }}</Metin></template>
          </template>
        </template>
        <template #eylem="{ satir }"><Dugme dikkat aria-label="Sil" @click="silinecek = satir">Sil</Dugme></template>
      </Tablo>
    </div>
    <template #eylemler><Dugme :pasif="kaydediliyor" @click="emit('kapat')">Kapat</Dugme></template>
  </Pencere>
  <Pencere :acik="!!silinecek" baslik="Fiyat Tanımını Sil" :kilitli="siliniyor" @kapat="silinecek = null">
    <Metin>{{ silinecek?.gecerlilik_baslangic }} tarihli fiyat tanımı kalıcı olarak silinecek.</Metin>
    <template #eylemler><Dugme :pasif="siliniyor" @click="silinecek = null">Vazgeç</Dugme><Dugme tur="ana" dikkat :bekliyor="siliniyor" @click="sil">Evet, Sil</Dugme></template>
  </Pencere>
</template>

<style scoped>
.govde { display: grid; gap: var(--b4); }
.kutu { display: grid; gap: var(--b3); padding: var(--b4); border: 1px solid var(--renk-cizgi); border-radius: var(--kose-m); }
.izgara { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: var(--b3) var(--b4); align-items: end; }
</style>
