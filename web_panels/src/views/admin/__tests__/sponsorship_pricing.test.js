import { beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { sponsorshipDeviceCount, sponsorshipTotal } from '../../../composables/sponsorshipPricing';
import SponsorshipTariffs from '../SponsorshipTariffs.vue';

const api = vi.hoisted(() => ({ listSponsorshipTariffs: vi.fn(), createSponsorshipTariff: vi.fn(), updateSponsorshipTariff: vi.fn() }));
vi.mock('../../../services/dooh', () => api);
vi.mock('../../../services/api', () => ({ humanError: e => e.message }));
vi.mock('vue-sonner', () => ({ toast: { success: vi.fn() } }));

beforeEach(() => {
  vi.clearAllMocks();
  api.listSponsorshipTariffs.mockResolvedValue({ data: [] });
  api.createSponsorshipTariff.mockResolvedValue({ data: {} });
  document.body.innerHTML = '';
});

describe('cihaz başı ücret', () => {
  it('bölgesel tarifeyi 10 cihazda sınırlar ve 15 sonrasında fiyat bekler', async () => {
    const wrapper = mount(SponsorshipTariffs, { attachTo: document.body });
    await flushPromises();
    wrapper.vm.edit();
    wrapper.vm.usePreset({ target: { value: '0' } });
    expect(sponsorshipTotal(wrapper.vm.form, 1)).toBe(4500);
    expect(sponsorshipTotal(wrapper.vm.form, 15)).toBe(45000);
    expect(sponsorshipTotal(wrapper.vm.form, 16)).toBeNull();
    wrapper.vm.usePreset({ target: { value: '1' } });
    expect(sponsorshipTotal(wrapper.vm.form, 12)).toBe(24000);
    wrapper.unmount();
  });

  it('hesaplamada kuruşları korur, seçilen mevcut cihazı tekrar saymaz', () => {
    const count = sponsorshipDeviceCount([{ kiosk_id: 1 }, { kiosk_id: 2 }], ['2', 3, 3]);
    expect(count).toBe(3);
    expect(sponsorshipTotal({ brut_bedel: '125.35', ucretlendirme: 'CIHAZ_BASI' }, count)).toBe(376.05);
    expect(sponsorshipTotal({ brut_bedel: '125.35', ucretlendirme: 'CIHAZ_BASI' }, 0)).toBe(0);
    expect(sponsorshipTotal({ brut_bedel: '125.35' }, count)).toBe(125.35);
    expect(sponsorshipTotal({ brut_bedel: '', ucretlendirme: 'CIHAZ_BASI' }, count)).toBeNull();
  });

  it('tarife formunda cihaz sayısı ve birim ücret değişince toplamı günceller ve modu kaydeder', async () => {
    const wrapper = mount(SponsorshipTariffs, { attachTo: document.body });
    await flushPromises();
    wrapper.vm.edit();
    wrapper.vm.form.brut_bedel = '100.25';
    wrapper.vm.hesapCihazSayisi = 10;
    await flushPromises();
    expect(document.body.textContent).toContain('1.002,50 TL');
    wrapper.vm.hesapCihazSayisi = 12;
    await flushPromises();
    expect(document.body.textContent).toContain('1.002,50 TL');
    wrapper.vm.form.tavan_cihaz = null;
    await flushPromises();
    expect(document.body.textContent).toContain('1.203,00 TL');
    await wrapper.vm.save();
    expect(api.createSponsorshipTariff).toHaveBeenCalledWith(expect.objectContaining({ ucretlendirme: 'CIHAZ_BASI', brut_bedel: '100.25' }));
    wrapper.vm.edit({ id: 1, ad: 'Eski', brut_bedel: '500' });
    expect(wrapper.vm.form.ucretlendirme).toBe('SABIT');
    wrapper.unmount();
  });
});
