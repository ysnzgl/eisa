/** Danışma (QR oturumu) kuralları ve kaydı. Ekrandan bağımsızdır; kurallar eski QrSessionCard ile aynıdır. */
import { computed, ref } from 'vue';
import { completeSession, markSessionReviewed } from '../services/analytics';
import { http } from '../services/api';

export const DURUM_ADI = { 0: 'Sonuç bekliyor', 1: 'Okutuldu, sonuç bekliyor', 2: 'Satış yapıldı', 3: 'Satış yapılmadı' };
export const sonuclu = (o) => [2, 3].includes(Number(o?.status));
/** Grafiklerdeki ortak ad: sold | not_sold | pending */
export const sonucAdi = (o) => ({ 2: 'sold', 3: 'not_sold' })[Number(o?.status)] ?? 'pending';
export const konuAdi = (o) => (o.oturum_tipi === 'OZEL_DANISMANLIK' ? o.danisma_kategorisi_detay?.ad || o.danisma_kategorisi_adi : o.kategori_detay?.ad || o.kategori_adi) || 'Konu belirtilmedi';
/** Sunucudaki tanım aksansızdır. */
export const cinsiyetAdi = (o) => { const ad = o.cinsiyet_detay?.ad || o.cinsiyet_ad; return ad === 'Kadin' ? 'Kadın' : ad; };
export const kisiAdi = (o) => [o.yas_araligi_detay?.ad || o.yas_araligi_ad, cinsiyetAdi(o)].filter(Boolean).join(', ') || 'Yaş ve cinsiyet belirtilmedi';

/** Kayıt engelini döndürür; engel yoksa boş metin. */
export function kayitEngeli(oturum, sonuc, secili, not) {
  if (sonuc === 'sold' && oturum.oturum_tipi !== 'OZEL_DANISMANLIK' && !secili.length && !not.trim()) return 'En az bir etken madde seçin ya da danışma notu yazın.';
  if (sonuc === 'not_sold' && secili.length) return 'Etken madde seçiliyken "Satış yapmadım" kaydedilemez. Önce seçimi temizleyin.';
  return '';
}

export async function oturumGetir(qr) {
  const { data } = await http.get('/api/analytics/sessions/', { params: { qr_kodu: qr }, __silent: true });
  const o = Array.isArray(data) ? data[0] : Array.isArray(data?.results) ? data.results[0] : data;
  if (!o) throw Object.assign(new Error('yok'), { response: { status: 404 } });
  return o;
}

let katalogIstegi = null;
const katalogGetir = () => (katalogIstegi ??= http.get('/api/products/ingredients/')
  .then(({ data }) => (Array.isArray(data) ? data : data?.results ?? []))
  .catch((e) => { katalogIstegi = null; throw e; }));

export function useDanisma() {
  const oturum = ref(null), yukleniyor = ref(false), kaydediliyor = ref(false), hata = ref(''), secili = ref([]), not = ref(''), katalog = ref([]);
  const maddeler = computed(() => {
    const o = oturum.value; if (!o) return [];
    if (o.onerilen_etken_madde_detaylari?.length) return o.onerilen_etken_madde_detaylari.map((m) => ({ ...m, ekleyen: m.source === 'PHARMACIST_ADDED' }));
    return (o.onerilen_etken_maddeler ?? []).map((m) => ({ id: m?.id ?? null, ad: m?.ad ?? m, ekleyen: false }));
  });
  /** Satışsız kapanan danışma sonradan satışa çevrilebilir. */
  const duzenlenir = computed(() => Boolean(oturum.value?.tamamlandi) && (!oturum.value.danisma_tamamlandi || Number(oturum.value.status) === 3));
  const kilitli = computed(() => duzenlenir.value && !sonuclu(oturum.value));

  let sira = 0;
  async function yukle(qr) {
    const benim = ++sira;
    oturum.value = null; hata.value = ''; secili.value = []; not.value = ''; yukleniyor.value = true;
    try {
      const o = await oturumGetir(qr), okundu = await markSessionReviewed(o.id);
      if (benim !== sira) return;
      oturum.value = { ...o, ...okundu.data }; not.value = oturum.value.danisma_notu ?? '';
      if (duzenlenir.value) katalog.value = await katalogGetir().catch(() => []);
    } catch (e) {
      if (benim === sira) hata.value = [403, 404].includes(e?.response?.status) ? 'Bu danışma bulunamadı ya da eczanenize ait değil.' : 'Danışma ayrıntısı alınamadı. Tekrar deneyin.';
    } finally { if (benim === sira) yukleniyor.value = false; }
  }
  /** Başarılıysa güncel oturumu, değilse null döndürür; neden `hata` içindedir. */
  async function kaydet(sonuc) {
    if (kaydediliyor.value) return null;
    hata.value = kayitEngeli(oturum.value, sonuc, secili.value, not.value);
    if (hata.value) return null;
    kaydediliyor.value = true;
    try {
      const { data } = await completeSession(oturum.value.id, not.value, sonuc, secili.value);
      return (oturum.value = { ...oturum.value, ...data });
    } catch (e) { hata.value = e?.response?.data?.detail || 'Sonuç kaydedilemedi. Tekrar deneyin.'; return null; } finally { kaydediliyor.value = false; }
  }
  return { oturum, yukleniyor, kaydediliyor, hata, secili, not, katalog, maddeler, duzenlenir, kilitli, yukle, kaydet };
}
