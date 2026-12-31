/**
 * Eczacı kiosk hareketleri: oturum, satış, kampanya gösterimi ve kiosk olayı listeleri.
 * Backend eczane kapsamını kendisi uygular; filtreler ve sekme adres satırında tutulur.
 */
import { computed, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { getCampaignImpressions, getKioskActivities, getKioskEvents } from '../services/analytics';
import { http } from '../services/api';
import { useAuthStore } from '../stores/auth';

export const SEKMELER = [
  { deger: 'sessions', ad: 'QR / Oturum İşlemleri' },
  { deger: 'sales', ad: 'Satışlar' },
  { deger: 'impressions', ad: 'Kampanya Gösterimleri' },
  { deger: 'events', ad: 'Kiosk Olayları' },
];
const FILTRE_ALANLARI = ['kiosk_id', 'durum', 'oturum_tipi', 'hassas_akis', 'start_date', 'end_date'];
const bosFiltre = () => Object.fromEntries(FILTRE_ALANLARI.map((a) => [a, '']));
const liste = () => reactive({ satirlar: [], toplam: 0, sayfa: 1, yukleniyor: false, hata: '' });

/** Satış sonucu: satildi | satilmadi | okutuldu | bekliyor */
export function danismaSonucu(o) {
  if (o.danisma_tamamlandi) return o.sold ? 'satildi' : 'satilmadi';
  return Number(o.status) === 1 ? 'okutuldu' : 'bekliyor';
}

export function useEczaciKioskHareketleri() {
  const route = useRoute(), router = useRouter(), auth = useAuthStore();
  const ANAHTAR = `eisa:open-consultation:${auth.pharmacyId || 'none'}:${auth.userId || 'none'}`;
  const q = route.query;

  const sekme = ref(SEKMELER.some((s) => s.deger === q.tab) ? q.tab : 'sessions');
  const filtre = reactive(Object.fromEntries(FILTRE_ALANLARI.map((a) => [a, typeof q[a] === 'string' ? q[a] : ''])));
  const sadeceBekleyen = ref(q.only_pending !== 'false');
  const listeler = { sessions: liste(), sales: liste(), impressions: liste(), events: liste() };
  listeler.sessions.sayfa = Math.max(1, Number(q.page) || 1);
  const ozet = ref({ recommended: 0, sold: 0 });

  const kiosklar = ref([]), kioskYukleniyor = ref(false);
  const kioskSecenekleri = computed(() => kiosklar.value.map((k) => ({ deger: k.id, ad: k.ad || k.mac_adresi })));
  async function kiosklariGetir() {
    kioskYukleniyor.value = true;
    try { const { data } = await http.get('/api/pharmacies/me/dashboard/', { __silent: true }); kiosklar.value = data?.kiosklar ?? []; } catch { /* kiosk listesi olmadan da filtrelenebilir */ } finally { kioskYukleniyor.value = false; }
  }

  const doluFiltre = (alanlar = FILTRE_ALANLARI) => Object.fromEntries(alanlar.filter((a) => filtre[a] !== '' && filtre[a] !== null && filtre[a] !== undefined).map((a) => [a, filtre[a]]));
  const TARIH_KIOSK = ['kiosk_id', 'start_date', 'end_date'];
  const ISTEK = {
    sessions: () => getKioskActivities({ ...doluFiltre(), ...(sadeceBekleyen.value ? { danisma_tamamlandi: 'false' } : {}), page: listeler.sessions.sayfa }),
    // Satış sekmesinde "sadece bekleyenler" uygulanmaz; sold filtresiyle çakışır.
    sales: () => getKioskActivities({ ...doluFiltre(), sold: 'true', page: listeler.sales.sayfa }),
    impressions: () => getCampaignImpressions({ ...doluFiltre(TARIH_KIOSK), page: listeler.impressions.sayfa }),
    events: () => getKioskEvents({ ...doluFiltre(TARIH_KIOSK), page: listeler.events.sayfa }),
  };
  const HATA = { sessions: 'Oturumlar yüklenemedi.', sales: 'Satışlar yüklenemedi.', impressions: 'Gösterimler yüklenemedi.', events: 'Olaylar yüklenemedi.' };
  const sira = {};
  async function yukle(ad = sekme.value) {
    const l = listeler[ad], benim = (sira[ad] = (sira[ad] ?? 0) + 1);
    l.yukleniyor = true; l.hata = '';
    try {
      const { data } = await ISTEK[ad]();
      if (benim !== sira[ad]) return;
      l.satirlar = data?.results ?? (Array.isArray(data) ? data : []); l.toplam = data?.count ?? l.satirlar.length;
      if (ad === 'sales') ozet.value = data?.summary ?? { recommended: 0, sold: 0 };
    } catch {
      if (benim === sira[ad]) { l.hata = HATA[ad]; l.satirlar = []; }
    } finally { if (benim === sira[ad]) l.yukleniyor = false; }
  }

  function adresiGuncelle() {
    const sorgu = { tab: sekme.value, page: String(listeler.sessions.sayfa), ...doluFiltre() };
    if (!sadeceBekleyen.value) sorgu.only_pending = 'false';
    router.replace({ query: Object.fromEntries(Object.entries(sorgu).map(([k, v]) => [k, String(v)])) }).catch(() => {});
  }
  function filtrele() {
    Object.values(listeler).forEach((l) => { l.sayfa = 1; });
    adresiGuncelle(); yukle();
  }
  function temizle() { Object.assign(filtre, bosFiltre()); sadeceBekleyen.value = true; filtrele(); }
  function sekmeSec(ad) { sekme.value = ad; adresiGuncelle(); yukle(ad); }
  function sayfaSec(ad, sayfa) { listeler[ad].sayfa = sayfa; if (ad === 'sessions') adresiGuncelle(); yukle(ad); }

  /* Sonuç girilmeden sayfa yenilenirse aynı danışma yeniden açılır. QR Okutma ekranıyla aynı anahtar. */
  const acikQr = ref('');
  function ac(satir) {
    acikQr.value = satir.qr_kodu;
    if (![2, 3].includes(Number(satir.status))) sessionStorage.setItem(ANAHTAR, JSON.stringify({ id: satir.id, qr: satir.qr_kodu }));
  }
  function kapat() { acikQr.value = ''; sessionStorage.removeItem(ANAHTAR); }
  async function kaydedildi() { kapat(); await yukle(sekme.value === 'sales' ? 'sales' : 'sessions'); }

  const excelHazirlaniyor = ref(false);
  async function excelIndir() {
    if (sekme.value === 'events' || excelHazirlaniyor.value) return;
    excelHazirlaniyor.value = true;
    const p = doluFiltre(), ek = [p.start_date, p.end_date].filter(Boolean).join('_') || 'tum';
    try {
      // Excel kütüphanesi büyüktür; yalnız istenince yüklenir.
      const x = (await import('./useExcelExport')).useExcelExport();
      if (sekme.value === 'sessions') await x.exportSessions(getKioskActivities, p, `oturumlar_${ek}.xlsx`);
      else if (sekme.value === 'sales') await x.exportSales(getKioskActivities, p, `satislar_${ek}.xlsx`);
      else await x.exportImpressions(getCampaignImpressions, p, `gosterimler_${ek}.xlsx`);
    } catch { /* hata bildirimi api.js içinde gösterilir */ } finally { excelHazirlaniyor.value = false; }
  }

  onMounted(() => {
    kiosklariGetir(); yukle();
    try { const { qr } = JSON.parse(sessionStorage.getItem(ANAHTAR)) ?? {}; if (qr) acikQr.value = qr; } catch { sessionStorage.removeItem(ANAHTAR); }
  });

  return { sekme, filtre, sadeceBekleyen, listeler, ozet, kioskSecenekleri, kioskYukleniyor, acikQr, excelHazirlaniyor, yukle, filtrele, temizle, sekmeSec, sayfaSec, ac, kapat, kaydedildi, excelIndir };
}
