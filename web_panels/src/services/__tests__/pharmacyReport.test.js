import { mount, flushPromises } from '@vue/test-utils';
import { afterEach, expect, it, vi } from 'vitest';
import PharmacyReportModal from '../../components/PharmacyReportModal.vue';
import { http } from '../api';

vi.mock('../api', () => ({ http: { get: vi.fn() } }));
vi.mock('../../stores/auth', () => ({ useAuthStore: () => ({ role: 'superadmin' }) }));

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('seçili eczane ve dönem için PDF önizlemesini açar ve geri dönünce kaynağı bırakır', async () => {
  const revokeObjectURL = vi.fn();
  vi.stubGlobal('URL', class extends URL {
    static createObjectURL = () => 'blob:report';
    static revokeObjectURL = revokeObjectURL;
  });
  http.get.mockResolvedValue({ data: new Blob(['%PDF'], { type: 'application/pdf' }) });
  const wrapper = mount(PharmacyReportModal, {
    props: { defaultEczaneId: 8 },
    global: { stubs: { teleport: true, EczanePicker: true } },
  });
  await wrapper.get('input[type=date]').setValue('2026-12-01');
  await wrapper.get('.eisa-btn-cta').trigger('click');
  await flushPromises();
  expect(http.get).toHaveBeenCalledWith('/api/analytics/pharmacy-report/', {
    params: { eczane_id: 8, start_date: '2026-12-01', download: 'pdf' },
    responseType: 'blob', signal: expect.anything(),
  });
  expect(wrapper.get('iframe').attributes('src')).toBe('blob:report');
  expect(wrapper.get('a[download]').attributes('href')).toBe('blob:report');
  const frame = wrapper.get('iframe');
  const printPdf = vi.fn();
  vi.spyOn(HTMLIFrameElement.prototype, 'contentWindow', 'get').mockReturnValue({ print: printPdf });
  frame.element.dispatchEvent(new Event('load'));
  await flushPromises();
  expect(wrapper.get('button.eisa-btn-cta').element.disabled).toBe(false);
  await wrapper.get('button.eisa-btn-cta').trigger('click');
  expect(printPdf).toHaveBeenCalledTimes(1);
  const shortcut = () => window.dispatchEvent(new KeyboardEvent('keydown', {
    key: 'p', ctrlKey: true, cancelable: true,
  }));
  expect(shortcut()).toBe(false);
  expect(printPdf).toHaveBeenCalledTimes(2);
  await wrapper.get('.eisa-modal-footer button').trigger('click');
  expect(shortcut()).toBe(true);
  expect(printPdf).toHaveBeenCalledTimes(2);
  expect(revokeObjectURL).toHaveBeenCalledWith('blob:report');
  expect(wrapper.get('input[type=date]').element.value).toBe('2026-12-01');
  wrapper.unmount();
});
