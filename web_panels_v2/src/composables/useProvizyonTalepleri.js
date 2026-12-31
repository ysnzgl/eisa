/** Provizyon Talepleri (/admin/devices/pending): bağlantı isteyen kiosku fiziksel cihaz ve eczane ile eşleştirip onaylama ya da reddetme. Kurallar eski PendingDevices.vue ile aynıdır. */
import { computed, onMounted, reactive, ref } from 'vue';
import { toast } from 'vue-sonner';
import { approveProvisioningRequest, getPharmacies, listProvisioningRequests, rejectProvisioningRequest } from '../services/devices';
import { eczaneSecenekleri, hataMetni } from './kioskCihaz';

export const TALEP_SUZGECI = [{ deger: 'PENDING', ad: 'Onay bekleyenler' }, { deger: 'APPROVED', ad: 'Onaylananlar' }, { deger: 'REJECTED', ad: 'Reddedilenler' }, { deger: '', ad: 'Tüm talepler' }];
export const TALEP_ADI = { PENDING: 'Onay bekliyor', APPROVED: 'Onaylandı', REJECTED: 'Reddedildi' };
export const TALEP_TONLARI = { PENDING: 'dikkat', APPROVED: 'olumlu', REJECTED: 'notr' };

export function useProvizyonTalepleri() {
  const kayitlar = ref([]), eczaneler = ref([]), yukleniyor = ref(false), hata = ref(''), arama = ref(''), durum = ref('PENDING');
  const hedef = ref(null), islem = ref(''), kaydediliyor = ref(false), formHata = ref('');
  const form = reactive({ eczane: null, ad: '', cihaz: null, neden: '' });
  const kucuk = (s) => String(s ?? '').toLocaleLowerCase('tr');
  const suzulen = computed(() => kayitlar.value.filter((t) => (!durum.value || t.status === durum.value)
    && kucuk(`${t.mac} ${t.hostname} ${t.physicalDevice?.seri_no || t.reportedSerial} ${t.physicalDevice?.eczane_ad || ''}`).includes(kucuk(arama.value))));
  const secenekler = computed(() => eczaneSecenekleri(eczaneler.value));

  async function yukle() {
    yukleniyor.value = true; hata.value = '';
    try { kayitlar.value = await listProvisioningRequests(); } catch (e) { hata.value = hataMetni(e, 'Talepler yüklenemedi.'); } finally { yukleniyor.value = false; }
  }
  async function ac(t, ne) {
    hedef.value = t; islem.value = ne; formHata.value = '';
    Object.assign(form, { eczane: null, ad: t.hostname || 'Kiosk', cihaz: null, neden: '' });
    if (ne === 'approve') { try { eczaneler.value = await getPharmacies(); } catch (e) { formHata.value = hataMetni(e); } }
  }
  const kapat = () => { if (!kaydediliyor.value) hedef.value = null; };
  async function kaydet() {
    if (islem.value === 'detail') { hedef.value = null; return; }
    if (islem.value === 'approve' && (!form.eczane || !form.cihaz || !form.ad.trim())) { formHata.value = 'Eczane, fiziksel cihaz ve kiosk adı gerekli.'; return; }
    if (islem.value === 'approve' && form.ad.trim().length > 50) { formHata.value = 'Kiosk adı en fazla 50 karakter olabilir.'; return; }
    if (islem.value === 'reject' && form.neden.length > 500) { formHata.value = 'Red nedeni en fazla 500 karakter olabilir.'; return; }
    kaydediliyor.value = true; formHata.value = '';
    try {
      if (islem.value === 'approve') await approveProvisioningRequest(hedef.value.id, { eczane_id: Number(form.eczane), ad: form.ad.trim(), fiziksel_cihaz_id: Number(form.cihaz) });
      else await rejectProvisioningRequest(hedef.value.id, { rejection_reason: form.neden });
      hedef.value = null;
      await yukle();
      window.dispatchEvent(new Event('eisa-nav-badges-refresh')); window.dispatchEvent(new Event('eisa-provisioning-refresh'));
      toast.success(islem.value === 'approve' ? 'Cihaz onaylandı ve seri numarasıyla eşleştirildi.' : 'Provizyon talebi reddedildi.');
    } catch (e) { formHata.value = hataMetni(e); } finally { kaydediliyor.value = false; }
  }
  onMounted(yukle);
  return reactive({ kayitlar, yukleniyor, hata, arama, durum, suzulen, secenekler, hedef, islem, form, kaydediliyor, formHata, yukle, ac, kapat, kaydet });
}
