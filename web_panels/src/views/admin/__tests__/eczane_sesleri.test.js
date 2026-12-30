import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, expect, it, vi } from 'vitest';

const { http } = vi.hoisted(() => ({
  http: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));
vi.mock('../../../services/api', () => ({ http }));
vi.mock('vue-sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import EczanePicker from '../../../components/shared/EczanePicker.vue';
import EczaneSesleri from '../EczaneSesleri.vue';

const eczane = {
  id: 3, ad: 'Şifa Eczanesi', il_adi: 'İzmir', ilce_adi: 'Bornova', kapali: false, kapatma_nedeni: '',
  sesler: [{
    id: 8, ad: 'Anons', original_name: 'a.mp3', mod: 'DONGU', araliklar: [], gunler: [], aktif: true,
    engellendi: false, engel_nedeni: '', yonetici_ekledi: false,
  }],
};

async function ekran() {
  http.get.mockResolvedValue({ data: { en_fazla: 5, eczaneler: [eczane] } });
  http.patch.mockResolvedValue({ data: {} });
  const wrapper = mount(EczaneSesleri, { global: { stubs: { teleport: true, EczanePicker: true } } });
  await flushPromises();
  return wrapper;
}
const dugme = (wrapper, metin) => wrapper.findAll('button').find((item) => item.text() === metin);

beforeEach(() => vi.clearAllMocks());

it.each([
  ['Engelle', '/api/pharmacies/eczane-sesleri/8/', { engellendi: true, neden: 'Uygunsuz' }],
  ['Sesleri Kapat', '/api/pharmacies/eczane-sesleri/eczane/3/', { kapali: true, neden: 'Uygunsuz' }],
])('%s gerekçesiz uygulanmaz', async (etiket, url, govde) => {
  const wrapper = await ekran();
  await dugme(wrapper, etiket).trigger('click');
  await wrapper.get('form').trigger('submit');
  expect(wrapper.get('[role="alert"]').text()).toBe('Gerekçe yazın.');
  expect(http.patch).not.toHaveBeenCalled();

  await wrapper.get('#karar-neden').setValue('Uygunsuz');
  await wrapper.get('form').trigger('submit');
  await flushPromises();
  expect(http.patch).toHaveBeenCalledWith(url, govde);
  expect(wrapper.find('form').exists()).toBe(false);
});

it('eczane seçilince yalnız o eczaneyi getirir ve sesi onun adına yükler', async () => {
  const wrapper = await ekran();
  wrapper.getComponent(EczanePicker).vm.$emit('update:modelValue', 3);
  await flushPromises();
  expect(http.get).toHaveBeenLastCalledWith('/api/pharmacies/eczane-sesleri/', { params: { eczane: 3 } });

  await dugme(wrapper, 'Ses Ekle').trigger('click');
  const girdi = wrapper.get('#ses-dosya');
  Object.defineProperty(girdi.element, 'files', { value: [new File(['ID3'], 'merkez.mp3', { type: 'audio/mpeg' })] });
  await girdi.trigger('change');
  await wrapper.get('input[value="DONGU"]').setValue();
  http.post.mockResolvedValue({ data: {} });
  await wrapper.get('form').trigger('submit');
  await flushPromises();
  const govde = http.post.mock.calls[0][1];
  expect([govde.get('eczane'), govde.get('mod'), govde.has('araliklar')]).toEqual(['3', 'DONGU', false]);
});
