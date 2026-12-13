import { mount, flushPromises } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';

const { odeFatura } = vi.hoisted(() => ({ odeFatura: vi.fn() }));
vi.mock('../../../services/abonelik', () => ({
  getHesabim: vi.fn().mockResolvedValue({ data: { sozlesme: null, panel_kisitli: true } }),
  getFaturalarim: vi.fn().mockResolvedValue({ data: [{ id: 7, tutar: '123.45', durum: 'BEKLIYOR', vade_tarihi: '2026-11-30' }] }),
  getOdemelerim: vi.fn().mockResolvedValue({ data: [] }),
  getHareketlerim: vi.fn().mockResolvedValue({ data: [] }),
  getTaleplerim: vi.fn().mockResolvedValue({ data: [] }),
  createTalep: vi.fn(), onaylaSozlesme: vi.fn(), getIslakImzaUrl: vi.fn(), odeFatura,
}));
vi.mock('../../../services/sirket', () => ({
  getOdemeBilgileri: vi.fn().mockResolvedValue({ banka_hesabi: { banka_adi: 'Test Bankası', hesap_sahibi: 'Test Şirketi', iban: 'TEST-IBAN' } }),
}));
vi.mock('../../../services/dooh', () => ({ listMySponsorContributions: vi.fn().mockResolvedValue({ data: [] }) }));
vi.mock('vue-sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

import HesabimOdemeler from '../HesabimOdemeler.vue';

describe('Eczacı ödeme güvenliği', () => {
  it('keeps bank transfer details accessible without a self-confirm payment action', async () => {
    const wrapper = mount(HesabimOdemeler, { global: { stubs: { Teleport: true, SozlesmeMatbu: true } } });
    await flushPromises();
    const button = wrapper.findAll('button').find((b) => b.text().includes('Ödeme Bilgileri'));
    expect(button).toBeDefined();
    await button.trigger('click');
    expect(wrapper.text()).toContain('TEST-IBAN');
    expect(wrapper.text()).toContain('Fatura No: 7');
    expect(wrapper.text()).toContain('Ödemeniz doğrulandıktan sonra');
    expect(wrapper.text()).not.toContain('Ödemeyi Onayla');
    expect(wrapper.find('select').exists()).toBe(false);
    expect(odeFatura).not.toHaveBeenCalled();
    wrapper.unmount();
  });
});
