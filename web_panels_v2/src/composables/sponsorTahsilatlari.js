/** Sponsor Tahsilatları ekranı (/admin/sponsor-payments): tahsilat kaydı, katkı hesabı, eczane katkı faturası ve ödemesi. Eski SponsorPayments.vue ile aynı davranış. */
import { computed, reactive, ref } from 'vue';
import { toast } from 'vue-sonner';
import { humanError } from '../services/api';
import { calculateSponsorContribution, createSponsorCollection, listCampaignsV2, listSponsorCollections, listSponsorContributions, updateSponsorContribution } from '../services/dooh';
import { dizi } from './sponsorlukOrtak';
import { bugunIstanbul } from './sponsorlukTarifeleri';

export const paraYaz = (v) => `${Number(v).toLocaleString('tr-TR', { minimumFractionDigits: 2 })} TL`;
const bos = () => ({ campaign: '', brut_tutar: '', tahsilat_tarihi: bugunIstanbul(), donem_baslangic: '', donem_bitis: '', yontem: 'HAVALE', referans: '' });

/** Eski formdaki tarayıcı doğrulamalarının (required, min, max) karşılığı. */
export function tahsilatHatasi(f) {
  if (!f.campaign) return 'Kampanya seçin.';
  if (f.brut_tutar === '' || !(Number(f.brut_tutar) >= 0.01)) return 'Brüt tahsilat en az 0,01 TL olmalı.';
  if (!f.tahsilat_tarihi) return 'Tahsilat tarihi zorunlu.';
  if (f.tahsilat_tarihi > bugunIstanbul()) return 'Tahsilat tarihi bugünden sonra olamaz.';
  if (!f.donem_baslangic || !f.donem_bitis) return 'Dönem başlangıcı ve bitişi zorunlu.';
  return '';
}

export function useSponsorTahsilatlari() {
  const kayitlar = ref([]), katkilar = ref([]), kampanyalar = ref([]), yukleniyor = ref(false), hata = ref(''), arama = ref('');
  const acik = ref(false), kaydediliyor = ref(false), formHatasi = ref(''), katki = ref(null);
  const form = reactive(bos()), fatura = reactive({ eczane_fatura_no: '', eczane_fatura_teblig_tarihi: '', odenme_tarihi: '' });
  const suzulmus = computed(() => kayitlar.value.filter((r) => `${r.campaign_ad} ${r.referans}`.toLocaleLowerCase('tr').includes(arama.value.toLocaleLowerCase('tr'))));

  async function yukle() {
    yukleniyor.value = true; hata.value = '';
    try {
      const [r, c, h] = await Promise.all([listSponsorCollections(), listCampaignsV2(), listSponsorContributions()]);
      kayitlar.value = dizi(r.data); kampanyalar.value = dizi(c.data); katkilar.value = dizi(h.data);
    } catch (e) { hata.value = humanError(e); } finally { yukleniyor.value = false; }
  }
  function yeni() { Object.assign(form, bos()); formHatasi.value = ''; acik.value = true; }
  async function kaydet() {
    const h = tahsilatHatasi(form);
    if (h) { formHatasi.value = h; return; }
    kaydediliyor.value = true; formHatasi.value = '';
    try { await createSponsorCollection({ ...form, referans: form.referans.trim() }); acik.value = false; toast.success('Tahsilat kaydedildi.'); await yukle(); } catch (e) { formHatasi.value = humanError(e); } finally { kaydediliyor.value = false; }
  }
  async function hesapla(satir) {
    kaydediliyor.value = true;
    try { const { data } = await calculateSponsorContribution(satir.id); toast.success(`${data.length} eczanenin katkı hesabı kaydedildi.`); await yukle(); } catch (e) { toast.error(humanError(e)); } finally { kaydediliyor.value = false; }
  }
  function faturaAc(satir) {
    katki.value = satir; formHatasi.value = '';
    Object.assign(fatura, { eczane_fatura_no: satir.eczane_fatura_no || '', eczane_fatura_teblig_tarihi: satir.eczane_fatura_teblig_tarihi || '', odenme_tarihi: satir.odenme_tarihi || '' });
  }
  async function faturaKaydet() {
    kaydediliyor.value = true;
    try {
      await updateSponsorContribution(katki.value.id, {
        ...fatura, eczane_fatura_no: fatura.eczane_fatura_no.trim(), eczane_fatura_teblig_tarihi: fatura.eczane_fatura_teblig_tarihi || null, odenme_tarihi: fatura.odenme_tarihi || null,
        durum: fatura.odenme_tarihi ? 'ODENDI' : katki.value.durum,
      });
      katki.value = null; await yukle(); toast.success('Fatura ve ödeme bilgileri kaydedildi.');
    } catch (e) { formHatasi.value = humanError(e); } finally { kaydediliyor.value = false; }
  }
  const hesaplandi = (r) => !!(r.hesaplanma_tarihi || r.hakedis_sayisi);
  return { kayitlar, katkilar, kampanyalar, yukleniyor, hata, arama, suzulmus, acik, kaydediliyor, formHatasi, katki, form, fatura, yukle, yeni, kaydet, hesapla, faturaAc, faturaKaydet, hesaplandi };
}
