/** Eczacının Görüş ve Destek talepleri: liste, yeni talep ve yazışma. */
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { toast } from 'vue-sonner';
import { http } from '../services/api';

export const ACIKLAMA_SINIRI = 1000;
export const DURUM_TONU = { YENI: 'vurgu', INCELENIYOR: 'dikkat', YANITLANDI: 'olumlu', KAPATILDI: 'notr' };
const bosForm = () => ({ talep_turu_id: '', alan_id: '', alt_konu_id: '', kiosk_id: null, aciklama: '' });
const ayni = (a, b) => a !== '' && a !== null && a !== undefined && String(a) === String(b);

export function useEczaciDestek() {
  const parametreler = ref([]);
  const grup = (g) => computed(() => parametreler.value.filter((p) => p.grup === g).map((p) => ({ ...p, deger: p.id })));
  const talepTurleri = grup('TALEP_TURU'), alanlar = grup('ALAN'), altKonular = grup('ALT_KONU');

  const talepler = ref([]), yukleniyor = ref(false), filtre = ref('acik'), toplam = ref(0), sayfa = ref(1);
  async function talepleriGetir() {
    yukleniyor.value = true;
    try {
      const params = { page: sayfa.value, page_size: 20 };
      if (filtre.value) params.durum_kategori = filtre.value;
      const { data } = await http.get('/api/destek/talepler/', { params });
      talepler.value = data?.results ?? data ?? []; toplam.value = data?.count ?? talepler.value.length;
    } catch { /* hata mesajını istek katmanı gösterir */ } finally { yukleniyor.value = false; }
  }
  watch(filtre, () => { sayfa.value = 1; talepleriGetir(); });
  function sayfaSec(s) { sayfa.value = s; talepleriGetir(); }

  const kiosklar = ref([]);
  const kioskSecenekleri = computed(() => kiosklar.value.map((k) => ({ deger: k.id, ad: k.ad, alt: k.eczane_adi || '' })));
  async function kiosklariGetir() {
    try { const { data } = await http.get('/api/pharmacies/me/dashboard/', { __silent: true }); kiosklar.value = Array.isArray(data?.kiosklar) ? data.kiosklar : []; } catch { /* kiosk seçimi isteğe bağlıdır */ }
  }

  const formAcik = ref(false), gonderiliyor = ref(false), form = reactive(bosForm());
  const alanAltKonulari = computed(() => (form.alan_id === '' ? [] : altKonular.value.filter((p) => ayni(p.ust_parametre_id, form.alan_id))));
  const secilenAlan = computed(() => alanlar.value.find((a) => ayni(a.id, form.alan_id)));
  const secilenAltKonu = computed(() => altKonular.value.find((a) => ayni(a.id, form.alt_konu_id)));
  const kioskGoster = computed(() => secilenAlan.value?.kod === 'KIOSK');
  const kioskZorunlu = computed(() => secilenAltKonu.value?.kod === 'KIOSK_CIHAZ' && kiosklar.value.length > 1);
  watch(() => form.alan_id, () => { form.alt_konu_id = ''; form.kiosk_id = null; });
  watch(() => form.aciklama, (m) => { if (m.length > ACIKLAMA_SINIRI) form.aciklama = m.slice(0, ACIKLAMA_SINIRI); });
  function formuAc() { Object.assign(form, bosForm()); formAcik.value = true; }

  async function gonder() {
    if (gonderiliyor.value) return;
    if (!form.talep_turu_id || !form.alan_id || !form.alt_konu_id || !form.aciklama.trim() || (kioskGoster.value && kioskZorunlu.value && !form.kiosk_id)) {
      toast.error('Lütfen zorunlu alanları doldurun.'); return;
    }
    gonderiliyor.value = true;
    try {
      await http.post('/api/destek/talepler/', {
        talep_turu_id: Number(form.talep_turu_id), alan_id: Number(form.alan_id), alt_konu_id: Number(form.alt_konu_id),
        kiosk_id: form.kiosk_id || null, aciklama: form.aciklama.trim(),
      });
      toast.success('Talebiniz oluşturuldu.');
      formAcik.value = false;
      if (filtre.value !== 'acik') filtre.value = 'acik'; else { sayfa.value = 1; talepleriGetir(); }
    } catch { /* hata mesajını istek katmanı gösterir */ } finally { gonderiliyor.value = false; }
  }

  const ayrintiAcik = ref(false), ayrintiYukleniyor = ref(false), ayrinti = ref(null), yorum = ref(''), yorumGonderiliyor = ref(false);
  watch(yorum, (m) => { if (m.length > ACIKLAMA_SINIRI) yorum.value = m.slice(0, ACIKLAMA_SINIRI); });
  async function ayrintiAc(talep) {
    ayrintiAcik.value = true; ayrintiYukleniyor.value = true; ayrinti.value = null; yorum.value = '';
    try { const { data } = await http.get(`/api/destek/talepler/${talep.id}/`); ayrinti.value = data; } catch { ayrintiAcik.value = false; } finally { ayrintiYukleniyor.value = false; }
  }
  async function yorumGonder() {
    const metin = yorum.value.trim();
    if (!metin || yorumGonderiliyor.value) return;
    yorumGonderiliyor.value = true;
    try {
      await http.post(`/api/destek/talepler/${ayrinti.value.id}/yorum-ekle/`, { yorum_metni: metin });
      yorum.value = '';
      const { data } = await http.get(`/api/destek/talepler/${ayrinti.value.id}/`);
      ayrinti.value = data;
      talepleriGetir();
      toast.success('Yanıtınız gönderildi.');
    } catch { /* hata mesajını istek katmanı gösterir */ } finally { yorumGonderiliyor.value = false; }
  }
  const mesajlar = computed(() => {
    const d = ayrinti.value; if (!d) return [];
    return [{ id: 'ilk', yazar: d.olusturan_adi, tarih: d.olusturulma_tarihi, metin: d.aciklama, destek: false },
      ...(d.yorumlar ?? []).map((y) => ({ id: y.id, yazar: y.yazar_adi, tarih: y.olusturulma_tarihi, metin: y.yorum_metni, destek: y.yazar_rol === 'superadmin' }))];
  });

  onMounted(async () => {
    const [p] = await Promise.allSettled([http.get('/api/destek/parametreler/'), talepleriGetir(), kiosklariGetir()]);
    if (p.status === 'fulfilled') parametreler.value = Array.isArray(p.value.data) ? p.value.data : p.value.data?.results ?? [];
  });

  return {
    talepTurleri, alanlar, alanAltKonulari, talepler, yukleniyor, filtre, toplam, sayfa, sayfaSec, kioskSecenekleri,
    formAcik, gonderiliyor, form, kioskGoster, kioskZorunlu, formuAc, gonder,
    ayrintiAcik, ayrintiYukleniyor, ayrinti, yorum, yorumGonderiliyor, ayrintiAc, yorumGonder, mesajlar, talepleriGetir,
  };
}
