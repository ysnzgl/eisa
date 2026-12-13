<script setup>
import { ref } from 'vue';
import { toast } from 'vue-sonner';
import { downloadFaturaPdf } from '../../services/abonelik';

const props = defineProps({
  faturaId: { type: Number, required: true },
  admin: Boolean,
});
const busy = ref(false);

async function download() {
  if (busy.value) return;
  busy.value = true;
  const id = props.faturaId;
  try {
    const { data } = await downloadFaturaPdf(id, props.admin);
    if (!data.size || data.type !== 'application/pdf') throw new Error();
    const url = URL.createObjectURL(data);
    const link = document.createElement('a');
    link.href = url;
    link.download = `fatura-${id}.pdf`;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (err) {
    toast.error(err.response?.status === 404
      ? 'Fatura PDF’si bulunamadı. Listeyi yenileyin.'
      : 'Fatura PDF’si indirilemedi. Lütfen tekrar deneyin.');
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <button type="button" class="eisa-btn eisa-btn-ghost eisa-btn--sm" :disabled="busy"
          :aria-label="`Fatura #${faturaId} için orijinal PDF indir`" @click="download">
    <i class="fa-solid fa-file-pdf" aria-hidden="true"></i>
    {{ busy ? 'İndiriliyor…' : 'PDF indir' }}
  </button>
</template>
