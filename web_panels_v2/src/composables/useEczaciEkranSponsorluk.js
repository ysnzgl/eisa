/** Eczacı Ekran Sponsorluk (/admin/pharmacy-campaigns): kampanya listesi, form, silme ve gösterim raporu. */
import { computed, reactive, ref } from 'vue';
import { toast } from 'vue-sonner';
import { http } from '../services/api';
import { uploadMedia } from '../services/dooh';
import { toDateTimeLocal } from '../lib/dateTime';
import { dosyaAdi, excelIndir, gunEtiketi, gunlukSutunlar, hataMetni, hedefMetni, hedefYok, liste, sayi, tarihSaatYaz, useFormCekmecesi } from './eczaneSponsor';

const URL = '/api/campaigns/v2/pharmacy-campaigns/';
export const SURELER = [15, 30, 60];
export const SURE_SECENEKLERI = SURELER.map((s) => ({ deger: String(s), ad: `${s} saniye` }));
export const HEDEF_ALANLARI = { eczane: 'target_pharmacies', il: 'target_iller', ilce: 'target_ilceler', bolge: 'target_bolgeler' };
export const hedefOzeti = (c) => hedefMetni(c, HEDEF_ALANLARI);

const bosForm = () => ({
  name: '', media_url: '', object_key: '', start_at: '', end_at: '', duration_seconds: '15', is_active: true,
  target_pharmacies: [], target_iller: [], target_ilceler: [], target_bolgeler: [],
});

export function useEczaciEkranSponsorluk() {
  const kampanyalar = ref([]), yukleniyor = ref(false), hata = ref('');

  async function yukle() {
    yukleniyor.value = true; hata.value = '';
    try {
      const { data } = await http.get(URL, { __silent: true });
      kampanyalar.value = liste(data);
    } catch (e) {
      hata.value = e?.response?.data?.detail || 'Kampanyalar yüklenemedi.';
      toast.error(hata.value);
    } finally { yukleniyor.value = false; }
  }

  // ── Form ──
  const form = reactive(bosForm());
  const cekmece = useFormCekmecesi(form);
  const duzenlenenId = ref(null), ilceDetaylari = ref([]), kaydediliyor = ref(false), gorselYukleniyor = ref(false), formHatasi = ref('');

  function yeniAc() {
    duzenlenenId.value = null; ilceDetaylari.value = []; formHatasi.value = '';
    Object.assign(form, bosForm());
    cekmece.ac();
  }
  function duzenleAc(c) {
    duzenlenenId.value = c.id; ilceDetaylari.value = c.hedef_ilce_detaylari ?? []; formHatasi.value = '';
    Object.assign(form, {
      name: c.name ?? '', media_url: c.media_url ?? '', object_key: c.object_key || '',
      start_at: toDateTimeLocal(c.start_at), end_at: toDateTimeLocal(c.end_at),
      duration_seconds: String(SURELER.includes(c.duration_seconds) ? c.duration_seconds : 15), is_active: !!c.is_active,
      target_pharmacies: [...(c.target_pharmacies ?? [])], target_iller: [...(c.target_iller ?? [])],
      target_ilceler: [...(c.target_ilceler ?? [])], target_bolgeler: [...(c.target_bolgeler ?? [])],
    });
    cekmece.ac();
  }

  async function gorselSec(dosya) {
    if (!dosya) return;
    gorselYukleniyor.value = true;
    try {
      const data = await uploadMedia(dosya);
      form.media_url = data.media_url ?? data.url ?? '';
      form.object_key = data.object_key ?? '';
    } catch (e) {
      toast.error(e?.response?.data?.error || 'Görsel yüklenemedi.');
    } finally { gorselYukleniyor.value = false; }
  }
  function gorselKaldir() { form.media_url = ''; form.object_key = ''; }

  function dogrula() {
    if (!form.name.trim()) return 'Kampanya adı zorunludur.';
    if (!form.media_url) return 'Görsel yükleyin.';
    if (!form.start_at || !form.end_at) return 'Tarih aralığı zorunludur.';
    if (new Date(form.end_at) <= new Date(form.start_at)) return 'Bitiş tarihi başlangıçtan sonra olmalıdır.';
    if (hedefYok(form, HEDEF_ALANLARI)) return 'En az bir hedef seçin: bölge, il, ilçe veya eczane.';
    return '';
  }

  async function kaydet() {
    if (kaydediliyor.value || gorselYukleniyor.value) return;
    const sorun = dogrula();
    formHatasi.value = sorun;
    if (sorun) { toast.warning(sorun); return; }
    const govde = {
      name: form.name, media_url: form.media_url, object_key: form.object_key || undefined,
      start_at: new Date(form.start_at).toISOString(), end_at: new Date(form.end_at).toISOString(),
      duration_seconds: Number(form.duration_seconds), is_active: form.is_active,
      target_pharmacies: form.target_pharmacies, target_iller: form.target_iller,
      target_ilceler: form.target_ilceler, target_bolgeler: form.target_bolgeler,
    };
    kaydediliyor.value = true;
    try {
      if (duzenlenenId.value) {
        await http.patch(`${URL}${duzenlenenId.value}/`, govde, { __silent: true });
        toast.success('Kampanya güncellendi.');
      } else {
        await http.post(URL, govde, { __silent: true });
        toast.success('Kampanya oluşturuldu.');
      }
      cekmece.kapat();
      await yukle();
    } catch (e) {
      formHatasi.value = hataMetni(e, 'Kayıt başarısız.');
      toast.error(formHatasi.value);
    } finally { kaydediliyor.value = false; }
  }

  // ── Silme ──
  const silinecek = ref(null), siliniyor = ref(false);
  async function silOnayla() {
    const c = silinecek.value;
    if (!c || siliniyor.value) return;
    siliniyor.value = true;
    try {
      await http.delete(`${URL}${c.id}/`, { __silent: true });
      toast.success('Kampanya silindi.');
      silinecek.value = null;
      await yukle();
    } catch (e) { toast.error(e?.response?.data?.detail || 'Silme başarısız.'); } finally { siliniyor.value = false; }
  }

  // ── Gösterim raporu (söz verilmez; yalnız takip) ──
  const rapor = reactive({ acik: false, yukleniyor: false, kampanya: null, veri: null, gunlukTablo: false });
  let raporSirasi = 0;
  async function raporAc(c) {
    const sira = ++raporSirasi;
    Object.assign(rapor, { acik: true, yukleniyor: true, kampanya: c, veri: null, gunlukTablo: false });
    try {
      const { data } = await http.get(`${URL}${c.id}/rapor/`);
      if (sira === raporSirasi) rapor.veri = data;
    } catch { if (sira === raporSirasi) rapor.acik = false; } finally { if (sira === raporSirasi) rapor.yukleniyor = false; }
  }
  function raporKapat() { raporSirasi++; rapor.acik = false; }
  const grafik = computed(() => gunlukSutunlar(rapor.veri?.gunluk,
    (g) => ({ serit: g.serit ?? 0, bekleme: g.bekleme ?? 0 }),
    (g) => `${gunEtiketi(g.gun)} · ${sayi(g.toplam)} gösterim`));

  function raporExcel() {
    const v = rapor.veri, c = rapor.kampanya;
    if (!v || !c) return;
    excelIndir(`eczaci-ekran-${dosyaAdi(c.name)}.xlsx`, [
      ['Özet', [
        ['Kampanya', c.name], ['Başlangıç', tarihSaatYaz(c.start_at)], ['Bitiş', tarihSaatYaz(c.end_at)],
        ['Toplam gösterim', v.ozet.toplam], ['Üst şerit', v.ozet.serit], ['Bekleme ekranı', v.ozet.bekleme],
        ['Son 7 gün', v.ozet.son_7_gun], ['Gösterilen eczane', v.ozet.eczane_sayisi],
      ]],
      ['Günlük', [['Gün', 'Toplam', 'Üst şerit', 'Bekleme ekranı'], ...(v.gunluk || []).map((g) => [g.gun, g.toplam, g.serit, g.bekleme])]],
      ['Eczaneler', [['Eczane', 'İl', 'Toplam', 'Üst şerit', 'Bekleme ekranı'], ...(v.eczaneler || []).map((e) => [e.ad, e.il, e.toplam, e.serit, e.bekleme])]],
    ]);
  }

  return {
    kampanyalar, yukleniyor, hata, yukle,
    form, cekmece, duzenlenenId, ilceDetaylari, kaydediliyor, gorselYukleniyor, formHatasi, yeniAc, duzenleAc, gorselSec, gorselKaldir, kaydet,
    silinecek, siliniyor, silOnayla,
    rapor, raporAc, raporKapat, grafik, raporExcel,
  };
}
