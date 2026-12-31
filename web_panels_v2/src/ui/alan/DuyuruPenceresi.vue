<script setup>
/** Okunmamış duyuruları sırayla gösterir; okunmadan kapanmaz. PanelKabugu eczacıda kullanır. */
import { computed, onMounted, ref } from 'vue';
import { http } from '../../services/api';
import { git } from '../../yardimci/gecis';
import Pencere from '../katman/Pencere.vue';
import Dugme from '../temel/Dugme.vue';

const liste = ref([]), mesgul = ref(false), hata = ref('');
const d = computed(() => liste.value[0] ?? null), sistem = computed(() => d.value?.kind === 'SYSTEM');
const ilerle = () => { liste.value = liste.value.slice(1); hata.value = ''; };
async function yap(istek, yedek) {
  if (mesgul.value) return;
  mesgul.value = true; hata.value = '';
  try { await istek(); ilerle(); } catch (e) { hata.value = e?.response?.data?.detail || yedek; } finally { mesgul.value = false; }
}
const okudum = () => yap(() => http.post(`/api/announcements/${d.value.id}/read/`, null, { __silent: true }), 'Okundu bilgisi kaydedilemedi. Tekrar deneyin.');
const nobetYok = () => yap(() => http.put('/api/announcements/duty/', { month: d.value.target_month, has_no_duty: true, dates: [] }, { __silent: true }), 'Nöbet bilgisi kaydedilemedi. Tekrar deneyin.');
const ac = () => { const yol = d.value.action_url; if (yol) { ilerle(); git(yol); } };
onMounted(async () => { try { const { data } = await http.get('/api/announcements/me/active/', { __silent: true }); liste.value = Array.isArray(data) ? data : []; } catch { /* duyuru alınamazsa panel çalışmaya devam eder */ } });
</script>

<template>
  <Pencere :acik="Boolean(d)" :baslik="d?.title ?? 'Duyuru'" kilitli>
    <p class="metin">{{ d.message }}</p><p v-if="hata" role="alert" class="hata">{{ hata }}</p>
    <template #eylemler>
      <template v-if="sistem"><Dugme tur="ana" :pasif="mesgul" @click="ac">{{ d.action_label || 'Nöbet günlerini gir' }}</Dugme><Dugme :pasif="mesgul" @click="nobetYok">Bu ay nöbetim yok</Dugme><Dugme :pasif="mesgul" @click="okudum">Bugün için okudum</Dugme></template>
      <Dugme v-else tur="ana" :bekliyor="mesgul" @click="okudum">Okudum</Dugme>
    </template>
  </Pencere>
</template>

<style scoped>
.metin { white-space: pre-line; } .hata { margin-top: var(--b3); color: var(--renk-vurgu); font-weight: 620; }
</style>
