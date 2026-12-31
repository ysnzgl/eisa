/** Web Sitesi › Sayfalar: liste, arama, sayfa oluşturma, taslak önizleme ve silme (sistem sayfaları korunur). */
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { toast } from 'vue-sonner';
import { humanError } from '../services/api';
import { createSayfa, deleteSayfa, listSayfalar, sayfaOnizleme } from '../services/website';
import { useConfirm } from './useConfirm';
import { sekmedeAc, uzunlukHatalari } from './webSitesiOrtak';
import {
  AYRILMIS_SLUGLAR, hataMesajlari, hatalariAgacaCevir, KORUMALI_SAYFALAR, SAYFA_DURUMLARI, SLUG_REGEX, slugOlustur,
} from './webSitesiForm';

export const sayfaYolu = (s) => (s.slug === 'anasayfa' ? '/' : `/${s.slug}`);
export const korumaliMi = (s) => KORUMALI_SAYFALAR.includes(s?.slug);
export const durumBilgisi = (d) => SAYFA_DURUMLARI[d] || { etiket: d || '—', ton: 'notr' };

export function useWebSitesiSayfalar() {
  const router = useRouter(), { confirm } = useConfirm();
  const sayfalar = ref([]), yukleniyor = ref(false), arama = ref(''), onizlenen = ref(null);
  const formAcik = ref(false), kaydediliyor = ref(false), form = reactive({ baslik: '', slug: '' }), slugElle = ref(false), hatalar = ref({});

  const filtreli = computed(() => {
    const q = arama.value.trim().toLocaleLowerCase('tr-TR');
    const liste = [...sayfalar.value].sort((a, b) => (a.sira ?? 0) - (b.sira ?? 0) || a.baslik.localeCompare(b.baslik, 'tr'));
    return q ? liste.filter((s) => `${s.baslik} ${s.slug}`.toLocaleLowerCase('tr-TR').includes(q)) : liste;
  });
  const ozet = computed(() => [
    { id: 'toplam', ad: 'Toplam', sayi: sayfalar.value.length },
    { id: 'yayinda', ad: 'Yayında', sayi: sayfalar.value.filter((s) => s.durum === 'yayinda').length },
    { id: 'taslak', ad: 'Taslak / Arşiv', sayi: sayfalar.value.filter((s) => s.durum !== 'yayinda').length },
    { id: 'degisti', ad: 'Yayınlanmamış Değişiklik', sayi: sayfalar.value.filter((s) => s.taslak_degisti).length },
  ]);

  async function yukle() {
    yukleniyor.value = true;
    try { sayfalar.value = await listSayfalar(); } catch { /* api.js hata bildirimini gösterir */ } finally { yukleniyor.value = false; }
  }
  onMounted(yukle);

  async function onizle(s) {
    onizlenen.value = s.id;
    try { await sekmedeAc(async () => (await sayfaOnizleme(s.id)).url); } finally { onizlenen.value = null; }
  }

  function yeniAc() { Object.assign(form, { baslik: '', slug: '' }); slugElle.value = false; hatalar.value = {}; formAcik.value = true; }
  watch(() => form.baslik, (b) => { if (!slugElle.value) form.slug = slugOlustur(b); });
  function slugYaz(v) { slugElle.value = true; form.slug = String(v).toLowerCase(); }

  function dogrula() {
    const h = uzunlukHatalari(form, { baslik: 160, slug: 80 });
    if (!form.baslik.trim()) h.baslik = ['Başlık zorunludur.'];
    if (!form.slug) h.slug = ['Slug zorunludur.'];
    else if (!SLUG_REGEX.test(form.slug)) h.slug = ['Yalnızca küçük harf (a-z), rakam ve tire kullanılabilir.'];
    else if (AYRILMIS_SLUGLAR.includes(form.slug)) h.slug = ['Bu adres sistem tarafından ayrılmıştır.'];
    else if (sayfalar.value.some((s) => s.slug === form.slug)) h.slug = ['Bu adresle bir sayfa zaten var.'];
    hatalar.value = h;
    return !Object.keys(h).length;
  }

  async function olustur() {
    if (kaydediliyor.value || !dogrula()) return;
    kaydediliyor.value = true;
    try {
      const yeni = await createSayfa({ baslik: form.baslik.trim(), slug: form.slug, seo_baslik: '', seo_aciklama: '', og_gorsel: null, sira: sayfalar.value.length });
      toast.success('Sayfa oluşturuldu.');
      formAcik.value = false;
      if (yeni?.id) router.push(`/admin/web-sitesi/sayfalar/${yeni.id}`); else yukle();
    } catch (e) {
      if (e?.response?.status === 400) {
        hatalar.value = hatalariAgacaCevir(e.response.data) || {};
        toast.error(hataMesajlari(hatalar.value.detail)[0] || 'Sayfa oluşturulamadı; alanları kontrol edin.');
      } else toast.error(humanError(e));
    } finally { kaydediliyor.value = false; }
  }

  async function sil(s) {
    if (korumaliMi(s)) return;
    const ok = await confirm({ title: 'Sayfayı Sil', message: `"${s.baslik}" (/${s.slug}) sayfası ve tüm revizyonları kalıcı olarak silinecek.`, confirmLabel: 'Evet, Sil', variant: 'danger' });
    if (!ok) return;
    try { await deleteSayfa(s.id); toast.success('Sayfa silindi.'); await yukle(); } catch { /* api.js backend mesajını (ör. menüde kullanılıyor) gösterir */ }
  }

  const hata = (alan) => hataMesajlari(hatalar.value?.[alan]).join(' ');
  return { sayfalar, yukleniyor, arama, onizlenen, filtreli, ozet, formAcik, kaydediliyor, form, hata, yukle, onizle, yeniAc, slugYaz, olustur, sil };
}
