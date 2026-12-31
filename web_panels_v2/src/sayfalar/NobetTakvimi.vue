<script setup>
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { toast } from 'vue-sonner';
import { Alan, Bolum, Dugme, Durum, SayfaListe, Takvim } from '@/ui';
import { http } from '../services/api';
import { ayYaz, bugun } from '../yardimci/zaman';

const route = useRoute(), router = useRouter();
const bugununTarihi = bugun(), buAy = bugununTarihi.slice(0, 7);
const gecerliAy = (deger) => typeof deger === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(deger);
const ay = ref(gecerliAy(route.query.month) ? route.query.month : buAy);
const secili = ref([]), nobetYok = ref(false), yukleniyor = ref(true), kaydediliyor = ref(false), hata = ref('');
const gecmisSecili = computed(() => secili.value.some((gun) => gun < bugununTarihi));
const duzenlenemez = computed(() => yukleniyor.value || kaydediliyor.value || !!hata.value || ay.value < buAy);
let istek = 0;

async function yukle() {
  const sira = ++istek, istenenAy = ay.value;
  yukleniyor.value = true; hata.value = '';
  try {
    const { data } = await http.get('/api/announcements/duty/', { params: { month: istenenAy }, __silent: true });
    if (sira !== istek) return;
    secili.value = data.dates; nobetYok.value = data.has_no_duty;
  } catch {
    if (sira === istek) hata.value = 'Nöbet bilgileri yüklenemedi. Tekrar deneyin.';
  } finally { if (sira === istek) yukleniyor.value = false; }
}
function sec(gun) {
  if (duzenlenemez.value || nobetYok.value || gun < bugununTarihi) return;
  secili.value = secili.value.includes(gun) ? secili.value.filter((g) => g !== gun) : [...secili.value, gun];
}
function yokSec() {
  if (duzenlenemez.value || gecmisSecili.value) return;
  nobetYok.value = !nobetYok.value;
  if (nobetYok.value) secili.value = [];
}
async function kaydet() {
  if (duzenlenemez.value) return;
  kaydediliyor.value = true;
  try {
    await http.put('/api/announcements/duty/', { month: ay.value, has_no_duty: nobetYok.value, dates: [...secili.value].sort() }, { __silent: true });
    toast.success('Nöbet bilgisi kaydedildi.');
  } catch (e) {
    toast.error(e?.response?.data?.detail || 'Nöbet bilgisi kaydedilemedi. Tekrar deneyin.');
  } finally { kaydediliyor.value = false; }
}
watch(ay, (deger) => {
  if (!gecerliAy(deger)) { ay.value = buAy; return; }
  router.replace({ query: { ...route.query, month: deger } }).catch(() => {
    toast.error('Ay adresi güncellenemedi.');
  });
  yukle();
});
watch(() => route.query.month, (deger) => { if (gecerliAy(deger) && deger !== ay.value) ay.value = deger; });
onMounted(yukle);
</script>

<template>
  <SayfaListe baslik="Nöbet Günleri" alt="Nöbet günlerinizi seçin veya bu ay nöbetiniz olmadığını belirtin.">
    <template #araclar>
      <Alan v-model="ay" etiket="Ay" tur="ay" :pasif="kaydediliyor" />
      <Dugme tur="ana" :pasif="duzenlenemez" :bekliyor="kaydediliyor" @click="kaydet">Kaydet</Dugme>
    </template>
    <Bolum :baslik="ayYaz(ay)">
      <template #araclar><Dugme :pasif="duzenlenemez || gecmisSecili" :aria-pressed="nobetYok" @click="yokSec">{{ nobetYok ? '✓ ' : '' }}Bu Ay Nöbetim Yok</Dugme></template>
      <Durum v-if="hata" tur="hata" :metin="hata"><Dugme @click="yukle">Tekrar dene</Dugme></Durum>
      <Durum v-else-if="yukleniyor" tur="yukleniyor" metin="Nöbet bilgileri yükleniyor." />
      <Takvim v-else :ay="ay" :secili="secili" :bugun="bugununTarihi" :pasif="duzenlenemez || nobetYok" @sec="sec" />
    </Bolum>
  </SayfaListe>
</template>
