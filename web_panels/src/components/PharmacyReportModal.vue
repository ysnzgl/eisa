<script setup>
/**
 * Eczane Durum Raporu — PDF çıktısı için modal + rapor oluşturucusu.
 *
 * Eczacı: kendi eczanesi için otomatik.
 * Admin:  belirli bir eczane ya da tüm eczanelerin özeti.
 *
 * Rapor yeni bir pencerede açılır; tarayıcının "Yazdır / PDF olarak kaydet"
 * diyaloğu otomatik tetiklenir. Diğer eczane bilgileri sızdırılmaz.
 */
import { ref, computed } from 'vue';
import { http } from '../services/api';
import { useAuthStore } from '../stores/auth';
import EczanePicker from './shared/EczanePicker.vue';
import { buildPharmacyReportHtml } from '../services/pharmacyReport';

const props = defineProps({
  /** Admin modunda eczane filtresi ön doldurma */
  defaultEczaneId: { type: [Number, String], default: null },
});

const emit = defineEmits(['close']);

const auth      = useAuthStore();
const isAdmin   = computed(() => auth.role === 'superadmin');

const startDate = ref('');
const endDate   = ref('');
const eczaneId  = ref(props.defaultEczaneId || null);
const loading   = ref(false);
const error     = ref('');

// Admin modunda "tüm eczaneler" seçeneği
const tumEczaneler = ref(!props.defaultEczaneId);
watch_tumEczaneler: if (!isAdmin.value) { /* pharmacist always own */ }

import { watch } from 'vue';
watch(eczaneId, (v) => { if (v) tumEczaneler.value = false; });

async function generate() {
  error.value   = '';
  loading.value = true;
  try {
    const params = {};
    if (startDate.value) params.start_date = startDate.value;
    if (endDate.value)   params.end_date   = endDate.value;
    if (isAdmin.value && !tumEczaneler.value && eczaneId.value)
      params.eczane_id = eczaneId.value;

    const { data } = await http.get('/api/analytics/pharmacy-report/', { params });
    await openPrintWindow(data, params);
    emit('close');
  } catch (e) {
    error.value = e?.response?.data?.detail || e?.message || 'Rapor oluşturulamadı.';
  } finally {
    loading.value = false;
  }
}

// ── HTML report builder ────────────────────────────────────────────────────

async function openPrintWindow(data, params) {
  const win = window.open('', '_blank', 'width=860,height=720');
  if (!win) throw new Error('Rapor için açılır pencerelere izin verin.');
  win.document.write(buildPharmacyReportHtml(data, params));
  win.document.close();
  await Promise.all(Array.from(win.document.images, image => image.decode()));
  await win.document.fonts.ready;
  win.focus();
  win.print();
}

</script>

<template>
  <Teleport to="body">
    <div class="eisa-modal-backdrop">
      <div class="eisa-modal rpt-modal" role="dialog" aria-modal="true">

        <!-- Header -->
        <div class="eisa-modal-header">
          <div>
            <h3 class="eisa-modal-title">
              <i class="fa-solid fa-file-pdf" style="color:#B1121B;"></i>
              Eczane Durum Raporu
            </h3>
            <p style="font-size:0.78rem;color:#6b7280;margin-top:0.2rem;">
              Rapor yeni pencerede açılır ve otomatik yazdırma ekranı gösterilir.
            </p>
          </div>
          <button class="eisa-modal-close" @click="emit('close')">
            <i class="fa-solid fa-xmark"></i>
          </button>
        </div>

        <!-- Body -->
        <div class="eisa-modal-body rpt-body">

          <!-- Admin: pharmacy selector -->
          <template v-if="isAdmin">
            <div class="rpt-field">
              <label class="eisa-label">Kapsam</label>
              <div style="display:flex;gap:0.5rem;flex-wrap:wrap;">
                <label class="rpt-radio" :class="{ active: tumEczaneler }">
                  <input type="radio" v-model="tumEczaneler" :value="true" @change="eczaneId = null" />
                  <i class="fa-solid fa-building"></i> Tüm Eczaneler
                </label>
                <label class="rpt-radio" :class="{ active: !tumEczaneler }">
                  <input type="radio" v-model="tumEczaneler" :value="false" />
                  <i class="fa-solid fa-house-medical"></i> Belirli Eczane
                </label>
              </div>
            </div>

            <div v-if="!tumEczaneler" class="rpt-field">
              <label class="eisa-label">Eczane Seç</label>
              <EczanePicker v-model="eczaneId" placeholder="İl / İlçe / Eczane ara…" />
            </div>
          </template>

          <!-- Date range -->
          <div class="rpt-date-row">
            <div class="rpt-field">
              <label class="eisa-label">Dönem Başlangıcı</label>
              <input v-model="startDate" type="date" class="eisa-field" />
            </div>
            <div class="rpt-field">
              <label class="eisa-label">Dönem Bitişi</label>
              <input v-model="endDate" type="date" class="eisa-field" />
            </div>
          </div>

          <p style="font-size:0.75rem;color:#94a3b8;">
            Dönem seçilmezse tüm zamanlara ait veri kullanılır.
          </p>

          <div v-if="error" class="rpt-error">
            <i class="fa-solid fa-triangle-exclamation"></i> {{ error }}
          </div>
        </div>

        <!-- Footer -->
        <div class="eisa-modal-footer">
          <button class="eisa-btn eisa-btn-ghost" @click="emit('close')">İptal</button>
          <button class="eisa-btn eisa-btn-cta" :disabled="loading" @click="generate">
            <i class="fa-solid" :class="loading ? 'fa-circle-notch fa-spin' : 'fa-file-pdf'"></i>
            {{ loading ? 'Hazırlanıyor…' : 'Raporu Oluştur & Aç' }}
          </button>
        </div>

      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.rpt-modal { width: min(520px, calc(100vw - 2rem)); }
.rpt-body  { display: flex; flex-direction: column; gap: 1rem; }
.rpt-field { display: flex; flex-direction: column; gap: 0.3rem; }
.rpt-date-row { display: grid; grid-template-columns: 1fr 1fr; gap: 0.75rem; }
.rpt-radio {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  cursor: pointer;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  padding: 0.5rem 0.85rem;
  font-size: 0.85rem;
  font-weight: 600;
  color: #374151;
  background: #f9fafb;
  transition: border-color 0.15s;
}
.rpt-radio input { display: none; }
.rpt-radio.active { border-color: #B1121B; background: #fff5f5; color: #B1121B; }
.rpt-error {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.82rem;
  color: #b91c1c;
  background: #fef2f2;
  border: 1px solid #fca5a5;
  border-radius: 8px;
  padding: 0.6rem 0.85rem;
}
@media (max-width: 480px) {
  .rpt-date-row { grid-template-columns: 1fr; }
}
</style>
