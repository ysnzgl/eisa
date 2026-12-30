<script setup>
import { computed, onMounted, reactive, ref } from 'vue';
import { toast } from 'vue-sonner';
import DefinitionPage from '../../components/shared/DefinitionPage.vue';
import DefinitionDialog from '../../components/shared/DefinitionDialog.vue';
import { listSponsorshipTariffs, createSponsorshipTariff, updateSponsorshipTariff } from '../../services/dooh';
import { humanError } from '../../services/api';
import { sponsorshipTotal, sponsorshipMoney } from '../../composables/sponsorshipPricing';

const records = ref([]), loading = ref(false), error = ref(''), search = ref(''), type = ref('');
const open = ref(false), saving = ref(false), formError = ref('');
const today = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Istanbul' }).format(new Date());
const presets = [
  { ad: 'Bölgesel sponsorluk', tur: 'BOLGE', brut_bedel: 4500 },
  { ad: 'Yaşam bölgesel sponsorluk', tur: 'BOLGE', brut_bedel: 2400 },
  { ad: 'Genel sponsorluk – Mevcut Paket', tur: 'ECZANE', brut_bedel: 6000 },
  { ad: 'Genel sponsorluk – Giriş Paketi', tur: 'ECZANE', brut_bedel: 4500 },
  { ad: 'Yaşam genel sponsorluk', tur: 'ECZANE', brut_bedel: 2400 },
];
function usePreset(event) {
  const preset = presets[event.target.value];
  if (!preset) return;
  const regional = preset.tur === 'BOLGE';
  Object.assign(form, preset, { min_cihaz: 1, max_cihaz: regional ? 15 : null,
    tavan_cihaz: regional ? 10 : null, ucretlendirme: 'CIHAZ_BASI', kdv_orani: 20, ek_kreatif_bedeli: 1000 });
  hesapCihazSayisi.value = 1;
}
const empty = () => ({ id: null, ad: '', tur: 'BOLGE', min_cihaz: 1, ek_kreatif_bedeli: 1000, tavan_cihaz: 10, max_cihaz: 15, ucretlendirme: 'CIHAZ_BASI', brut_bedel: '', kdv_orani: 20, gecerlilik_baslangic: today(), gecerlilik_bitis: '', aktif: true });
const form = reactive(empty());
const hesapCihazSayisi = ref(6);
const hesapToplam = computed(() => sponsorshipTotal(form, hesapCihazSayisi.value));
const hesapAralikDisi = computed(() => hesapCihazSayisi.value < form.min_cihaz || (form.max_cihaz && hesapCihazSayisi.value > form.max_cihaz));
const filtered = computed(() => records.value.filter(row => (!type.value || row.tur === type.value) && row.ad.toLocaleLowerCase('tr').includes(search.value.toLocaleLowerCase('tr'))));
const money = sponsorshipMoney;
const date = value => value ? value.split('-').reverse().join('.') : 'Süresiz';
async function load() { loading.value = true; error.value = ''; try { const { data } = await listSponsorshipTariffs(); records.value = Array.isArray(data) ? data : data.results || []; } catch (e) { error.value = humanError(e); } finally { loading.value = false; } }
function edit(row = null) { Object.assign(form, empty(), row || {}, { tavan_cihaz: row ? row.tavan_cihaz : 10, ucretlendirme: row ? (row.ucretlendirme || 'SABIT') : 'CIHAZ_BASI', gecerlilik_bitis: row?.gecerlilik_bitis || '' }); hesapCihazSayisi.value = form.min_cihaz; formError.value = ''; open.value = true; }
async function save() {
  saving.value = true; formError.value = '';
  const { ad, tur, min_cihaz, max_cihaz, brut_bedel, ucretlendirme, kdv_orani, gecerlilik_baslangic, gecerlilik_bitis, aktif } = form;
  const payload = { ek_kreatif_bedeli: form.ek_kreatif_bedeli, tavan_cihaz: ucretlendirme === "CIHAZ_BASI" ? form.tavan_cihaz || null : null, ad, tur, min_cihaz, max_cihaz: max_cihaz || null, brut_bedel, ucretlendirme, kdv_orani, gecerlilik_baslangic, gecerlilik_bitis: gecerlilik_bitis || null, aktif };
  try { form.id ? await updateSponsorshipTariff(form.id, payload) : await createSponsorshipTariff(payload); open.value = false; toast.success('Tarife kaydedildi.'); await load(); } catch (e) { formError.value = humanError(e); } finally { saving.value = false; }
}
onMounted(load);
</script>

<template>
  <DefinitionPage v-model:search="search" title="Sponsorluk Tarifeleri" description="Yalnız kiosk sponsorluğu paketleri: cihaz aralığı, bedel ve geçerlilik. Eczane paneli sponsorluklarında (Eczacı Ekran, Ürün Kutucuğu) ve barkod logoda tarife ve eczane katkı payı yoktur." :count="filtered.length" :loading="loading" :error="error" new-label="Yeni Tarife" @create="edit()" @refresh="load">
    <template #filters><select v-model="type" class="eisa-field eisa-filter" aria-label="Sponsorluk türü"><option value="">Tüm sponsorluk türleri</option><option value="BOLGE">Bölge sponsorluğu</option><option value="ECZANE">Eczane sponsorluğu</option></select></template>
    <div v-if="filtered.length" class="eisa-table-wrap"><table class="eisa-table"><thead><tr><th>Tarife</th><th>Cihaz aralığı</th><th>Bedel</th><th>Geçerlilik</th><th>Durum</th><th>İşlemler</th></tr></thead><tbody><tr v-for="row in filtered" :key="row.id"><td><span class="eisa-record-name">{{ row.ad }}</span><span class="eisa-record-detail">{{ row.tur === 'BOLGE' ? 'Bölge sponsorluğu' : 'Eczane sponsorluğu' }}</span></td><td>{{ row.min_cihaz }} – {{ row.max_cihaz || 'Sınırsız' }} cihaz<span v-if="row.tavan_cihaz" class="eisa-record-detail">Tavan {{ row.tavan_cihaz }} cihaz</span></td><td><span class="eisa-record-name">{{ money(row.brut_bedel) }}{{ row.ucretlendirme === 'CIHAZ_BASI' ? ' / cihaz' : ' (sabit)' }}</span><span class="eisa-record-detail">KDV %{{ row.kdv_orani }}</span></td><td>{{ date(row.gecerlilik_baslangic) }}<span class="eisa-record-detail">{{ date(row.gecerlilik_bitis) }}</span></td><td><span class="eisa-pill" :class="row.aktif ? 'eisa-pill-success' : 'eisa-pill-muted'">{{ row.aktif ? 'Aktif' : 'Pasif' }}</span></td><td><div class="eisa-table-actions"><button class="eisa-icon-btn" title="Tarifeyi düzenle" aria-label="Tarifeyi düzenle" @click="edit(row)"><i class="fa-solid fa-pen"></i></button></div></td></tr></tbody></table></div>
    <div v-else class="eisa-definition-empty"><i class="fa-solid fa-tags"></i><strong>{{ search || type ? 'Filtreye uygun tarife yok' : 'Henüz tarife tanımlanmadı' }}</strong><span>Kampanya ve sözleşmelerde kullanılacak sponsorluk paketini ekleyin.</span></div>
    <template #dialogs><DefinitionDialog :open="open" :title="form.id ? 'Tarifeyi Düzenle' : 'Yeni Sponsorluk Tarifesi'" :busy="saving" :error="formError" @close="open = false" @save="save">
      <div class="eisa-form-grid">
        <label v-if="!form.id" class="eisa-form-row eisa-form-row-full">
          <span class="eisa-field-label">28.12.2026 belge setinden başlangıç değerleri</span>
          <select class="eisa-field" @change="usePreset">
            <option value="">Paket seçin veya elle girin</option>
            <option v-for="(preset, index) in presets" :key="preset.ad" :value="index">{{ preset.ad }} · {{ money(preset.brut_bedel) }} KDV dahil</option>
          </select>
        </label>
        <label class="eisa-form-row eisa-form-row-full"><span class="eisa-field-label">Tarife adı *</span><input v-model.trim="form.ad" class="eisa-field" placeholder="Örn. Bölge Sponsorluğu — 1 ila 15 Cihaz" required maxlength="160" /></label>
        <label class="eisa-form-row"><span class="eisa-field-label">Sponsorluk türü</span><select v-model="form.tur" class="eisa-field"><option value="BOLGE">Bölge sponsorluğu</option><option value="ECZANE">Eczane sponsorluğu</option></select></label>
        <label class="eisa-form-row"><span class="eisa-field-label">Ücretlendirme</span><select v-model="form.ucretlendirme" class="eisa-field"><option value="CIHAZ_BASI">Cihaz başı ücret</option><option value="SABIT">Sabit bedel</option></select></label>
        <label class="eisa-form-row eisa-form-row-full"><span class="eisa-field-label">{{ form.ucretlendirme === 'CIHAZ_BASI' ? 'KDV dahil cihaz başı ücret (TL) *' : 'KDV dahil sabit bedel (TL) *' }}</span><input v-model="form.brut_bedel" class="eisa-field" type="number" min="0" step="0.01" required /></label>
        <label class="eisa-form-row"><span class="eisa-field-label">En az cihaz</span><input v-model.number="form.min_cihaz" class="eisa-field" type="number" min="1" required /></label>
        <label class="eisa-form-row"><span class="eisa-field-label">En fazla cihaz</span><input v-model.number="form.max_cihaz" class="eisa-field" type="number" :min="form.min_cihaz" placeholder="Sınır yoksa boş bırakın" /></label>
        <label class="eisa-form-row"><span class="eisa-field-label">Ek kreatif bedeli (KDV hariç TL)</span><input v-model="form.ek_kreatif_bedeli" type="number" min="0" step="0.01" required class="eisa-field" /></label>
        <label v-if="form.ucretlendirme === 'CIHAZ_BASI'" class="eisa-form-row"><span class="eisa-field-label">Ücret tavanı (cihaz sayısı)</span><input v-model.number="form.tavan_cihaz" type="number" :min="form.min_cihaz" :max="form.max_cihaz || undefined" class="eisa-field" placeholder="Tavan yok" /></label>
        <div v-if="form.ucretlendirme === 'CIHAZ_BASI'" class="eisa-form-row eisa-form-row-full">
          <label class="eisa-field-label" for="tarife-hesap-cihaz">Örnek hesaplama için cihaz sayısı</label>
          <input id="tarife-hesap-cihaz" v-model.number="hesapCihazSayisi" class="eisa-field" type="number" min="0" step="1" />
          <p v-if="hesapToplam !== null" class="eisa-form-note" aria-live="polite">{{ money(form.brut_bedel) }} × {{ Math.min(hesapCihazSayisi, form.tavan_cihaz || hesapCihazSayisi) }} ücretli cihaz = <strong>{{ money(hesapToplam) }}</strong> (KDV dahil)</p>
          <span v-if="hesapAralikDisi" class="eisa-form-note">Örnek cihaz sayısı tarifenin cihaz aralığı dışında.</span>
          <span class="eisa-form-note">Sponsorluk toplamı, kampanyaya atanan cihaz sayısına göre otomatik hesaplanır.</span>
        </div>
        <label class="eisa-form-row"><span class="eisa-field-label">Başlangıç tarihi *</span><input v-model="form.gecerlilik_baslangic" class="eisa-field" type="date" required /></label>
        <label class="eisa-form-row"><span class="eisa-field-label">Bitiş tarihi</span><input v-model="form.gecerlilik_bitis" class="eisa-field" type="date" :min="form.gecerlilik_baslangic" /></label>
        <label class="eisa-form-row"><span class="eisa-field-label">KDV oranı</span><select v-model.number="form.kdv_orani" class="eisa-field"><option v-for="rate in [0, 1, 10, 20]" :key="rate" :value="rate">%{{ rate }}</option></select></label>
      </div><div class="eisa-form-section"><label class="eisa-toggle"><input v-model="form.aktif" type="checkbox" />Tarife aktif</label><span class="eisa-form-note">Eczane katkı payı cihaz aralığına eşit bölünmez; o dönemdeki uygun aktif cihaz-günlere göre hesaplanır.</span></div>
    </DefinitionDialog></template>
  </DefinitionPage>
</template>
