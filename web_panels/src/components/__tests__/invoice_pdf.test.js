import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { get, post, error } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), error: vi.fn() }));
vi.mock('../../services/api', () => ({ http: { get, post } }));
vi.mock('vue-router', () => ({ useRoute: () => ({ query: {} }) }));
vi.mock('vue-sonner', () => ({ toast: { error, success: vi.fn() } }));
vi.mock('../../services/dooh', () => ({ listMySponsorContributions: async () => ({ data: [] }) }));
vi.mock('../../services/sirket', () => ({ getOdemeBilgileri: async () => ({}) }));

import AbonelikYonetimi from '../../views/admin/AbonelikYonetimi.vue';
import HesabimOdemeler from '../../views/pharmacist/HesabimOdemeler.vue';

const invoice = { id: 27, surum: 2, eczane_ad: 'Merkez Eczanesi', donem: '2026-12',
  tip: 'KULLANIM_BEDELI', tutar: '200.00', durum: 'ODENDI', orijinal_pdf: null };
const withPdf = { ...invoice, surum: 3, orijinal_pdf: { olusturulma_tarihi: '2026-12-10T09:00:00Z', boyut: 100 } };
const pdf = new File(['%PDF-1.7\n%%EOF'], 'orijinal.pdf', { type: 'application/pdf' });
const global = { stubs: { Teleport: true, EczanePicker: true, SozlesmeMatbu: true, SozlesmeForm: true } };
let wrapper;
let click;

beforeEach(() => {
  vi.clearAllMocks();
  get.mockImplementation(async url => {
    if (url === '/api/abonelik/faturalar/') return { data: [invoice] };
    if (url === '/api/abonelik/faturalar/27/') return { data: invoice };
    if (url === '/api/abonelik/hesabim/') return { data: { panel_kisitli: true } };
    if (url === '/api/abonelik/faturalarim/') return { data: [withPdf, { ...invoice, id: 28, durum: 'BEKLIYOR' }] };
    if (url.endsWith('/orijinal-pdf/')) return { data: pdf };
    return { data: [] };
  });
  post.mockResolvedValue({ data: withPdf });
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:invoice');
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
  click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
});

afterEach(() => {
  wrapper?.unmount();
  vi.restoreAllMocks();
});

async function openAdmin() {
  wrapper = mount(AbonelikYonetimi, { global });
  await flushPromises();
  await wrapper.findAll('.ay-tab').find(tab => tab.text().includes('Faturalar')).trigger('click');
  await wrapper.get('.invoice-pdf-link').trigger('click');
  await flushPromises();
}

async function select(file) {
  const input = wrapper.get('.invoice-pdf input[type="file"]');
  Object.defineProperty(input.element, 'files', { value: [file], configurable: true });
  await input.trigger('change');
}

describe('Orijinal fatura PDF’si', () => {
  it('dosyayı onayla yükler, listeyi ve güncel sürümü yeniler, yöneticiye indirme sunar', async () => {
    await openAdmin();
    await select(pdf);
    expect(post).not.toHaveBeenCalled();
    expect(wrapper.get('.invoice-pdf-selected').text()).toContain('Merkez Eczanesi');
    await wrapper.get('.invoice-pdf .eisa-btn-cta').trigger('click');
    await flushPromises();
    const [path, form] = post.mock.calls[0];
    expect(path).toBe('/api/abonelik/faturalar/27/orijinal-pdf/');
    expect(form.get('belge').name).toBe(pdf.name);
    expect(form.get('surum')).toBe('2');
    expect(wrapper.get('.invoice-pdf-link').text()).toBe('PDF yüklendi');
    await wrapper.get('button[aria-label*="orijinal PDF indir"]').trigger('click');
    await flushPromises();
    expect(get).toHaveBeenCalledWith(path, expect.objectContaining({ responseType: 'blob' }));
    expect(click.mock.instances[0].download).toBe('fatura-27.pdf');
    await select(pdf);
    expect(wrapper.get('.invoice-pdf-selected').text()).toContain('Önceki PDF arşivlenecek');
    await wrapper.get('.invoice-pdf .eisa-btn-cta').trigger('click');
    expect(post.mock.calls[1][1].get('surum')).toBe('3');
  });

  it('geçersiz seçimi ve başarısız yüklemeyi yüklendi olarak göstermez', async () => {
    await openAdmin();
    await select(new File(['resim'], 'test.png'));
    expect(wrapper.find('.invoice-pdf-selected').exists()).toBe(false);
    expect(post).not.toHaveBeenCalled();
    await select(pdf);
    post.mockRejectedValueOnce({ response: { data: { belge: ['Eksik PDF'] } } });
    await wrapper.get('.invoice-pdf .eisa-btn-cta').trigger('click');
    await flushPromises();
    expect(error).toHaveBeenCalledWith('Eksik PDF');
    expect(wrapper.get('.invoice-pdf-link').text()).toBe('PDF ekle');
    expect(wrapper.find('button[aria-label*="orijinal PDF indir"]').exists()).toBe(false);
  });

  it('kısıtlı eczacıya yalnızca ekli PDF için indirme sunar ve ödenmiş faturayı indirebilir', async () => {
    wrapper = mount(HesabimOdemeler, { global });
    await flushPromises();
    const buttons = wrapper.findAll('button[aria-label*="orijinal PDF indir"]');
    expect(buttons).toHaveLength(1);
    expect(wrapper.text()).toContain('Yüklenmedi');
    expect(wrapper.text()).toContain('Ödeme Bilgileri');
    await buttons[0].trigger('click');
    await flushPromises();
    expect(get).toHaveBeenCalledWith('/api/abonelik/faturalarim/27/orijinal-pdf/', expect.objectContaining({ responseType: 'blob' }));
    expect(click.mock.instances[0].download).toBe('fatura-27.pdf');
    get.mockRejectedValueOnce({ response: { status: 404 } });
    await buttons[0].trigger('click');
    await flushPromises();
    expect(error).toHaveBeenCalledWith(expect.stringContaining('bulunamadı'));
    expect(click).toHaveBeenCalledTimes(1);
    expect(post).not.toHaveBeenCalled();
  });
});
