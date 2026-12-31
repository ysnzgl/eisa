<script setup>
/** Fatura düzeltme penceresi: iptal, sil, yeniden oluştur, tahsilatı geri al. Gerekçe zorunlu, işlem güncel sürümle gönderilir. */
import { computed, onMounted, ref } from 'vue';
import { correctFatura, getFaturaAdmin, previewFaturaRebuild } from '../../../services/abonelik';
import { tl } from '../../../composables/abonelikBicim';
import Pencere from '../../katman/Pencere.vue';
import Alan from '../../temel/Alan.vue';
import Dugme from '../../temel/Dugme.vue';
import Durum from '../../temel/Durum.vue';
import Isaret from '../../temel/Isaret.vue';
import Metin from '../../temel/Metin.vue';
import BilgiListesi from '../../veri/BilgiListesi.vue';

const props = defineProps({ fatura: { type: Object, required: true }, action: { type: String, required: true }, canReplace: Boolean });
const emit = defineEmits(['close', 'saved']);
const current = ref(null), preview = ref(null), neden = ref(''), replace = ref(false), loading = ref(true), saving = ref(false), error = ref('');
const title = computed(() => ({ iptal: 'Faturayı İptal Et', sil: 'Faturayı Sil', 'yeniden-olustur': 'Faturayı Yeniden Oluştur', 'odemeyi-geri-al': 'Tahsilat Kaydını Geri Al' }[props.action]));
const nedenEtiketi = computed(() => `${props.action === 'iptal' ? 'İptal nedeni' : props.action === 'sil' ? 'Silme nedeni' : 'İşlem nedeni'} *`);
const engelli = computed(() => loading.value || saving.value || !current.value || !neden.value.trim() || (props.action === 'yeniden-olustur' && (!preview.value || !!preview.value.engel)));

async function load() {
  loading.value = true; error.value = ''; current.value = null; preview.value = null;
  try {
    const { data } = await getFaturaAdmin(props.fatura.id);
    current.value = data;
    if (props.action === 'sil' && !neden.value) neden.value = data.iptal_nedeni || '';
    if (props.action === 'yeniden-olustur') preview.value = (await previewFaturaRebuild(data.id)).data;
  } catch (e) { error.value = e?.response?.data?.detail || 'Fatura bilgileri yüklenemedi.'; } finally { loading.value = false; }
}
onMounted(load);

async function save() {
  if (saving.value || loading.value || !current.value) return;
  if (!neden.value.trim()) { error.value = 'İşlem nedeni zorunludur.'; return; }
  if (props.action === 'yeniden-olustur' && (!preview.value || preview.value.engel)) return;
  saving.value = true; error.value = '';
  try {
    const { data } = await correctFatura(current.value.id, props.action, {
      neden: neden.value.trim(), surum: preview.value?.surum ?? current.value.surum,
      ...(preview.value ? { onizleme_anahtari: preview.value.onizleme_anahtari } : {}),
    });
    emit('saved', data, replace.value);
  } catch (e) {
    const body = e?.response?.data;
    error.value = body?.detail || body?.neden?.[0] || 'İşlem tamamlanamadı. Bilgileri yenileyip tekrar deneyin.';
    current.value = null;
  } finally { saving.value = false; }
}
</script>

<template>
  <Pencere acik :baslik="title" :kilitli="saving" @kapat="emit('close')">
    <div class="govde">
      <Metin kalin>Fatura #{{ fatura.id }} · {{ fatura.eczane_ad }} · {{ fatura.donem }}</Metin>
      <Durum v-if="loading" tur="yukleniyor" metin="Fatura bilgileri yükleniyor…" />
      <template v-else>
        <Metin v-if="action === 'iptal'" ton="soluk">Fatura borçtan çıkarılır ve eczacıya artık gösterilmez. Yönetici işlem geçmişi korunur. Bu işlem para iadesi yapmaz.</Metin>
        <Metin v-else-if="action === 'sil'" ton="soluk">İptal edilen fatura yönetici listesinden de kaldırılır. Fatura, belgeler ve işlem geçmişi arşivde korunur.</Metin>
        <Metin v-else-if="action === 'odemeyi-geri-al'" ton="soluk">Hatalı tahsilat kaydı geri alınır ve geçmişte işaretlenir. İptal edilmemiş fatura yeniden borç olarak görünür. Bu işlem bankadan para iadesi yapmaz.</Metin>
        <template v-else-if="preview">
          <Metin ton="soluk">Mevcut kalemler güncel sözleşme ve cihaz bedelleriyle yeniden hesaplanır. Fatura numarası, dönem, vade ve taksit sırası korunur; yeni cihaz kalemi eklenmez.</Metin>
          <Metin v-if="current?.orijinal_pdf" ton="dikkat">Mevcut PDF arşivlenecek. Eczanenin güncel faturayı indirebilmesi için yeni PDF yükleyin.</Metin>
          <BilgiListesi :ogeler="[{ ad: 'Eski tutar', deger: tl(preview.eski_tutar) }, { ad: 'Yeni tutar', deger: tl(preview.yeni_tutar) }, { ad: 'Mevcut tahsilat', deger: tl(preview.tahsilat) }]" />
          <Metin v-if="preview.engel" ton="hata">{{ preview.engel }}</Metin>
          <Metin v-else ton="soluk">İşlem öncesindeki bilgiler ve gerekçeniz işlem geçmişine kaydedilir.</Metin>
        </template>
        <Alan v-model="neden" tur="uzun" :etiket="nedenEtiketi" yer="Düzeltme nedenini açıklayın…" :pasif="saving" />
        <Isaret v-if="canReplace && (action === 'sil' || action === 'iptal')" v-model="replace" etiket="Ardından bu dönem için manuel fatura formunu aç" :pasif="saving" />
      </template>
      <Metin v-if="error" ton="hata">{{ error }}</Metin>
      <div v-if="!loading && (!current || (action === 'yeniden-olustur' && !preview))"><Dugme @click="load">Bilgileri Yenile</Dugme></div>
    </div>
    <template #eylemler>
      <Dugme :pasif="saving" @click="emit('close')">Vazgeç</Dugme>
      <Dugme tur="ana" dikkat :pasif="engelli" :bekliyor="saving" @click="save">{{ saving ? 'İşleniyor…' : title }}</Dugme>
    </template>
  </Pencere>
</template>

<style scoped>
.govde { display: grid; gap: var(--b3); }
</style>
