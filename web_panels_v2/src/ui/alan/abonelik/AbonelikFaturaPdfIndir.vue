<script setup>
/** Faturanın orijinal PDF'ini indirir. `admin` yönetici adresini kullanır. */
import { ref } from 'vue';
import { toast } from 'vue-sonner';
import { downloadFaturaPdf } from '../../../services/abonelik';
import { dosyaIndir } from '../../../composables/abonelikBicim';
import Dugme from '../../temel/Dugme.vue';

const props = defineProps({ faturaId: { type: Number, required: true }, admin: Boolean });
const busy = ref(false);

async function indir() {
  if (busy.value) return;
  busy.value = true;
  const id = props.faturaId;
  try {
    const { data } = await downloadFaturaPdf(id, props.admin);
    if (!data?.size || data.type !== 'application/pdf') throw new Error('pdf');
    dosyaIndir(data, `fatura-${id}.pdf`);
  } catch (e) {
    toast.error(e?.response?.status === 404 ? 'Fatura PDF’si bulunamadı. Listeyi yenileyin.' : 'Fatura PDF’si indirilemedi. Lütfen tekrar deneyin.');
  } finally { busy.value = false; }
}
</script>

<template>
  <Dugme :bekliyor="busy" :aria-label="`Fatura #${faturaId} için orijinal PDF indir`" @click="indir">{{ busy ? 'İndiriliyor…' : 'PDF indir' }}</Dugme>
</template>
