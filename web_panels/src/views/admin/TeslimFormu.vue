<script setup>
import { computed, onMounted, ref } from 'vue';
import { toast } from 'vue-sonner';
import { http, humanError } from '../../services/api';
import { getIslakImzaUrl, uploadIslakImza, downloadGeneratedContract } from '../../services/abonelik';

const signatureMethod = ref('ISLAK');
const props = defineProps({contract: {type:Object, required:true}});
const emit = defineEmits(['saved','close']);
const url = '/api/abonelik/sozlesmeler/' + props.contract.id + '/teslim-formu/';
const info = ref(null);
const form = computed(() => info.value?.form);
const busy = ref(false);
const error = ref('');
const dirty = ref(false);
const scan = ref(null);
const dialog = ref(null);
function updatePhone(event) {
  const input = event.target;
  input.value = input.value.replace(/[^0-9]/g, '').slice(0, 10);
  form.value.telefon = input.value;
}
function close() {
  if (!busy.value && (!(dirty.value || scan.value) || window.confirm('Kaydedilmemiş teslim bilgileri kapatılsın mı?')))
    emit('close');
}
async function run(operation) {
  if (busy.value) return;
  busy.value = true;
  error.value = '';
  try { await operation(); }
  catch (e) { error.value = humanError(e); }
  finally { busy.value = false; }
}
onMounted(() => {
  dialog.value.focus();
  run(async () => { info.value = (await http.get(url)).data; signatureMethod.value = info.value.imza_tipi || 'ISLAK'; });
});
function save() {
  run(async () => {
    info.value = (await http.post(url, {...form.value, imza_tipi: signatureMethod.value, version:info.value.version})).data;
    dirty.value = false;
    emit('saved');
    toast.success('Teslim tutanağı kaydedildi. PDF çıktısı hazır.');
  });
}
function upload() {
  if (!scan.value || dirty.value || !window.confirm('İmzalı tutanak yüklendikten sonra form kilitlenecek. Devam edilsin mi?')) return;
  run(async () => {
    await uploadIslakImza(props.contract.id, scan.value, 'EK2', info.value.version, signatureMethod.value);
    scan.value = null;
    info.value.signed = true;
    info.value.editable = false;
    emit('saved');
    toast.success('İmzalı teslim tutanağı kaydedildi.');
  });
}
function download() {
  run(async () => {
    const {data} = await downloadGeneratedContract(props.contract.id,'EK2','admin','docx');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(data);
    a.download = 'teslim-' + props.contract.id + '-v' + info.value.version + '.docx';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  });
}
</script>

<template>
  <Teleport to="body">
    <div class="eisa-modal-backdrop">
      <section ref="dialog" class="eisa-modal eisa-modal--medium delivery" role="dialog" tabindex="-1"
        aria-modal="true" aria-labelledby="delivery-title" @keydown.esc="close">
        <div class="eisa-modal-header">
          <div>
            <h3 id="delivery-title" class="eisa-modal-title">Cihaz teslim ve kurulum tutanağı</h3>
            <p>{{ contract.eczane_ad }} · SZ-{{ contract.id }} · Ek-2
              <strong v-if="info?.version"> · v{{ info.version }}</strong>
            </p>
          </div>
          <button class="eisa-modal-close" aria-label="Kapat" @click="close"><i class="fa-solid fa-xmark"/></button>
        </div>
        <div class="eisa-modal-body">
          <p v-if="!info && busy">Teslim bilgileri yükleniyor…</p>
          <template v-if="info">
            <div class="summary">
              <strong>{{ info.devices || 'Cihaz ve seri numarası tanımlanmamış' }}</strong>
              <p>Aktivasyon {{ contract.baslangic_tarihi }} · Teslim kaydı sözleşme onayını ve fatura tarihlerini değiştirmez.</p>
            </div>
            <p v-if="info.sms_onay">SMS ile onaylandı · {{ new Date(info.sms_onay).toLocaleString('tr-TR') }}</p>
            <a v-else-if="info.signed" :href="getIslakImzaUrl(contract.id,'EK2')" class="eisa-btn eisa-btn-ghost" target="_blank" rel="noopener">İmzalı tutanağı aç</a>
            <form v-if="info.editable || info.version" id="delivery-form" @submit.prevent="save" @input="dirty = true">
              <fieldset :disabled="busy || !info.editable || !!scan">
                <legend>Teslim eden</legend>
                <label>Ad soyad<input v-model.trim="form.eden" class="eisa-field" maxlength="128" required /></label>
                <label>Görevi<input v-model.trim="form.gorev" class="eisa-field" maxlength="128" required /></label>
                <label>Telefon<input :value="form.telefon" @input="updatePhone" type="tel" inputmode="numeric"
                  class="eisa-field" pattern="[0-9]{10}" minlength="10" maxlength="10" placeholder="5XXXXXXXXX"
                  title="Başında sıfır olmadan 10 rakam girin" required /></label>
                <label>Teslim alan<input v-model.trim="form.alan" class="eisa-field" maxlength="128" required /></label>
                <label>Teslim tarihi<input v-model="form.tarih" class="eisa-field" type="date" required /></label>
                <details v-if="info.checks.length" class="wide">
                  <summary>Aksesuar ve kurulum kontrolleri · {{ form.kontroller.length }} / {{ info.checks.length }}</summary>
                  <label v-for="item in info.checks" :key="item" class="check"><input type="checkbox" :value="item" v-model="form.kontroller"/>{{ item }}</label>
                </details>
                <label>Kusur, hasar veya eksik
                  <select v-model="form.hasar" class="eisa-field">
                    <option value="belirsiz">Belirtilmedi</option><option value="yok">Yok</option><option value="var">Var</option>
                  </select>
                </label>
                <label>Açıklama<textarea v-model.trim="form.aciklama" class="eisa-field" rows="2" maxlength="1000" :required="form.hasar === 'var'"/></label>
              </fieldset>
            </form>
            <p v-if="info.missing.length" class="notice">Belgede eksik bilgiler · {{ info.missing.join(', ') }}</p>
            <details v-if="info.version">
              <summary>Sürüm geçmişi</summary>
              <a v-for="row in info.history" :key="row.no" class="history" :href="url+'?surum='+row.no" target="_blank" rel="noopener">
                PDF · v{{ row.no }} · {{ row.olusturan }} · {{ new Date(row.olusturuldu).toLocaleString('tr-TR') }}
              </a>
            </details>
            <div v-if="info.editable" class="upload">
              <label>İmza yöntemi<select v-model="signatureMethod" @change="dirty = true" :disabled="busy || !!scan" class="eisa-field">
                <option value="ISLAK">Islak imza</option><option value="DIJITAL">SMS onayı</option>
              </select></label>
              <p v-if="signatureMethod === 'DIJITAL'">Kaydettikten sonra eczacı panelinde Ek-2 sekmesinden SMS onayı verilebilir.</p>
              <label v-else>İmzalı tutanak yükle<input ref="file" type="file" accept=".pdf,.jpg,.jpeg,.png,.tiff" :disabled="busy || dirty" @change="scan=$event.target.files[0]" /></label>
              <button v-if="scan" class="eisa-btn eisa-btn-ghost" :disabled="busy" @click="scan=null; $refs.file.value=''">Dosyayı kaldır</button>
              <button v-if="scan" class="eisa-btn eisa-btn-ghost" :disabled="busy || dirty" @click="upload">Yükle ve kilitle</button>
              <p v-if="dirty">İmzalı dosya yüklemeden önce değişiklikleri kaydedin.</p>
            </div>
          </template>
        </div>
        <p v-if="error" class="notice" role="alert">{{ error }}</p>
        <div class="eisa-modal-footer">
          <button class="eisa-btn eisa-btn-ghost" @click="close">Kapat</button>
          <template v-if="info?.version && !dirty">
            <button class="eisa-btn eisa-btn-ghost" :disabled="busy" @click="download">Word</button>
            <a :href="url+'?surum='+info.version" target="_blank" rel="noopener" class="eisa-btn eisa-btn-ghost">PDF / Yazdır</a>
          </template>
          <button v-if="info?.editable" class="eisa-btn eisa-btn-cta" type="submit" form="delivery-form" :disabled="busy || (!!info.version && !dirty) || !!scan">
            {{ info.version ? 'Yeni sürümü kaydet' : 'Tutanağı oluştur' }}
          </button>
        </div>
      </section>
    </div>
  </Teleport>
</template>

<style scoped>
.delivery { outline:none; color:#23394b; font-size:.86rem; }
.delivery p { margin:.3rem 0; font-size:.81rem; line-height:1.5; }
.summary { border-radius:10px; background:#eaf7f5; padding:.8rem 1rem; color:#125957; overflow-wrap:anywhere; margin-bottom:.9rem; }
fieldset { padding:0; margin:0; border:0; display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:.85rem; min-width:0; }
legend,summary { font-weight:650; padding:.5rem 0; }
label { display:grid; gap:.3rem; min-width:0; font-weight:500; }
.wide { grid-column:1/-1; }
details,.upload { margin-top:.65rem; border-top:1px solid #dde5ed; padding:.45rem 0; }
summary,.history { color:#08655e; cursor:pointer; }
.check { display:flex; align-items:start; gap:.55rem; padding:.4rem 0; font-weight:400; }
.check input { margin-top:.22rem; accent-color:#067e73; }
.history { display:block; padding:.35rem; }
.upload input { max-width:100%; margin:.4rem 0; }
.notice { color:#942f12; padding:.5rem 1rem; background:#fff2e6; }
.eisa-modal-footer {flex-wrap:wrap;}
@media(max-width:600px){fieldset {grid-template-columns:minmax(0,1fr);} .eisa-modal-footer {gap:.35rem;padding:.6rem;} }
</style>
