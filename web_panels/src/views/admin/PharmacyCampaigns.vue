<script setup>
/**
 * Eczacı Paneli Kampanyaları — Admin CRUD
 * Kiosk playlist/scheduler sisteminden bağımsız basit kampanya yönetimi.
 */
import { ref, reactive, computed, onMounted } from 'vue';
import * as XLSX from 'xlsx';
import { http } from '../../services/api';
import { uploadMedia } from '../../services/dooh';
import { toast } from 'vue-sonner';
import HedeflemeSecici from '../../components/shared/HedeflemeSecici.vue';
import GunlukGosterimGrafigi from '../../components/shared/GunlukGosterimGrafigi.vue';
import { useConfirm } from '../../composables/useConfirm.js';
import { toDateTimeLocal } from '../../lib/dateTime';

const { confirm } = useConfirm();

const campaigns       = ref([]);
const loading         = ref(false);
const saving          = ref(false);
const formOpen        = ref(false);
const editingId       = ref(null);

// Düzenlemede seçili ilçelerin etiketleri (HedeflemeSecici için)
const ilceDetaylari = ref([]);
const ALLOWED_DURATIONS = [15, 30, 60];

const empty = () => ({
  name: '',
  media_url: '',
  object_key: '',
  start_at: '',
  end_at: '',
  duration_seconds: 15,
  is_active: true,
  target_pharmacies: [],
  target_iller: [],
  target_ilceler: [],
  target_bolgeler: [],
});
const form = reactive(empty());
const previewUrl = ref('');

// ── Veri yükleme ──────────────────────────────────────────────────────────────

async function load() {
  loading.value = true;
  try {
    const { data } = await http.get('/api/campaigns/v2/pharmacy-campaigns/');
    campaigns.value = Array.isArray(data) ? data : (data?.results ?? []);
  } catch (e) {
    toast.error(e?.response?.data?.detail || 'Kampanyalar yüklenemedi.');
  } finally { loading.value = false; }
}

onMounted(load);
// ── Form aç/kapat ─────────────────────────────────────────────────────────────

function openCreate() {
  editingId.value = null;
  Object.assign(form, empty());
  previewUrl.value = '';
  ilceDetaylari.value = [];
  formOpen.value = true;
}

async function openEdit(c) {
  editingId.value = c.id;
  Object.assign(form, {
    name: c.name,
    media_url: c.media_url,
    object_key: c.object_key || '',
    start_at: toDateTimeLocal(c.start_at),
    end_at:   toDateTimeLocal(c.end_at),
    duration_seconds: ALLOWED_DURATIONS.includes(c.duration_seconds) ? c.duration_seconds : 15,
    is_active: c.is_active,
    target_pharmacies: [...(c.target_pharmacies ?? [])],
    target_iller: [...(c.target_iller ?? [])],
    target_ilceler: [...(c.target_ilceler ?? [])],
    target_bolgeler: [...(c.target_bolgeler ?? [])],
  });
  ilceDetaylari.value = c.hedef_ilce_detaylari ?? [];
  previewUrl.value = c.media_url || '';
  formOpen.value = true;
}
function closeForm() { formOpen.value = false; }

async function onPickFile(ev) {
  const file = ev.target.files?.[0];
  if (!file) return;
  try {
    saving.value = true;
    const data = await uploadMedia(file);
    form.media_url  = data.media_url ?? data.url ?? '';
    form.object_key = data.object_key ?? '';
    previewUrl.value = form.media_url;
  } catch (e) {
    toast.error(e?.response?.data?.error || 'Görsel yüklenemedi.');
  } finally { saving.value = false; ev.target.value = ''; }
}


// ── Kayıt ─────────────────────────────────────────────────────────────────────

async function save() {
  if (!form.name.trim()) { toast.warning('Kampanya adı zorunludur.'); return; }
  if (!form.media_url)   { toast.warning('Görsel yükleyin.'); return; }
  if (!form.start_at || !form.end_at) { toast.warning('Tarih aralığı zorunludur.'); return; }
  if (new Date(form.end_at) <= new Date(form.start_at)) {
    toast.warning('Bitiş tarihi başlangıçtan sonra olmalıdır.'); return;
  }
  if (!form.target_pharmacies.length && !form.target_iller.length && !form.target_ilceler.length && !form.target_bolgeler.length) {
    toast.warning('En az bir hedef seçin: bölge, il, ilçe veya eczane.'); return;
  }

  const payload = {
    name: form.name,
    media_url: form.media_url,
    object_key: form.object_key || undefined,
    start_at: new Date(form.start_at).toISOString(),
    end_at:   new Date(form.end_at).toISOString(),
    duration_seconds: Number(form.duration_seconds),
    is_active: form.is_active,
    target_pharmacies: form.target_pharmacies,
    target_iller:      form.target_iller,
    target_ilceler:    form.target_ilceler,
    target_bolgeler:   form.target_bolgeler,
  };

  saving.value = true;
  try {
    if (editingId.value) {
      await http.patch(`/api/campaigns/v2/pharmacy-campaigns/${editingId.value}/`, payload);
      toast.success('Kampanya güncellendi.');
    } else {
      await http.post('/api/campaigns/v2/pharmacy-campaigns/', payload);
      toast.success('Kampanya oluşturuldu.');
    }
    formOpen.value = false;
    await load();
  } catch (e) {
    toast.error(e?.response?.data?.detail || JSON.stringify(e?.response?.data || {}) || 'Kayıt başarısız.');
  } finally { saving.value = false; }
}

async function remove(c) {
  const ok = await confirm({
    title: 'Kampanya Sil',
    message: `"${c.name}" kampanyası kalıcı olarak silinecek.`,
    confirmLabel: 'Evet, Sil',
    variant: 'danger',
  });
  if (!ok) return;
  try {
    await http.delete(`/api/campaigns/v2/pharmacy-campaigns/${c.id}/`);
    toast.success('Kampanya silindi.');
    await load();
  } catch (e) { toast.error(e?.response?.data?.detail || 'Silme başarısız.'); }
}

function fmtDate(d) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('tr-TR', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function targetSummary(c) {
  const parts = [];
  if (c.target_pharmacies?.length) parts.push(`${c.target_pharmacies.length} eczane`);
  if (c.target_iller?.length)      parts.push(`${c.target_iller.length} il`);
  if (c.target_ilceler?.length)    parts.push(`${c.target_ilceler.length} ilçe`);
  if (c.target_bolgeler?.length)   parts.push(`${c.target_bolgeler.length} bölge`);
  return parts.join(', ') || '—';
}

const fmtSayi = (v) => Number(v || 0).toLocaleString('tr-TR');

// ── Gösterim raporu (söz verilmez; yalnız takip) ──────────────────────────────
const rapor = reactive({ acik: false, yukleniyor: false, kampanya: null, veri: null });

async function raporAc(c) {
  Object.assign(rapor, { acik: true, yukleniyor: true, kampanya: c, veri: null });
  try {
    const { data } = await http.get(`/api/campaigns/v2/pharmacy-campaigns/${c.id}/rapor/`);
    rapor.veri = data;
  } catch { rapor.acik = false; } finally { rapor.yukleniyor = false; }
}

const grafikGunleri = computed(() => (rapor.veri?.gunluk || []).map((g) => ({
  gun: g.gun, deger: g.toplam,
  satirlar: [`${fmtSayi(g.toplam)} gösterim`, `Üst şerit ${fmtSayi(g.serit)}`, `Bekleme ekranı ${fmtSayi(g.bekleme)}`],
})));
const gunEtiketi = (g) => new Date(`${g}T00:00:00`).toLocaleDateString('tr-TR', { day: '2-digit', month: 'short' });

function raporExcel() {
  const v = rapor.veri;
  const c = rapor.kampanya;
  if (!v || !c) return;
  const wb = XLSX.utils.book_new();
  const sayfa = (adi, satirlar) => XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(satirlar), adi);
  sayfa('Özet', [
    ['Kampanya', c.name], ['Başlangıç', fmtDate(c.start_at)], ['Bitiş', fmtDate(c.end_at)],
    ['Toplam gösterim', v.ozet.toplam], ['Üst şerit', v.ozet.serit], ['Bekleme ekranı', v.ozet.bekleme],
    ['Son 7 gün', v.ozet.son_7_gun], ['Gösterilen eczane', v.ozet.eczane_sayisi],
  ]);
  sayfa('Günlük', [['Gün', 'Toplam', 'Üst şerit', 'Bekleme ekranı'], ...v.gunluk.map((g) => [g.gun, g.toplam, g.serit, g.bekleme])]);
  sayfa('Eczaneler', [['Eczane', 'İl', 'Toplam', 'Üst şerit', 'Bekleme ekranı'], ...v.eczaneler.map((e) => [e.ad, e.il, e.toplam, e.serit, e.bekleme])]);
  XLSX.writeFile(wb, `eczaci-ekran-${c.name.replace(/[^\p{L}\p{N}]+/gu, '-')}.xlsx`);
}
</script>

<template>
  <div class="ph-camp-root">
    <!-- Başlık -->
    <div class="eisa-panel">
      <div class="eisa-panel-header">
        <h2 class="eisa-panel-title"><i class="fa-solid fa-prescription-bottle-medical"></i> Eczacı Paneli Kampanyaları</h2>
        <button class="eisa-btn eisa-btn-cta" @click="openCreate">
          <i class="fa-solid fa-plus"></i> Yeni Kampanya
        </button>
      </div>

      <div class="eisa-panel-body">
        <p class="ph-desc">Eczacı panelinde gösterilen kampanyalar. Kiosk playlist sisteminden bağımsızdır; gösterim sözü verilmez, kaç kez gösterildiği takip edilir.</p>

        <div v-if="loading" class="ph-loading">
          <i class="fa-solid fa-spinner fa-spin"></i> Yükleniyor…
        </div>

        <table v-else class="eisa-table">
          <thead>
            <tr>
              <th class="ph-thumb-col">Görsel</th>
              <th>Kampanya Adı</th>
              <th>Başlangıç</th>
              <th>Bitiş</th>
              <th>Süre</th>
              <th>Hedef</th>
              <th class="ph-num-col">Gösterim</th>
              <th>Durum</th>
              <th class="actions-col"></th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="!campaigns.length">
              <td colspan="9" class="empty-row">Henüz kampanya yok.</td>
            </tr>
            <tr v-for="c in campaigns" :key="c.id">
              <td>
                <div class="ph-thumb">
                  <img v-if="c.media_url" :src="c.media_url" :alt="c.name" />
                  <i v-else class="fa-solid fa-image ph-thumb-placeholder"></i>
                </div>
              </td>
              <td><span class="eisa-cell-name">{{ c.name }}</span></td>
              <td class="cell-muted">{{ fmtDate(c.start_at) }}</td>
              <td class="cell-muted">{{ fmtDate(c.end_at) }}</td>
              <td class="cell-muted">{{ c.duration_seconds }} sn</td>
              <td class="cell-muted small">{{ targetSummary(c) }}</td>
              <td class="ph-num-col" :title="`Üst şerit ${fmtSayi(c.gosterim?.serit)} · Bekleme ekranı ${fmtSayi(c.gosterim?.bekleme)}`">
                <strong>{{ fmtSayi(c.gosterim?.toplam) }}</strong>
                <span class="cell-muted small ph-son7">son 7 gün {{ fmtSayi(c.gosterim?.son_7_gun) }}</span>
              </td>
              <td>
                <span class="eisa-pill" :class="c.is_active ? 'eisa-pill-success' : 'eisa-pill-muted'">
                  {{ c.is_active ? 'Aktif' : 'Pasif' }}
                </span>
              </td>
              <td>
                <div class="cell-actions">
                  <button class="eisa-icon-btn" title="Gösterim raporu" aria-label="Gösterim raporu" @click="raporAc(c)">
                    <i class="fa-solid fa-chart-column"></i>
                  </button>
                  <button class="eisa-icon-btn" title="Düzenle" @click="openEdit(c)">
                    <i class="fa-solid fa-pen"></i>
                  </button>
                  <button class="eisa-icon-btn danger" title="Sil" @click="remove(c)">
                    <i class="fa-solid fa-trash"></i>
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Gösterim raporu -->
    <Teleport to="body">
      <div v-if="rapor.acik" class="eisa-modal-backdrop">
        <div class="eisa-modal ph-rapor" role="dialog" aria-modal="true" :aria-label="`${rapor.kampanya?.name} gösterim raporu`">
          <div class="eisa-modal-header">
            <div class="ph-rapor-head">
              <span class="ph-rapor-icon"><i class="fa-solid fa-chart-column"></i></span>
              <div><h3 class="eisa-modal-title">Gösterim Raporu</h3><p class="ph-rapor-sub">{{ rapor.kampanya?.name }}</p></div>
            </div>
            <button class="eisa-modal-close" aria-label="Kapat" @click="rapor.acik = false"><i class="fa-solid fa-xmark"></i></button>
          </div>
          <div class="eisa-modal-body">
            <div v-if="rapor.yukleniyor" class="ph-loading"><i class="fa-solid fa-spinner fa-spin"></i> Yükleniyor…</div>
            <template v-else-if="rapor.veri">
              <div class="ph-rapor-kpis">
                <div><span>Toplam gösterim</span><strong>{{ fmtSayi(rapor.veri.ozet.toplam) }}</strong><small>{{ fmtSayi(rapor.veri.ozet.eczane_sayisi) }} eczanede</small></div>
                <div><span>Üst şerit</span><strong>{{ fmtSayi(rapor.veri.ozet.serit) }}</strong><small>sayfa üstündeki şerit</small></div>
                <div><span>Bekleme ekranı</span><strong>{{ fmtSayi(rapor.veri.ozet.bekleme) }}</strong><small>90 sn işlem yapılmayınca</small></div>
                <div><span>Son 7 gün</span><strong>{{ fmtSayi(rapor.veri.ozet.son_7_gun) }}</strong><small>toplam gösterim</small></div>
              </div>

              <section class="ph-rapor-bolum">
                <h4 class="ph-rapor-baslik">Günlük gösterim</h4>
                <GunlukGosterimGrafigi :gunler="grafikGunleri" />
              </section>

              <section class="ph-rapor-bolum">
                <h4 class="ph-rapor-baslik">En çok gösterim alan 10 eczane</h4>
                <div class="eisa-table-wrap"><table class="eisa-table">
                  <thead><tr><th>Eczane</th><th>İl</th><th class="ph-num-col">Üst şerit</th><th class="ph-num-col">Bekleme</th><th class="ph-num-col">Toplam</th></tr></thead>
                  <tbody>
                    <tr v-for="e in rapor.veri.eczaneler" :key="e.eczane_id"><td>{{ e.ad }}</td><td>{{ e.il }}</td><td class="ph-num-col">{{ fmtSayi(e.serit) }}</td><td class="ph-num-col">{{ fmtSayi(e.bekleme) }}</td><td class="ph-num-col"><strong>{{ fmtSayi(e.toplam) }}</strong></td></tr>
                    <tr v-if="!rapor.veri.eczaneler.length"><td colspan="5" class="cell-muted">Henüz gösterim yok.</td></tr>
                  </tbody>
                </table></div>
              </section>

              <section v-if="rapor.veri.gunluk.length" class="ph-rapor-bolum">
                <details>
                  <summary class="ph-rapor-baslik">Günlük tablo</summary>
                  <div class="eisa-table-wrap"><table class="eisa-table">
                    <thead><tr><th>Gün</th><th class="ph-num-col">Üst şerit</th><th class="ph-num-col">Bekleme</th><th class="ph-num-col">Toplam</th></tr></thead>
                    <tbody><tr v-for="g in rapor.veri.gunluk" :key="g.gun"><td>{{ gunEtiketi(g.gun) }}</td><td class="ph-num-col">{{ fmtSayi(g.serit) }}</td><td class="ph-num-col">{{ fmtSayi(g.bekleme) }}</td><td class="ph-num-col">{{ fmtSayi(g.toplam) }}</td></tr></tbody>
                  </table></div>
                </details>
              </section>
            </template>
          </div>
          <div class="eisa-modal-footer">
            <button class="eisa-btn eisa-btn-ghost" :disabled="!rapor.veri" @click="raporExcel"><i class="fa-solid fa-file-excel fa-fw"></i><span>Excel</span></button>
            <button class="eisa-btn" @click="rapor.acik = false">Kapat</button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- Form Modal -->
    <Teleport to="body">
      <div v-if="formOpen" class="eisa-modal-backdrop">
        <div class="eisa-modal ph-form-modal">
          <div class="eisa-modal-header">
            <h3 class="eisa-modal-title">{{ editingId ? 'Kampanya Düzenle' : 'Yeni Kampanya' }}</h3>
            <button class="eisa-modal-close" @click="closeForm"><i class="fa-solid fa-xmark"></i></button>
          </div>
          <div class="eisa-modal-body">
            <div class="eisa-form-grid">
              <!-- Ad -->
              <div class="eisa-form-row eisa-form-row-full">
                <label class="eisa-field-label">Kampanya Adı *</label>
                <input v-model="form.name" class="eisa-field" placeholder="Kampanya adı" />
              </div>

              <!-- Görsel -->
              <div class="eisa-form-row eisa-form-row-full">
                <label class="eisa-field-label">Yatay Görsel *</label>
                <div v-if="previewUrl" class="ph-preview">
                  <img :src="previewUrl" alt="Önizleme" />
                  <button class="eisa-icon-btn danger ph-preview-rm" title="Kaldır" @click="form.media_url=''; previewUrl=''">
                    <i class="fa-solid fa-trash"></i>
                  </button>
                </div>
                <label v-else class="upload">
                  <input type="file" accept="image/*" @change="onPickFile" :disabled="saving" />
                  <span><i class="fa-solid fa-cloud-arrow-up"></i> Görsel seç</span>
                </label>
              </div>

              <!-- Tarihler -->
              <div class="eisa-form-row">
                <label class="eisa-field-label">Başlangıç *</label>
                <input v-model="form.start_at" type="datetime-local" class="eisa-field" />
              </div>
              <div class="eisa-form-row">
                <label class="eisa-field-label">Bitiş *</label>
                <input v-model="form.end_at" type="datetime-local" class="eisa-field" />
              </div>

              <!-- Süre -->
              <div class="eisa-form-row">
                <label class="eisa-field-label">Gösterim Süresi</label>
                <select v-model.number="form.duration_seconds" class="eisa-field">
                  <option :value="15">15 saniye</option>
                  <option :value="30">30 saniye</option>
                  <option :value="60">60 saniye</option>
                </select>
              </div>

              <!-- Aktif -->
              <div class="eisa-form-row eisa-toggle-row">
                <label class="eisa-toggle">
                  <input v-model="form.is_active" type="checkbox" />
                  <span>Aktif</span>
                </label>
              </div>

              <!-- Hedefleme: tüm sponsorluklarda ortak kural -->
              <div class="eisa-form-row eisa-form-row-full">
                <HedeflemeSecici
                  v-model:eczaneler="form.target_pharmacies" v-model:iller="form.target_iller"
                  v-model:ilceler="form.target_ilceler" v-model:bolgeler="form.target_bolgeler"
                  :ilce-detaylari="ilceDetaylari" bos-aciklama="En az bir hedef seçin."
                />
              </div>            </div>
          </div>
          <div class="eisa-modal-footer">
            <button class="eisa-btn eisa-btn-ghost" @click="closeForm">İptal</button>
            <button class="eisa-btn eisa-btn-cta" @click="save" :disabled="saving">
              <i class="fa-solid fa-check"></i> {{ saving ? 'Kaydediliyor…' : 'Kaydet' }}
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
.ph-num-col { text-align: right; white-space: nowrap; }
.ph-son7 { display: block; }

/* Gösterim raporu — Teleport edilen modal .eisa-page token'larını miras almaz. */
.ph-rapor { --border: #D9E1EA; --surface: #FFFFFF; --faint: #F8FAFC; --text: #111827; --muted: #6B7280; --accent: #B1121B; max-width: 920px; width: 95%; max-height: 92vh; }
.ph-rapor .eisa-table-wrap { min-height: 0; }
.ph-rapor-head { display: flex; align-items: center; gap: .75rem; min-width: 0; }
.ph-rapor-icon { width: 36px; height: 36px; border-radius: 10px; background: #FEF2F2; color: #B1121B; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; }
.ph-rapor-sub { margin: .1rem 0 0; font-size: .76rem; color: #6B7280; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 520px; }
.ph-rapor-kpis { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: .6rem; margin-bottom: 1rem; }
.ph-rapor-kpis div { display: flex; flex-direction: column; gap: .1rem; padding: .7rem .8rem; border: 1px solid #E5EBF1; border-radius: 12px; }
.ph-rapor-kpis span { font-size: .68rem; font-weight: 600; letter-spacing: .04em; text-transform: uppercase; color: #6B7280; }
.ph-rapor-kpis strong { font-size: 1.1rem; color: #111827; }
.ph-rapor-kpis small { font-size: .72rem; color: #6B7280; }
.ph-rapor-bolum { margin-top: 1.25rem; }
.ph-rapor-baslik { margin: 0; font-size: .95rem; font-weight: 700; color: #111827; }
.ph-rapor-bolum summary { cursor: pointer; margin-bottom: .5rem; }
@media (max-width: 760px) {
  .ph-rapor-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
.ph-camp-root { padding: 1.5rem; }
.ph-desc { font-size: .875rem; color: #6B7280; margin: 0 0 1rem; }
.ph-loading { text-align: center; padding: 2rem; color: #6B7280; }
.ph-form-modal { max-width: 660px; }

/* Grid thumbnail — sabit, satır boyutunu bozmaz */
.ph-thumb-col { width: 136px; }
.ph-thumb {
  width: 120px;
  height: 68px;
  border-radius: 6px;
  overflow: hidden;
  background: #F4F3EF;
  border: 1px solid #E5E3DF;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.ph-thumb img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  max-width: 100%;
  display: block;
}
.ph-thumb-placeholder { font-size: 1.1rem; color: #9CA3AF; }

/* Önizleme görsel (form içi) */
.ph-preview {
  position: relative;
  width: 100%;
  max-height: 160px;
  overflow: hidden;
  border-radius: 8px;
  border: 1px solid #E5E3DF;
}
.ph-preview img { width: 100%; height: 160px; object-fit: contain; background: #F4F3EF; }
.ph-preview-rm {
  position: absolute;
  top: 6px;
  right: 6px;
}


.upload {
  display: flex; align-items: center; gap: .5rem;
  padding: .65rem 1rem;
  border: 2px dashed #D1D5DB; border-radius: 10px;
  cursor: pointer; font-size: .875rem; color: #6B7280;
  transition: border-color .15s, color .15s;
}
.upload:hover { border-color: #B1121B; color: #B1121B; }
.upload input { display: none; }
</style>
