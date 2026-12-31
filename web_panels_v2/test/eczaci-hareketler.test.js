import { flushPromises, mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { createMemoryHistory, createRouter } from 'vue-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('../src/services/api', () => ({ http: { get, post } }));
// Başka grupların yarım kalmış bileşenleri bu testleri bozmasın; bu sayfalar onları kullanmaz.
vi.mock('../src/ui/katalog/kiosk.js', () => ({}));
vi.mock('../src/ui/katalog/icerik.js', () => ({}));
vi.mock('../src/ui/katalog/sponsorluk.js', () => ({}));
vi.mock('../src/ui/katalog/eczanesponsor.js', () => ({}));
vi.mock('../src/ui/katalog/yonetim.js', () => ({}));
vi.mock('../src/ui/katalog/websitesi.js', () => ({}));
vi.mock('../src/router', () => ({ default: { resolve: (y) => ({ fullPath: y, meta: {} }) } }));
vi.mock('vue-sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
import EczaciKioskHareketleri from '../src/sayfalar/EczaciKioskHareketleri.vue';
import DanismaAyrintisi from '../src/ui/alan/DanismaAyrintisi.vue';

const ANAHTAR = 'eisa:open-consultation:3:4';
const bekleyen = { id: 41, qr_kodu: 'ABCDEFGH1', status: 0, durum: 'COMPLETED', oturum_tipi: 'SIKAYET', kiosk_ad: 'Giriş', hassas_akis: true, danisma_tamamlandi: false, olusturulma_tarihi: '2026-12-10T10:00:00Z' };
const satilan = { ...bekleyen, id: 42, qr_kodu: 'ABCDEFGH2', status: 2, sold: true, danisma_tamamlandi: true, hassas_akis: false, etken_madde_detaylari: [{ ad: 'Parasetamol', satildi: true }, { ad: 'Kafein', satildi: false }] };
let wrapper, router;
const cagrilar = (yol) => get.mock.calls.filter(([u]) => u === yol).map(([, c]) => c?.params);
const dugme = (metin) => wrapper.findAll('button').find((b) => b.text() === metin);

async function ac(adres = '/pharmacist/kiosk-activities') {
  router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/pharmacist/kiosk-activities', component: EczaciKioskHareketleri }] });
  await router.push(adres); await router.isReady();
  wrapper = mount(EczaciKioskHareketleri, { global: { plugins: [router, createPinia()] } });
  await flushPromises();
}

beforeEach(() => {
  localStorage.setItem('eisa_pharmacy_id', '3'); localStorage.setItem('eisa_user_id', '4'); sessionStorage.clear();
  document.body.innerHTML = '';
  get.mockReset().mockImplementation(async (yol, c) => {
    if (yol === '/api/pharmacies/me/dashboard/') return { data: { kiosklar: [{ id: 7, ad: 'Giriş' }] } };
    if (yol === '/api/analytics/kiosk-activities/') return { data: c.params.sold ? { results: [satilan], count: 1, summary: { recommended: 2, sold: 1 } } : { results: [bekleyen], count: 120 } };
    if (yol === '/api/analytics/kiosk-events/') return { data: { results: [{ id: 1, kiosk_ad: 'Giriş', event_type: 'PRINTER', severity: 'ERROR', message: 'Kağıt bitti', olusturulma_tarihi: '2026-12-10T10:00:00Z' }], count: 1 } };
    if (yol === '/api/analytics/campaign-impressions/') return { data: { results: [], count: 0 } };
    if (yol === '/api/analytics/sessions/') return { data: [bekleyen] };
    return { data: [] };
  });
  post.mockReset().mockResolvedValue({ data: {} });
});
afterEach(() => { wrapper?.unmount(); wrapper = null; localStorage.clear(); });

it('adresteki filtreleri uygular, sekme değişince satışları sold ile ister ve adresi günceller', async () => {
  await ac('/pharmacist/kiosk-activities?durum=ABANDONED&start_date=2026-12-01&page=2');
  expect(cagrilar('/api/analytics/kiosk-activities/')[0]).toEqual({ durum: 'ABANDONED', start_date: '2026-12-01', danisma_tamamlandi: 'false', page: 2 });
  expect(wrapper.text()).toContain('Hassas konu');
  expect(wrapper.text()).toContain('2 / 3');
  await dugme('Satışlar').trigger('click'); await flushPromises();
  expect(cagrilar('/api/analytics/kiosk-activities/').at(-1)).toEqual({ durum: 'ABANDONED', start_date: '2026-12-01', sold: 'true', page: 1 });
  expect(router.currentRoute.value.query).toMatchObject({ tab: 'sales', durum: 'ABANDONED' });
  expect(wrapper.text()).toContain('✓ Parasetamol, Kafein');
  expect(wrapper.text()).toContain('Toplam satılan etken madde');
});

it('sadece bekleyenler kapatılınca adres ve istek değişir; temizle varsayılana döner', async () => {
  await ac();
  await wrapper.find('input[type="checkbox"]').setValue(false); await flushPromises();
  expect(cagrilar('/api/analytics/kiosk-activities/').at(-1)).toEqual({ page: 1 });
  expect(router.currentRoute.value.query.only_pending).toBe('false');
  await dugme('Temizle').trigger('click'); await flushPromises();
  expect(cagrilar('/api/analytics/kiosk-activities/').at(-1)).toEqual({ danisma_tamamlandi: 'false', page: 1 });
  expect(router.currentRoute.value.query.only_pending).toBeUndefined();
});

it('olaylar sekmesinde Excel düğmesi yoktur ve yalnız kiosk ile tarih filtresi gider', async () => {
  await ac('/pharmacist/kiosk-activities?tab=events&durum=EXPIRED&kiosk_id=7');
  expect(cagrilar('/api/analytics/kiosk-events/')[0]).toEqual({ kiosk_id: '7', page: 1 });
  expect(dugme('Excel İndir')).toBeUndefined();
  expect(wrapper.text()).toContain('Kağıt bitti');
});

it('bekleyen danışmayı açar, sayfa yenilenince yeniden açar, sonuç girilince listeyi yeniler', async () => {
  await ac();
  await dugme('Detay').trigger('click'); await flushPromises();
  expect(JSON.parse(sessionStorage.getItem(ANAHTAR))).toEqual({ id: 41, qr: 'ABCDEFGH1' });
  expect(wrapper.getComponent(DanismaAyrintisi).props('qr')).toBe('ABCDEFGH1');
  wrapper.unmount();
  // QR Okutma ekranı yalnız qr yazar; aynı anahtardan açılmalı.
  sessionStorage.setItem(ANAHTAR, JSON.stringify({ qr: 'ABCDEFGH1' }));
  await ac();
  expect(wrapper.getComponent(DanismaAyrintisi).props('qr')).toBe('ABCDEFGH1');
  const once = cagrilar('/api/analytics/kiosk-activities/').length;
  wrapper.getComponent(DanismaAyrintisi).vm.$emit('kaydedildi', { ...bekleyen, status: 2 }); await flushPromises();
  expect(cagrilar('/api/analytics/kiosk-activities/').length).toBe(once + 1);
  expect(sessionStorage.getItem(ANAHTAR)).toBeNull();
  expect(wrapper.getComponent(DanismaAyrintisi).props('qr')).toBe('');
});

it('sonuçlanmış danışmayı açınca yeniden açılma kaydı tutmaz', async () => {
  get.mockImplementation(async (yol) => (yol === '/api/analytics/kiosk-activities/' ? { data: { results: [satilan], count: 1 } } : { data: yol.includes('dashboard') ? {} : [satilan] }));
  await ac();
  await dugme('Detay').trigger('click'); await flushPromises();
  expect(sessionStorage.getItem(ANAHTAR)).toBeNull();
});
