import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { http } from '../../../services/api';
import DeviceManagement from '../DeviceManagement.vue';

vi.mock('../../../services/api', () => ({ http: { get: vi.fn() } }));
vi.mock('vue-router', () => ({ useRoute: () => ({ query: {} }), useRouter: () => ({}) }));

const contract = { tur_display: 'Standart', kalan_gun: 30 };
const pharmacies = [
  { id: 1, ad: 'Merkez', aktif: true, aktif_sozlesme: contract, il_adi: 'Ankara' },
  { id: 2, ad: 'Sahil', aktif: true, aktif_sozlesme: { tur_display: 'Demo', kalan_gun: 0 } },
  { id: 3, ad: 'Güneş', aktif: false, aktif_sozlesme: contract },
  { id: 4, ad: 'Yıldız', aktif: true, aktif_sozlesme: null, il_adi: 'Ankara' },
  { id: 5, ad: 'Park', aktif: true, aktif_sozlesme: { ...contract, kalan_gun: -1 } },
];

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
