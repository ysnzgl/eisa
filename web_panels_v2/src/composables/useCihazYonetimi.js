/**
 * Eczane & Cihaz ekranının (/admin/devices) mantığı. Kurallar eski DeviceManagement.vue ile aynıdır:
 * eczane listesi ve sözleşmeli kayıt, kiosk izleme, kiosk ekleme/eşleştirme/düzenleme/taşıma, ses kütüphanesi,
 * bağlantı onayı ve reddi.
 */
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { toast } from 'vue-sonner';
import { getAktifFiyat } from '../services/abonelik';
import { CURRENT_CONTRACT_VERSION, contractDetails, contractPlans, missingDevicePlan } from '../services/contractForm';
import {
  approveProvisioningRequest, createKiosk, createPharmacy, deleteKiosk, deleteKioskLibraryAudio, deletePharmacy, getKiosk, getKioskStatus,
  getPharmacies, listKioskAudioLibrary, listProvisioningRequests, previewKioskAudio, rejectProvisioningRequest, resetKioskDeviceId,
  setKioskIdleAudios, transferKiosk, updateKiosk, updatePharmacy, uploadKioskAudioLibrary,
} from '../services/devices';
import { matchPhysicalDevice } from '../services/inventory';
import { getIlceler, getIller, getVergiDaireleri } from '../services/lookups';
import { MAC_DESENI, MAC_HATASI, cevrimici, eczaneSecenekleri, hataMetni } from './kioskCihaz';

export const ECZANE_DURUMLARI = [
  { deger: 'active', ad: 'Aktif ve sözleşmeli' }, { deger: 'inactive', ad: 'Pasif' }, { deger: 'no-contract', ad: 'Sözleşmesiz' },
  { deger: 'expired', ad: 'Sözleşmesi bitenler' }, { deger: 'all', ad: 'Tüm eczaneler' },
];
export const KIOSK_SEKMELERI = ['all', 'online', 'offline', 'pending'];
export const SURE_BIRIMLERI = [{ deger: 'seconds', ad: 'Sn' }, { deger: 'minutes', ad: 'Dk' }];
export const SES_ZAMANLARI = [{ deger: 'BUSINESS_HOURS', ad: 'Mesai içi (08:00–19:00)' }, { deger: 'ALL_DAY', ad: 'Mesai dışı / 24 saat' }];
export const IMZA_TIPLERI = [{ deger: 'DIJITAL', ad: 'SMS onayı' }, { deger: 'ISLAK', ad: 'Islak imza' }];
const SES_TURLERI = new Set(['audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/x-wav', 'audio/wave', 'audio/vnd.wave', 'audio/ogg', 'application/ogg']);
const ZORUNLU = [['name', 'Eczane adı'], ['il', 'İl'], ['ilce', 'İlçe'], ['adres', 'Adres'], ['owner', 'Eczacı'], ['tcNo', 'T.C. kimlik no'], ['vergiDairesi', 'Vergi dairesi'], ['vergiNo', 'Vergi no'], ['telefon', 'Telefon'], ['eposta', 'E-posta']];

const bosEczane = () => ({ name: '', il: '', ilce: '', adres: '', owner: '', tcNo: '', vergiDairesi: null, vergiNo: '', bankaAdi: '', iban: '', telefon: '', smsTelefon: '', eposta: '', kepAdresi: '', eczaneKodu: '', isActive: true });
/** Yeni eczane ile birlikte oluşturulan sözleşme (sözleşmesiz eczane olmaz). */
export const bosSozlesme = () => ({
  ...contractDetails(), imza_tipi: 'DIJITAL', sozlesme_surumu: CURRENT_CONTRACT_VERSION, tur: 'STANDART', sozlesme_tipi_ay: 24, demo_gun: 30,
  baslangic_tarihi: new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' }), oteleme_ay: 0, aylik_kullanim_bedeli: '3900.00',
  durum: 'AKTIF', notlar: '', kdv_orani: 0, cihaz_kdv_orani: 0, iptal_ceza_orani: '2.00',
});
const bosKioskAyari = () => ({
  ad: '', mac: '', isActive: true, interactionTimeoutSeconds: 20, idleContentMinSeconds: 10, idleContentMaxSeconds: 12, idleContentRefreshSeconds: 300,
  idleAudioDelayMinutes: 20, idleAudioRepeatMinutes: 5, interactionTimeoutUnit: 'seconds', idleContentMinUnit: 'seconds', idleContentMaxUnit: 'seconds',
  idleContentRefreshUnit: 'seconds', idleAudioDelayUnit: 'minutes', idleAudioRepeatUnit: 'minutes', idleAudioScheduleMode: 'ALL_DAY',
  idleAudioPlayOnDuty: false, idleAudioEnabled: false, idleAudioCountdownVisible: false,
});

export function sozlesmeOdemesi(sozlesme) {
  const c = sozlesme;
  const temel = { ...contractDetails(c), imza_tipi: c.imza_tipi, cihaz_planlari: contractPlans(c), tur: c.tur, baslangic_tarihi: c.baslangic_tarihi, durum: c.durum, notlar: c.notlar };
  if (c.tur === 'DEMO') return { ...temel, demo_gun: Number(c.demo_gun) };
  return { ...temel, sozlesme_tipi_ay: Number(c.sozlesme_tipi_ay), oteleme_ay: Number(c.oteleme_ay), aylik_kullanim_bedeli: c.aylik_kullanim_bedeli, kdv_orani: c.kdv_orani, tevkifat_orani: c.tevkifat_orani || '', iptal_ceza_orani: c.iptal_ceza_orani };
}

export function sozlesmeEtiketi(e) {
  const s = e.aktifSozlesme;
  if (!s) return { metin: 'Sözleşme yok', ton: 'tehlike' };
  const ton = s.kalan_gun == null ? 'notr' : s.kalan_gun < 0 ? 'tehlike' : s.kalan_gun <= 30 ? 'dikkat' : 'olumlu';
  return { metin: `${s.tur_display} · ${s.kalan_gun < 0 ? `${Math.abs(s.kalan_gun)}g geçti` : `${s.kalan_gun}g`}`, ton };
}
const ODEME = { GUNCEL: ['Güncel', 'olumlu'], DEMO: ['Demo', 'vurgu'], BEKLEYEN: ['Bekleyen', 'dikkat'], GECIKTI: ['Gecikmiş', 'tehlike'], YOK: ['Sözleşme yok', 'tehlike'] };
export const odemeEtiketi = (d) => { const [metin, ton] = ODEME[d] ?? [d || 'Yok', 'notr']; return { metin, ton }; };

/** Backend alan hatalarından ({ tc_no: ['…'] }) ilk mesajı döndürür. */
export function ilkApiHatasi(data) {
  if (!data || typeof data !== 'object') return '';
  if (data.detail) return data.detail;
  const ilk = Object.values(data)[0];
  if (typeof ilk === 'string') return ilk;
  if (Array.isArray(ilk)) return typeof ilk[0] === 'string' ? ilk[0] : ilkApiHatasi(ilk[0]);
  return ilkApiHatasi(ilk);
}

export function eczaneHatasi(f, { cep, smsIcinBuNumara }) {
  const eksik = ZORUNLU.filter(([k]) => !String(f[k] ?? '').trim()).map(([, ad]) => ad);
  if (eksik.length) return `Zorunlu alanlar boş: ${eksik.join(', ')}.`;
  if (cep && !smsIcinBuNumara && !f.smsTelefon) return 'SMS onayı için eczacının cep telefonunu girin veya mevcut numarayı seçin.';
  if (!/^[1-9]\d{10}$/.test(f.tcNo.replace(/\s/g, ''))) return 'T.C. kimlik numarası 11 haneli olmalıdır.';
  if (!/^\d{10}$/.test(f.vergiNo.replace(/\s/g, ''))) return 'Vergi numarası 10 haneli olmalıdır.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.eposta.trim())) return 'Geçerli bir e-posta adresi girin.';
  return '';
}

const saniye = (deger, birim) => Number(deger) * (birim === 'minutes' ? 60 : 1);
/** Kiosk ayarlarını saniyeye çevirip sınırlarını denetler. Hata varsa { hata } döner. */
export function kioskSureleri(f) {
  const s = {
    interactionTimeoutSeconds: saniye(f.interactionTimeoutSeconds, f.interactionTimeoutUnit), idleContentMinSeconds: saniye(f.idleContentMinSeconds, f.idleContentMinUnit),
    idleContentMaxSeconds: saniye(f.idleContentMaxSeconds, f.idleContentMaxUnit), idleContentRefreshSeconds: saniye(f.idleContentRefreshSeconds, f.idleContentRefreshUnit),
    idleAudioDelaySeconds: saniye(f.idleAudioDelayMinutes, f.idleAudioDelayUnit), idleAudioRepeatSeconds: saniye(f.idleAudioRepeatMinutes, f.idleAudioRepeatUnit),
  };
  const sinirlar = [
    ['İşlemsizlik süresi', s.interactionTimeoutSeconds, 5, 3600], ['Idle içerik minimum süresi', s.idleContentMinSeconds, 5, 300],
    ['Idle içerik maksimum süresi', s.idleContentMaxSeconds, 5, 300], ['Idle içerik yenileme süresi', s.idleContentRefreshSeconds, 30, 3600],
    ['İlk ses bekleme süresi', s.idleAudioDelaySeconds, 60, 86400], ['Ses tekrar aralığı', s.idleAudioRepeatSeconds, 60, 86400],
  ];
  for (const [ad, deger, enAz, enCok] of sinirlar) {
    if (!Number.isInteger(Number(deger)) || Number(deger) < enAz || Number(deger) > enCok) return { hata: `${ad} ${enAz}–${enCok} saniye arasında olmalıdır. Dk/Sn birimini kontrol edin.` };
  }
  if (s.idleContentMinSeconds > s.idleContentMaxSeconds) return { hata: 'Idle içerik maksimum süresi minimum süreden küçük olamaz.' };
  return { sureler: s };
}

export function useCihazYonetimi() {
  const route = useRoute(), router = useRouter();

  // ─── Listeler ───
  const iller = ref([]), ilceler = ref([]), ilcelerYukleniyor = ref(false), vergiDaireleri = ref([]), vergiDaireleriYukleniyor = ref(false);
  const eczaneler = ref([]), kiosklar = ref([]), talepler = ref([]);
  const eczaneYukleniyor = ref(true), kioskYukleniyor = ref(true), talepYukleniyor = ref(true), eczaneHata = ref(''), kioskHata = ref('');
  const arama = ref(''), durum = ref('active');
  const sekme = ref(KIOSK_SEKMELERI.includes(route.query.kiosk_tab) ? route.query.kiosk_tab : 'all');

  async function ilceleriYukle(il) {
    if (!il) { ilceler.value = []; return; }
    ilcelerYukleniyor.value = true;
    try { ilceler.value = await getIlceler(il); } catch { ilceler.value = []; } finally { ilcelerYukleniyor.value = false; }
  }
  async function vergiDaireleriniYukle(il) {
    if (!il) { vergiDaireleri.value = []; return; }
    vergiDaireleriYukleniyor.value = true;
    try { vergiDaireleri.value = (await getVergiDaireleri(il)).map((v) => ({ deger: v.id, ad: v.ad })); } catch { vergiDaireleri.value = []; } finally { vergiDaireleriYukleniyor.value = false; }
  }
  async function eczaneleriYukle() {
    eczaneYukleniyor.value = true; eczaneHata.value = '';
    try { eczaneler.value = await getPharmacies(); } catch (e) { eczaneHata.value = hataMetni(e, 'Eczaneler yüklenemedi.'); } finally { eczaneYukleniyor.value = false; }
  }
  async function kiosklariYukle() {
    kioskYukleniyor.value = true; kioskHata.value = '';
    try { kiosklar.value = await getKioskStatus(); } catch (e) { kioskHata.value = hataMetni(e, 'Kiosk durumları alınamadı.'); } finally { kioskYukleniyor.value = false; }
  }
  async function talepleriYukle() {
    talepYukleniyor.value = true;
    try { talepler.value = await listProvisioningRequests(); } catch (e) { kioskHata.value = hataMetni(e, 'Bağlantı talepleri alınamadı.'); } finally { talepYukleniyor.value = false; }
  }
  const cihazlariYenile = () => Promise.all([kiosklariYukle(), talepleriYukle()]);
  const hepsiniYenile = () => Promise.all([eczaneleriYukle(), cihazlariYenile()]);

  function durumaUyar(e) {
    const kalan = e.aktifSozlesme?.kalan_gun;
    return { active: e.isActive && kalan != null && kalan >= 0, inactive: !e.isActive, 'no-contract': !e.aktifSozlesme, expired: kalan < 0, all: true }[durum.value];
  }
  const suzulenEczaneler = computed(() => {
    const q = arama.value.trim().toLocaleLowerCase('tr-TR'), icerir = (v) => String(v ?? '').toLocaleLowerCase('tr-TR').includes(q);
    return eczaneler.value.filter((e) => durumaUyar(e) && (!q || icerir(e.name) || icerir(e.ilAdi) || icerir(e.ilceAdi) || icerir(e.owner)
      || kiosklar.value.some((k) => k.pharmacyId === e.id && [k.physicalDevice?.seri_no, k.mac, k.ad].some((v) => v && icerir(v)))));
  });
  const cevrimiciKiosklar = computed(() => kiosklar.value.filter(cevrimici));
  const cevrimdisiKiosklar = computed(() => kiosklar.value.filter((k) => !cevrimici(k)));
  const bekleyenTalepler = computed(() => talepler.value.filter((t) => t.status === 'PENDING'));
  const sekmeKiosklari = computed(() => ({ online: cevrimiciKiosklar.value, offline: cevrimdisiKiosklar.value, pending: [] })[sekme.value] ?? kiosklar.value);
  const sekmeler = computed(() => [
    { deger: 'all', ad: `Tümü (${kiosklar.value.length})` }, { deger: 'online', ad: `Online (${cevrimiciKiosklar.value.length})` },
    { deger: 'offline', ad: `Offline (${cevrimdisiKiosklar.value.length})` }, { deger: 'pending', ad: `Onay Bekleyen (${bekleyenTalepler.value.length})` },
  ]);
  watch(sekme, (s) => { router.replace({ query: { ...route.query, kiosk_tab: s === 'all' ? undefined : s } }).catch(() => {}); });
  watch(() => route.query.kiosk_tab, (s) => { if (KIOSK_SEKMELERI.includes(s) && s !== sekme.value) sekme.value = s; });
  const secenekler = computed(() => eczaneSecenekleri(eczaneler.value));

  function kioskGecmisi(kioskId) {
    const zaman = (t) => new Date(t.firstSeenAt || t.approvedAt || t.rejectedAt || 0);
    return talepler.value.filter((t) => t.kioskId === kioskId).slice().sort((a, b) => zaman(b) - zaman(a));
  }
  const makineAdi = (kiosk) => kioskGecmisi(kiosk.id)[0]?.hostname || '—';

  onMounted(async () => {
    window.addEventListener('eisa-provisioning-refresh', cihazlariYenile);
    const [il] = await Promise.allSettled([getIller(), hepsiniYenile()]);
    iller.value = il.value ?? [];
  });
  onBeforeUnmount(() => window.removeEventListener('eisa-provisioning-refresh', cihazlariYenile));

  // ─── Eczane ekle / düzenle ───
  const eczaneFormu = reactive({ acik: false, mod: 'add', hedef: null, hata: '', kaydediliyor: false, varsayilanYukleniyor: false, smsIcinBuNumara: true, ilk: '' });
  const form = ref(bosEczane()), sozlesme = ref(bosSozlesme());
  const telefonRakam = computed(() => String(form.value.telefon ?? '').replace(/\D/g, ''));
  const cep = computed(() => /^(?:90|0)?5\d{9}$/.test(telefonRakam.value));
  const sabitHat = computed(() => /^(?:90|0)?[234]\d{9}$/.test(telefonRakam.value));
  const formOzeti = () => JSON.stringify([form.value, eczaneFormu.mod === 'add' ? sozlesme.value : null, eczaneFormu.smsIcinBuNumara]);
  const formKirli = computed(() => eczaneFormu.acik && formOzeti() !== eczaneFormu.ilk);

  function ilSec(il) {
    const deger = il === '' || il === null ? '' : Number(il);
    form.value = { ...form.value, il: deger, ilce: '', vergiDairesi: null };
    ilceleriYukle(deger); vergiDaireleriniYukle(deger);
  }
  async function eczaneEkle() {
    if (eczaneFormu.varsayilanYukleniyor) return;
    eczaneFormu.varsayilanYukleniyor = true;
    form.value = bosEczane(); sozlesme.value = bosSozlesme(); eczaneFormu.smsIcinBuNumara = true;
    try {
      const { data } = await getAktifFiyat();
      if (data) Object.assign(sozlesme.value, { aylik_kullanim_bedeli: data.abonelik_bedeli, kdv_orani: data.abonelik_kdv_orani ?? 0, cihaz_kdv_orani: data.cihaz_kdv_orani ?? 0, iptal_ceza_orani: data.iptal_ceza_orani ?? '2.00' });
    } catch { toast.error('Aktif fiyat yüklenemedi. Sözleşme tutarlarını kontrol edin.'); } finally { eczaneFormu.varsayilanYukleniyor = false; }
    Object.assign(eczaneFormu, { hata: '', mod: 'add', hedef: null, acik: true });
    ilceler.value = []; vergiDaireleri.value = [];
    await nextTick(); eczaneFormu.ilk = formOzeti();
  }
  async function eczaneDuzenle(e) {
    eczaneFormu.smsIcinBuNumara = !e.smsTelefon;
    form.value = { name: e.name, il: e.il, ilce: e.ilce, adres: e.adres, owner: e.owner, tcNo: e.tcNo, vergiDairesi: e.vergiDairesi, vergiNo: e.vergiNo, bankaAdi: e.bankaAdi, iban: e.iban, telefon: e.telefon, smsTelefon: e.smsTelefon || '', eposta: e.eposta, kepAdresi: e.kepAdresi ?? '', eczaneKodu: e.eczaneKodu, isActive: e.isActive };
    Object.assign(eczaneFormu, { hata: '', mod: 'edit', hedef: e, acik: true });
    ilceleriYukle(e.il); vergiDaireleriniYukle(e.il);
    await nextTick(); eczaneFormu.ilk = formOzeti();
  }
  function smsTelefonuYaz(v) { form.value.smsTelefon = v.trim(); eczaneFormu.smsIcinBuNumara = false; }
  async function eczaneKaydet() {
    if (eczaneFormu.kaydediliyor) return;
    const hata = eczaneHatasi(form.value, { cep: cep.value, smsIcinBuNumara: eczaneFormu.smsIcinBuNumara });
    if (hata) { eczaneFormu.hata = hata; return; }
    eczaneFormu.hata = '';
    const eczane = { ...form.value, smsTelefon: cep.value && eczaneFormu.smsIcinBuNumara ? '' : form.value.smsTelefon };
    if (eczaneFormu.mod === 'add') {
      if (!sozlesme.value.baslangic_tarihi) { eczaneFormu.hata = 'Sözleşme başlangıç tarihi zorunludur.'; return; }
      eczaneFormu.hata = missingDevicePlan(sozlesme.value);
      if (eczaneFormu.hata) return;
    }
    eczaneFormu.kaydediliyor = true;
    try {
      if (eczaneFormu.mod === 'add') await createPharmacy({ ...eczane, sozlesme: sozlesmeOdemesi(sozlesme.value) });
      else await updatePharmacy(eczaneFormu.hedef.id, eczane);
      eczaneFormu.acik = false;
      await eczaneleriYukle();
    } catch (e) { eczaneFormu.hata = ilkApiHatasi(e?.response?.data) || 'İşlem sırasında hata oluştu.'; } finally { eczaneFormu.kaydediliyor = false; }
  }

  // ─── Kaydedilmemiş değişiklik onayı ───
  const vazgec = ref('');
  function eczaneFormunuKapat() { if (eczaneFormu.kaydediliyor) return; if (formKirli.value) vazgec.value = 'eczane'; else eczaneFormu.acik = false; }
  function vazgecOnayla() { if (vazgec.value === 'eczane') eczaneFormu.acik = false; else if (vazgec.value === 'kiosk') kioskDuzenleKapat(true); vazgec.value = ''; }

  // ─── Eczane sil ───
  const eczaneSil = reactive({ hedef: null, siliniyor: false });
  async function eczaneSilOnayla() {
    eczaneSil.siliniyor = true;
    try { await deletePharmacy(eczaneSil.hedef.id); eczaneSil.hedef = null; await eczaneleriYukle(); } catch { /* hata api.js içinde gösterilir */ } finally { eczaneSil.siliniyor = false; }
  }
  const sozlesmeler = (e) => ({ path: '/admin/abonelik', query: { eczane: e.id } });

  // ─── Kiosk ekle / cihaz eşleştir ───
  const kioskEkle = reactive({ acik: false, eczane: null, eslesen: null, mac: '', ad: '', cihaz: null, hata: '', kaydediliyor: false });
  function kioskEkleAc(eczane, kiosk = null) { Object.assign(kioskEkle, { acik: true, eczane, eslesen: kiosk, mac: kiosk?.mac || '', ad: kiosk?.ad || '', cihaz: null, hata: '' }); }
  async function kioskEkleKaydet() {
    const mac = kioskEkle.mac.trim(), ad = kioskEkle.ad.trim(), eslesen = kioskEkle.eslesen;
    if (!kioskEkle.cihaz) { kioskEkle.hata = 'Kayıtlı cihaz seçin.'; return; }
    if (!eslesen && !mac) { kioskEkle.hata = 'MAC adresi zorunludur.'; return; }
    if (!eslesen && !MAC_DESENI.test(mac)) { kioskEkle.hata = MAC_HATASI; return; }
    if (!eslesen && !ad) { kioskEkle.hata = 'Kiosk adı zorunludur.'; return; }
    kioskEkle.kaydediliyor = true; kioskEkle.hata = '';
    try {
      if (eslesen) await matchPhysicalDevice(kioskEkle.cihaz, eslesen.id);
      else await createKiosk({ pharmacyId: kioskEkle.eczane.id, mac, ad, physicalDeviceId: kioskEkle.cihaz });
      await cihazlariYenile();
      kioskEkle.acik = false;
      toast.success('Kiosk envanterle eşleştirildi.');
    } catch (e) { kioskEkle.hata = hataMetni(e); } finally { kioskEkle.kaydediliyor = false; }
  }

  // ─── Kiosk düzenle ve ses kütüphanesi ───
  const kd = reactive({ acik: false, hedef: null, hata: '', yukleniyor: false, yuklendi: false, kaydediliyor: false, ilk: '' });
  const ayar = ref(bosKioskAyari()), seciliSesler = ref([]), kutuphane = ref([]), kutuphaneYukleniyor = ref(false), sesDosyalari = ref([]), sesYukleniyor = ref(false);
  const silinecekSes = ref(null), sesSiliniyor = ref(false);
  const onizleme = reactive({ kaynak: '', ad: '', yukleniyor: false });
  let duzenlemeSirasi = 0, onizlemeSirasi = 0;
  const tumSeslerSecili = computed(() => kutuphane.value.length > 0 && kutuphane.value.every((s) => seciliSesler.value.includes(s.id)));
  const kioskMesgul = computed(() => sesYukleniyor.value || kd.kaydediliyor || sesSiliniyor.value);
  const kioskOzeti = () => JSON.stringify([ayar.value, seciliSesler.value]);
  const kioskKirli = computed(() => kd.acik && kd.yuklendi && kioskOzeti() !== kd.ilk);

  function onizlemeyiDurdur() {
    onizlemeSirasi += 1;
    const eski = onizleme.kaynak;
    onizleme.kaynak = '';
    if (eski) nextTick(() => URL.revokeObjectURL(eski));
    onizleme.yukleniyor = false;
  }
  onBeforeUnmount(onizlemeyiDurdur);
  async function sesiDinle(ses) {
    onizlemeyiDurdur();
    const sira = onizlemeSirasi;
    onizleme.yukleniyor = true;
    try {
      const url = await previewKioskAudio(ses.id);
      if (sira !== onizlemeSirasi) { URL.revokeObjectURL(url); return; }
      Object.assign(onizleme, { ad: ses.originalName, kaynak: url });
    } catch { if (sira === onizlemeSirasi) toast.error('Ses önizlemesi yüklenemedi.'); } finally { if (sira === onizlemeSirasi) onizleme.yukleniyor = false; }
  }
  function onizlemeHatasi(kod) {
    if (!onizleme.kaynak || kod === 1) return;
    toast.error(kod === 3 ? 'Ses dosyası çözümlenemedi.' : kod === 4 ? 'Ses biçimi desteklenmiyor veya tarayıcı ses kaynağını engelliyor.' : 'Ses oynatılamadı. Dinle düğmesiyle yeniden deneyin.');
  }
  function ayarUygula(k) {
    kd.hedef = k;
    ayar.value = {
      ...bosKioskAyari(), ad: k.ad || '', mac: k.mac || '', isActive: k.isActive !== false,
      interactionTimeoutSeconds: k.interactionTimeoutSeconds ?? 20, idleContentMinSeconds: k.idleContentMinSeconds ?? 10, idleContentMaxSeconds: k.idleContentMaxSeconds ?? 12,
      idleContentRefreshSeconds: k.idleContentRefreshSeconds ?? 300, idleAudioDelayMinutes: (k.idleAudioDelaySeconds ?? 1200) / 60, idleAudioRepeatMinutes: (k.idleAudioRepeatSeconds ?? 300) / 60,
      idleAudioScheduleMode: k.idleAudioScheduleMode ?? 'ALL_DAY', idleAudioPlayOnDuty: k.idleAudioPlayOnDuty === true, idleAudioEnabled: k.idleAudioEnabled === true, idleAudioCountdownVisible: k.idleAudioCountdownVisible === true,
    };
    seciliSesler.value = (k.idleAudioFiles || []).map((d) => d.assetId || d.id).filter(Boolean);
    // Dakikaya tam bölünmeyen süre saniye olarak gösterilir.
    for (const [sn, deger, birim] of [['idleAudioDelaySeconds', 'idleAudioDelayMinutes', 'idleAudioDelayUnit'], ['idleAudioRepeatSeconds', 'idleAudioRepeatMinutes', 'idleAudioRepeatUnit']]) {
      if (k[sn] % 60) { ayar.value[deger] = k[sn]; ayar.value[birim] = 'seconds'; }
    }
  }
  async function kutuphaneyiYukle() {
    kutuphaneYukleniyor.value = true;
    try { kutuphane.value = await listKioskAudioLibrary(); } catch (e) { kd.hata = e?.response?.data?.detail || 'Ses kütüphanesi yüklenemedi.'; } finally { kutuphaneYukleniyor.value = false; }
  }
  async function kioskDuzenleAc(kiosk) {
    const sira = ++duzenlemeSirasi;
    ayarUygula(kiosk);
    Object.assign(kd, { yukleniyor: true, yuklendi: false, hata: '', acik: true });
    sesDosyalari.value = [];
    kutuphaneyiYukle();
    try {
      const guncel = await getKiosk(kiosk.id);
      if (sira !== duzenlemeSirasi) return;
      ayarUygula(guncel); kd.yuklendi = true; kd.ilk = kioskOzeti();
    } catch { if (sira === duzenlemeSirasi) kd.hata = 'Kayıtlı cihaz ayarları alınamadı. Ekranı yeniden açın.'; } finally { if (sira === duzenlemeSirasi) kd.yukleniyor = false; }
  }
  function kioskDuzenleKapat(zorla = false) {
    if (kioskMesgul.value) return;
    if (!zorla && kioskKirli.value) { vazgec.value = 'kiosk'; return; }
    silinecekSes.value = null; onizlemeyiDurdur(); duzenlemeSirasi += 1;
    Object.assign(kd, { acik: false, hedef: null, hata: '' });
    sesDosyalari.value = []; seciliSesler.value = [];
  }
  function sesSec(id) { seciliSesler.value = seciliSesler.value.includes(id) ? seciliSesler.value.filter((x) => x !== id) : [...seciliSesler.value, id]; }
  function tumSesleriSec() { seciliSesler.value = tumSeslerSecili.value ? [] : [...new Set([...seciliSesler.value, ...kutuphane.value.map((s) => s.id)])]; }
  function sesDosyalariniSec(dosyalar) {
    const liste = dosyalar ?? [];
    for (const d of liste) {
      if (!SES_TURLERI.has(d.type)) { kd.hata = `${d.name}: yalnızca MP3, WAV veya OGG ses dosyası seçebilirsiniz.`; sesDosyalari.value = []; return; }
      if (d.size > 20 * 1024 * 1024) { kd.hata = `${d.name}: ses dosyası 20 MB'dan büyük olamaz.`; sesDosyalari.value = []; return; }
    }
    if (liste.length) kd.hata = '';
    sesDosyalari.value = liste;
  }
  async function kutuphaneyeEkle() {
    if (!sesDosyalari.value.length || sesYukleniyor.value) return;
    sesYukleniyor.value = true;
    try {
      kutuphane.value = [...kutuphane.value, ...await uploadKioskAudioLibrary(sesDosyalari.value)];
      sesDosyalari.value = [];
      toast.success('Sesler kütüphaneye eklendi. Kioska atamak için listeden seçin.');
    } catch { toast.error('Sesler yüklenemedi. Tekrar deneyin.'); } finally { sesYukleniyor.value = false; }
  }
  async function sesiSil() {
    if (!silinecekSes.value || sesSiliniyor.value) return;
    sesSiliniyor.value = true;
    const id = silinecekSes.value.id;
    try {
      await deleteKioskLibraryAudio(id);
      onizlemeyiDurdur();
      kutuphane.value = kutuphane.value.filter((s) => s.id !== id);
      seciliSesler.value = seciliSesler.value.filter((s) => s !== id);
      if (!seciliSesler.value.length) ayar.value.idleAudioEnabled = false;
      silinecekSes.value = null;
      toast.success('Ses kütüphaneden ve bağlı kiosklardan kaldırıldı.');
      await kiosklariYukle();
    } catch { toast.error('Ses silinemedi. Tekrar deneyin.'); } finally { sesSiliniyor.value = false; }
  }
  async function anahtariKopyala() {
    const anahtar = kd.hedef?.appKey;
    if (!anahtar || anahtar === '—') return;
    try { await navigator.clipboard.writeText(anahtar); toast.success('Kopyalandı!'); } catch { toast.error('Kopyalanamadı'); }
  }
  async function kioskKaydet() {
    if (kd.kaydediliyor || !kd.yuklendi) return;
    const ad = String(ayar.value.ad).trim(), mac = String(ayar.value.mac).trim();
    if (!ad) { kd.hata = 'Kiosk adı zorunludur.'; return; }
    if (!mac) { kd.hata = 'MAC adresi zorunludur.'; return; }
    if (!MAC_DESENI.test(mac)) { kd.hata = MAC_HATASI; return; }
    const { hata, sureler } = kioskSureleri(ayar.value);
    if (hata) { kd.hata = hata; return; }
    kd.kaydediliyor = true; kd.hata = '';
    try {
      const sesAcik = ayar.value.idleAudioEnabled, id = kd.hedef.id;
      await updateKiosk(id, { ad, mac, isActive: ayar.value.isActive, ...sureler, idleAudioScheduleMode: ayar.value.idleAudioScheduleMode, idleAudioPlayOnDuty: ayar.value.idleAudioPlayOnDuty, idleAudioCountdownVisible: ayar.value.idleAudioCountdownVisible, idleAudioEnabled: undefined });
      // Ses ataması sesi açar; kapalı istenmişse ardından kapatılır.
      await setKioskIdleAudios(id, seciliSesler.value);
      if (seciliSesler.value.length && !sesAcik) await updateKiosk(id, { idleAudioEnabled: false });
      await Promise.all([kiosklariYukle(), eczaneleriYukle()]);
      kd.kaydediliyor = false;
      kioskDuzenleKapat(true);
    } catch (e) { kd.hata = e?.response?.data?.detail || 'Kiosk güncellenemedi. Bilgileri ve ses dosyasını kontrol edin.'; } finally { kd.kaydediliyor = false; }
  }

  // ─── Kiosk detayı ve taşıma ───
  const detay = ref(null);
  const tasima = reactive({ hedef: null, eczane: null, neden: '', hata: '', kaydediliyor: false });
  const tasimaSecenekleri = computed(() => secenekler.value.filter((s) => String(s.deger) !== String(tasima.hedef?.pharmacyId)));
  const tasimaHedefAdi = computed(() => secenekler.value.find((s) => String(s.deger) === String(tasima.eczane))?.ad ?? '');
  function tasimaAc(kiosk = detay.value) { if (kiosk) Object.assign(tasima, { hedef: kiosk, eczane: null, neden: '', hata: '' }); }
  function tasimaKapat() { if (!tasima.kaydediliyor) Object.assign(tasima, { hedef: null, eczane: null, neden: '', hata: '' }); }
  async function tasimaOnayla() {
    if (!tasima.eczane) { tasima.hata = 'Yeni eczane seçimi zorunludur.'; return; }
    if (String(tasima.eczane) === String(tasima.hedef?.pharmacyId)) { tasima.hata = 'Cihaz zaten seçilen eczaneye bağlı.'; return; }
    if (tasima.neden.length > 250) { tasima.hata = 'Taşıma nedeni en fazla 250 karakter olabilir.'; return; }
    tasima.kaydediliyor = true; tasima.hata = '';
    try {
      const guncel = await transferKiosk(tasima.hedef.id, tasima.eczane, tasima.neden);
      if (detay.value?.id === guncel.id) detay.value = guncel;
      tasima.kaydediliyor = false; tasimaKapat();
      await Promise.all([kiosklariYukle(), eczaneleriYukle()]);
      toast.success('Cihaz yeni eczaneye taşındı.');
    } catch (e) { const d = e?.response?.data; tasima.hata = d?.detail || d?.target_pharmacy?.[0] || 'Cihaz taşınamadı.'; } finally { tasima.kaydediliyor = false; }
  }

  // ─── Bağlantı talebi: ayrıntı, onay, red ───
  const talepDetay = ref(null);
  const onay = reactive({ hedef: null, eczane: null, cihaz: null, ad: '', hata: '', kaydediliyor: false });
  const red = reactive({ hedef: null, neden: '', hata: '', kaydediliyor: false });
  function onayAc(t) { talepDetay.value = null; Object.assign(onay, { hedef: t, eczane: null, cihaz: null, ad: t.hostname || '', hata: '' }); }
  function redAc(t) { talepDetay.value = null; Object.assign(red, { hedef: t, neden: '', hata: '' }); }
  async function onayla() {
    if (!onay.eczane) { onay.hata = 'Eczane seçimi zorunludur.'; return; }
    if (!onay.ad.trim()) { onay.hata = 'Kiosk adı zorunludur.'; return; }
    if (onay.ad.trim().length > 50) { onay.hata = 'Kiosk adı en fazla 50 karakter olabilir.'; return; }
    if (!onay.cihaz) { onay.hata = 'Kayıtlı cihaz seçin.'; return; }
    onay.kaydediliyor = true; onay.hata = '';
    try {
      await approveProvisioningRequest(onay.hedef.id, { eczane_id: Number(onay.eczane), fiziksel_cihaz_id: onay.cihaz, ad: onay.ad.trim() });
      await cihazlariYenile();
      window.dispatchEvent(new Event('eisa-nav-badges-refresh'));
      onay.hedef = null;
      toast.success('Cihaz başarıyla onaylandı ve kiosk kaydı oluşturuldu.');
    } catch (e) { onay.hata = hataMetni(e); } finally { onay.kaydediliyor = false; }
  }
  async function reddet() {
    if (red.neden.length > 500) { red.hata = 'Red nedeni en fazla 500 karakter olabilir.'; return; }
    red.kaydediliyor = true; red.hata = '';
    try {
      await rejectProvisioningRequest(red.hedef.id, { rejection_reason: red.neden.trim() });
      await cihazlariYenile();
      window.dispatchEvent(new Event('eisa-nav-badges-refresh'));
      red.hedef = null;
      toast.success('Cihaz reddedildi.');
    } catch (e) { red.hata = e?.response?.data?.detail ?? 'Red işlemi sırasında hata oluştu.'; } finally { red.kaydediliyor = false; }
  }

  // ─── Kiosk kaldır ve Device ID sıfırla ───
  const kioskSil = reactive({ hedef: null, siliniyor: false });
  async function kioskSilOnayla() {
    kioskSil.siliniyor = true;
    try { await deleteKiosk(kioskSil.hedef.id); await Promise.all([kiosklariYukle(), eczaneleriYukle()]); kioskSil.hedef = null; } catch { /* hata api.js içinde gösterilir */ } finally { kioskSil.siliniyor = false; }
  }
  const sifirla = reactive({ hedef: null, calisiyor: false });
  async function sifirlaOnayla() {
    const kiosk = sifirla.hedef;
    sifirla.calisiyor = true;
    try {
      await resetKioskDeviceId(kiosk.id);
      sifirla.hedef = null;
      toast.success('Device ID sıfırlandı. Kiosk kendi kendine yeniden bağlanacak.');
      await kiosklariYukle();
    } catch { sifirla.hedef = null; toast.error('Device ID sıfırlanamadı.'); } finally { sifirla.calisiyor = false; }
  }

  return reactive({
    iller, ilceler, ilcelerYukleniyor, vergiDaireleri, vergiDaireleriYukleniyor, eczaneler, kiosklar, talepler, eczaneYukleniyor, kioskYukleniyor, talepYukleniyor, eczaneHata, kioskHata,
    arama, durum, sekme, sekmeler, suzulenEczaneler, sekmeKiosklari, bekleyenTalepler, secenekler, kioskGecmisi, makineAdi, cihazlariYenile, hepsiniYenile, eczaneleriYukle,
    eczaneFormu, form, sozlesme, cep, sabitHat, ilSec, eczaneEkle, eczaneDuzenle, smsTelefonuYaz, eczaneKaydet, eczaneFormunuKapat, vazgec, vazgecOnayla,
    eczaneSil, eczaneSilOnayla, sozlesmeler, kioskEkle, kioskEkleAc, kioskEkleKaydet,
    kd, ayar, seciliSesler, kutuphane, kutuphaneYukleniyor, sesDosyalari, sesYukleniyor, silinecekSes, sesSiliniyor, onizleme, tumSeslerSecili, kioskMesgul,
    sesiDinle, onizlemeHatasi, kioskDuzenleAc, kioskDuzenleKapat, sesSec, tumSesleriSec, sesDosyalariniSec, kutuphaneyeEkle, sesiSil, anahtariKopyala, kioskKaydet,
    detay, tasima, tasimaSecenekleri, tasimaHedefAdi, tasimaAc, tasimaKapat, tasimaOnayla, talepDetay, onay, red, onayAc, redAc, onayla, reddet,
    kioskSil, kioskSilOnayla, sifirla, sifirlaOnayla,
  });
}
