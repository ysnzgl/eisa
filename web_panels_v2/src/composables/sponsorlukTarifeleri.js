/** Sponsorluk Tarifeleri ekranı (/admin/sponsorship-tariffs). Eski SponsorshipTariffs.vue ile aynı davranış ve doğrulama. */
import { computed, reactive, ref } from 'vue';
import { toast } from 'vue-sonner';
import { humanError } from '../services/api';
import { createSponsorshipTariff, listSponsorshipTariffs, updateSponsorshipTariff } from '../services/dooh';
import { sponsorshipMoney, sponsorshipTotal } from './sponsorshipPricing';
import { dizi } from './sponsorlukOrtak';

export const bugunIstanbul = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Istanbul' }).format(new Date());
export const HAZIR_PAKETLER = [
  { ad: 'Bölgesel sponsorluk', tur: 'BOLGE', brut_bedel: 4500 },
  { ad: 'Yaşam bölgesel sponsorluk', tur: 'BOLGE', brut_bedel: 2400 },
  { ad: 'Genel sponsorluk – Mevcut Paket', tur: 'ECZANE', brut_bedel: 6000 },
  { ad: 'Genel sponsorluk – Giriş Paketi', tur: 'ECZANE', brut_bedel: 4500 },
  { ad: 'Yaşam genel sponsorluk', tur: 'ECZANE', brut_bedel: 2400 },
];
export const TUR_ADI = { BOLGE: 'Bölge sponsorluğu', ECZANE: 'Eczane sponsorluğu' };
export const tarihYaz = (v) => (v ? v.split('-').reverse().join('.') : 'Süresiz');
const bos = () => ({ id: null, ad: '', tur: 'BOLGE', min_cihaz: 1, ek_kreatif_bedeli: 1000, tavan_cihaz: 10, max_cihaz: 15, ucretlendirme: 'CIHAZ_BASI', brut_bedel: '', kdv_orani: 20, gecerlilik_baslangic: bugunIstanbul(), gecerlilik_bitis: '', aktif: true });
const sayiMi = (v) => v !== '' && v !== null && v !== undefined && Number.isFinite(Number(v));

/** Eski formdaki tarayıcı doğrulamalarının (required, min, max, maxlength) karşılığı. */
export function tarifeHatasi(f) {
  if (!String(f.ad || '').trim()) return 'Tarife adı zorunlu.';
  if (String(f.ad).length > 160) return 'Tarife adı en fazla 160 karakter olabilir.';
  if (!sayiMi(f.brut_bedel) || Number(f.brut_bedel) < 0) return 'Bedel zorunlu ve sıfırdan küçük olamaz.';
  if (!Number.isInteger(Number(f.min_cihaz)) || f.min_cihaz === '' || Number(f.min_cihaz) < 1) return 'En az cihaz 1 veya daha büyük olmalı.';
  if (sayiMi(f.max_cihaz) && Number(f.max_cihaz) < Number(f.min_cihaz)) return 'En fazla cihaz, en az cihazdan küçük olamaz.';
  if (!sayiMi(f.ek_kreatif_bedeli) || Number(f.ek_kreatif_bedeli) < 0) return 'Ek kreatif bedeli zorunlu ve sıfırdan küçük olamaz.';
  if (f.ucretlendirme === 'CIHAZ_BASI' && sayiMi(f.tavan_cihaz)) {
    if (Number(f.tavan_cihaz) < Number(f.min_cihaz)) return 'Ücret tavanı en az cihazdan küçük olamaz.';
    if (sayiMi(f.max_cihaz) && Number(f.tavan_cihaz) > Number(f.max_cihaz)) return 'Ücret tavanı en fazla cihazı aşamaz.';
  }
  if (!f.gecerlilik_baslangic) return 'Başlangıç tarihi zorunlu.';
  if (f.gecerlilik_bitis && f.gecerlilik_bitis < f.gecerlilik_baslangic) return 'Bitiş tarihi başlangıçtan önce olamaz.';
  return '';
}

export function useSponsorlukTarifeleri() {
  const kayitlar = ref([]), yukleniyor = ref(false), hata = ref(''), arama = ref(''), tur = ref('');
  const acik = ref(false), kaydediliyor = ref(false), formHatasi = ref('');
  const form = reactive(bos()), hesapCihaz = ref(6);
  const sayiYap = (v) => (v === '' || v === null ? null : Number(v));
  const hesapToplam = computed(() => sponsorshipTotal({ ...form, tavan_cihaz: sayiYap(form.tavan_cihaz), max_cihaz: sayiYap(form.max_cihaz) }, Number.isInteger(Number(hesapCihaz.value)) && hesapCihaz.value !== '' ? Number(hesapCihaz.value) : NaN));
  const ucretliCihaz = computed(() => Math.min(Number(hesapCihaz.value), Number(form.tavan_cihaz) || Number(hesapCihaz.value)));
  const hesapAralikDisi = computed(() => Number(hesapCihaz.value) < Number(form.min_cihaz) || (!!form.max_cihaz && Number(hesapCihaz.value) > Number(form.max_cihaz)));
  const suzulmus = computed(() => kayitlar.value.filter((r) => (!tur.value || r.tur === tur.value) && r.ad.toLocaleLowerCase('tr').includes(arama.value.toLocaleLowerCase('tr'))));

  async function yukle() {
    yukleniyor.value = true; hata.value = '';
    try { const { data } = await listSponsorshipTariffs(); kayitlar.value = dizi(data); } catch (e) { hata.value = humanError(e); } finally { yukleniyor.value = false; }
  }
  function hazirPaket(sira) {
    const p = HAZIR_PAKETLER[sira];
    if (!p) return;
    const bolge = p.tur === 'BOLGE';
    Object.assign(form, p, { min_cihaz: 1, max_cihaz: bolge ? 15 : null, tavan_cihaz: bolge ? 10 : null, ucretlendirme: 'CIHAZ_BASI', kdv_orani: 20, ek_kreatif_bedeli: 1000 });
    hesapCihaz.value = 1;
  }
  function duzenle(satir = null) {
    Object.assign(form, bos(), satir || {}, { tavan_cihaz: satir ? satir.tavan_cihaz : 10, ucretlendirme: satir ? (satir.ucretlendirme || 'SABIT') : 'CIHAZ_BASI', gecerlilik_bitis: satir?.gecerlilik_bitis || '' });
    hesapCihaz.value = form.min_cihaz; formHatasi.value = ''; acik.value = true;
  }
  async function kaydet() {
    const h = tarifeHatasi(form);
    if (h) { formHatasi.value = h; return; }
    kaydediliyor.value = true; formHatasi.value = '';
    const { ad, tur: t, min_cihaz, max_cihaz, brut_bedel, ucretlendirme, kdv_orani, gecerlilik_baslangic, gecerlilik_bitis, aktif } = form;
    const govde = {
      ek_kreatif_bedeli: form.ek_kreatif_bedeli, tavan_cihaz: ucretlendirme === 'CIHAZ_BASI' ? form.tavan_cihaz || null : null, ad: ad.trim(), tur: t, min_cihaz, max_cihaz: max_cihaz || null,
      brut_bedel, ucretlendirme, kdv_orani, gecerlilik_baslangic, gecerlilik_bitis: gecerlilik_bitis || null, aktif,
    };
    try {
      if (form.id) await updateSponsorshipTariff(form.id, govde); else await createSponsorshipTariff(govde);
      acik.value = false; toast.success('Tarife kaydedildi.'); await yukle();
    } catch (e) { formHatasi.value = humanError(e); } finally { kaydediliyor.value = false; }
  }
  return { kayitlar, yukleniyor, hata, arama, tur, suzulmus, acik, kaydediliyor, formHatasi, form, hesapCihaz, hesapToplam, ucretliCihaz, hesapAralikDisi, yukle, hazirPaket, duzenle, kaydet, para: sponsorshipMoney };
}
