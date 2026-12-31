/**
 * Kiosk Sponsorluk ekranı (/admin/kiosk-sponsorships): kiosk listesi, seçili kioskun sponsorluk atamaları,
 * kapasite önizlemesi, yayın takvimi, simülasyon ve takvim kopyalama. Eski paneldeki KioskSponsorship.vue ile aynı davranış.
 */
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue';
import { toast } from 'vue-sonner';
import {
  copyKioskSponsorships, getKioskDayStream, getKioskSponsorships, listCampaignsV2, listSponsorshipKiosks,
  previewKioskSponsorships, putKioskSponsorships, simulateKioskSponsorship,
} from '../services/dooh';
import { dizi, hataMetni, useOnay } from './sponsorlukOrtak';
import { extractCapacityError, getIstanbulToday, maxCountHint, rowToPayload, secondToHHMMSS, validateRow } from './useSponsorship';

export const SEKMELER = [
  { deger: 'sponsorships', ad: 'Sponsorluklar' },
  { deger: 'calendar', ad: 'Yayın Takvimi' },
  { deger: 'simulate', ad: 'Simülasyon' },
  { deger: 'copy', ad: 'Kopyala' },
];

export function satiraCevir(it) {
  return {
    campaign_id: it.campaign_id,
    campaign_name: it.campaign_name,
    advertiser_name: it.advertiser_name || '',
    creative_durations: it.creative_durations || [],
    window_start: it.window_start || '08:00',
    window_end: it.window_end || '19:00',
    count: it.count ?? 1,
    active_weekdays: Array.isArray(it.active_weekdays) ? [...it.active_weekdays] : [],
    start_date: it.start_date || '',
    end_date: it.end_date || '',
    is_active: it.is_active !== false,
    // Kampanya hedeflemesiyle gelen atama kaldırılamaz; pasif yapılabilir ya da özel plan verilebilir.
    otomatik: !!it.otomatik,
    plan_ozel: !!it.plan_ozel,
  };
}

export const enKisaSure = (r) => { const d = (r.creative_durations || []).filter((x) => x > 0); return d.length ? Math.min(...d) : 15; };
export const satirIpucu = (r) => maxCountHint(r.window_start, r.window_end, enKisaSure(r));
export const satirHatalari = (r) => validateRow(r, enKisaSure(r)).errors;

/** Önizleme ya da day-stream yanıtını { hours, items } biçimine getirir. */
export function akisiDuzenle(ham) {
  if (ham?.items && ham?.hours && ham.hours[0] && 'utilization' in ham.hours[0]) return { hours: ham.hours, items: ham.items };
  const items = [], hours = Array.from({ length: 24 }, (_, hour) => ({ hour, used_seconds: 0, item_count: 0, utilization: 0 }));
  for (const hp of ham?.hours || []) {
    const hour = hp.target_hour ?? hp.hour ?? 0;
    for (const it of hp.items || []) {
      const offset = it.estimated_start_offset_seconds ?? it.offset ?? 0, duration = it.duration_seconds ?? it.duration ?? 0, bas = hour * 3600 + offset;
      items.push({
        hour, offset, duration, start_second: bas, start: secondToHHMMSS(bas), end: secondToHHMMSS(bas + duration),
        campaign_name: it.campaign_name || it.name || '—', advertiser_name: it.advertiser_name || '', creative_name: it.creative_name || it.name || '',
        media_url: it.media_url || '', active_media_url: it.active_media_url || '',
      });
      hours[hour].used_seconds += duration; hours[hour].item_count += 1;
    }
  }
  for (const h of hours) h.utilization = Math.min(1, h.used_seconds / 3600);
  return { hours, items };
}

export function useKioskSponsorluk() {
  const { onay, sor, karar } = useOnay();

  // Kiosk listesi
  const kiosklar = ref([]), kioskYukleniyor = ref(false), kioskArama = ref(''), yalnizAtanmamis = ref(false), seciliId = ref(null);
  async function kiosklariYukle() {
    kioskYukleniyor.value = true;
    try {
      const params = {};
      if (kioskArama.value.trim()) params.search = kioskArama.value.trim();
      if (yalnizAtanmamis.value) params.unassigned = 1;
      const { data } = await listSponsorshipKiosks(params);
      kiosklar.value = dizi(data);
    } catch { toast.error('Kiosklar yüklenemedi.'); } finally { kioskYukleniyor.value = false; }
  }
  let aramaZamani = null;
  watch([kioskArama, yalnizAtanmamis], () => { clearTimeout(aramaZamani); aramaZamani = setTimeout(kiosklariYukle, 300); });

  const kioskOzeti = ref(null);
  const seciliKiosk = computed(() => kiosklar.value.find((k) => String(k.id) === String(seciliId.value)) || kioskOzeti.value);
  const sekme = ref('sponsorships');

  // Sponsorluklar
  const satirlar = ref([]), kayitli = ref('[]'), sponYukleniyor = ref(false), kaydediliyor = ref(false), kampanyalar = ref([]), eklenecek = ref(null);
  const kapasiteCakismalari = ref([]), onizleme = ref(null), otomatikSorunlar = ref([]);
  const kirli = computed(() => JSON.stringify(satirlar.value) !== kayitli.value);
  const hepsiGecerli = computed(() => satirlar.value.every((r) => !satirHatalari(r).length));

  async function kampanyalariBirKezYukle() {
    if (kampanyalar.value.length) return;
    try { const { data } = await listCampaignsV2(); kampanyalar.value = dizi(data); } catch { /* kritik değil */ }
  }
  function yanitiAl(data) {
    kioskOzeti.value = data.kiosk || kioskOzeti.value;
    satirlar.value = (data.items || []).map(satiraCevir);
    otomatikSorunlar.value = data.otomatik_atama_sorunlari || [];
    kayitli.value = JSON.stringify(satirlar.value);
  }
  async function sponsorluklariYukle(id) {
    sponYukleniyor.value = true; kapasiteCakismalari.value = [];
    try {
      await kampanyalariBirKezYukle();
      const { data } = await getKioskSponsorships(id);
      kioskOzeti.value = null; yanitiAl(data); eklenecek.value = null; onizlemeyiYenile();
    } catch { toast.error('Kiosk sponsorlukları yüklenemedi.'); } finally { sponYukleniyor.value = false; }
  }
  async function kioskSec(k) {
    if (kirli.value && !(await sor({ baslik: 'Kaydedilmemiş Değişiklik', mesaj: 'Bu kioskta kaydedilmemiş değişiklikler var. Devam edilsin mi?', etiket: 'Devam Et' }))) return;
    seciliId.value = k.id; sekme.value = 'sponsorships';
    await sponsorluklariYukle(k.id);
  }

  const eklenebilir = computed(() => {
    const kullanilan = new Set(satirlar.value.map((r) => String(r.campaign_id)));
    return kampanyalar.value.filter((c) => !kullanilan.has(String(c.id))).map((c) => ({ deger: c.id, ad: c.name, alt: c.advertiser_name || '' }));
  });
  function satirEkle() {
    const c = kampanyalar.value.find((x) => String(x.id) === String(eklenecek.value));
    if (!c) return;
    satirlar.value.push(satiraCevir({
      campaign_id: c.id, campaign_name: c.name, advertiser_name: c.advertiser_name, creative_durations: (c.creatives || []).map((cr) => cr.duration_seconds),
      window_start: '08:00', window_end: '19:00', count: 10, active_weekdays: [], start_date: '', end_date: '', is_active: true,
    }));
    eklenecek.value = null;
  }
  function satirKaldir(i) {
    if (satirlar.value[i]?.otomatik) { toast.warning('Hedeflemeyle atanan sponsorluk kaldırılamaz; pasif yapabilir veya kampanya hedeflemesini değiştirebilirsiniz.'); return; }
    satirlar.value.splice(i, 1);
  }

  let onizlemeZamani = null, onizlemeSirasi = 0;
  function onizlemeyiYenile() { clearTimeout(onizlemeZamani); onizlemeZamani = setTimeout(onizlemeAl, 450); }
  async function onizlemeAl() {
    const sira = ++onizlemeSirasi;
    if (!seciliId.value || !satirlar.value.length || !hepsiGecerli.value) { onizleme.value = null; return; }
    try {
      const { data } = await previewKioskSponsorships(seciliId.value, { date: getIstanbulToday(), items: satirlar.value.map(rowToPayload) });
      if (sira === onizlemeSirasi) onizleme.value = data;
    } catch { if (sira === onizlemeSirasi) onizleme.value = null; }
  }
  watch(satirlar, onizlemeyiYenile, { deep: true });
  const satirOnizlemesi = (r) => onizleme.value?.assignments?.find((x) => String(x.campaign_id) === String(r.campaign_id)) || null;
  const toplamDoluluk = computed(() => {
    const s = onizleme.value?.hours || [];
    if (!s.length) return 0;
    return s.reduce((t, h) => t + (h.used_seconds || 0), 0) / ((s.filter((h) => h.item_count > 0).length || 1) * 3600);
  });

  async function kaydet() {
    if (!hepsiGecerli.value) { toast.error('Geçersiz satırlar var, lütfen düzeltin.'); return; }
    kaydediliyor.value = true; kapasiteCakismalari.value = [];
    try {
      const { data } = await putKioskSponsorships(seciliId.value, satirlar.value.map(rowToPayload));
      yanitiAl(data);
      toast.success('Sponsorluklar kaydedildi.');
      kiosklariYukle();
    } catch (e) {
      const cap = extractCapacityError(e);
      if (cap) { kapasiteCakismalari.value = cap.conflicts; toast.error(cap.detail); } else toast.error(hataMetni(e, 'Kaydetme başarısız.'));
    } finally { kaydediliyor.value = false; }
  }
  function vazgec() { satirlar.value = JSON.parse(kayitli.value); kapasiteCakismalari.value = []; }

  // Yayın takvimi
  const takvimTarihi = ref(getIstanbulToday()), takvimKipi = ref('draft'), takvimYukleniyor = ref(false), takvim = ref(null), seciliSaat = ref(null);
  let takvimSirasi = 0;
  async function takvimiYukle() {
    if (!seciliId.value) return;
    const sira = ++takvimSirasi;
    takvimYukleniyor.value = true; takvim.value = null; seciliSaat.value = null;
    try {
      const { data } = takvimKipi.value === 'draft'
        ? await previewKioskSponsorships(seciliId.value, { date: takvimTarihi.value, items: satirlar.value.map(rowToPayload) })
        : await getKioskDayStream(seciliId.value, takvimTarihi.value);
      if (sira === takvimSirasi) takvim.value = akisiDuzenle(data);
    } catch (e) {
      if (sira === takvimSirasi) toast.error(extractCapacityError(e)?.detail || 'Yayın takvimi yüklenemedi.');
    } finally { if (sira === takvimSirasi) takvimYukleniyor.value = false; }
  }
  watch([takvimTarihi, takvimKipi, sekme], () => { if (sekme.value === 'calendar') takvimiYukle(); });
  function saatSec(h) { seciliSaat.value = seciliSaat.value === h ? null : h; }
  const simdi = ref(Date.now());
  const simdiKonumu = computed(() => {
    if (takvimTarihi.value !== getIstanbulToday() || seciliSaat.value === null) return null;
    const an = new Date(new Date(simdi.value).toLocaleString('en-US', { timeZone: 'Europe/Istanbul' }));
    return an.getHours() === seciliSaat.value ? ((an.getMinutes() * 60 + an.getSeconds()) / 3600) * 100 : null;
  });
  const saatSayaci = setInterval(() => { simdi.value = Date.now(); }, 30_000);

  // Simülasyon
  const sim = reactive({ date_from: getIstanbulToday(), date_to: getIstanbulToday(), include_existing: true, duration: '15', customDuration: 15, window_start: '08:00', window_end: '19:00', weekdays: [] });
  const simYukleniyor = ref(false), simSonuc = ref(null), senaryo = ref([]);
  function senaryoEkle() { senaryo.value.push({ sira: Date.now() + senaryo.value.length, label: `Senaryo ${senaryo.value.length + 1}`, duration_seconds: 15, count: 50, window_start: '08:00', window_end: '19:00', active_weekdays: [] }); }
  function senaryoSil(i) { senaryo.value.splice(i, 1); }
  async function simuleEt() {
    if (!seciliId.value) return;
    simYukleniyor.value = true; simSonuc.value = null;
    try {
      const { data } = await simulateKioskSponsorship(seciliId.value, {
        date_from: sim.date_from, date_to: sim.date_to, include_existing: sim.include_existing,
        probe: {
          duration_seconds: sim.duration === 'custom' ? Number(sim.customDuration) : Number(sim.duration),
          window_start: sim.window_start, window_end: sim.window_end, active_weekdays: sim.weekdays.length ? [...sim.weekdays] : null,
        },
        scenario: senaryo.value.map((s) => ({
          label: s.label, duration_seconds: Number(s.duration_seconds), count: Number(s.count), window_start: s.window_start, window_end: s.window_end,
          active_weekdays: s.active_weekdays.length ? [...s.active_weekdays] : null,
        })),
      });
      simSonuc.value = data;
    } catch (e) { toast.error(e?.response?.data?.detail || 'Simülasyon başarısız.'); } finally { simYukleniyor.value = false; }
  }

  // Kopyala
  const kopyaHedefleri = ref([]), kopyaOnizleme = ref(null), kopyaYukleniyor = ref(false), kopyaArama = ref('');
  const kopyaAdaylari = computed(() => {
    const q = kopyaArama.value.trim().toLocaleLowerCase('tr');
    return kiosklar.value.filter((k) => String(k.id) !== String(seciliId.value)).filter((k) => !q || `${k.ad || ''} ${k.eczane_adi || ''}`.toLocaleLowerCase('tr').includes(q));
  });
  function kopyaHedefi(id, secili) {
    const l = kopyaHedefleri.value.filter((x) => x !== id);
    kopyaHedefleri.value = secili ? [...l, id] : l;
    kopyaOnizleme.value = null;
  }
  async function kopyaOnizle() {
    if (!kopyaHedefleri.value.length) { toast.warning('En az bir hedef kiosk seçin.'); return; }
    kopyaYukleniyor.value = true; kopyaOnizleme.value = null;
    try {
      const { data } = await copyKioskSponsorships(seciliId.value, { target_kiosk_ids: kopyaHedefleri.value, dry_run: true });
      kopyaOnizleme.value = data;
    } catch (e) { toast.error(e?.response?.data?.detail || 'Önizleme başarısız.'); } finally { kopyaYukleniyor.value = false; }
  }
  async function kopyala() {
    const evet = await sor({
      baslik: 'Takvim Kopyalama', etiket: 'Evet, Üzerine Yaz', tehlike: true,
      mesaj: `${kopyaHedefleri.value.length} kioskun mevcut sponsorluk takvimi tamamen SİLİNİP bu kioskunkiyle değiştirilecek. Onaylıyor musunuz?`,
    });
    if (!evet) return;
    kopyaYukleniyor.value = true;
    try {
      await copyKioskSponsorships(seciliId.value, { target_kiosk_ids: kopyaHedefleri.value, dry_run: false });
      toast.success('Takvim kopyalandı.');
      kopyaOnizleme.value = null; kopyaHedefleri.value = [];
      kiosklariYukle();
    } catch (e) { toast.error(e?.response?.data?.detail || 'Kopyalama başarısız.'); } finally { kopyaYukleniyor.value = false; }
  }

  onBeforeUnmount(() => { clearTimeout(aramaZamani); clearTimeout(onizlemeZamani); clearInterval(saatSayaci); });

  return {
    onay, karar,
    kiosklar, kioskYukleniyor, kioskArama, yalnizAtanmamis, seciliId, seciliKiosk, kiosklariYukle, kioskSec, sekme,
    satirlar, sponYukleniyor, kaydediliyor, eklenecek, eklenebilir, kapasiteCakismalari, otomatikSorunlar, kirli, hepsiGecerli,
    satirEkle, satirKaldir, satirOnizlemesi, toplamDoluluk, kaydet, vazgec,
    takvimTarihi, takvimKipi, takvimYukleniyor, takvim, seciliSaat, takvimiYukle, saatSec, simdiKonumu,
    sim, simYukleniyor, simSonuc, senaryo, senaryoEkle, senaryoSil, simuleEt,
    kopyaHedefleri, kopyaOnizleme, kopyaYukleniyor, kopyaArama, kopyaAdaylari, kopyaHedefi, kopyaOnizle, kopyala,
  };
}
