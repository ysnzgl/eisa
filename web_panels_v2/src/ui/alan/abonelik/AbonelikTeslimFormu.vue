<script setup>
/** Ek-2 cihaz teslim ve kurulum tutanağı: form, sürüm geçmişi, Word/PDF çıktısı ve imzalı tarama yükleme. */
import { computed, nextTick, onMounted, ref } from 'vue';
import { toast } from 'vue-sonner';
import { http, humanError } from '../../../services/api';
import { downloadGeneratedContract, getIslakImzaUrl, uploadIslakImza } from '../../../services/abonelik';
import { dosyaIndir } from '../../../composables/abonelikBicim';
import Cekmece from '../../katman/Cekmece.vue';
import Pencere from '../../katman/Pencere.vue';
import Alan from '../../temel/Alan.vue';
import DosyaSec from '../../temel/DosyaSec.vue';
import Dugme from '../../temel/Dugme.vue';
import Durum from '../../temel/Durum.vue';
import Isaret from '../../temel/Isaret.vue';
import Metin from '../../temel/Metin.vue';

const props = defineProps({ contract: { type: Object, required: true } });
const emit = defineEmits(['saved', 'close']);
const url = `/api/abonelik/sozlesmeler/${props.contract.id}/teslim-formu/`;
const info = ref(null), busy = ref(false), error = ref(''), dirty = ref(false), scan = ref(null), signatureMethod = ref('ISLAK');
const kontrolAcik = ref(false), gecmisAcik = ref(false), soru = ref(null);
const form = computed(() => info.value?.form);
const kilitli = computed(() => busy.value || !info.value?.editable || !!scan.value);
const HASAR = [{ deger: 'belirsiz', ad: 'Belirtilmedi' }, { deger: 'yok', ad: 'Yok' }, { deger: 'var', ad: 'Var' }];
const YONTEM = [{ deger: 'ISLAK', ad: 'Islak imza' }, { deger: 'DIJITAL', ad: 'SMS onayı' }];
const tarihSaat = (v) => new Date(v).toLocaleString('tr-TR');

function yaz(alan, deger) { form.value[alan] = deger; dirty.value = true; }
function telefon(deger) {
  form.value.telefon = deger; dirty.value = true;
  // Rakam dışı karakter girilince kutudaki değer de temizlensin.
  nextTick(() => { form.value.telefon = String(deger).replace(/[^0-9]/g, '').slice(0, 10); });
}
function kontrol(madde, secili) {
  const l = form.value.kontroller || [];
  form.value.kontroller = secili ? [...new Set([...l, madde])] : l.filter((x) => x !== madde);
  dirty.value = true;
}
function sor(metin, evet, dugme) { soru.value = { metin, evet, dugme }; }
function close() {
  if (busy.value) return;
  if (dirty.value || scan.value) sor('Kaydedilmemiş teslim bilgileri kapatılsın mı?', () => emit('close'), 'Kapat');
  else emit('close');
}
async function run(operation) {
  if (busy.value) return;
  busy.value = true; error.value = '';
  try { await operation(); } catch (e) { error.value = humanError(e); } finally { busy.value = false; }
}
onMounted(() => run(async () => { info.value = (await http.get(url)).data; signatureMethod.value = info.value.imza_tipi || 'ISLAK'; }));

function eksik() {
  const f = form.value;
  if (!f.eden || !f.gorev || !f.alan || !f.tarih) return 'Teslim eden, görevi, teslim alan ve teslim tarihi zorunludur.';
  if (!/^[0-9]{10}$/.test(f.telefon || '')) return 'Telefonu başında sıfır olmadan 10 rakam olarak girin.';
  if (f.hasar === 'var' && !String(f.aciklama || '').trim()) return 'Kusur, hasar veya eksik varsa açıklama yazın.';
  return '';
}
function save() {
  const sorun = eksik();
  if (sorun) { error.value = sorun; return; }
  const f = form.value;
  const veri = { ...f, eden: f.eden.trim(), gorev: f.gorev.trim(), alan: f.alan.trim(), aciklama: String(f.aciklama || '').trim() };
  run(async () => {
    info.value = (await http.post(url, { ...veri, imza_tipi: signatureMethod.value, version: info.value.version })).data;
    dirty.value = false;
    emit('saved');
    toast.success('Teslim tutanağı kaydedildi. PDF çıktısı hazır.');
  });
}
function upload() {
  if (!scan.value || dirty.value) return;
  sor('İmzalı tutanak yüklendikten sonra form kilitlenecek. Devam edilsin mi?', () => run(async () => {
    await uploadIslakImza(props.contract.id, scan.value, 'EK2', info.value.version, signatureMethod.value);
    scan.value = null;
    info.value.signed = true; info.value.editable = false;
    emit('saved');
    toast.success('İmzalı teslim tutanağı kaydedildi.');
  }), 'Yükle ve kilitle');
}
function download() {
  run(async () => {
    const { data } = await downloadGeneratedContract(props.contract.id, 'EK2', 'admin', 'docx');
    dosyaIndir(data, `teslim-${props.contract.id}-v${info.value.version}.docx`);
  });
}
function evet() { const f = soru.value?.evet; soru.value = null; f?.(); }
</script>

<template>
  <Cekmece acik baslik="Cihaz teslim ve kurulum tutanağı" :alt="`${contract.eczane_ad} · SZ-${contract.id} · Ek-2${info?.version ? ` · v${info.version}` : ''}`" kilitli>
    <div class="govde">
      <Durum v-if="!info && busy" tur="yukleniyor" metin="Teslim bilgileri yükleniyor…" />
      <template v-if="info">
        <div class="ozet">
          <Metin kalin>{{ info.devices || 'Cihaz ve seri numarası tanımlanmamış' }}</Metin>
          <Metin kucuk>Aktivasyon {{ contract.baslangic_tarihi }} · Teslim kaydı sözleşme onayını ve fatura tarihlerini değiştirmez.</Metin>
        </div>
        <Metin v-if="info.sms_onay" ton="olumlu">SMS ile onaylandı · {{ tarihSaat(info.sms_onay) }}</Metin>
        <div v-else-if="info.signed"><Dugme :href="getIslakImzaUrl(contract.id, 'EK2')" yeni-sekme>İmzalı tutanağı aç</Dugme></div>
        <template v-if="info.editable || info.version">
          <Metin kalin>Teslim eden</Metin>
          <div class="izgara">
            <Alan :model-value="form.eden" etiket="Ad soyad" :pasif="kilitli" @update:model-value="yaz('eden', $event)" />
            <Alan :model-value="form.gorev" etiket="Görevi" :pasif="kilitli" @update:model-value="yaz('gorev', $event)" />
            <Alan :model-value="form.telefon" etiket="Telefon" yer="5XXXXXXXXX" otomatik="tel" :pasif="kilitli" @update:model-value="telefon" />
            <Alan :model-value="form.alan" etiket="Teslim alan" :pasif="kilitli" @update:model-value="yaz('alan', $event)" />
            <Alan :model-value="form.tarih" tur="tarih" etiket="Teslim tarihi" :pasif="kilitli" @update:model-value="yaz('tarih', $event)" />
            <Alan :model-value="form.hasar" tur="secim" etiket="Kusur, hasar veya eksik" :secenekler="HASAR" :pasif="kilitli" @update:model-value="yaz('hasar', $event)" />
          </div>
          <div v-if="info.checks?.length" class="kontroller">
            <Dugme tur="bag" :aria-expanded="kontrolAcik" @click="kontrolAcik = !kontrolAcik">Aksesuar ve kurulum kontrolleri · {{ form.kontroller.length }} / {{ info.checks.length }}</Dugme>
            <template v-if="kontrolAcik"><Isaret v-for="item in info.checks" :key="item" :model-value="form.kontroller.includes(item)" :etiket="item" :pasif="kilitli" @update:model-value="kontrol(item, $event)" /></template>
          </div>
          <Alan :model-value="form.aciklama" tur="uzun" :satir="2" :etiket="form.hasar === 'var' ? 'Açıklama *' : 'Açıklama'" :pasif="kilitli" @update:model-value="yaz('aciklama', $event)" />
        </template>
        <Metin v-if="info.missing?.length" ton="dikkat" kucuk>Belgede eksik bilgiler · {{ info.missing.join(', ') }}</Metin>
        <div v-if="info.version" class="kontroller">
          <Dugme tur="bag" :aria-expanded="gecmisAcik" @click="gecmisAcik = !gecmisAcik">Sürüm geçmişi</Dugme>
          <template v-if="gecmisAcik"><Dugme v-for="row in info.history" :key="row.no" tur="bag" :href="`${url}?surum=${row.no}`" yeni-sekme>PDF · v{{ row.no }} · {{ row.olusturan }} · {{ tarihSaat(row.olusturuldu) }}</Dugme></template>
        </div>
        <div v-if="info.editable" class="kontroller">
          <Alan :model-value="signatureMethod" tur="secim" etiket="İmza yöntemi" :secenekler="YONTEM" :pasif="busy || !!scan" @update:model-value="signatureMethod = $event; dirty = true" />
          <Metin v-if="signatureMethod === 'DIJITAL'" ton="soluk" kucuk>Kaydettikten sonra eczacı panelinde Ek-2 sekmesinden SMS onayı verilebilir.</Metin>
          <template v-else>
            <DosyaSec v-model="scan" etiket="İmzalı tutanak yükle" kabul=".pdf,.jpg,.jpeg,.png,.tiff" :pasif="busy || dirty" />
            <div v-if="scan"><Dugme :pasif="busy || dirty" @click="upload">Yükle ve kilitle</Dugme></div>
          </template>
          <Metin v-if="dirty" ton="dikkat" kucuk>İmzalı dosya yüklemeden önce değişiklikleri kaydedin.</Metin>
        </div>
      </template>
      <Metin v-if="error" ton="hata">{{ error }}</Metin>
    </div>
    <template #eylemler>
      <Dugme @click="close">Kapat</Dugme>
      <template v-if="info?.version && !dirty">
        <Dugme :pasif="busy" @click="download">Word</Dugme>
        <Dugme :href="`${url}?surum=${info.version}`" yeni-sekme>PDF / Yazdır</Dugme>
      </template>
      <Dugme v-if="info?.editable" tur="ana" :pasif="busy || (!!info.version && !dirty) || !!scan" @click="save">{{ info.version ? 'Yeni sürümü kaydet' : 'Tutanağı oluştur' }}</Dugme>
    </template>
  </Cekmece>
  <Pencere :acik="!!soru" baslik="Onay" @kapat="soru = null">
    <Metin>{{ soru?.metin }}</Metin>
    <template #eylemler><Dugme @click="soru = null">Vazgeç</Dugme><Dugme tur="ana" @click="evet">{{ soru?.dugme }}</Dugme></template>
  </Pencere>
</template>

<style scoped>
.govde { display: grid; gap: var(--b4); padding-top: var(--b4); }
.ozet { display: grid; gap: var(--b1); padding: var(--b3) var(--b4); border-radius: var(--kose-m); background: var(--renk-olumlu-zemin); }
.izgara { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: var(--b3) var(--b4); }
.kontroller { display: grid; gap: var(--b2); padding-top: var(--b3); border-top: 1px solid var(--renk-cizgi); justify-items: start; }
</style>
