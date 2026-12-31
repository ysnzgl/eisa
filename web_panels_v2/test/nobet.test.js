import { flushPromises, mount } from '@vue/test-utils';
import { createMemoryHistory, createRouter } from 'vue-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const { get, put, success, error } = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn(), success: vi.fn(), error: vi.fn() }));
vi.mock('../src/services/api', () => ({ http: { get, put } }));
vi.mock('vue-sonner', () => ({ toast: { success, error } }));
import NobetTakvimi from '../src/sayfalar/NobetTakvimi.vue';

let wrapper;
async function ac(query = '') {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/pharmacist/duty', component: NobetTakvimi }] });
  await router.push(`/pharmacist/duty${query}`); await router.isReady();
  wrapper = mount(NobetTakvimi, { global: { plugins: [router] } });
  await flushPromises();
  return router;
}
const dugme = (metin) => wrapper.findAll('button').find((b) => b.text().includes(metin));
const gun = (etiket) => wrapper.find(`button[aria-label="${etiket}"]`);

beforeEach(() => {
  vi.useFakeTimers(); vi.setSystemTime(new Date('2026-12-10T12:00:00Z'));
  get.mockReset().mockResolvedValue({ data: { dates: [], has_no_duty: false } });
  put.mockReset().mockResolvedValue({ data: {} }); success.mockReset(); error.mockReset();
});
afterEach(() => { wrapper?.unmount(); wrapper = null; vi.useRealTimers(); });

it('gün seçimini ve nöbetsiz ayı kaydeder, geçmiş günü değiştirmez', async () => {
  await ac();
  expect(gun('9 Aralık 2026').element.disabled).toBe(true);
  await gun('12 Aralık 2026').trigger('click');
  await dugme('Kaydet').trigger('click'); await flushPromises();
  expect(put).toHaveBeenLastCalledWith('/api/announcements/duty/', { month: '2026-12', has_no_duty: false, dates: ['2026-12-12'] }, { __silent: true });
  await dugme('Bu Ay Nöbetim Yok').trigger('click');
  expect(gun('12 Aralık 2026').element.disabled).toBe(true);
  await dugme('Kaydet').trigger('click'); await flushPromises();
  expect(put).toHaveBeenLastCalledWith('/api/announcements/duty/', { month: '2026-12', has_no_duty: true, dates: [] }, { __silent: true });
});

it('geçmiş kaydı korur ve önceki ayı salt okunur gösterir', async () => {
  get.mockResolvedValue({ data: { dates: ['2026-12-01'], has_no_duty: false } });
  await ac();
  expect(dugme('Bu Ay Nöbetim Yok').element.disabled).toBe(true);
  await wrapper.find('input[type="month"]').setValue('2026-11'); await flushPromises();
  expect(dugme('Kaydet').element.disabled).toBe(true);
});

it('yükleme hatasında eski veriyi kaydetmez ve tekrar denemeye izin verir', async () => {
  get.mockRejectedValueOnce(new Error('ağ'));
  await ac();
  expect(wrapper.text()).toContain('Nöbet bilgileri yüklenemedi');
  expect(dugme('Kaydet').element.disabled).toBe(true);
  await dugme('Tekrar dene').trigger('click'); await flushPromises();
  expect(dugme('Kaydet').element.disabled).toBe(false);
  put.mockRejectedValueOnce(new Error('ağ'));
  await dugme('Kaydet').trigger('click'); await flushPromises();
  expect(error).toHaveBeenCalledWith('Nöbet bilgisi kaydedilemedi. Tekrar deneyin.');
});

it('ay değişince geç gelen önceki yanıtı yok sayar', async () => {
  let eskiYanitiVer;
  get.mockImplementationOnce(() => new Promise((resolve) => { eskiYanitiVer = resolve; }));
  await ac();
  await wrapper.find('input[type="month"]').setValue('2027-01'); await flushPromises();
  eskiYanitiVer({ data: { dates: ['2026-12-20'], has_no_duty: true } }); await flushPromises();
  expect(gun('20 Ocak 2027').element.disabled).toBe(false);
  await gun('20 Ocak 2027').trigger('click');
  await dugme('Kaydet').trigger('click'); await flushPromises();
  expect(put).toHaveBeenLastCalledWith('/api/announcements/duty/', { month: '2027-01', has_no_duty: false, dates: ['2027-01-20'] }, { __silent: true });
});
