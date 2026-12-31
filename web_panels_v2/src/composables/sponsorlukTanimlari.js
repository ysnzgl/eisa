/**
 * Sponsorluk Tanımları ekranı (/admin/campaigns): kampanya listesi, üç adımlı düzenleme (Bilgiler → Medya → Hedefleme),
 * medya yükleme, hedefleme ve varsayılan plan, atanmış kiosklar, elle kiosk atama ve toplam tutar. Eski SponsorshipDefinitions.vue ile aynı davranış.
 */
import { computed, reactive, ref, watch } from 'vue';
import { toast } from 'vue-sonner';
import { addDateDuration, dateDuration, toDateTimeLocal } from '../lib/dateTime';
import {
  assignKiosksToCampaign, bulkActionCampaignsV2, createCampaignV2, createCreative, getCampaignKiosks, getCampaignOtomatikAtamaSorunlari,
  listCampaignsV2, listSponsorshipKiosks, listSponsorshipRegions, listSponsorshipTariffs, updateCampaignV2, uploadMedia,
} from '../services/dooh';
import { sponsorshipDeviceCount, sponsorshipMoney, sponsorshipTotal } from './sponsorshipPricing';
import { dizi, useOnay } from './sponsorlukOrtak';
import { extractCapacityError } from './useSponsorship';

export const DURUMLAR = { ACTIVE: { ad: 'Aktif', ton: 'olumlu' }, PAUSED: { ad: 'Duraklatıldı', ton: 'dikkat' }, COMPLETED: { ad: 'Tamamlandı', ton: 'notr' } };
export const durumu = (c) => DURUMLAR[c.status] || { ad: c.status, ton: 'notr' };
export const DURUM_SUZGECI = [{ deger: 'ALL', ad: 'Tümü' }, { deger: 'ACTIVE', ad: 'Aktif' }, { deger: 'PAUSED', ad: 'Duraklatıldı' }, { deger: 'COMPLETED', ad: 'Tamamlandı' }];
export const ADIMLAR = ['Bilgiler', 'Medya', 'Hedefleme'];
export const tarihYaz = (v) => { if (!v) return '—'; const d = new Date(v); return Number.isNaN(d.getTime()) ? String(v).slice(0, 10) : d.toLocaleDateString('tr-TR', { day: '2-digit', month: 'short', year: 'numeric' }); };
export const kapakMedyasi = (c) => (c.creatives || [])[0]?.media_url || '';
export function tutarYaz(c) {
  if (c.fiyat_ozeti?.toplam_tutar != null) return sponsorshipMoney(c.fiyat_ozeti.toplam_tutar);
  return c.fiyat_ozeti ? 'Güncel tarife seçin' : '—';
}
export const tutarAlti = (c) => (c.fiyat_ozeti ? `KDV dahil${c.fiyat_ozeti.ucretlendirme === 'CIHAZ_BASI' ? ` · ${sponsorshipMoney(c.fiyat_ozeti.brut_bedel)} / cihaz` : ' · sabit bedel'}` : '');

const varsayilanBaslangic = () => toDateTimeLocal(new Date());
const varsayilanBitis = () => { const d = new Date(); d.setMonth(d.getMonth() + 1); return toDateTimeLocal(d); };
const bosForm = () => ({
  name: '', advertiser_name: '', start_date: varsayilanBaslangic(), end_date: varsayilanBitis(), status: 'ACTIVE', sponsorluk_tarifesi: '', bolge: '', creatives: [],
  hedef_eczaneler: [], hedef_iller: [], hedef_ilceler: [], hedef_bolgeler: [], plan_baslangic: '08:00', plan_bitis: '19:00', plan_adet: 10, plan_gunleri: [],
});

export function useSponsorlukTanimlari() {
  const { onay, sor, karar } = useOnay();
  const kampanyalar = ref([]), tarifeler = ref([]), bolgeler = ref([]), yukleniyor = ref(false), arama = ref(''), durumSuzgeci = ref('ALL');

  async function yenile() {
    yukleniyor.value = true;
    try { const { data } = await listCampaignsV2(); kampanyalar.value = dizi(data); } catch { toast.error('Sponsorluklar yüklenemedi.'); } finally { yukleniyor.value = false; }
  }
  async function ticariTanimlariYukle() {
    try {
      const [t, b] = await Promise.all([listSponsorshipTariffs({ aktif: 1 }), listSponsorshipRegions()]);
      tarifeler.value = dizi(t.data); bolgeler.value = dizi(b.data);
    } catch { toast.error('Tarife ve bölge tanımları yüklenemedi.'); }
  }
  const suzulmus = computed(() => {
    const q = arama.value.trim().toLocaleLowerCase('tr');
    return kampanyalar.value.filter((c) => (durumSuzgeci.value === 'ALL' || c.status === durumSuzgeci.value) && (!q || `${c.name} ${c.advertiser_name || ''}`.toLocaleLowerCase('tr').includes(q)));
  });
  const ozet = computed(() => ({
    toplam: kampanyalar.value.length,
    aktif: kampanyalar.value.filter((c) => c.status === 'ACTIVE').length,
    duraklatildi: kampanyalar.value.filter((c) => c.status === 'PAUSED').length,
    kiosk: kampanyalar.value.reduce((t, c) => t + (Number(c.assigned_kiosk_count) || 0), 0),
  }));

  // Düzenleme
  const acik = ref(false), duzenlenen = ref(null), adim = ref(1), kaydediliyor = ref(false), medyaYukleniyor = ref(false), adimHatasi = ref('');
  const form = reactive(bosForm()), ilceDetaylari = ref([]), sure = reactive({ deger: 10, birim: 'days' });
  let ilkHal = '';
  const anlik = () => JSON.stringify({ ...form, creatives: form.creatives.map(({ file, ...c }) => c) });
  const kirli = computed(() => acik.value && anlik() !== ilkHal);

  const seciliTarife = computed(() => tarifeler.value.find((x) => String(x.id) === String(form.sponsorluk_tarifesi)));
  const kayitliKampanya = computed(() => kampanyalar.value.find((c) => c.id === duzenlenen.value));
  const hesapTarifesi = computed(() => {
    const c = kayitliKampanya.value;
    return c && String(c.sponsorluk_tarifesi) === String(form.sponsorluk_tarifesi) && c.tarife_snapshot?.brut_bedel != null ? c.tarife_snapshot : seciliTarife.value;
  });
  /** Bölge tarifesinin bölgesi kaydedilince hedef bölgelere otomatik eklenir. */
  const tarifeBolgesiHedefte = computed(() => seciliTarife.value?.tur === 'BOLGE' && !!form.bolge);
  const hedefVar = computed(() => tarifeBolgesiHedefte.value || [form.hedef_eczaneler, form.hedef_iller, form.hedef_ilceler, form.hedef_bolgeler].some((x) => x.length));

  function sureyiAl() { const d = dateDuration(form.start_date, form.end_date); sure.deger = d?.value ?? 10; sure.birim = d?.unit ?? 'days'; }
  function bitisiHesapla() { if (!(Number(sure.deger) > 0)) return; const b = addDateDuration(form.start_date, sure.deger, sure.birim); if (b) form.end_date = b; }
  function baslangicDegisti(v) { form.start_date = v; bitisiHesapla(); }
  function sureDegisti(alan, v) { sure[alan] = alan === 'deger' ? (v === '' ? '' : Number(v)) : v; bitisiHesapla(); }

  function ac() {
    acik.value = true; adim.value = 1; adimHatasi.value = '';
    sureyiAl(); ilkHal = anlik();
  }
  function yeni() {
    duzenlenen.value = null; Object.assign(form, bosForm()); ilceDetaylari.value = [];
    atanmisKiosklar.value = []; atanmisHata.value = false; otomatikSorunlar.value = [];
    ac();
  }
  function duzenle(c) {
    duzenlenen.value = c.id; atanmisKiosklar.value = [];
    Object.assign(form, bosForm(), {
      name: c.name, advertiser_name: c.advertiser_name || '', start_date: toDateTimeLocal(c.start_date), end_date: toDateTimeLocal(c.end_date), status: c.status,
      sponsorluk_tarifesi: c.sponsorluk_tarifesi || '', bolge: c.bolge || '',
      hedef_eczaneler: [...(c.hedef_eczaneler ?? [])], hedef_iller: [...(c.hedef_iller ?? [])], hedef_ilceler: [...(c.hedef_ilceler ?? [])], hedef_bolgeler: [...(c.hedef_bolgeler ?? [])],
      plan_baslangic: c.plan_baslangic || '08:00', plan_bitis: c.plan_bitis === '24:00' ? '00:00' : (c.plan_bitis || '19:00'), plan_adet: c.plan_adet ?? 10, plan_gunleri: [...(c.plan_gunleri ?? [])],
      creatives: (c.creatives ?? []).map((cr) => ({
        id: cr.id, name: cr.name || 'Mevcut medya', duration_seconds: cr.duration_seconds, media_url: cr.media_url, uploaded_url: cr.media_url,
        object_key: cr.object_key || '', active_media_url: cr.active_media_url || '', active_object_key: cr.active_object_key || '',
      })),
    });
    ilceDetaylari.value = c.hedef_ilce_detaylari ?? [];
    ac();
    atanmislariYukle(c.id);
  }
  async function kapat() {
    if (kirli.value && !(await sor({ baslik: 'Kaydedilmemiş Değişiklikler', mesaj: 'Kaydedilmemiş değişiklikleriniz var. Kapatırsanız bu değişiklikler kaybolacak.', etiket: 'Değişiklikleri At' }))) return;
    acik.value = false;
  }

  function adimDogrula(n) {
    if (n === 1) {
      if (!form.name.trim()) return 'Sponsorluk adı zorunlu.';
      if (!form.start_date || !form.end_date) return 'Başlangıç ve bitiş tarihi zorunlu.';
      if (new Date(form.end_date) <= new Date(form.start_date)) return 'Bitiş tarihi başlangıçtan sonra olmalı.';
      if (!form.sponsorluk_tarifesi) return 'Sponsorluk tarifesi zorunlu.';
      if (seciliTarife.value?.tur === 'BOLGE' && !form.bolge) return 'Bölge tarifesinde bölge seçimi zorunlu.';
    }
    if (n === 2 && !form.creatives.length) return 'En az bir medya yükleyin.';
    if (n === 3 && hedefVar.value) {
      const bitis = form.plan_bitis === '00:00' ? '24:00' : form.plan_bitis;
      if (!form.plan_baslangic || !bitis || bitis <= form.plan_baslangic) return 'Plan bitiş saati başlangıçtan sonra olmalı.';
      if (!Number.isInteger(Number(form.plan_adet)) || form.plan_adet === '' || Number(form.plan_adet) < 1) return 'Hedefli sponsorlukta günlük gösterim adedi zorunlu.';
    }
    return null;
  }
  function ileri() { const h = adimDogrula(adim.value); if (h) { adimHatasi.value = h; return; } adimHatasi.value = ''; if (adim.value < 3) adim.value += 1; }
  function geri() { adimHatasi.value = ''; if (adim.value > 1) adim.value -= 1; }
  function adimaGit(n) { if (n < adim.value) { adimHatasi.value = ''; adim.value = n; } }

  async function medyaYukle(dosya) {
    if (!dosya) return;
    medyaYukleniyor.value = true;
    try {
      const data = await uploadMedia(dosya), adres = data.media_url ?? data.url ?? '';
      form.creatives.push({ file: dosya, name: dosya.name, duration_seconds: 15, media_url: adres, object_key: data.object_key ?? '', checksum: data.checksum ?? '', active_media_url: '', uploaded_url: adres });
    } catch (e) { toast.error(e?.response?.data?.error || 'Medya yüklenemedi.'); } finally { medyaYukleniyor.value = false; }
  }
  async function islemMedyasiYukle(dosya) {
    if (!dosya) return;
    if (!form.creatives.length) { toast.warning('Önce bekleme ekranı görselini yükleyin.'); return; }
    medyaYukleniyor.value = true;
    try {
      const data = await uploadMedia(dosya);
      form.creatives[0].active_media_url = data.media_url ?? data.url ?? '';
      form.creatives[0].active_object_key = data.object_key ?? '';
    } catch (e) { toast.error(e?.response?.data?.error || 'Medya yüklenemedi.'); } finally { medyaYukleniyor.value = false; }
  }
  function islemMedyasiniKaldir() { if (form.creatives.length) form.creatives[0].active_media_url = ''; }
  function medyaKaldir(i) { form.creatives.splice(i, 1); }

  function govde() {
    return {
      name: form.name, advertiser_name: form.advertiser_name || '', start_date: new Date(form.start_date).toISOString(), end_date: new Date(form.end_date).toISOString(), status: form.status,
      sponsorluk_tarifesi: Number(form.sponsorluk_tarifesi), bolge: form.bolge ? Number(form.bolge) : null,
      hedef_eczaneler: form.hedef_eczaneler, hedef_iller: form.hedef_iller, hedef_ilceler: form.hedef_ilceler, hedef_bolgeler: form.hedef_bolgeler,
      plan_baslangic: form.plan_baslangic, plan_bitis: form.plan_bitis === '00:00' ? '24:00' : form.plan_bitis,
      plan_adet: hedefVar.value ? Number(form.plan_adet) : (form.plan_adet ? Number(form.plan_adet) : null),
      plan_gunleri: form.plan_gunleri.length ? [...form.plan_gunleri] : null,
    };
  }
  function hedefAtamaBildir(o) {
    if (!o || !o.kiosk) return;
    const p = [];
    if (o.eklenen) p.push(`${o.eklenen} kioska otomatik atandı`);
    if (o.kaldirilan) p.push(`${o.kaldirilan} kiosktan kaldırıldı`);
    if (o.guncellenen) p.push(`${o.guncellenen} kioskta plan güncellendi`);
    if (p.length) toast.info(`Hedefleme: ${p.join(', ')}.`);
    if (o.sorunlu) toast.warning(`${o.sorunlu} kiosk döngü kapasitesi dolu olduğu için atanamadı; Hedefleme adımında listelenir.`);
  }
  async function kaydet() {
    for (let n = 1; n <= 3; n++) { const h = adimDogrula(n); if (h) { adimHatasi.value = h; adim.value = n; return; } }
    kaydediliyor.value = true; adimHatasi.value = '';
    try {
      let kayit, id;
      if (duzenlenen.value) { ({ data: kayit } = await updateCampaignV2(duzenlenen.value, govde())); id = duzenlenen.value; } else { ({ data: kayit } = await createCampaignV2(govde())); id = kayit.id; duzenlenen.value = id; }
      hedefAtamaBildir(kayit?.hedef_atama);
      for (const cr of form.creatives) {
        if (cr.id) continue;
        const { data: olusan } = await createCreative({
          campaign: id, media_url: cr.media_url || cr.uploaded_url || '', active_media_url: cr.active_media_url || '', object_key: cr.object_key || undefined,
          active_object_key: cr.active_object_key || undefined, checksum: cr.checksum || undefined, duration_seconds: Number(cr.duration_seconds), name: cr.name?.slice(0, 120) || '',
        });
        // Aynı pencerede yeniden Kaydet aynı medyayı ikinci kez oluşturmasın.
        cr.id = olusan?.id ?? true;
      }
      toast.success('Sponsorluk kaydedildi.');
      ilkHal = anlik();
      await yenile();
      if (duzenlenen.value) atanmislariYukle(duzenlenen.value);
    } catch (e) {
      const cap = extractCapacityError(e), a = e?.response?.data;
      adimHatasi.value = cap?.detail || a?.sponsorluk_tarifesi?.[0] || a?.bolge?.[0] || a?.plan_adet?.[0] || a?.plan_bitis?.[0] || a?.plan_baslangic?.[0] || a?.detail || 'Kayıt başarısız.';
    } finally { kaydediliyor.value = false; }
  }

  // Silme
  const silinecek = ref(null), siliniyor = ref(false);
  async function sil() {
    if (!silinecek.value) return;
    siliniyor.value = true;
    try {
      await bulkActionCampaignsV2('delete', [silinecek.value.id]);
      silinecek.value = null; await yenile(); toast.success('Sponsorluk silindi.');
    } catch (e) { toast.error(extractCapacityError(e)?.detail || e?.response?.data?.detail || 'Silme başarısız.'); } finally { siliniyor.value = false; }
  }

  // Atanmış kiosklar ve toplam tutar
  const atanmisKiosklar = ref([]), atanmisYukleniyor = ref(false), atanmisHata = ref(false), otomatikSorunlar = ref([]);
  const atanmisCihazSayisi = computed(() => sponsorshipDeviceCount(atanmisKiosklar.value));
  const kampanyaToplami = computed(() => (atanmisYukleniyor.value || atanmisHata.value ? null : sponsorshipTotal(hesapTarifesi.value, atanmisCihazSayisi.value)));
  async function atanmislariYukle(id) {
    atanmisYukleniyor.value = true; atanmisHata.value = false;
    try {
      const [k, s] = await Promise.all([getCampaignKiosks(id), getCampaignOtomatikAtamaSorunlari(id)]);
      atanmisKiosklar.value = dizi(k.data); otomatikSorunlar.value = Array.isArray(s.data) ? s.data : [];
    } catch { atanmisKiosklar.value = []; otomatikSorunlar.value = []; atanmisHata.value = true; } finally { atanmisYukleniyor.value = false; }
  }

  // Kiosklara ata
  const atamaAcik = ref(false), atamaKiosklari = ref([]), atamaOnizleme = ref(null), atamaYukleniyor = ref(false);
  const atama = reactive({ kiosk_ids: [], window_start: '08:00', window_end: '19:00', count: 10, weekdays: [], start_date: '', end_date: '' });
  const atamaCihazSayisi = computed(() => sponsorshipDeviceCount(atanmisKiosklar.value, atama.kiosk_ids));
  const atamaToplami = computed(() => (atanmisYukleniyor.value || atanmisHata.value ? null : sponsorshipTotal(kayitliKampanya.value?.tarife_snapshot, atamaCihazSayisi.value)));
  watch(() => [atama.kiosk_ids, atama.window_start, atama.window_end, atama.count, atama.weekdays, atama.start_date, atama.end_date], () => { atamaOnizleme.value = null; }, { deep: true });
  const atamaSecenekleri = computed(() => atamaKiosklari.value.map((k) => ({ deger: k.id, ad: k.ad, alt: [k.eczane_adi, k.il_adi, k.ilce_adi].filter(Boolean).join(' / ') })));
  async function atamaAc() {
    Object.assign(atama, { kiosk_ids: [], weekdays: [], window_start: '08:00', window_end: '19:00', count: 10, start_date: '', end_date: '' });
    atamaOnizleme.value = null; atamaAcik.value = true;
    if (!atamaKiosklari.value.length) { try { const { data } = await listSponsorshipKiosks(); atamaKiosklari.value = dizi(data); } catch { /* kritik değil */ } }
  }
  const atamaGovdesi = (dryRun) => ({
    kiosk_ids: atama.kiosk_ids.map(Number), window_start: atama.window_start, window_end: atama.window_end, count: Number(atama.count),
    active_weekdays: atama.weekdays.length ? [...atama.weekdays] : null, start_date: atama.start_date || null, end_date: atama.end_date || null, dry_run: dryRun,
  });
  async function atamaOnizle() {
    if (!atama.kiosk_ids.length) { toast.warning('En az bir kiosk seçin.'); return; }
    atamaYukleniyor.value = true; atamaOnizleme.value = null;
    try { const { data } = await assignKiosksToCampaign(duzenlenen.value, atamaGovdesi(true)); atamaOnizleme.value = data; } catch (e) {
      const cap = extractCapacityError(e);
      if (cap) atamaOnizleme.value = { rejected: cap.rejected, skipped_already_assigned: cap.skipped, assigned: [], dry_run: true };
      else toast.error(e?.response?.data?.detail || 'Önizleme başarısız.');
    } finally { atamaYukleniyor.value = false; }
  }
  async function ata() {
    if (!atama.kiosk_ids.length) return;
    atamaYukleniyor.value = true;
    try {
      const { data } = await assignKiosksToCampaign(duzenlenen.value, atamaGovdesi(false));
      toast.success(`${(data.assigned || []).length} kioska atandı.`);
      atamaAcik.value = false; atanmislariYukle(duzenlenen.value); await yenile();
    } catch (e) {
      const cap = extractCapacityError(e);
      if (cap) { atamaOnizleme.value = { rejected: cap.rejected, skipped_already_assigned: cap.skipped, assigned: [], dry_run: false }; toast.error(cap.detail); } else toast.error(e?.response?.data?.detail || 'Atama başarısız.');
    } finally { atamaYukleniyor.value = false; }
  }
  const kioskAdi = (id) => atamaKiosklari.value.find((x) => String(x.id) === String(id))?.ad || `#${id}`;

  return {
    onay, karar, kampanyalar, tarifeler, bolgeler, yukleniyor, arama, durumSuzgeci, suzulmus, ozet, yenile, ticariTanimlariYukle,
    acik, duzenlenen, adim, kaydediliyor, medyaYukleniyor, adimHatasi, form, ilceDetaylari, sure, hesapTarifesi, tarifeBolgesiHedefte, hedefVar,
    yeni, duzenle, kapat, ileri, geri, adimaGit, baslangicDegisti, sureDegisti, medyaYukle, islemMedyasiYukle, islemMedyasiniKaldir, medyaKaldir, kaydet,
    silinecek, siliniyor, sil,
    atanmisKiosklar, atanmisYukleniyor, otomatikSorunlar, atanmisCihazSayisi, kampanyaToplami,
    atamaAcik, atama, atamaOnizleme, atamaYukleniyor, atamaCihazSayisi, atamaToplami, atamaSecenekleri, atamaAc, atamaOnizle, ata, kioskAdi,
  };
}
