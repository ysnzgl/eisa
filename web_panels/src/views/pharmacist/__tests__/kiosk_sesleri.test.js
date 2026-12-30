import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, expect, it, vi } from 'vitest';

const { http } = vi.hoisted(() => ({
  http: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));
vi.mock('../../../services/api', () => ({ http }));
vi.mock('vue-sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import KioskSesleri from '../KioskSesleri.vue';

const aralik = { baslangic: 9, bitis: 19, adet: 5 };
const ses = (id, ek = {}) => ({
  id, ad: `Ses ${id}`, original_name: `${id}.mp3`, mod: 'SAATLI', araliklar: [{ ...aralik }], gunler: [1, 2, 3, 4, 5],
  aktif: true, engellendi: false, engel_nedeni: '', yonetici_ekledi: false, ...ek,
});

async function ekran(sesler, ek = {}) {
  http.get.mockResolvedValue({
    data: { en_fazla: 5, gecerlilik_dakika: 30, kapali: false, kapatma_nedeni: '', sesler, ...ek },
  });
  const wrapper = mount(KioskSesleri, { global: { stubs: { teleport: true } } });
  await flushPromises();
  return wrapper;
}
const dugme = (wrapper, metin) => wrapper.findAll('button').find((item) => item.text() === metin);
const alan = (wrapper, ad) => wrapper.get(`[aria-label="${ad}"]`);

beforeEach(() => vi.clearAllMocks());

it('beş ses doluyken eklemeyi kapatır ve planı özetler', async () => {
  const wrapper = await ekran([1, 2, 3, 4, 5].map((id) => ses(id)));
  expect(dugme(wrapper, 'Ses Ekle').element.disabled).toBe(true);
  expect(wrapper.text()).toContain('Hafta içi');
  expect(wrapper.text()).toContain('09:00–19:00 · 5 kez');
});

it('yeni sesi aralık ve sıklıkla yükler', async () => {
  const wrapper = await ekran([]);
  await dugme(wrapper, 'Ses Ekle').trigger('click');
  await wrapper.get('form').trigger('submit');
  expect(wrapper.get('[role="alert"]').text()).toBe('Ses dosyası seçin.');

  const girdi = wrapper.get('#ses-dosya');
  Object.defineProperty(girdi.element, 'files', { value: [new File(['ID3'], 'indirim anonsu.mp3', { type: 'audio/mpeg' })] });
  await girdi.trigger('change');
  await alan(wrapper, '1. aralıkta kaç kez').setValue('5');
  expect(wrapper.text()).toContain('Günde 5 kez çalar: 09:00, 11:00, 13:00, 15:00, 17:00');

  await dugme(wrapper, 'Aralık Ekle').trigger('click');
  await alan(wrapper, '2. aralık başlangıcı').setValue('18');
  await wrapper.get('form').trigger('submit');
  expect(wrapper.get('[role="alert"]').text()).toBe('Saat aralıkları çakışmamalıdır.');
  expect(http.post).not.toHaveBeenCalled();

  await alan(wrapper, '2. aralık başlangıcı').setValue('19');
  http.post.mockResolvedValue({ data: ses(1) });
  await wrapper.get('form').trigger('submit');
  await flushPromises();
  const govde = http.post.mock.calls[0][1];
  expect(govde.get('ad')).toBe('indirim anonsu');
  expect(JSON.parse(govde.get('araliklar'))).toEqual([
    { baslangic: 9, bitis: 19, adet: 5 }, { baslangic: 19, bitis: 20, adet: 1 },
  ]);
  expect(govde.getAll('gunler')).toEqual(['1', '2', '3', '4', '5', '6', '7']);
  expect(wrapper.find('form').exists()).toBe(false);
});

it('aralık daralınca kaç kez seçeneği saatte 2 sınırına iner', async () => {
  const wrapper = await ekran([ses(7)]);
  await alan(wrapper, 'Düzenle').trigger('click');
  await alan(wrapper, '1. aralık bitişi').setValue('10');
  expect(alan(wrapper, '1. aralıkta kaç kez').findAll('option').map((o) => o.text())).toEqual(['1 kez', '2 kez']);
  // Başlangıç bitişi geçince bitiş bir saat sonrasına taşınır.
  await alan(wrapper, '1. aralık başlangıcı').setValue('14');
  http.patch.mockResolvedValue({ data: ses(7) });
  await wrapper.get('form').trigger('submit');
  await flushPromises();
  expect(http.patch).toHaveBeenCalledWith('/api/pharmacies/me/sesler/7/', {
    ad: 'Ses 7', mod: 'SAATLI', araliklar: [{ baslangic: 14, bitis: 15, adet: 2 }], gunler: [1, 2, 3, 4, 5],
  });
});

it('yönetici engelini ve kapatmayı gerekçesiyle gösterir', async () => {
  const wrapper = await ekran(
    [ses(1, { engellendi: true, engel_nedeni: 'Telifli müzik' })], { kapali: true, kapatma_nedeni: 'Şikâyet' },
  );
  expect(wrapper.text()).toContain('Telifli müzik');
  expect(wrapper.text()).toContain('Şikâyet');
  expect(dugme(wrapper, 'Duraklat')).toBeUndefined();
  expect(dugme(wrapper, 'Ses Ekle').element.disabled).toBe(true);
});
