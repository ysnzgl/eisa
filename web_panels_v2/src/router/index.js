/**
 * Rotalar eski panelle aynı adresleri, rolleri ve yardım konularını kullanır.
 * Satır: [adres, yardım konuları, sayfa]. Sayfası olmayan ekran henüz taşınmamıştır ve eski panelde açılır.
 * Ekranı taşımak için sayfayı src/sayfalar altına yaz ve satırın sonuna ekle; menü bağlantısı kendiliğinden değişir.
 */
import { createRouter, createWebHistory } from 'vue-router';
import { useAuthStore } from '../stores/auth';

const Tasinmadi = () => import('../sayfalar/Tasinmadi.vue');
const rotalar = (kok, roles, liste) => liste.map(([yol, yardim, sayfa]) => ({
  path: yol ? `${kok}/${yol}` : kok, component: sayfa ?? Tasinmadi, meta: { roles, yardim, kabuk: true, tasinmadi: !sayfa },
}));

const YONETICI = [
  ['', ['dashboard'], () => import('../sayfalar/YoneticiAnaSayfa.vue')],
  ['devices', ['eczane-cihaz', 'kiosk-ayarlari'], () => import('../sayfalar/CihazYonetimi.vue')],
  ['devices/pending', ['onay-bekleyen-cihazlar'], () => import('../sayfalar/ProvizyonTalepleri.vue')],
  ['device-inventory', ['cihaz-tanimlari'], () => import('../sayfalar/CihazTanimlari.vue')],
  ['eczane-sesleri', ['eczane-sesleri'], () => import('../sayfalar/YoneticiEczaneSesleri.vue')],
  ['kiosk-activities', ['kiosk-hareketleri'], () => import('../sayfalar/KioskHareketleri.vue')],
  ['medical-logic', ['algoritma-editoru'], () => import('../sayfalar/AlgoritmaEditoru.vue')],
  ['danisma', ['danisma-kategorileri'], () => import('../sayfalar/DanismaKategorileri.vue')],
  ['content-management', ['icerik-yonetimi'], () => import('../sayfalar/IcerikYonetimi.vue')],
  ['kiosk-sponsorships', ['kiosk-sponsorluk', 'sponsorluk-genel'], () => import('../sayfalar/KioskSponsorluk.vue')],
  ['campaigns', ['sponsorluk-tanimlari', 'sponsorluk-genel'], () => import('../sayfalar/SponsorlukTanimlari.vue')],
  ['regions', ['bolge-tanimlari'], () => import('../sayfalar/BolgeTanimlari.vue')],
  ['sponsorship-tariffs', ['sponsorluk-tarifeleri'], () => import('../sayfalar/SponsorlukTarifeleri.vue')],
  ['sponsor-payments', ['sponsor-tahsilatlari']],
  ['pharmacy-campaigns', ['eczaci-ekran-sponsorluk', 'sponsorluk-genel'], () => import('../sayfalar/EczaciEkranSponsorluk.vue')],
  ['urun-sponsorluklari', ['urun-kutucugu-sponsorluk', 'sponsorluk-genel'], () => import('../sayfalar/UrunSponsorluklari.vue')],
  ['barkod-logolar', ['barkod-logo', 'sponsorluk-genel'], () => import('../sayfalar/BarkodLogoYonetimi.vue')],
  ['destek', ['destek-yonetimi'], () => import('../sayfalar/YonetimDestek.vue')],
  ['is-takip', ['is-takibi']],
  ['dooh/control-center', ['kontrol-merkezi']],
  ['belgeler', ['sozlesme-belgeler', 'sozlesme-belgeler-revizyon'], () => import('../sayfalar/YonetimBelgeler.vue')],
  ['abonelik', ['abonelik-odeme', 'abonelik-talepler', 'abonelik-faturalar']],
  ['sirket-tanimi', ['sirket-tanimi']],
  ['users', ['kullanici-yonetimi'], () => import('../sayfalar/YonetimKullanicilar.vue')],
  ['announcements', ['duyuru-yonetimi'], () => import('../sayfalar/YonetimDuyurular.vue')],
  ['yardim', ['yardim-kullanimi'], () => import('../sayfalar/YardimMerkezi.vue')],
];

const WEB_SITESI = [
  ['', ['sayfalar', 'genel']],
  ['sayfalar/:id', ['sayfa-editoru', 'bloklar', 'genel']],
  ['menuler', ['menuler']],
  ['blog', ['blog']],
  ['blog/:id', ['blog']],
  ['medya', ['medya']],
  ['basvurular', ['basvurular']],
  ['ayarlar', ['ayarlar']],
  ['yardim', ['yardim-kullanimi'], () => import('../sayfalar/YardimMerkezi.vue')],
];

const ECZACI = [
  ['', ['eczaci-ana-sayfa'], () => import('../sayfalar/EczaciAnaSayfa.vue')],
  ['kiosk-activities', ['eczaci-kiosk-hareketleri'], () => import('../sayfalar/EczaciKioskHareketleri.vue')],
  ['announcements', ['eczaci-duyurular'], () => import('../sayfalar/EczaciDuyurular.vue')],
  ['duty', ['eczaci-nobet-takvimi'], () => import('../sayfalar/NobetTakvimi.vue')],
  ['sesler', ['eczaci-kiosk-sesleri'], () => import('../sayfalar/EczaciKioskSesleri.vue')],
  ['qr', ['eczaci-qr-okutma'], () => import('../sayfalar/QrOkutma.vue')],
  ['hesabim', ['eczaci-hesabim']],
  ['destek', ['eczaci-destek'], () => import('../sayfalar/EczaciDestek.vue')],
  ['yardim', ['yardim-kullanimi'], () => import('../sayfalar/YardimMerkezi.vue')],
];

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', redirect: () => { const auth = useAuthStore(); return auth.isAuthenticated ? auth.anaSayfa : '/login'; } },
    { path: '/login', component: () => import('../sayfalar/Giris.vue') },
    ...rotalar('/admin/web-sitesi', ['superadmin', 'editor'], WEB_SITESI),
    ...rotalar('/admin', ['superadmin'], YONETICI),
    { path: '/admin/sponsorship-settings', redirect: '/admin/sponsorship-tariffs' },
    ...rotalar('/pharmacist', ['pharmacist'], ECZACI),
    ...(import.meta.env.DEV ? [{ path: '/tasarim', component: () => import('../sayfalar/Tasarim.vue') }] : []),
    { path: '/:yol(.*)*', component: () => import('../sayfalar/Bulunamadi.vue') },
  ],
});

/** Yetki kararı: true (geç) ya da { path } (yönlendir). Kurallar eski panelle aynıdır. */
export function yetkiKontrolu(to, auth) {
  const roller = to.meta?.roles;
  if (!roller) return true;
  if (!auth.isAuthenticated) return { path: '/login' };
  if (!roller.includes(auth.role)) return { path: auth.role === 'editor' ? '/admin/web-sitesi' : '/login' };
  // Ödemesi gecikmiş ya da sözleşmesiz eczacı yalnız Hesabım ve Ödemeler'e girebilir.
  if (auth.role === 'pharmacist' && auth.panelKisitli && to.path !== '/pharmacist/hesabim') return { path: '/pharmacist/hesabim' };
  return true;
}
router.beforeEach((to) => yetkiKontrolu(to, useAuthStore()));

export default router;
