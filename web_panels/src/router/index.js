/**
 * Vue Router — Rol bazlı (RBAC) yönlendirme.
 * SuperAdmin -> /admin/*, Eczacı -> /pharmacist/*,
 * Editör (Web Sitesi) -> yalnız /admin/web-sitesi/* (SuperAdmin de erişir)
 *
 * Her ekran rotası `meta.yardim` ile yardım konularını (data/yardim) bildirir; "Yardım"
 * düğmesi bu konuları açar. Yeni rota eklerken zorunludur (docs/ai/09-yardim-sistemi.md).
 */
import { createRouter, createWebHistory } from 'vue-router';
import { useAuthStore } from '../stores/auth';

const routes = [
  { path: '/', redirect: '/login' },
  { path: '/login', component: () => import('../views/Login.vue') },

  {
    path: '/admin',
    component: () => import('../views/admin/AdminLayout.vue'),
    meta: { roles: ['superadmin'] },
    children: [
      { path: '', component: () => import('../views/admin/Dashboard.vue'), meta: { yardim: ['dashboard'] } },
      { path: 'devices',        component: () => import('../views/admin/DeviceManagement.vue'), meta: { yardim: ['eczane-cihaz', 'kiosk-ayarlari'] } },
      { path: 'devices/pending', component: () => import('../views/admin/PendingDevices.vue'), meta: { yardim: ['onay-bekleyen-cihazlar'] } },
      { path: 'device-inventory', component: () => import('../views/admin/DeviceInventory.vue'), meta: { yardim: ['cihaz-tanimlari'] } },
      { path: 'eczane-sesleri', component: () => import('../views/admin/EczaneSesleri.vue'), meta: { yardim: ['eczane-sesleri'] } },
      { path: 'kiosk-activities', component: () => import('../views/admin/KioskActivities.vue'), meta: { yardim: ['kiosk-hareketleri'] } },
      { path: 'medical-logic',      component: () => import('../views/admin/MedicalLogic.vue'), meta: { yardim: ['algoritma-editoru'] } },
      { path: 'danisma',           component: () => import('../views/admin/DanismaYonetimi.vue'), meta: { yardim: ['danisma-kategorileri'] } },
      { path: 'content-management', component: () => import('../views/admin/ContentManagement.vue'), meta: { yardim: ['icerik-yonetimi'] } },
      { path: 'kiosk-sponsorships', component: () => import('../views/admin/KioskSponsorship.vue'), meta: { yardim: ['kiosk-sponsorluk', 'sponsorluk-genel'] } },
      { path: 'campaigns',     component: () => import('../views/admin/SponsorshipDefinitions.vue'), meta: { yardim: ['sponsorluk-tanimlari', 'sponsorluk-genel'] } },
      { path: 'regions', component: () => import('../views/admin/RegionDefinitions.vue'), meta: { yardim: ['bolge-tanimlari'] } },
      { path: 'sponsorship-tariffs', component: () => import('../views/admin/SponsorshipTariffs.vue'), meta: { yardim: ['sponsorluk-tarifeleri'] } },
      { path: 'sponsor-payments', component: () => import('../views/admin/SponsorPayments.vue'), meta: { yardim: ['sponsor-tahsilatlari'] } },
      { path: 'sponsorship-settings', redirect: '/admin/sponsorship-tariffs' },
      { path: 'pharmacy-campaigns', component: () => import('../views/admin/PharmacyCampaigns.vue'), meta: { yardim: ['eczaci-ekran-sponsorluk', 'sponsorluk-genel'] } },
      { path: 'urun-sponsorluklari', component: () => import('../views/admin/UrunSponsorluklari.vue'), meta: { yardim: ['urun-kutucugu-sponsorluk', 'sponsorluk-genel'] } },
      { path: 'barkod-logolar', component: () => import('../views/admin/BarkodLogoYonetimi.vue'), meta: { yardim: ['barkod-logo', 'sponsorluk-genel'] } },
      { path: 'destek', component: () => import('../views/admin/DestekYonetimi.vue'), meta: { yardim: ['destek-yonetimi'] } },
      { path: 'is-takip', component: () => import('../views/admin/GorevYonetimi.vue'), meta: { yardim: ['is-takibi'] } },
      { path: 'dooh/control-center', component: () => import('../views/admin/DoohControlCenter.vue'), meta: { yardim: ['kontrol-merkezi'] } },
      { path: 'belgeler', component: () => import('../views/admin/BelgeMerkezi.vue'), meta: { yardim: ['sozlesme-belgeler', 'sozlesme-belgeler-revizyon'] } },
      { path: 'abonelik',      component: () => import('../views/admin/AbonelikYonetimi.vue'), meta: { yardim: ['abonelik-odeme', 'abonelik-talepler', 'abonelik-faturalar'] } },
      { path: 'sirket-tanimi', component: () => import('../views/admin/SirketTanimi.vue'), meta: { yardim: ['sirket-tanimi'] } },
      { path: 'users',         component: () => import('../views/admin/UserManagement.vue'), meta: { yardim: ['kullanici-yonetimi'] } },
      { path: 'announcements', component: () => import('../views/admin/AnnouncementManagement.vue'), meta: { yardim: ['duyuru-yonetimi'] } },
      { path: 'yardim',        component: () => import('../views/YardimMerkezi.vue'), meta: { yardim: ['yardim-kullanimi'] } },
    ]
  },
  // Web Sitesi (eisa.com.tr CMS) — '/admin' parent'ından AYRI üst seviye rota:
  // '/admin' superadmin'e kilitli olduğundan editor yalnız bu ağaca girebilir.
  {
    path: '/admin/web-sitesi',
    component: () => import('../views/admin/AdminLayout.vue'),
    meta: { roles: ['superadmin', 'editor'] },
    children: [
      { path: '',            component: () => import('../views/admin/web-sitesi/WebSitesiSayfalar.vue'), meta: { yardim: ['sayfalar', 'genel'] } },
      { path: 'sayfalar/:id', component: () => import('../views/admin/web-sitesi/SayfaEditoru.vue'), meta: { yardim: ['sayfa-editoru', 'bloklar', 'genel'] } },
      { path: 'menuler',     component: () => import('../views/admin/web-sitesi/WebSitesiMenuler.vue'), meta: { yardim: ['menuler'] } },
      { path: 'blog',        component: () => import('../views/admin/web-sitesi/BlogYazilar.vue'), meta: { yardim: ['blog'] } },
      { path: 'blog/:id',    component: () => import('../views/admin/web-sitesi/BlogYaziEditoru.vue'), meta: { yardim: ['blog'] } },
      { path: 'medya',       component: () => import('../views/admin/web-sitesi/MedyaKutuphanesi.vue'), meta: { yardim: ['medya'] } },
      { path: 'basvurular',  component: () => import('../views/admin/web-sitesi/Basvurular.vue'), meta: { yardim: ['basvurular'] } },
      { path: 'ayarlar',     component: () => import('../views/admin/web-sitesi/SiteAyarlari.vue'), meta: { yardim: ['ayarlar'] } },
      { path: 'yardim',      component: () => import('../views/YardimMerkezi.vue'), meta: { yardim: ['yardim-kullanimi'] } },
    ]
  },
  {
    path: '/pharmacist',
    component: () => import('../views/admin/AdminLayout.vue'),
    meta: { roles: ['pharmacist'] },
    children: [
      { path: '', component: () => import('../views/pharmacist/Dashboard.vue'), meta: { yardim: ['eczaci-ana-sayfa'] } },
      { path: 'kiosk-activities', component: () => import('../views/pharmacist/KioskActivities.vue'), meta: { yardim: ['eczaci-kiosk-hareketleri'] } },
      { path: 'announcements', component: () => import('../views/pharmacist/Announcements.vue'), meta: { yardim: ['eczaci-duyurular'] } },
      { path: 'duty', component: () => import('../views/pharmacist/DutyCalendar.vue'), meta: { yardim: ['eczaci-nobet-takvimi'] } },
      { path: 'sesler', component: () => import('../views/pharmacist/KioskSesleri.vue'), meta: { yardim: ['eczaci-kiosk-sesleri'] } },
      { path: 'qr', component: () => import('../views/pharmacist/QrScan.vue'), meta: { yardim: ['eczaci-qr-okutma'] } },
      { path: 'hesabim', component: () => import('../views/pharmacist/HesabimOdemeler.vue'), meta: { yardim: ['eczaci-hesabim'] } },
      { path: 'destek', component: () => import('../views/pharmacist/DestekTalepleri.vue'), meta: { yardim: ['eczaci-destek'] } },
      { path: 'yardim', component: () => import('../views/YardimMerkezi.vue'), meta: { yardim: ['yardim-kullanimi'] } }
    ]
  }
];

const router = createRouter({ history: createWebHistory(), routes });

/**
 * RBAC kararı (test edilebilir saf fonksiyon).
 * Dönüş: true (geç) | { path } (yönlendir).
 */
export function yetkiKontrolu(to, auth) {
  const required = to.meta?.roles;
  if (!required) return true;
  if (!auth.isAuthenticated) return { path: '/login' };
  if (!required.includes(auth.role)) {
    // Editör yalnız Web Sitesi modülünü kullanır; başka panele girmeye çalışırsa oraya döner.
    if (auth.role === 'editor') return { path: '/admin/web-sitesi' };
    return { path: '/login' };
  }
  // Panel kısıtlı eczacı yalnız Hesabım ve Ödemeler'e erişebilir.
  if (auth.role === 'pharmacist' && auth.panelKisitli && to.path !== '/pharmacist/hesabim') {
    return { path: '/pharmacist/hesabim' };
  }
  return true;
}

// RBAC guard
router.beforeEach((to) => yetkiKontrolu(to, useAuthStore()));

export default router;
