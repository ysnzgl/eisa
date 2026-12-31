/**
 * Duyuru Yönetimi. Genel duyurular zamanlanır ve hedeflenir. Sistem nöbet uyarıları korumalıdır:
 * koşul, tarih, hedef ay ve aksiyon sunucuda sabittir; yalnız başlık, mesaj, aksiyon yazısı, seviye ve aktiflik değişir.
 */
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { toast } from 'vue-sonner';
import { http } from '../services/api';
import { useConfirm } from './useConfirm.js';

export const TEKRAR = [{ deger: 'ONCE', ad: 'Tek seferlik' }, { deger: 'DAILY', ad: 'Günlük' }, { deger: 'WEEKLY', ad: 'Haftalık' }, { deger: 'MONTHLY', ad: 'Aylık' }];
export const TEKRAR_ADI = Object.fromEntries(TEKRAR.map((t) => [t.deger, t.ad]));
export const SEVIYE = [{ deger: 'INFO', ad: 'Bilgilendirme' }, { deger: 'WARNING', ad: 'Uyarı' }, { deger: 'ACTION_REQUIRED', ad: 'İşlem gerekli' }];
export const AYLIK = [
  { deger: 'SPECIFIC_DAY', ad: 'Ayın belirli günü' }, { deger: 'DAY_RANGE', ad: 'Belirli gün aralığı' }, { deger: 'FIRST_N_DAYS', ad: 'İlk N günü' },
  { deger: 'LAST_N_DAYS', ad: 'Son N günü' }, { deger: 'LAST_WEEK', ad: 'Son haftası (son 7 gün)' },
];
export const HEDEF = [{ deger: 'ALL', ad: 'Tüm eczaneler' }, { deger: 'PROVINCE', ad: 'İl' }, { deger: 'DISTRICT', ad: 'İlçe' }, { deger: 'PHARMACY', ad: 'Eczane' }];
export const GUNLER = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'].map((ad, id) => ({ id, ad }));

const bosGenel = () => ({
  title: '', message: '', action_label: '', severity: 'INFO', active: true,
  recurrence: 'ONCE', start_date: new Date().toISOString().slice(0, 10), end_date: null,
  weekdays: [], monthly_mode: 'SPECIFIC_DAY', monthly_day_start: 1, monthly_day_end: null, monthly_day_count: null,
  target_scope: 'ALL', target_province: null, target_district: null, target_pharmacy: null,
});
const sayi = (v) => (v === '' || v === null || v === undefined ? null : Number(v));
const dizi = (d) => (Array.isArray(d) ? d : d?.results || []);

export function useDuyuruYonetimi() {
  const { confirm } = useConfirm();
  const items = ref([]), provinces = ref([]), districts = ref([]), pharmacies = ref([]);
  const selected = ref(null), formOpen = ref(false), districtProvince = ref(''), loading = ref(true), saving = ref(false), hata = ref(''), formHatasi = ref('');
  const form = reactive(bosGenel());
  let ilk = '';

  const isSystem = computed(() => selected.value?.kind === 'SYSTEM');
  const systemItems = computed(() => items.value.filter((i) => i.kind === 'SYSTEM'));
  const generalItems = computed(() => items.value.filter((i) => i.kind === 'GENERAL'));
  const baslik = computed(() => (isSystem.value ? 'Sistem Duyurusunu Düzenle' : selected.value ? 'Genel Duyuruyu Düzenle' : 'Yeni Genel Duyuru'));
  const ilSecenekleri = computed(() => provinces.value.map((i) => ({ deger: i.id, ad: i.ad })));
  const ilceSecenekleri = computed(() => districts.value.map((i) => ({ deger: i.id, ad: i.ad })));
  const eczaneSecenekleri = computed(() => pharmacies.value.map((p) => ({ deger: p.id, ad: p.ad, alt: `${p.ilce_adi || ''}/${p.il_adi || ''}` })));
  const degisti = computed(() => formOpen.value && JSON.stringify([form, districtProvince.value]) !== ilk);

  async function load() {
    loading.value = true; hata.value = '';
    try {
      const [{ data: a }, { data: il }, { data: ec }] = await Promise.all([http.get('/api/announcements/admin/'), http.get('/api/lookups/iller/'), http.get('/api/pharmacies/')]);
      items.value = dizi(a); provinces.value = dizi(il); pharmacies.value = dizi(ec);
    } catch { hata.value = 'Duyurular yüklenemedi. Tekrar deneyin.'; } finally { loading.value = false; }
  }
  function resetForm() { selected.value = null; districtProvince.value = ''; districts.value = []; formHatasi.value = ''; Object.assign(form, bosGenel()); }
  function anlik() { ilk = JSON.stringify([form, districtProvince.value]); }
  function newGeneral() { resetForm(); anlik(); formOpen.value = true; }
  async function closeForm(sormadan = false) {
    if (saving.value) return;
    if (!sormadan && degisti.value && !(await confirm({ title: 'Kaydedilmemiş Değişiklikler', message: 'Duyurudaki değişiklikler kaydedilmedi. Kapatılsın mı?', confirmLabel: 'Değişiklikleri At', variant: 'warning' }))) return;
    formOpen.value = false; resetForm();
  }
  async function loadDistricts() {
    if (!districtProvince.value) { districts.value = []; return; }
    try { const { data } = await http.get('/api/lookups/ilceler/', { params: { il: districtProvince.value } }); districts.value = dizi(data); } catch { districts.value = []; }
  }
  watch(districtProvince, loadDistricts);
  async function edit(item) {
    resetForm();
    selected.value = item;
    Object.assign(form, bosGenel(), item);
    districtProvince.value = item.target_district ? String(pharmacies.value.find((p) => p.ilce === item.target_district)?.il || '') : '';
    if (districtProvince.value) await loadDistricts();
    anlik();
    formOpen.value = true;
  }
  const gunleriYaz = (g) => { form.weekdays = [...new Set(g)].sort((a, b) => a - b); };

  function generalPayload() {
    const p = { ...form };
    ['id', 'kind', 'system_key', 'target_label', 'olusturulma_tarihi', 'guncellenme_tarihi', 'surum'].forEach((k) => delete p[k]);
    p.target_province = form.target_scope === 'PROVINCE' ? form.target_province : null;
    p.target_district = form.target_scope === 'DISTRICT' ? form.target_district : null;
    p.target_pharmacy = form.target_scope === 'PHARMACY' ? form.target_pharmacy : null;
    p.end_date ||= null;
    p.monthly_day_start = sayi(p.monthly_day_start); p.monthly_day_end = sayi(p.monthly_day_end); p.monthly_day_count = sayi(p.monthly_day_count);
    if (form.recurrence !== 'WEEKLY') p.weekdays = [];
    if (form.recurrence !== 'MONTHLY') { p.monthly_mode = ''; p.monthly_day_start = null; p.monthly_day_end = null; p.monthly_day_count = null; }
    return p;
  }
  function dogrula() {
    if (!form.title.trim()) return 'Başlık zorunludur.';
    if (form.title.length > 200) return 'Başlık en fazla 200 karakter olabilir.';
    if (!form.message.trim()) return 'Mesaj zorunludur.';
    if (isSystem.value) return (form.action_label || '').length > 80 ? 'Aksiyon butonu yazısı en fazla 80 karakter olabilir.' : '';
    if (!form.start_date) return 'Başlangıç tarihi zorunludur.';
    if (form.target_scope === 'PROVINCE' && !form.target_province) return 'İl seçin.';
    if (form.target_scope === 'DISTRICT' && (!districtProvince.value || !form.target_district)) return 'İl ve ilçe seçin.';
    if (form.target_scope === 'PHARMACY' && !form.target_pharmacy) return 'Eczane seçin.';
    return '';
  }
  async function save() {
    if (saving.value) return;
    formHatasi.value = dogrula();
    if (formHatasi.value) return;
    saving.value = true;
    try {
      if (isSystem.value) {
        await http.patch(`/api/announcements/admin/${selected.value.id}/`, { title: form.title, message: form.message, action_label: form.action_label, severity: form.severity, active: form.active });
      } else if (selected.value) await http.patch(`/api/announcements/admin/${selected.value.id}/`, generalPayload());
      else await http.post('/api/announcements/admin/', generalPayload());
      toast.success('Duyuru kaydedildi.');
      saving.value = false;
      await load();
      await closeForm(true);
    } catch (e) {
      toast.error(e?.response?.data?.detail || 'Duyuru kaydedilemedi.');
    } finally { saving.value = false; }
  }
  async function remove(item) {
    const ok = await confirm({ title: 'Duyuruyu Sil', message: `"${item.title}" duyurusu kalıcı olarak silinecek.`, confirmLabel: 'Evet, Sil', variant: 'danger' });
    if (!ok) return;
    try {
      await http.delete(`/api/announcements/admin/${item.id}/`);
      toast.success('Duyuru silindi.');
      await load();
    } catch { /* api.js hata bildirimini gösterir */ }
  }

  onMounted(load);
  return {
    items, selected, formOpen, districtProvince, loading, saving, hata, formHatasi, form, isSystem, systemItems, generalItems, baslik,
    ilSecenekleri, ilceSecenekleri, eczaneSecenekleri, load, newGeneral, closeForm, edit, gunleriYaz, save, remove,
  };
}
