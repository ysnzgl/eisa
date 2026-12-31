/**
 * Görüş ve Destek Yönetimi: bütün eczanelerin talepleri, süzgeçler, konuşma geçmişi, yorum ve durum değiştirme.
 * Yorum ve durum değişikliği menüdeki yeni destek sayısını etkileyebilir; işlem sonrası rozet yenilenir.
 */
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { toast } from 'vue-sonner';
import { http } from '../services/api';

export const SAYFA_BOYU = 20;
export const YORUM_EN_COK = 1000;
export const DURUM_TONU = { YENI: 'vurgu', INCELENIYOR: 'dikkat', YANITLANDI: 'olumlu', KAPATILDI: 'notr' };
const bosSuzgec = () => ({ eczane_id: null, talep_turu_kod: '', alan_kod: '', alt_konu_kod: '', durum_kod: '', baslangic_tarihi: '', bitis_tarihi: '', talep_no: '' });
const rozetiYenile = () => window.dispatchEvent(new Event('eisa-nav-badges-refresh'));

export function useDestekYonetimi() {
  const params = ref([]), eczaneler = ref([]);
  const secenek = (grup) => computed(() => params.value.filter((p) => p.grup === grup).map((p) => ({ ...p, deger: p.kod, ad: p.ad })));
  const talepTurleri = secenek('TALEP_TURU'), alanlar = secenek('ALAN'), durumlar = secenek('DURUM'), altKonular = secenek('ALT_KONU');
  const filters = reactive(bosSuzgec());
  const altKonuSecenekleri = computed(() => {
    const alanId = filters.alan_kod ? alanlar.value.find((a) => a.kod === filters.alan_kod)?.id : null;
    return alanId ? altKonular.value.filter((p) => p.ust_parametre_id === alanId) : altKonular.value;
  });
  const eczaneSecenekleri = computed(() => eczaneler.value.map((e) => ({ deger: e.id, ad: e.ad, alt: `${e.il_adi || ''} / ${e.ilce_adi || ''}` })));
  watch(() => filters.alan_kod, () => { filters.alt_konu_kod = ''; });
  const clearFilters = () => Object.assign(filters, bosSuzgec());

  const talepler = ref([]), listLoading = ref(false), listTotal = ref(0), listPage = ref(1), listeHatasi = ref('');
  let istek = 0;
  async function loadTalepler() {
    const sira = ++istek;
    listLoading.value = true; listeHatasi.value = '';
    try {
      const q = { page: listPage.value, page_size: SAYFA_BOYU };
      for (const [k, v] of Object.entries(filters)) if (v) q[k] = k === 'talep_no' ? v.trim() : v;
      const { data } = await http.get('/api/destek/talepler/', { params: q });
      if (sira !== istek) return;
      talepler.value = data.results ?? []; listTotal.value = data.count ?? 0;
    } catch { if (sira === istek) listeHatasi.value = 'Talepler yüklenemedi. Tekrar deneyin.'; } finally { if (sira === istek) listLoading.value = false; }
  }
  watch(filters, () => { if (listPage.value === 1) loadTalepler(); else listPage.value = 1; }, { deep: true });
  watch(listPage, loadTalepler);

  const detailOpen = ref(false), detailLoading = ref(false), detail = ref(null), yeniYorum = ref(''), yorumSaving = ref(false), durumSecilen = ref(''), durumSaving = ref(false);
  watch(yeniYorum, (v) => { if (v.length > YORUM_EN_COK) yeniYorum.value = v.slice(0, YORUM_EN_COK); });
  async function openDetail(talep) {
    detailOpen.value = true; detailLoading.value = true; yeniYorum.value = ''; detail.value = null;
    try {
      const { data } = await http.get(`/api/destek/talepler/${talep.id}/`);
      detail.value = data; durumSecilen.value = data.durum_kod;
    } catch { detailOpen.value = false; } finally { detailLoading.value = false; }
  }
  function closeDetail() { if (!yorumSaving.value && !durumSaving.value) detailOpen.value = false; }
  async function sendYorum() {
    if (!yeniYorum.value.trim() || yorumSaving.value) return;
    yorumSaving.value = true;
    try {
      await http.post(`/api/destek/talepler/${detail.value.id}/yorum-ekle/`, { yorum_metni: yeniYorum.value.trim() });
      yeniYorum.value = '';
      const { data } = await http.get(`/api/destek/talepler/${detail.value.id}/`);
      detail.value = data; durumSecilen.value = data.durum_kod;
      loadTalepler(); rozetiYenile();
      toast.success('Yorum eklendi.');
    } catch { /* api.js hata bildirimini gösterir */ } finally { yorumSaving.value = false; }
  }
  async function changeDurum() {
    if (!durumSecilen.value || durumSecilen.value === detail.value.durum_kod || durumSaving.value) return;
    durumSaving.value = true;
    try {
      const { data } = await http.patch(`/api/destek/talepler/${detail.value.id}/durum-degistir/`, { durum_kod: durumSecilen.value });
      detail.value.durum_kod = data.durum_kod; detail.value.durum_ad = data.durum_ad;
      loadTalepler(); rozetiYenile();
      toast.success('Durum güncellendi.');
    } catch { /* api.js hata bildirimini gösterir */ } finally { durumSaving.value = false; }
  }
  const ozet = computed(() => (detail.value ? [detail.value.eczane_adi, detail.value.talep_turu_ad, detail.value.alan_ad, detail.value.alt_konu_ad, detail.value.kiosk_ad && `Kiosk: ${detail.value.kiosk_ad}`].filter(Boolean).join(' · ') : ''));

  onMounted(async () => {
    loadTalepler();
    const [p, e] = await Promise.allSettled([http.get('/api/destek/parametreler/'), http.get('/api/pharmacies/')]);
    if (p.value) params.value = p.value.data ?? [];
    if (e.value) eczaneler.value = Array.isArray(e.value.data) ? e.value.data : e.value.data?.results ?? [];
  });

  return {
    talepTurleri, alanlar, durumlar, altKonuSecenekleri, eczaneSecenekleri, filters, clearFilters,
    talepler, listLoading, listTotal, listPage, listeHatasi, loadTalepler,
    detailOpen, detailLoading, detail, yeniYorum, yorumSaving, durumSecilen, durumSaving, ozet, openDetail, closeDetail, sendYorum, changeDurum,
  };
}
