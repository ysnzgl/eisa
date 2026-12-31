/** Kullanıcı Yönetimi: listele, oluştur, düzenle, parola sıfırla, pasifleştir ve aktifleştir. Eski paneldeki UserManagement.vue ile aynı kurallar. */
import { computed, onMounted, ref, watch } from 'vue';
import { toast } from 'vue-sonner';
import { activateUser, createUser, deactivateUser, getUsers, resetPassword, updateUser } from '../services/users';
import { getPharmacies } from '../services/devices';
import { useConfirm } from './useConfirm.js';

/** Editör yalnız Web Sitesi modülüne erişir; eczane bağlantısı gerekmez. */
export const ROLLER = {
  superadmin: { ad: 'Admin', ton: 'vurgu' },
  pharmacist: { ad: 'Eczacı', ton: 'notr' },
  editor: { ad: 'Editör', ton: 'dikkat' },
};
export const ROL_FILTRESI = [{ deger: 'all', ad: 'Tüm Roller' }, { deger: 'superadmin', ad: 'Süper Admin' }, { deger: 'pharmacist', ad: 'Eczacı' }, { deger: 'editor', ad: 'Editör (Web Sitesi)' }];
export const DURUM_FILTRESI = [{ deger: 'all', ad: 'Tüm Durumlar' }, { deger: 'active', ad: 'Aktif' }, { deger: 'inactive', ad: 'Pasif' }];
export const ROL_SECENEKLERI = [{ deger: 'pharmacist', ad: 'Eczacı' }, { deger: 'superadmin', ad: 'Süper Admin' }, { deger: 'editor', ad: 'Editör (Web Sitesi)' }];
export const PAROLA_EN_AZ = 10;

const bos = () => ({ id: null, username: '', email: '', first_name: '', last_name: '', rol: 'pharmacist', eczane: null, password: '', is_active: true });
export function tarihYaz(d) {
  if (!d) return '';
  const t = new Date(d);
  return Number.isNaN(t.getTime()) ? d : t.toLocaleDateString('tr-TR', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function useKullaniciYonetimi() {
  const { confirm } = useConfirm();
  const users = ref([]), pharmacies = ref([]), loading = ref(false), hata = ref('');
  const search = ref(''), filterRole = ref('all'), filterStatus = ref('all');
  const formAcik = ref(false), editing = ref(bos()), kaydediliyor = ref(false);
  const resetAcik = ref(false), resetTarget = ref(null), newPassword = ref(''), sifirlaniyor = ref(false);
  let ilk = '';

  watch(() => editing.value.rol, (rol) => { if (rol !== 'pharmacist') editing.value.eczane = null; });

  const filtered = computed(() => {
    const q = search.value.trim().toLocaleLowerCase('tr');
    return users.value.filter((u) => {
      if (filterRole.value !== 'all' && u.rol !== filterRole.value) return false;
      if (filterStatus.value === 'active' && !u.is_active) return false;
      if (filterStatus.value === 'inactive' && u.is_active) return false;
      if (!q) return true;
      return [u.username, u.email, u.first_name, u.last_name, u.eczane_detail?.ad].filter(Boolean).some((v) => String(v).toLocaleLowerCase('tr').includes(q));
    });
  });
  const stats = computed(() => [
    { id: 'toplam', ad: 'Toplam', sayi: users.value.length },
    { id: 'aktif', ad: 'Aktif', sayi: users.value.filter((u) => u.is_active).length },
    { id: 'admin', ad: 'Süper Admin', sayi: users.value.filter((u) => u.rol === 'superadmin').length },
    { id: 'eczaci', ad: 'Eczacı', sayi: users.value.filter((u) => u.rol === 'pharmacist').length },
  ]);
  const eczaneSecenekleri = computed(() => pharmacies.value.map((p) => ({ deger: p.id, ad: p.name, alt: [p.ilceAdi, p.ilAdi].filter(Boolean).join(' / ') })));
  const degisti = computed(() => formAcik.value && JSON.stringify(editing.value) !== ilk);

  async function load() {
    loading.value = true; hata.value = '';
    try {
      const [u, p] = await Promise.all([getUsers(), getPharmacies().catch(() => [])]);
      users.value = u; pharmacies.value = p;
    } catch { hata.value = 'Kullanıcılar yüklenemedi. Tekrar deneyin.'; } finally { loading.value = false; }
  }
  function ac(deger) { editing.value = deger; ilk = JSON.stringify(deger); formAcik.value = true; }
  const openCreate = () => ac(bos());
  const openEdit = (u) => ac({ id: u.id, username: u.username, email: u.email ?? '', first_name: u.first_name ?? '', last_name: u.last_name ?? '', rol: u.rol, eczane: u.eczane, is_active: u.is_active, password: '' });
  async function kapat() {
    if (kaydediliyor.value) return;
    if (degisti.value && !(await confirm({ title: 'Kaydedilmemiş Değişiklikler', message: 'Formdaki değişiklikler kaydedilmedi. Kapatılsın mı?', confirmLabel: 'Değişiklikleri At', variant: 'warning' }))) return;
    formAcik.value = false;
  }

  async function save() {
    const f = editing.value;
    if (!f.username.trim()) { toast.error('Kullanıcı adı zorunlu'); return; }
    if (!f.id && !f.password) { toast.error('Parola zorunlu'); return; }
    if (!f.id && f.password.length < PAROLA_EN_AZ) { toast.error('Parola en az 10 karakter olmalı'); return; }
    const eczane = f.rol === 'pharmacist' ? f.eczane : null;
    kaydediliyor.value = true;
    try {
      if (f.id) {
        await updateUser(f.id, { email: f.email, first_name: f.first_name, last_name: f.last_name, rol: f.rol, eczane, is_active: f.is_active });
        toast.success('Kullanıcı güncellendi');
      } else {
        await createUser({ username: f.username, email: f.email, first_name: f.first_name, last_name: f.last_name, rol: f.rol, eczane, password: f.password, is_active: f.is_active });
        toast.success('Kullanıcı oluşturuldu');
      }
      formAcik.value = false;
      await load();
    } catch { /* api.js hata bildirimini gösterir */ } finally { kaydediliyor.value = false; }
  }

  async function toggleActive(u) {
    try {
      if (u.is_active) {
        const ok = await confirm({ title: 'Kullanıcıyı Pasifleştir', message: `${u.username} hesabı pasifleştirilecek ve giriş yapamayacak.`, confirmLabel: 'Pasifleştir', variant: 'warning' });
        if (!ok) return;
        await deactivateUser(u.id);
        toast.success('Kullanıcı pasifleştirildi');
      } else {
        await activateUser(u.id);
        toast.success('Kullanıcı aktifleştirildi');
      }
      await load();
    } catch { /* api.js hata bildirimini gösterir */ }
  }

  function openReset(u) { resetTarget.value = u; newPassword.value = ''; resetAcik.value = true; }
  async function doReset() {
    if (sifirlaniyor.value) return;
    if (!newPassword.value || newPassword.value.length < PAROLA_EN_AZ) { toast.error('Parola en az 10 karakter olmalı'); return; }
    sifirlaniyor.value = true;
    try {
      await resetPassword(resetTarget.value.id, newPassword.value);
      toast.success('Parola sıfırlandı');
      resetAcik.value = false; newPassword.value = '';
    } catch { /* api.js hata bildirimini gösterir */ } finally { sifirlaniyor.value = false; }
  }

  onMounted(load);
  return {
    users, loading, hata, search, filterRole, filterStatus, formAcik, editing, kaydediliyor, resetAcik, resetTarget, newPassword, sifirlaniyor,
    filtered, stats, eczaneSecenekleri, load, openCreate, openEdit, kapat, save, toggleActive, openReset, doReset,
  };
}
