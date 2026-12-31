/** Panel kabuğunun durumu: bekleyen iş sayıları ve eczacının abonelik kısıtı. Tek kopya bütün ekranlarca paylaşılır. */
import { onBeforeUnmount, onMounted, reactive, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { http } from '../services/api';
import { listProvisioningRequests } from '../services/devices';
import { getBasvuruOzet } from '../services/website';
import { useAuthStore } from '../stores/auth';
import { gosterimleriGonder } from './useSponsorDongusu';

const SESSIZ = { __silent: true };
export const sayaclar = reactive({ cihaz: 0, talep: 0, destek: 0, basvuru: 0, onay: 0 });
/** Onay bekleyen cihaz kayıtları; yönetici ana sayfası noktalarını bundan çizer. */
export const onayBekleyenler = reactive({ liste: [] });

async function yoneticiSayaclari() {
  // Biri hata verirse ötekiler yine görünsün.
  const [destek, cihaz, talep] = await Promise.allSettled([
    http.get('/api/destek/talepler/yeni-sayisi/', SESSIZ),
    listProvisioningRequests({ status: 'PENDING' }),
    http.get('/api/abonelik/talepler/bekleyen-sayisi/', SESSIZ),
  ]);
  if (destek.value) sayaclar.destek = destek.value.data.sayi ?? 0;
  if (cihaz.value) { sayaclar.cihaz = cihaz.value.length; onayBekleyenler.liste = cihaz.value; }
  if (talep.value) sayaclar.talep = talep.value.data.sayi ?? 0;
}
async function basvuruSayaci() {
  try { sayaclar.basvuru = (await getBasvuruOzet()).yeni ?? 0; } catch { /* rozet hatası ekranı durdurmaz */ }
}

export function useKabuk() {
  const auth = useAuthStore(), route = useRoute(), router = useRouter();
  const siteYetkili = () => ['superadmin', 'editor'].includes(auth.role);
  let zaman;

  async function abonelik() {
    try {
      const { data } = await http.get('/api/abonelik/hesabim/', SESSIZ);
      auth.setBilling({ demo: data.demo, panelKisitli: data.panel_kisitli });
      sayaclar.onay = data.onay_gerekli ? 1 : 0;
      if (auth.panelKisitli && route.path !== '/pharmacist/hesabim') router.replace('/pharmacist/hesabim');
    } catch { /* abonelik bilgisi alınamazsa panel açık kalır; yetkiyi backend denetler */ }
  }
  function yenile() {
    if (auth.role === 'superadmin') yoneticiSayaclari();
    if (siteYetkili()) basvuruSayaci();
  }

  onMounted(() => {
    yenile();
    if (auth.role === 'pharmacist') abonelik();
    if (siteYetkili()) zaman = setInterval(basvuruSayaci, 60_000);
    window.addEventListener('eisa-nav-badges-refresh', yenile);
  });
  onBeforeUnmount(() => {
    clearInterval(zaman);
    window.removeEventListener('eisa-nav-badges-refresh', yenile);
    // Sonraki kullanıcı öncekinin sayılarını görmesin.
    Object.keys(sayaclar).forEach((k) => { sayaclar[k] = 0; });
    onayBekleyenler.liste = [];
  });
  watch(() => route.path, (y) => { if (siteYetkili() && y.startsWith('/admin/web-sitesi')) basvuruSayaci(); });

  async function cikis() { await gosterimleriGonder(); await auth.logout(); router.push('/login'); }
  return { cikis };
}
