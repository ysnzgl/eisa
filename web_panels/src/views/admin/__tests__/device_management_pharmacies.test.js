import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { http } from '../../../services/api';
import DeviceManagement from '../DeviceManagement.vue';

vi.mock('../../../services/api', () => ({ http: { get: vi.fn(), post: vi.fn() } }));
vi.mock('vue-router', () => ({ useRoute: () => ({ query: {} }), useRouter: () => ({}) }));

const contract = { tur_display: 'Standart', kalan_gun: 30 };
const pharmacies = [
  { id: 1, ad: 'Merkez', aktif: true, aktif_sozlesme: contract, il_adi: 'Ankara' },
  { id: 2, ad: 'Sahil', aktif: true, aktif_sozlesme: { tur_display: 'Demo', kalan_gun: 0 } },
  { id: 3, ad: 'Güneş', aktif: false, aktif_sozlesme: contract },
  { id: 4, ad: 'Yıldız', aktif: true, aktif_sozlesme: null, il_adi: 'Ankara' },
  { id: 5, ad: 'Park', aktif: true, aktif_sozlesme: { ...contract, kalan_gun: -1 } },
];

describe('Yeni eczane ve sözleşme bilgileri', () => {
  let wrapper;

  beforeEach(async () => {
    const lookups = {
      '/api/lookups/iller/': [{ id: 6, ad: 'Ankara' }],
      '/api/lookups/ilceler/': [{ id: 1, ad: 'Çankaya' }],
      '/api/lookups/vergi-daireleri/': [{ id: 3, ad: 'Çankaya' }],
      '/api/abonelik/fiyatlar/aktif/': { abonelik_bedeli: '3900.00' },
    };
    http.get.mockImplementation(async url => ({ data: lookups[url] ?? [] }));
    http.post.mockReset().mockResolvedValue({ data: {} });
    wrapper = mount(DeviceManagement, { global: { stubs: { Teleport: true } } });
    await flushPromises();
    await wrapper.findAll('button').find(b => b.text() === 'Yeni Eczane').trigger('click');
    await flushPromises();
  });

  afterEach(() => wrapper.unmount());

  it.each([
    ['0532 123 45 67', ''],
    ['+90 (532) 123 45 67', ''],
    ['+90 (532) 123 45 67', '05421234567'],
    ['0312 123 45 67', ''],
    ['0312 123 45 67', '05521234567'],
  ])('%s ile kayıtta kimlik ve SMS numarasını yalnız eczane kartına yazar', async (phone, sms) => {
    const section = wrapper.get('#pharmacy-modal .sf-wrapper');
    expect(section.text()).not.toMatch(/Ek-1 Bilgileri|Eczane unvanı|Eczacı adı soyadı|Eczane tam adresi|SMS onayı|IBAN|Banka adı/);
    expect(section.text()).toContain('Depozito');
    expect(section.text()).not.toContain('Teslim eden personel');
    expect(section.text()).toContain('Teslim formu oluştur');
    const start = section.get('[name="baslangic_tarihi"]');
    expect(wrapper.find('#pharmacy-modal [name="ilk_fatura_odeme_tarihi"]').exists()).toBe(false);
    await start.setValue('2025-12-13');
    await section.get('[name="oteleme_ay"]').setValue('4');
    await wrapper.get('#ph-il').setValue('6');
    await flushPromises();
    await wrapper.get('#ph-ilce').setValue('1');
    await wrapper.get('#pharmacy-modal .lookup-trigger').trigger('click');
    await wrapper.get('#pharmacy-modal .lookup-item').trigger('click');
    await wrapper.get('#ph-name').setValue('Merkez Eczanesi');
    await wrapper.get('#ph-owner').setValue('Ayşe Örnek');
    await wrapper.get('#ph-adres').setValue('Örnek Mahallesi');
    await wrapper.get('#ph-tcno').setValue('10000000146');
    await wrapper.get('#ph-vergino').setValue('1234567890');
    await wrapper.get('#ph-eposta').setValue('eczane@example.com');
    await wrapper.get('#ph-telefon').setValue(phone);
    if (sms && wrapper.find('#ph-use-mobile').exists()) await wrapper.get('#ph-use-mobile').setValue(false);
    expect(wrapper.find('#ph-sms').exists()).toBe(phone.startsWith('0312') || !!sms);
    if (sms) await wrapper.get('#ph-sms').setValue(sms);
    await wrapper.get('#ph-adres').setValue('Örnek Mahallesi No 5');
    await wrapper.get('#pharmacy-modal .eisa-modal-footer .eisa-btn-cta').trigger('click');
    await flushPromises();
    expect(http.post).toHaveBeenCalledWith('/api/pharmacies/', expect.objectContaining({
      telefon: phone, eczaci_sms_telefon: sms, ad: 'Merkez Eczanesi', sahip_adi: 'Ayşe Örnek',
      adres: 'Örnek Mahallesi No 5',
      sozlesme: expect.objectContaining({
        baslangic_tarihi: '2025-12-13', oteleme_ay: 4,
      }),
    }));
    const payload = http.post.mock.calls.find(([url]) => url === '/api/pharmacies/')[1];
    expect(payload.sozlesme).not.toHaveProperty('ilk_fatura_odeme_tarihi');
    for (const field of ['eczane_unvani', 'eczaci_adi', 'eczane_adresi', 'eczaci_sms_telefon', 'odeme_iban', 'odeme_banka']) {
      expect(payload.sozlesme).not.toHaveProperty(field);
    }
  });
});

describe('Eczane & Kiosk Yönetimi eczane filtresi', () => {
  let wrapper;
  const status = () => wrapper.get('select[aria-label="Eczane durumu"]');
  const rows = () => wrapper.findAll('tbody tr').map(row => row.get('td').text());

  beforeEach(async () => {
    http.get.mockImplementation(async url => ({ data: url === '/api/pharmacies/' ? pharmacies : [] }));
    wrapper = mount(DeviceManagement);
    await flushPromises();
  });

  afterEach(() => wrapper.unmount());

  it('ilk açılışta sadece aktif ve sözleşmesi devam eden eczaneleri gösterir', () => {
    expect(status().element.value).toBe('active');
    expect(rows()).toEqual(['Merkez', 'Sahil']);
    expect(wrapper.text()).toContain('2 / 5 eczane gösteriliyor');
  });

  it('pasif, sözleşmesiz ve süresi dolmuş kayıtlar seçilebilir', async () => {
    await status().setValue('inactive');
    expect(rows()).toEqual(['Güneş Pasif']);
    await status().setValue('no-contract');
    expect(rows()).toEqual(['Yıldız']);
    await status().setValue('expired');
    expect(rows()).toEqual(['Park']);
    await status().setValue('all');
    expect(rows()).toHaveLength(5);
  });

  it('durum değiştiğinde aramayı korur ve eşleşmeyen durumda boş sonuç gösterir', async () => {
    await wrapper.get('#pharmacy-search').setValue('ankara');
    expect(rows()).toEqual(['Merkez']);
    await status().setValue('inactive');
    expect(rows()).toEqual(['Sonuç bulunamadı.']);
    await status().setValue('all');
    expect(rows()).toEqual(['Merkez', 'Yıldız']);
  });

  it('yenilemede seçili filtreyi güncel eczane listesine uygular', async () => {
    await status().setValue('no-contract');
    http.get.mockImplementation(async url => ({
      data: url === '/api/pharmacies/' ? [
        { id: 4, ad: 'Yıldız', aktif: true, aktif_sozlesme: contract },
        { id: 6, ad: 'Deniz', aktif: true, aktif_sozlesme: null },
      ] : [],
    }));
    await wrapper.get('.eisa-page-header button').trigger('click');
    await flushPromises();
    expect(rows()).toEqual(['Deniz']);
  });
});
