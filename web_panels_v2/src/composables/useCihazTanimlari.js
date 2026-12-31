/** Cihaz Tanımları (/admin/device-inventory): fiziksel cihaz envanteri, kiosk eşleştirme ve silme. Kurallar eski DeviceInventory.vue ile aynıdır. */
import { computed, onMounted, reactive, ref } from 'vue';
import { toast } from 'vue-sonner';
import { getKioskStatus, getPharmacies } from '../services/devices';
import { createPhysicalDevice, deletePhysicalDevice, listPhysicalDevices, matchPhysicalDevice, updatePhysicalDevice } from '../services/inventory';
import { hataMetni, kirliTakibi, liste } from './kioskCihaz';

export const ESLESME_SUZGECI = [{ deger: '', ad: 'Tüm cihazlar' }, { deger: 'unmatched', ad: 'Eşleşme bekleyen' }, { deger: 'matched', ad: 'Kiosk ile eşleşen' }];
const bos = () => ({ id: null, seri_no: '', marka: '', model: '', ekran_boyutu: '', garanti_ay: 24, donanim_degeri: '', eczane: '', aktif: true, notlar: '' });
const SINIR = [['seri_no', 128, 'Üretici seri numarası'], ['marka', 100, 'Marka'], ['model', 150, 'Model']];

export function cihazHatasi(f) {
  if (!String(f.seri_no).trim() || !String(f.model).trim()) return 'Üretici seri numarası ve model zorunludur.';
  for (const [k, n, ad] of SINIR) if (String(f[k] ?? '').length > n) return `${ad} en fazla ${n} karakter olabilir.`;
  if (f.garanti_ay !== '' && f.garanti_ay !== null && (!Number.isInteger(Number(f.garanti_ay)) || Number(f.garanti_ay) < 0)) return 'Garanti süresi 0 veya daha büyük bir tam sayı olmalıdır.';
  if (f.donanim_degeri !== '' && f.donanim_degeri !== null && !(Number(f.donanim_degeri) >= 0)) return 'Donanım değeri 0 veya daha büyük olmalıdır.';
  return '';
}

export function useCihazTanimlari() {
  const kayitlar = ref([]), eczaneler = ref([]), kiosklar = ref([]), yukleniyor = ref(false), hata = ref(''), arama = ref(''), durum = ref('');
  const formAcik = ref(false), kaydediliyor = ref(false), formHata = ref(''), vazgec = ref(false), eslesen = ref(null), seciliKiosk = ref(''), silinecek = ref(null), siliniyor = ref(false);
  const form = reactive(bos()), takip = kirliTakibi(() => form);
  const kucuk = (s) => String(s ?? '').toLocaleLowerCase('tr');
  const suzulen = computed(() => kayitlar.value.filter((d) => (!durum.value || (durum.value === 'matched' ? !!d.kiosk : !d.kiosk))
    && kucuk(`${d.seri_no} ${d.marka} ${d.model} ${d.eczane_ad}`).includes(kucuk(arama.value))));
  const kioskSecenekleri = computed(() => kiosklar.value.filter((k) => !k.physicalDevice && (!eslesen.value?.eczane || k.pharmacyId === eslesen.value.eczane))
    .map((k) => ({ deger: k.id, ad: `${k.pharmacyName} / ${k.ad} / ${k.mac}` })));
  const eczaneSecenekleri = computed(() => eczaneler.value.map((e) => ({ deger: e.id, ad: e.name })));

  async function yukle() {
    yukleniyor.value = true; hata.value = '';
    try { const { data } = await listPhysicalDevices({ sozlesme_secimi: 1 }); kayitlar.value = liste(data); } catch (e) { hata.value = hataMetni(e, 'Cihazlar yüklenemedi.'); } finally { yukleniyor.value = false; }
  }
  function duzenle(d = null) {
    Object.assign(form, bos(), d || {}, { eczane: d?.eczane || '', garanti_ay: d?.garanti_ay ?? 24, donanim_degeri: d?.donanim_degeri ?? '' });
    formHata.value = ''; formAcik.value = true; takip.baslat();
  }
  function formuKapat(zorla = false) {
    if (kaydediliyor.value) return;
    if (!zorla && takip.kirli()) { vazgec.value = true; return; }
    vazgec.value = false; formAcik.value = false;
  }
  async function kaydet() {
    formHata.value = cihazHatasi(form);
    if (formHata.value) return;
    kaydediliyor.value = true;
    const { seri_no, marka, model, ekran_boyutu, garanti_ay, donanim_degeri, eczane, aktif, notlar } = form;
    const t = (v) => String(v ?? '').trim();
    const veri = { seri_no: t(seri_no), marka: t(marka), model: t(model), ekran_boyutu: t(ekran_boyutu), garanti_ay: garanti_ay === '' || garanti_ay === null ? null : Number(garanti_ay), donanim_degeri: donanim_degeri === '' ? null : donanim_degeri, eczane: eczane ? Number(eczane) : null, aktif, notlar };
    try {
      if (form.id) await updatePhysicalDevice(form.id, veri); else await createPhysicalDevice(veri);
      formAcik.value = false; toast.success('Cihaz kaydedildi.'); await yukle();
    } catch (e) { formHata.value = hataMetni(e); } finally { kaydediliyor.value = false; }
  }
  async function eslestirAc(d) {
    eslesen.value = d; seciliKiosk.value = ''; formHata.value = '';
    try { kiosklar.value = await getKioskStatus(); } catch (e) { formHata.value = hataMetni(e); }
  }
  async function eslestir() {
    if (!seciliKiosk.value) { formHata.value = 'Eşleştirilecek kiosku seçin.'; return; }
    kaydediliyor.value = true;
    try { await matchPhysicalDevice(eslesen.value.id, Number(seciliKiosk.value)); eslesen.value = null; toast.success('Seri numarası kiosk ile eşleştirildi.'); await yukle(); } catch (e) { formHata.value = hataMetni(e); } finally { kaydediliyor.value = false; }
  }
  function silmeyiAc(d) { if (!siliniyor.value && d.silme_engeli === '') silinecek.value = d; }
  async function sil() {
    const d = silinecek.value; if (!d || siliniyor.value) return;
    siliniyor.value = true;
    try { await deletePhysicalDevice(d.id); silinecek.value = null; toast.success('Cihaz silindi.'); await yukle(); } catch (e) {
      silinecek.value = null; toast.error(e.response?.data?.detail || hataMetni(e));
      if ([404, 409].includes(e.response?.status)) await yukle();
    } finally { siliniyor.value = false; }
  }
  onMounted(async () => { await yukle(); try { eczaneler.value = await getPharmacies(); } catch (e) { hata.value = hataMetni(e); } });
  return reactive({ kayitlar, yukleniyor, hata, arama, durum, suzulen, eczaneSecenekleri, kioskSecenekleri, form, formAcik, kaydediliyor, formHata, vazgec, eslesen, seciliKiosk, silinecek, siliniyor, yukle, duzenle, formuKapat, kaydet, eslestirAc, eslestir, silmeyiAc, sil });
}
