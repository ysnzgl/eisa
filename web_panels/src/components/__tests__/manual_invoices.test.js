import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { http } from '../../services/api';
import AbonelikYonetimi from '../../views/admin/AbonelikYonetimi.vue';
import HesabimOdemeler from '../../views/pharmacist/HesabimOdemeler.vue';

vi.mock('../../services/api', () => ({ http: { get: vi.fn(), post: vi.fn() } }));
vi.mock('vue-router', () => ({ useRoute: () => ({ query: {} }) }));
vi.mock('vue-sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock('../../services/dooh', () => ({ listMySponsorContributions: async () => ({ data: [] }) }));
vi.mock('../../services/sirket', () => ({ getOdemeBilgileri: async () => ({}) }));

const contract = {
  id: 42, eczane: 7, eczane_ad: 'Merkez Eczanesi', tur: 'STANDART', durum: 'AKTIF',
  baslangic_tarihi: '2027-03-01', bitis_tarihi: '2029-03-01', aylik_kullanim_bedeli: '100.00',
  kdv_orani: 20, tevkifat_orani: '5/10', cihaz_planlari: [
    { id: 11, tip: 'SATILIK', durum: 'TAMAMLANDI', taksit_sayisi: 1, taksit_tutari: '80.00',
      baslangic_tarihi: '2027-03-01', cihaz_kdv_orani: 10 },
  ],
};
const cancelled = {
  id: 9, surum: 3, sozlesme: 42, eczane: 7, eczane_ad: contract.eczane_ad, tip: 'KULLANIM_BEDELI',
  donem: '2027-03', kesim_tarihi: '2027-03-15', vade_tarihi: '2027-03-25', durum: 'IPTAL',
  iptal_nedeni: 'Hatalı fatura', kalemler: [{ tip: 'ABONELIK', matrah: '150.00', kdv_orani: 20 }],
};
const api = '/api/abonelik/faturalar/';
const global = { stubs: { Teleport: true, EczanePicker: true, SozlesmeMatbu: true, SozlesmeForm: true } };
let wrapper;
let invoices;
beforeEach(() => {
  vi.clearAllMocks();
  invoices = [cancelled];
  http.get.mockImplementation(async url => {
    if (url === '/api/abonelik/sozlesmeler/') return { data: [contract, { ...contract, id: 43, tur: 'DEMO' }] };
    if (url === api || url === '/api/abonelik/faturalarim/') return { data: invoices };
    if (url === api + '9/') return { data: cancelled };
    return { data: [] };
  });
});
afterEach(() => wrapper.unmount());

async function openTab() {
  wrapper = mount(AbonelikYonetimi, { global });
  await flushPromises();
  await wrapper.findAll('.ay-tab').find(b => b.text().includes('Faturalar')).trigger('click');
}

describe('Manuel fatura', () => {
  it('sözleşme satırından açar, iki kalemin vergi ve tevkifatını gösterir ve birlikte kaydeder', async () => {
    http.post.mockImplementation(async (url, payload) => {
      const saved = { ...payload, id: 12, eczane: 7, manuel: true, durum: 'BEKLIYOR', tutar: '198.00' };
      invoices = [saved];
      return { data: saved };
    });
    wrapper = mount(AbonelikYonetimi, { global });
    await flushPromises();
    expect(wrapper.findAll('[aria-label="Manuel fatura ekle"]')).toHaveLength(1);
    await wrapper.get('[aria-label="Manuel fatura ekle"]').trigger('click');
    expect(wrapper.get('.lookup-selected').text()).toContain('Merkez Eczanesi · #42');
    await wrapper.get('[name="tip"]').setValue('birlesik');
    await wrapper.get('[name="donem"]').setValue('2027-03');
    await wrapper.get('[name="kesim_ayi"]').setValue('2027-03');
    expect(wrapper.get('[name="kesim_ayi"]').element.value).toBe('2027-03');
    expect(wrapper.get('[name="vade_tarihi"]').element.value).toBe('2027-03-25');
    expect(wrapper.get('[name="vade_tarihi"]').attributes()).toHaveProperty('readonly');
    expect(wrapper.get('.manual-summary').text()).toContain('198,00');
    await wrapper.get('form[role="dialog"]').trigger('submit');
    await flushPromises();
    expect(http.post).toHaveBeenCalledWith(api, {
      sozlesme: 42, donem: '2027-03', kesim_tarihi: '2027-03-15', vade_tarihi: '2027-03-25',
      aciklama: '', abonelik: { matrah: '100.00', kdv_orani: 20, tevkifat_orani: '5/10' },
      cihaz: { matrah: '80.00', kdv_orani: 10, tevkifat_orani: '' }, cihaz_plani: 11,
    }, expect.anything());
    expect(wrapper.get('tbody').text()).toContain('Fatura #12');
    expect(wrapper.get('tbody').text()).toContain('Manuel');
  });

  it('iptal edilen faturayı siler ve önceki bilgileri yeni forma taşır', async () => {
    http.post.mockImplementation(async () => {
      invoices = [];
      return { data: { ...cancelled, silinme_tarihi: '2027-03-16T10:00:00Z' } };
    });
    await openTab();
    await wrapper.get('[aria-label="Faturayı sil"]').trigger('click');
    await flushPromises();
    await wrapper.get('[role="dialog"] input[type="checkbox"]').setValue(true);
    await wrapper.get('[role="dialog"] .eisa-btn-danger').trigger('click');
    await flushPromises();
    expect(http.post).toHaveBeenCalledWith(api + '9/sil/', { surum: 3, neden: 'Hatalı fatura' });
    expect(wrapper.get('[name="donem"]').element.value).toBe('2027-03');
    expect(Number(wrapper.get('[name="abonelik"]').element.value)).toBe(150);
    expect(wrapper.find('[name="cihaz"]').exists()).toBe(false);
    expect(wrapper.find('[aria-label="Faturayı sil"]').exists()).toBe(false);
    http.post.mockResolvedValueOnce({ data: { ...cancelled, id: 10, durum: 'BEKLIYOR', manuel: true } });
    await wrapper.get('form[role="dialog"]').trigger('submit');
    await flushPromises();
    expect(http.post).toHaveBeenLastCalledWith(api, expect.objectContaining({
      kaynak_fatura: 9, sozlesme: 42, donem: '2027-03',
    }), expect.anything());
  });

  it('Faturalar sekmesinden yalnız cihaz kalemini gönderir ve hatada girilenleri korur', async () => {
    http.post.mockRejectedValueOnce({ response: { data: { detail: 'Önce ilgili faturayı iptal edin.' } } });
    await openTab();
    await wrapper.get('.ay-section-head .eisa-btn-cta').trigger('click');
    await wrapper.get('[name="tip"]').setValue('cihaz');
    await wrapper.get('[name="cihaz"]').setValue('45.75');
    await wrapper.get('form[role="dialog"]').trigger('submit');
    await flushPromises();
    const payload = http.post.mock.calls[0][1];
    expect(payload.abonelik).toBeUndefined();
    expect(payload.cihaz.matrah).toBe('45.75');
    expect(wrapper.get('[role="alert"]').text()).toContain('Önce ilgili faturayı iptal edin.');
    expect(wrapper.get('[name="cihaz"]').element.value).toBe('45.75');
  });

  it('eczacıda iptal edilmiş ve silinmiş faturaları gizler', async () => {
    invoices.push({ ...cancelled, id: 10, durum: 'BEKLIYOR', silinme_tarihi: '2027-03-16' },
      { ...cancelled, id: 11, durum: 'BEKLIYOR', tip: 'BIRLESIK', manuel: true, aciklama: 'Yeni tutar' });
    wrapper = mount(HesabimOdemeler, { global });
    await flushPromises();
    expect(wrapper.findAll('.invoice-row')).toHaveLength(1);
    expect(wrapper.get('.invoice-row').text()).toContain('Yeni tutar');
    expect(wrapper.get('.invoice-row').text()).not.toContain('Eski');
  });
});
