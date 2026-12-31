/**
 * Barkod Logo Sponsorluk (/admin/barkod-logolar): kiosk fişinde e-ISA başlığının yerine basılan sponsor logoları.
 * DOOH kampanyalarından bağımsızdır. Logo silinmez; pasifleştirilir.
 */
import { reactive, ref, watch } from 'vue';
import { toast } from 'vue-sonner';
import { http } from '../services/api';
import { toDateTimeLocal } from '../lib/dateTime';
import { gorselBoyutu, hataMetni, hedefMetni, liste, useFormCekmecesi } from './eczaneSponsor';

const LOGO_URL = '/api/barkod-logo/logolar/';
const UPLOAD_URL = '/api/barkod-logo/upload-gorsel/';
export const LOGO = { enCok: 336, maxBytes: 1024 * 1024 };
export const HEDEF_ALANLARI = { eczane: 'hedef_eczaneler', il: 'hedef_iller', ilce: 'hedef_ilceler', bolge: 'hedef_bolgeler' };
export const hedefOzeti = (l) => hedefMetni(l, HEDEF_ALANLARI, { sira: ['bolge', 'il', 'ilce', 'eczane'], bos: 'Tüm kiosklar' });

const bugun = () => toDateTimeLocal(new Date()).slice(0, 10);
function birAySonra(gun) {
  const [y, a, g] = gun.split('-').map(Number);
  const d = new Date(y, a - 1, g);
  d.setMonth(d.getMonth() + 1);
  return toDateTimeLocal(d).slice(0, 10);
}
const bosForm = () => {
  const bas = bugun();
  return {
    ad: '', media_url: '', object_key: '', checksum: '',
    baslangic_zamani: `${bas}T00:00`, bitis_zamani: `${birAySonra(bas)}T00:00`,
    aktif: true, gunluk_baski_limiti: '',
    hedef_eczaneler: [], hedef_iller: [], hedef_ilceler: [], hedef_bolgeler: [],
  };
};

export function useBarkodLogolar() {
  const logolar = ref([]), yukleniyor = ref(false), hata = ref('');
  async function yukle() {
    yukleniyor.value = true; hata.value = '';
    try {
      const { data } = await http.get(LOGO_URL, { __silent: true });
      logolar.value = liste(data);
    } catch (e) {
      hata.value = e?.response?.data?.detail || 'Logolar yüklenemedi.';
      toast.error(hata.value);
    } finally { yukleniyor.value = false; }
  }

  const form = reactive(bosForm());
  const cekmece = useFormCekmecesi(form);
  const duzenlenenId = ref(null), ilceDetaylari = ref([]), kaydediliyor = ref(false);
  const dosya = ref(null), onizleme = ref(''), yuklemeHatasi = ref(''), bitisElle = ref(false);
  let nesneUrl = '';
  function onizlemeAyarla(url, nesne = false) {
    if (nesneUrl) URL.revokeObjectURL(nesneUrl);
    nesneUrl = nesne ? url : '';
    onizleme.value = url;
  }

  function yeniAc() {
    Object.assign(form, bosForm());
    onizlemeAyarla(''); dosya.value = null; yuklemeHatasi.value = ''; bitisElle.value = false;
    ilceDetaylari.value = []; duzenlenenId.value = null;
    cekmece.ac();
  }
  function duzenleAc(l) {
    Object.assign(form, {
      ad: l.ad ?? '', media_url: l.media_url ?? '', object_key: l.object_key || '', checksum: l.checksum || '',
      baslangic_zamani: toDateTimeLocal(l.baslangic_zamani), bitis_zamani: toDateTimeLocal(l.bitis_zamani),
      aktif: !!l.aktif, gunluk_baski_limiti: l.gunluk_baski_limiti == null ? '' : String(l.gunluk_baski_limiti),
      hedef_eczaneler: [...(l.hedef_eczaneler ?? [])], hedef_iller: [...(l.hedef_iller ?? [])],
      hedef_ilceler: [...(l.hedef_ilceler ?? [])], hedef_bolgeler: [...(l.hedef_bolgeler ?? [])],
    });
    onizlemeAyarla(l.media_url || ''); dosya.value = null; yuklemeHatasi.value = ''; bitisElle.value = true;
    ilceDetaylari.value = l.hedef_ilce_detaylari ?? []; duzenlenenId.value = l.id;
    cekmece.ac();
  }
  function kapat() { cekmece.kapat(); duzenlenenId.value = null; }
  function kapatIstegi() { if (dosya.value) cekmece.vazgecAcik.value = true; else cekmece.kapatIstegi(); }

  // Yeni logoda bitiş, elle değiştirilmedikçe başlangıçtan bir ay sonradır.
  watch(() => form.baslangic_zamani, (yeni) => {
    if (!bitisElle.value && yeni) form.bitis_zamani = `${birAySonra(yeni.slice(0, 10))}T00:00`;
  });
  function bitisDegisti(v) { bitisElle.value = true; form.bitis_zamani = v; }

  async function dosyaSec(d) {
    yuklemeHatasi.value = '';
    if (!d) { dosya.value = null; onizlemeAyarla(form.media_url || ''); return; }
    if (d.type !== 'image/png') { yuklemeHatasi.value = 'Yalnızca PNG formatı kabul edilir.'; return; }
    if (d.size > LOGO.maxBytes) { yuklemeHatasi.value = 'Dosya boyutu 1 MB\'ı aşamaz.'; return; }
    try {
      const { w, h } = await gorselBoyutu(d);
      if (w > LOGO.enCok || h > LOGO.enCok) { yuklemeHatasi.value = `Görsel en fazla 336×336 px olabilir (yüklenen: ${w}×${h}).`; return; }
    } catch { /* boyut okunamazsa sunucu doğrular */ }
    dosya.value = d;
    onizlemeAyarla(URL.createObjectURL(d), true);
  }

  async function kaydet() {
    if (kaydediliyor.value) return;
    kaydediliyor.value = true;
    try {
      if (dosya.value) {
        const fd = new FormData();
        fd.append('file', dosya.value);
        const { data: up } = await http.post(UPLOAD_URL, fd, { __silent: true });
        form.media_url = up.media_url; form.object_key = up.object_key; form.checksum = up.checksum;
        dosya.value = null;
      }
      const govde = {
        ad: form.ad, media_url: form.media_url, object_key: form.object_key, checksum: form.checksum,
        baslangic_zamani: form.baslangic_zamani ? new Date(form.baslangic_zamani).toISOString() : '',
        bitis_zamani: form.bitis_zamani ? new Date(form.bitis_zamani).toISOString() : '',
        aktif: form.aktif,
        gunluk_baski_limiti: form.gunluk_baski_limiti === '' || form.gunluk_baski_limiti == null ? null : Number(form.gunluk_baski_limiti),
        hedef_eczaneler: form.hedef_eczaneler, hedef_iller: form.hedef_iller, hedef_ilceler: form.hedef_ilceler, hedef_bolgeler: form.hedef_bolgeler,
      };
      if (duzenlenenId.value) {
        await http.patch(`${LOGO_URL}${duzenlenenId.value}/`, govde, { __silent: true });
        toast.success('Logo güncellendi.');
      } else {
        await http.post(LOGO_URL, govde, { __silent: true });
        toast.success('Logo oluşturuldu.');
      }
      await yukle();
      kapat();
    } catch (e) {
      toast.error(hataMetni(e, 'Kayıt başarısız.'));
    } finally { kaydediliyor.value = false; }
  }

  const degisen = ref(null);
  async function aktifDegistir(l) {
    if (degisen.value) return;
    degisen.value = l.id;
    try {
      await http.patch(`${LOGO_URL}${l.id}/`, { aktif: !l.aktif }, { __silent: true });
      await yukle();
      toast.success(l.aktif ? 'Logo pasifleştirildi.' : 'Logo aktifleştirildi.');
    } catch { toast.error('Durum değiştirilemedi.'); } finally { degisen.value = null; }
  }

  return {
    logolar, yukleniyor, hata, yukle,
    form, cekmece, duzenlenenId, ilceDetaylari, kaydediliyor, dosya, onizleme, yuklemeHatasi,
    yeniAc, duzenleAc, kapat, kapatIstegi, bitisDegisti, dosyaSec, kaydet, degisen, aktifDegistir,
  };
}
