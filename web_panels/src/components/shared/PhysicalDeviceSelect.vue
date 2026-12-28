<script setup>
import { computed, onMounted, ref, watch } from 'vue';
import { listPhysicalDevices } from '../../services/inventory';
import { humanError } from '../../services/api';

const props = defineProps(['pharmacyId', 'reportedSerial']);
const selected = defineModel();
const devices = ref([]);
const loading = ref(true);
const error = ref('');
const available = computed(() => devices.value.filter(d =>
  d.aktif && !d.kiosk && (!d.eczane || Number(d.eczane) === Number(props.pharmacyId)) &&
  (!props.reportedSerial || d.seri_no.toUpperCase() === props.reportedSerial.toUpperCase())
));
watch(() => [props.pharmacyId, props.reportedSerial], () => { selected.value = ''; });
onMounted(async () => {
  try {
    const { data } = await listPhysicalDevices({ eslesmemis: 1, sozlesme_secimi: 1 });
    devices.value = Array.isArray(data) ? data : data.results || [];
  } catch (e) { error.value = humanError(e); }
  finally { loading.value = false; }
});
</script>

<template>
  <div class="eisa-form-row eisa-form-row-full">
    <label class="eisa-field-label">
      Kayıtlı fiziksel cihaz / seri numarası *
      <select v-model="selected" class="eisa-field" :disabled="!pharmacyId || loading" required style="width:100%;margin-top:.4rem">
        <option value="">{{ loading ? 'Yükleniyor…' : 'Seri numarasını seçin' }}</option>
        <option v-for="d in available" :key="d.id" :value="d.id">
          {{ d.seri_no }} — {{ d.marka }} {{ d.model }} {{ d.sozlesmeler?.map(s => '· SZ-' + s.id).join(' ') }}
        </option>
      </select>
    </label>
    <small v-if="reportedSerial">Bildirilen seri numarası · {{ reportedSerial }}</small>
    <small v-if="error" role="alert">{{ error }}</small>
    <small v-else-if="pharmacyId && !loading && !available.length">Uygun cihaz yok. Cihaz Tanımları ekranında seri numarasını, eczaneyi ve kiosk eşleşmesini kontrol edin.</small>
  </div>
</template>
