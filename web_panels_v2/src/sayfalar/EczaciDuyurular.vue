<script setup>
import { computed, onMounted, ref } from 'vue';
import { Bolum, Dugme, Durum, Etiket, Izgara, Metin, SayfaListe } from '@/ui';
import { http } from '../services/api';
import { gunYaz } from '../yardimci/zaman';

const ONEM = { INFO: ['Bilgilendirme', 'notr'], WARNING: ['Uyarı', 'dikkat'], ACTION_REQUIRED: ['İşlem gerekli', 'tehlike'] };
const duyurular = ref([]), yukleniyor = ref(true), hata = ref(''), isaretleniyor = ref(null);
const genel = computed(() => duyurular.value.filter((d) => d.kind === 'GENERAL'));

async function yukle() {
  yukleniyor.value = true; hata.value = '';
  try { const { data } = await http.get('/api/announcements/me/active/', { params: { include_read: true }, __silent: true }); duyurular.value = Array.isArray(data) ? data : []; } catch { hata.value = 'Duyurular yüklenemedi. Tekrar deneyin.'; } finally { yukleniyor.value = false; }
}
async function okudum(d) {
  if (isaretleniyor.value) return;
  isaretleniyor.value = `${d.id}-${d.occurrence_date}`;
  try { await http.post(`/api/announcements/${d.id}/read/`); d.is_read = true; } catch { /* hata mesajını istek katmanı gösterir */ } finally { isaretleniyor.value = null; }
}
onMounted(yukle);
</script>

<template>
  <SayfaListe baslik="Genel Duyurular" alt="Bugün eczaneniz için geçerli duyurular.">
    <template #eylemler><Dugme :bekliyor="yukleniyor" @click="yukle">Yenile</Dugme></template>
    <Durum v-if="hata" tur="hata" :metin="hata"><Dugme @click="yukle">Tekrar dene</Dugme></Durum>
    <Durum v-else-if="yukleniyor && !genel.length" tur="yukleniyor" metin="Duyurular yükleniyor" />
    <Durum v-else-if="!genel.length" metin="Bugün için genel duyuru yok." />
    <template v-else>
      <Bolum v-for="d in genel" :key="`${d.id}-${d.occurrence_date}`" :baslik="d.title">
        <template #araclar>
          <Etiket :metin="ONEM[d.severity]?.[0] ?? d.severity" :ton="d.is_read ? 'notr' : ONEM[d.severity]?.[1] ?? 'notr'" />
          <Etiket v-if="d.is_read" metin="✓ Okundu" ton="olumlu" />
          <Dugme v-else :bekliyor="isaretleniyor === `${d.id}-${d.occurrence_date}`" @click="okudum(d)">Okudum</Dugme>
        </template>
        <Izgara duzen="yigin">
          <Metin ton="soluk" kucuk>{{ d.occurrence_date ? gunYaz(d.occurrence_date, { day: 'numeric', month: 'long', year: 'numeric' }) : '' }}</Metin>
          <Metin :ton="d.is_read ? 'soluk' : 'normal'" satirlar>{{ d.message }}</Metin>
        </Izgara>
      </Bolum>
    </template>
  </SayfaListe>
</template>
