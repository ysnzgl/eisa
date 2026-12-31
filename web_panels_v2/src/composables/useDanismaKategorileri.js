/** Danışma Kategorileri: "Eczacınıza Danışın" akışındaki iki seviyeli kategoriler. */
import { computed, reactive, ref } from 'vue';
import { toast } from 'vue-sonner';
import { createDanisma, deleteDanisma, getDanismaKategorileri, updateDanisma } from '../services/algorithm';
import { goruntu, hataMetni, sayiya } from './icerikOrtak';

export const DANISMA_IKONU = 'fa-solid fa-comments';

export function useDanismaKategorileri() {
  const kategoriler = ref([]), yukleniyor = ref(true), hata = ref(''), seciliId = ref(null);
  const secili = computed(() => kategoriler.value.find((c) => c.id === seciliId.value) ?? null);
  const altlar = (id) => kategoriler.value.filter((c) => c.ust_kategori === id);
  const seciliAltlar = computed(() => (secili.value ? altlar(secili.value.id) : []));
  const ustAdi = computed(() => (secili.value?.ust_kategori ? kategoriler.value.find((c) => c.id === secili.value.ust_kategori)?.ad ?? '' : ''));
  const agac = computed(() => kategoriler.value.map((c) => ({ id: c.id, ad: c.ad, ust: c.ust_kategori, aktif: c.aktif })));

  async function yukle() {
    yukleniyor.value = true; hata.value = '';
    try {
      kategoriler.value = await getDanismaKategorileri();
      if (!secili.value) seciliId.value = kategoriler.value[0]?.id ?? null;
    } catch { hata.value = 'Danışma kategorileri yüklenemedi. Tekrar deneyin.'; } finally { yukleniyor.value = false; }
  }
  const sec = (id) => { seciliId.value = id; };

  const kat = reactive({ acik: false, mod: 'ekle', hedef: null, hata: '', kaydediliyor: false, ilk: '', form: {} });
  const kirli = computed(() => kat.acik && goruntu(kat.form) !== kat.ilk);
  const ustSecenekleri = computed(() => kategoriler.value.filter((c) => c.ust_kategori === null && c.id !== kat.hedef?.id).map((c) => ({ deger: String(c.id), ad: c.ad })));
  function ac(mod, form, hedef = null) { Object.assign(kat, { acik: true, mod, hedef, hata: '', form, ilk: goruntu(form) }); }
  const ekle = (ust = null) => ac('ekle', { ad: '', ad_en: '', ikon: DANISMA_IKONU, aktif: true, ana: ust === null, ust: ust === null ? '' : String(ust), sira: '100' });
  function duzenle(id) {
    const c = kategoriler.value.find((x) => x.id === id); if (!c) return;
    ac('duzenle', { ad: c.ad, ad_en: c.ad_en ?? '', ikon: c.ikon || DANISMA_IKONU, aktif: c.aktif, ana: c.ust_kategori === null, ust: c.ust_kategori === null ? '' : String(c.ust_kategori), sira: String(c.sira ?? 100) }, c);
  }
  const kapat = () => { if (!kat.kaydediliyor) kat.acik = false; };
  async function kaydet() {
    const f = kat.form;
    if (!f.ad.trim()) { kat.hata = 'Kategori adı zorunludur.'; return; }
    if (!f.ana && !f.ust) { kat.hata = 'Üst kategori seçin veya "Ana Kategori" olarak işaretleyin.'; return; }
    const sira = f.sira === '' ? 100 : Number(f.sira);
    if (!Number.isInteger(sira) || sira < 1 || sira > 999) { kat.hata = 'Sıra 1 ile 999 arasında olmalıdır.'; return; }
    const veri = { ad: f.ad.trim(), ad_en: f.ad_en.trim(), ikon: f.ikon, aktif: f.aktif, ust_kategori: f.ana ? null : sayiya(f.ust), sira };
    kat.kaydediliyor = true; kat.hata = '';
    try {
      if (kat.mod === 'ekle') { const yeni = await createDanisma(veri); seciliId.value = yeni.id; } else await updateDanisma(kat.hedef.id, veri);
      await yukle();
      kat.acik = false;
    } catch (e) { kat.hata = hataMetni(e, 'Kategori kaydedilemedi.'); } finally { kat.kaydediliyor = false; }
  }

  const silinecek = ref(null), siliniyor = ref(false);
  const silAc = (c) => { silinecek.value = c; };
  const silKapat = () => { if (!siliniyor.value) silinecek.value = null; };
  async function sil() {
    const c = silinecek.value; if (!c) return;
    siliniyor.value = true;
    try {
      await deleteDanisma(c.id);
      if (seciliId.value === c.id) seciliId.value = null;
      silinecek.value = null;
      await yukle();
    } catch (e) { toast.error(hataMetni(e, 'Kategori silinemedi.')); } finally { siliniyor.value = false; }
  }

  return { kategoriler, yukleniyor, hata, seciliId, secili, seciliAltlar, ustAdi, agac, yukle, sec, kat, kirli, ustSecenekleri, ekle, duzenle, kapat, kaydet, silinecek, siliniyor, silAc, silKapat, sil };
}
