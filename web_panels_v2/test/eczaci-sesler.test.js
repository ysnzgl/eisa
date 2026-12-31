import { flushPromises, mount } from '@vue/test-utils';
import { createMemoryHistory, createRouter } from 'vue-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const { http, success } = vi.hoisted(() => ({ http: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() }, success: vi.fn() }));
vi.mock('../src/services/api', () => ({ http }));
// Başka grupların yarım kalmış bileşenleri bu testleri bozmasın; bu sayfalar onları kullanmaz.
vi.mock('../src/ui/katalog/kiosk.js', () => ({}));
vi.mock('../src/ui/katalog/icerik.js', () => ({}));
vi.mock('../src/ui/katalog/sponsorluk.js', () => ({}));
vi.mock('../src/ui/katalog/eczanesponsor.js', () => ({}));
vi.mock('../src/ui/katalog/yonetim.js', () => ({}));
vi.mock('../src/ui/katalog/websitesi.js', () => ({}));
vi.mock('../src/router', () => ({ default: { resolve: (y) => ({ fullPath: y, meta: {} }) } }));
vi.mock('vue-sonner', () => ({ toast: { success, error: vi.fn() } }));
import EczaciKioskSesleri from '../src/sayfalar/EczaciKioskSesleri.vue';
import YoneticiEczaneSesleri from '../src/sayfalar/YoneticiEczaneSesleri.vue';
import Alan from '../src/ui/temel/Alan.vue';
import DosyaSec from '../src/ui/temel/DosyaSec.vue';
import Dugme from '../src/ui/temel/Dugme.vue';
import SecimKutulari from '../src/ui/temel/SecimKutulari.vue';

const ses = (ek = {}) => ({ id: 1, ad: 'Hoş geldiniz', original_name: 'hos.mp3', aktif: true, engellendi: false, mod: 'SAATLI', gunler: [1, 2, 3, 4, 5], araliklar: [{ baslangic: 9, bitis: 12, adet: 2 }], ...ek });
let wrapper;
const dugme = (metin) => wrapper.findAllComponents(Dugme).filter((d) => d.text() === metin).at(-1);
const alan = (etiket) => wrapper.findAllComponents(Alan).find((a) => a.props('etiket') === etiket);
async function ac(Sayfa) {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/', component: Sayfa }] });
  await router.push('/'); await router.isReady();
  wrapper = mount(Sayfa, { global: { plugins: [router] } });
  await flushPromises();
}

beforeEach(() => {
  document.body.innerHTML = '';
  Object.values(http).forEach((f) => f.mockReset().mockResolvedValue({ data: {} }));
  success.mockReset();
});
afterEach(() => { wrapper?.unmount(); wrapper = null; });

it('eczacı sesi duraklatır ve onaydan sonra siler', async () => {
  http.get.mockResolvedValue({ data: { sesler: [ses()], en_fazla: 5, gecerlilik_dakika: 30, kapali: false } });
  http.patch.mockResolvedValue({ data: ses({ aktif: false }) });
  await ac(EczaciKioskSesleri);
  expect(wrapper.text()).toContain('1 / 5 ses');
  expect(wrapper.text()).toContain('09:00–12:00 · 2 kez');
  await dugme('Duraklat').trigger('click'); await flushPromises();
  expect(http.patch).toHaveBeenCalledWith('/api/pharmacies/me/sesler/1/', { aktif: false });
  expect(dugme('Devam Ettir')).toBeTruthy();
  await dugme('Sil').trigger('click'); await flushPromises();
  expect(http.delete).not.toHaveBeenCalled();
  await dugme('Evet, Sil').trigger('click'); await flushPromises();
  expect(http.delete).toHaveBeenCalledWith('/api/pharmacies/me/sesler/1/');
  expect(success).toHaveBeenCalledWith('Ses silindi.');
});

it('ses formu dosya, boyut ve gün doğrulaması yapar, geçerli sesi yükler', async () => {
  http.get.mockResolvedValue({ data: { sesler: [], en_fazla: 5, gecerlilik_dakika: 30, kapali: false } });
  await ac(EczaciKioskSesleri);
  expect(wrapper.text()).toContain('Henüz ses eklemediniz.');
  await dugme('Ses Ekle').trigger('click'); await flushPromises();
  await dugme('Kaydet').trigger('click'); await flushPromises();
  expect(document.body.textContent).toContain('Ses dosyası seçin.');
  const buyuk = new File(['x'], 'buyuk.mp3'); Object.defineProperty(buyuk, 'size', { value: 21 * 1024 * 1024 });
  wrapper.findComponent(DosyaSec).vm.$emit('update:modelValue', buyuk); await flushPromises();
  expect(document.body.textContent).toContain("Ses dosyası 20 MB'dan büyük olamaz.");
  wrapper.findComponent(DosyaSec).vm.$emit('update:modelValue', new File(['x'], 'kampanya.mp3')); await flushPromises();
  expect(alan('Ad').props('modelValue')).toBe('kampanya');
  wrapper.findComponent(SecimKutulari).vm.$emit('update:modelValue', []); await flushPromises();
  await dugme('Kaydet').trigger('click'); await flushPromises();
  expect(document.body.textContent).toContain('En az bir gün seçin.');
  expect(http.post).not.toHaveBeenCalled();
  wrapper.findComponent(SecimKutulari).vm.$emit('update:modelValue', [6, 1]); await flushPromises();
  await alan('1. aralık başlangıcı').find('select').setValue('20'); await flushPromises();
  expect(alan('1. aralık bitişi').props('modelValue')).toBe(21);
  await dugme('Kaydet').trigger('click'); await flushPromises();
  const [yol, govde] = http.post.mock.calls[0];
  expect(yol).toBe('/api/pharmacies/me/sesler/');
  expect(govde.get('ad')).toBe('kampanya');
  expect(govde.getAll('gunler')).toEqual(['1', '6']);
  expect(JSON.parse(govde.get('araliklar'))).toEqual([{ baslangic: 20, bitis: 21, adet: 1 }]);
  expect(success).toHaveBeenCalledWith('Ses kaydedildi. Kiosklarınıza kısa süre içinde ulaşır.');
});

it('kapatılmış ya da dolu seste yeni ses eklenemez', async () => {
  http.get.mockResolvedValue({ data: { sesler: [ses()], en_fazla: 1, gecerlilik_dakika: 30, kapali: true, kapatma_nedeni: 'Şikayet' } });
  await ac(EczaciKioskSesleri);
  expect(wrapper.text()).toContain('Gerekçe: Şikayet');
  expect(dugme('Ses Ekle').attributes('disabled')).toBeDefined();
});

it('yönetici gerekçesiz engelleyemez, eczane seçince yalnız o eczaneyi ister', async () => {
  http.get.mockImplementation(async (yol) => (yol === '/api/pharmacies/'
    ? { data: [{ id: 5, ad: 'Deniz Eczanesi', il_adi: 'İzmir', ilce_adi: 'Bornova' }] }
    : { data: { en_fazla: 5, eczaneler: [{ id: 5, ad: 'Deniz Eczanesi', il_adi: 'İzmir', ilce_adi: 'Bornova', kapali: false, sesler: [ses()] }] } }));
  await ac(YoneticiEczaneSesleri);
  expect(wrapper.text()).toContain('1 eczane · 1 ses');
  await dugme('Engelle').trigger('click'); await flushPromises();
  await dugme('Engelle').trigger('click'); await flushPromises();
  expect(alan('Gerekçe').props('hata')).toBe('Gerekçe yazın.');
  expect(http.patch).not.toHaveBeenCalled();
  await alan('Gerekçe').find('textarea').setValue('Uygunsuz içerik'); await dugme('Engelle').trigger('click'); await flushPromises();
  expect(http.patch).toHaveBeenCalledWith('/api/pharmacies/eczane-sesleri/1/', { engellendi: true, neden: 'Uygunsuz içerik' });
  await alan('Eczane').find('input').setValue('Deniz Eczanesi, Bornova / İzmir'); await flushPromises();
  expect(http.get).toHaveBeenLastCalledWith('/api/pharmacies/eczane-sesleri/', { params: { eczane: 5 } });
});
