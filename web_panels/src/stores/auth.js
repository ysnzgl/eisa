import { defineStore } from 'pinia';
import { login as apiLogin, logout as apiLogout } from '../services/api';

// Panel kimlik durumu.
// JWT tokenları HttpOnly çerezlerde; localStorage yalnız UI profil ipuçlarını tutar.
export const useAuthStore = defineStore('auth', {
  state: () => ({
    role: localStorage.getItem('eisa_role') || '',
    pharmacyId: Number(localStorage.getItem('eisa_pharmacy_id') || '') || null,
    userId: Number(localStorage.getItem('eisa_user_id') || '') || null,
    // Eczacı abonelik durumu (oturum içi; login sonrası/AdminLayout'ta doldurulur).
    demo: false,
    panelKisitli: false,
  }),
  getters: {
    // Rol set edilmişse kullanıcı login olmuş kabul edilir; gerçek doğrulama
    // backend tarafından her API çağrısında çerez ile yapılır.
    isAuthenticated: (s) => !!s.role,
    // Login sonrası / rol bazlı varsayılan açılış sayfası.
    anaSayfa: (s) => {
      if (s.role === 'superadmin') return '/admin';
      if (s.role === 'editor') return '/admin/web-sitesi';
      return '/pharmacist';
    },
  },
  actions: {
    setBilling({ demo, panelKisitli }) {
      this.demo = !!demo;
      this.panelKisitli = !!panelKisitli;
    },
    async login(username, password) {
      const { role, pharmacyId, userId } = await apiLogin(username, password);
      this.role = role;
      this.pharmacyId = pharmacyId ?? null;
      this.userId = userId ?? null;
      if (role) localStorage.setItem('eisa_role', role);
      else localStorage.removeItem('eisa_role');
      if (pharmacyId != null) localStorage.setItem('eisa_pharmacy_id', String(pharmacyId));
      else localStorage.removeItem('eisa_pharmacy_id');
      if (userId != null) localStorage.setItem('eisa_user_id', String(userId));
      else localStorage.removeItem('eisa_user_id');
    },
    async logout() {
      await apiLogout();
      this.clearSession();
    },
    clearSession() {
      this.role = '';
      this.pharmacyId = null;
      this.userId = null;
      this.demo = false;
      this.panelKisitli = false;
      ['eisa_role', 'eisa_pharmacy_id', 'eisa_user_id'].forEach((k) =>
        localStorage.removeItem(k),
      );
    },
  },
});
