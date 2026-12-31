/** İçerik Yönetimi: kiosk bekleme ekranındaki başlık ve metinler (TR/EN), süzme, sayfalama, toplu silme, Excel'den yükleme. */
import { computed, reactive, ref, watch } from 'vue';
import { toast } from 'vue-sonner';
import * as XLSX from 'xlsx';
import { bulkDeleteIdleContents, createIdleContent, deleteIdleContent, listIdleContents, listKategoriler, updateIdleContent } from '../services/dooh';
import { goruntu } from './icerikOrtak';

export const BASLIK_EN_COK = 100;
export const METIN_EN_COK = 300;
export const SAYFA_BOYUTU = 15;
const liste = (data) => (Array.isArray(data) ? data : data?.results ?? []);
const kucuk = (s) => String(s ?? '').toLocaleLowerCase('tr');

export function tarihYaz(iso) {
  if (!iso) return '—';
  const t = new Date(iso);
  return Number.isNaN(t.getTime()) ? '—' : t.toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

/** Excel satırlarını denetler. Tek satır bile hatalıysa hiçbiri yüklenmez. */
export function excelSatirlari(satirlar) {
  const gecerli = [], hatalar = [];
  satirlar.forEach((ham, i) => {
    const s = Object.fromEntries(Object.entries(ham).map(([k, v]) => [k.toLowerCase().trim(), v]));
    const baslik = String(s.baslik ?? s['başlık'] ?? '').trim(), metin = String(s.metin ?? '').trim(), no = i + 2;
    if (!baslik || !metin) hatalar.push(`Satır ${no}: Başlık veya metin boş.`);
    else if (baslik.length > BASLIK_EN_COK) hatalar.push(`Satır ${no}: Başlık ${BASLIK_EN_COK} karakterden uzun.`);
    else if (metin.length > METIN_EN_COK) hatalar.push(`Satır ${no}: Metin ${METIN_EN_COK} karakterden uzun.`);
    else gecerli.push({ baslik, metin, aktif: true });
  });
  return { gecerli, hatalar };
}

export function useIcerikYonetimi() {
  const icerikler = ref([]), kategoriler = ref([]), yukleniyor = ref(false), hata = ref('');
  const arama = ref(''), kategori = ref(''), durum = ref(''), sayfa = ref(1), secili = ref([]);

  const suzulmus = computed(() => {
    const q = kucuk(arama.value).trim();
    return icerikler.value.filter((i) => (!q || kucuk(i.baslik).includes(q) || kucuk(i.metin).includes(q))
      && (kategori.value === '' || String(i.kategori ?? '') === kategori.value)
      && (durum.value === '' || i.aktif === (durum.value === 'aktif')));
  });
  const sayfadakiler = computed(() => suzulmus.value.slice((sayfa.value - 1) * SAYFA_BOYUTU, sayfa.value * SAYFA_BOYUTU));
  const suzgecVar = computed(() => !!(arama.value.trim() || kategori.value || durum.value));
  const bosMetni = computed(() => (icerikler.value.length && suzgecVar.value ? 'Sonuç bulunamadı.' : 'Henüz içerik yok.'));
  const sayac = computed(() => `${suzulmus.value.length} içerik${suzulmus.value.length !== icerikler.value.length ? ` (${icerikler.value.length} toplam)` : ''}`);
  const kategoriSecenekleri = computed(() => kategoriler.value.map((k) => ({ deger: String(k.id), ad: k.ad })));
  const kategoriAdi = (id) => kategoriler.value.find((k) => k.id === id)?.ad ?? '—';
  const kategoriIkonu = (id) => kategoriler.value.find((k) => k.id === id)?.ikon ?? '';
  watch([arama, kategori, durum], () => { sayfa.value = 1; });
  watch(suzulmus, (l) => { const son = Math.max(1, Math.ceil(l.length / SAYFA_BOYUTU)); if (sayfa.value > son) sayfa.value = son; });

  const sayfaTumu = computed({
    get: () => sayfadakiler.value.length > 0 && sayfadakiler.value.every((i) => secili.value.includes(i.id)),
    set: (v) => { const ids = sayfadakiler.value.map((i) => i.id); secili.value = v ? [...new Set([...secili.value, ...ids])] : secili.value.filter((id) => !ids.includes(id)); },
  });
  const seciliMi = (id) => secili.value.includes(id);
  const secimDegistir = (id, v) => { secili.value = v ? [...new Set([...secili.value, id])] : secili.value.filter((x) => x !== id); };
  function suzgecTemizle() { arama.value = ''; kategori.value = ''; durum.value = ''; sayfa.value = 1; }

  async function kategorileriGetir() {
    try { kategoriler.value = liste((await listKategoriler()).data); } catch { toast.error('Kategoriler yüklenemedi.'); }
  }
  async function yukle() {
    yukleniyor.value = true; hata.value = '';
    try { icerikler.value = liste((await listIdleContents()).data); secili.value = []; }
    catch (e) { hata.value = e?.response?.data?.detail || 'İçerik listesi yüklenemedi.'; toast.error(hata.value); }
    finally { yukleniyor.value = false; }
  }
  async function baslat() { await kategorileriGetir(); await yukle(); }

  // Form
  const bosForm = () => ({ baslik: '', baslik_en: '', metin: '', metin_en: '', aktif: true, kategori: '' });
  const form = reactive({ acik: false, id: null, kaydediliyor: false, ilk: '', veri: bosForm() });
  const kirli = computed(() => form.acik && goruntu(form.veri) !== form.ilk);
  function formAc(id, veri) { Object.assign(form, { acik: true, id, veri, ilk: goruntu(veri) }); }
  const yeni = () => formAc(null, bosForm());
  const duzenle = (i) => formAc(i.id, { baslik: i.baslik, baslik_en: i.baslik_en || '', metin: i.metin, metin_en: i.metin_en || '', aktif: i.aktif, kategori: i.kategori ? String(i.kategori) : '' });
  const formKapat = () => { if (!form.kaydediliyor) form.acik = false; };
  function denetle() {
    const v = form.veri, baslik = (v.baslik || '').trim(), metin = (v.metin || '').trim();
    if (!baslik) { toast.warning('Başlık zorunludur.'); return null; }
    if (!metin) { toast.warning('Metin zorunludur.'); return null; }
    if (baslik.length > BASLIK_EN_COK) { toast.warning(`Başlık en fazla ${BASLIK_EN_COK} karakter olabilir.`); return null; }
    if (metin.length > METIN_EN_COK) { toast.warning(`Metin en fazla ${METIN_EN_COK} karakter olabilir.`); return null; }
    if ((v.baslik_en || '').trim().length > BASLIK_EN_COK) { toast.warning(`İngilizce başlık en fazla ${BASLIK_EN_COK} karakter olabilir.`); return null; }
    if ((v.metin_en || '').trim().length > METIN_EN_COK) { toast.warning(`İngilizce metin en fazla ${METIN_EN_COK} karakter olabilir.`); return null; }
    return { baslik, baslik_en: (v.baslik_en || '').trim(), metin, metin_en: (v.metin_en || '').trim(), aktif: v.aktif, kategori: v.kategori ? Number(v.kategori) : null };
  }
  async function kaydet() {
    const veri = denetle(); if (!veri) return;
    form.kaydediliyor = true;
    try {
      if (form.id) { await updateIdleContent(form.id, veri); toast.success('İçerik güncellendi.'); }
      else { await createIdleContent(veri); toast.success('İçerik oluşturuldu.'); }
      form.acik = false;
      await yukle();
    } catch (e) {
      const d = e?.response?.data;
      toast.error(d?.baslik?.[0] || d?.metin?.[0] || d?.kategori?.[0] || d?.detail || 'Kayıt başarısız.');
    } finally { form.kaydediliyor = false; }
  }

  async function durumDegistir(i) {
    const once = i.aktif;
    i.aktif = !once;
    try { await updateIdleContent(i.id, { aktif: i.aktif }); } catch { i.aktif = once; toast.error('Durum güncellenemedi.'); }
  }

  // Tek silme
  const silinecek = ref(null), siliniyor = ref(false);
  const silAc = (i) => { silinecek.value = i; };
  const silKapat = () => { if (!siliniyor.value) silinecek.value = null; };
  async function sil() {
    const i = silinecek.value; if (!i) return;
    siliniyor.value = true;
    try {
      await deleteIdleContent(i.id);
      toast.success('İçerik silindi.');
      silinecek.value = null;
      await yukle();
    } catch (e) { toast.error(e?.response?.data?.detail || 'Silme başarısız.'); } finally { siliniyor.value = false; }
  }

  // Toplu silme
  const topluAcik = ref(false), topluSiliniyor = ref(false);
  const topluAc = () => { if (secili.value.length) topluAcik.value = true; };
  const topluKapat = () => { if (!topluSiliniyor.value) topluAcik.value = false; };
  async function topluSil() {
    const ids = [...secili.value]; if (!ids.length) return;
    topluSiliniyor.value = true;
    try {
      await bulkDeleteIdleContents(ids);
      toast.success(`${ids.length} içerik silindi.`);
      topluAcik.value = false;
      await yukle();
    } catch { toast.error('Toplu silme başarısız.'); await yukle(); } finally { topluSiliniyor.value = false; }
  }

  // Excel
  const aktarim = reactive({ acik: false, dosya: null, yukleniyor: false });
  const aktarimAc = () => Object.assign(aktarim, { acik: true, dosya: null });
  const aktarimKapat = () => { if (!aktarim.yukleniyor) Object.assign(aktarim, { acik: false, dosya: null }); };
  async function iceAktar() {
    if (!aktarim.dosya) { toast.warning('Lütfen bir Excel dosyası seçin.'); return; }
    aktarim.yukleniyor = true;
    try {
      const kitap = XLSX.read(await aktarim.dosya.arrayBuffer());
      const satirlar = XLSX.utils.sheet_to_json(kitap.Sheets[kitap.SheetNames[0]]);
      if (!satirlar.length) { toast.warning('Excel dosyası boş.'); return; }
      const { gecerli, hatalar } = excelSatirlari(satirlar);
      if (hatalar.length) { toast.error(`${hatalar.length} satır hatalı:\n${hatalar.slice(0, 3).join('\n')}`); return; }
      for (const s of gecerli) await createIdleContent(s);
      toast.success(`${gecerli.length} içerik başarıyla içe aktarıldı.`);
      aktarim.acik = false;
      await yukle();
    } catch (e) { toast.error(e?.message || 'Excel işleme hatası.'); await yukle(); } finally { aktarim.yukleniyor = false; }
  }
  function sablonIndir() {
    const ws = XLSX.utils.json_to_sheet([{ baslik: 'Örnek Başlık 1', metin: 'Örnek metin içeriği buraya gelir.' }, { baslik: 'Örnek Başlık 2', metin: 'Bir başka örnek metin.' }]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'İçerikler');
    XLSX.writeFile(wb, 'icerik-sablonu.xlsx');
  }

  return {
    icerikler, kategoriler, yukleniyor, hata, arama, kategori, durum, sayfa, secili, suzulmus, sayfadakiler, bosMetni, sayac, kategoriSecenekleri, kategoriAdi, kategoriIkonu,
    sayfaTumu, seciliMi, secimDegistir, suzgecTemizle, yukle, baslat,
    form, kirli, yeni, duzenle, formKapat, kaydet, durumDegistir,
    silinecek, siliniyor, silAc, silKapat, sil,     topluAcik, topluSiliniyor, topluAc, topluKapat, topluSil,
    aktarim, aktarimAc, aktarimKapat, iceAktar, sablonIndir,
  };
}
