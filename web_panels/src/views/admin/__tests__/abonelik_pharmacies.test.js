import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { get, post, patch, remove, error } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), patch: vi.fn(), remove: vi.fn(), error: vi.fn() }));
vi.mock('../../../services/api', () => ({ http: { get, post, patch, delete: remove } }));
vi.mock('vue-router', () => ({ useRoute: () => ({ query: {} }) }));
vi.mock('vue-sonner', () => ({ toast: { error, success: vi.fn() } }));

import AbonelikYonetimi from '../AbonelikYonetimi.vue';
import EisaLookup from '../../../components/shared/EisaLookup.vue';
import SozlesmeForm from '../../../components/shared/SozlesmeForm.vue';
import { reactive } from 'vue';
import { useConfirm } from '../../../composables/useConfirm';

const pharmacies = [
  { id: 7, ad: 'Merkez Eczanesi', il_adi: 'İstanbul', ilce_adi: 'Kadıköy' },
  { id: 12, ad: 'Sahil Eczanesi', il_adi: 'İzmir', ilce_adi: 'Konak' },
];
let wrapper;

function mountPage({ realMatbu = false } = {}) {
  wrapper = mount(AbonelikYonetimi, {
    attachTo: document.body,
    global: { stubs: { SozlesmeForm: true, SozlesmeMatbu: !realMatbu, EczanePicker: true } },
  });
  return wrapper;
}

async function openCreate() {
  const button = wrapper.findAll('button').find((b) => b.text().includes('Yeni Sözleşme'));
  await button.trigger('click');
  await flushPromises();
  return wrapper.getComponent(EisaLookup);
}

beforeEach(() => {
  get.mockReset();
  error.mockReset();
  get.mockImplementation((url) => Promise.resolve({ data: url === '/api/pharmacies/' ? pharmacies : [] }));
});

afterEach(() => {
  vi.useRealTimers();
  wrapper?.unmount();
  document.body.innerHTML = '';
});

describe('Yeni Sözleşme eczane seçimi', () => {
  it('2 Ocak başlangıcında ötelemesiz Şubat, dört ay ötelemede Nisan vadesini önerir', async () => {
    const form = reactive({ tur: 'STANDART', sozlesme_tipi_ay: 24, baslangic_tarihi: '2027-01-02',
      oteleme_ay: 0, cihaz_planlari: [] });
    wrapper = mount(SozlesmeForm, { props: { form } });
    const issue = wrapper.get('[name="ilk_fatura_kesim_tarihi"]');
    const due = wrapper.get('[name="ilk_fatura_odeme_tarihi"]');
    expect(issue.element.readOnly).toBe(true);
    expect(due.element.readOnly).toBe(false);
    expect(issue.element.value).toBe('2027-02-15');
    expect(due.element.value).toBe('2027-02-25');
    form.oteleme_ay = 4;
    await flushPromises();
    expect(issue.element.value).toBe('2027-04-15');
    expect(due.element.value).toBe('2027-04-25');
    expect(form.ilk_fatura_odeme_tarihi).toBe('2027-04-25');
    form.oteleme_ay = 0;
    await flushPromises();
    expect(issue.element.value).toBe('2027-02-15');
    expect(due.element.value).toBe('2027-02-25');
  });

  it('geçmiş tarihte elle seçilen vadeyi korur, varsayılana dönünce takvimi izler', async () => {
    const form = reactive({ tur: 'STANDART', sozlesme_tipi_ay: 24, baslangic_tarihi: '2024-01-31',
      oteleme_ay: 1, cihaz_planlari: [], ilk_fatura_odeme_tarihi: null });
    wrapper = mount(SozlesmeForm, { props: { form } });
    const due = wrapper.get('[name="ilk_fatura_odeme_tarihi"]');
    expect(due.element.readOnly).toBe(false);
    expect(due.element.value).toBe('2024-02-25');
    await due.setValue('2024-03-10');
    expect(wrapper.get('[name="ilk_fatura_kesim_tarihi"]').element.value).toBe('2024-02-29');
    form.oteleme_ay = 0;
    await flushPromises();
    expect(due.element.value).toBe('2024-03-10');
    await wrapper.get('.sf-default-date').trigger('click');
    expect(due.element.value).toBe('2024-02-25');
    form.baslangic_tarihi = '2024-02-01';
    await flushPromises();
    expect(due.element.value).toBe('2024-03-25');
    expect(form.ilk_fatura_odeme_tarihi).toBe('2024-03-25');
  });

  it('silme ve geri alma sonrasında kaydı doğru listede gösterir', async () => {
    let archived = false;
    get.mockImplementation(url => Promise.resolve({ data: url === '/api/abonelik/sozlesmeler/' ? [{
      id: 87, eczane_ad: 'Deneme 87', durum: 'AKTIF', tur: 'STANDART', cihaz_planlari: [],
      silinme_tarihi: archived ? '2026-12-13T09:00:00Z' : null,
    }] : [] }));
    remove.mockImplementation(async () => { archived = true; });
    post.mockImplementation(async () => { archived = false; });
    mountPage();
    await flushPromises();
    await wrapper.get('[aria-label="Sözleşmeyi sil"]').trigger('click');
    expect(archived).toBe(false);
    useConfirm()._doConfirm();
    await flushPromises();
    expect(remove).toHaveBeenCalledWith('/api/abonelik/sozlesmeler/87/');
    expect(wrapper.get('tbody').text()).not.toContain('Deneme 87');
    await wrapper.get('input[aria-label="Silinenler"]').setValue(true);
    expect(wrapper.get('tbody').text()).toContain('Silindi');
    expect(wrapper.find('[aria-label="Düzenle"]').exists()).toBe(false);
    await wrapper.get('[aria-label="Sözleşmeyi geri al"]').trigger('click');
    useConfirm()._doConfirm();
    await flushPromises();
    expect(post).toHaveBeenCalledWith('/api/abonelik/sozlesmeler/87/geri-al/');
    expect(wrapper.get('tbody').text()).toContain('Silinmiş sözleşme yok');
    await wrapper.get('input[aria-label="Silinenler"]').setValue(false);
    expect(wrapper.get('tbody').text()).toContain('Deneme 87');
  });

  it('onaylı sözleşmede kayıtlı vadeyi açıp yalnız ödeme tarihini değiştirebilir', async () => {
    vi.useFakeTimers();
    const contract = { id: 12, eczane: 7, tur: 'STANDART', sozlesme_surumu: '2026-12-13-v2.1',
      durum: 'AKTIF', etkin_durum: 'AKTIF', eczaci_onay_tarihi: '2027-03-01T09:00:00Z',
      imza_tipi: 'DIJITAL', sozlesme_tipi_ay: 24, baslangic_tarihi: '2027-03-01',
      ilk_fatura_odeme_tarihi: '2027-04-29', aylik_kullanim_bedeli: '3100.00', cihaz_planlari: [], kalan_gun: 700 };
    get.mockImplementation(url => Promise.resolve({ data: url === '/api/abonelik/sozlesmeler/' ? [contract] : [] }));
    post.mockResolvedValue({ data: { fatura: { kesim_tarihi: '2027-04-15', vade_tarihi: '2027-04-25',
      matrah: '3100.00', tutar: '3100.00', aciklama: '1 ay' } } });
    patch.mockResolvedValue({ data: contract });
    wrapper = mount(AbonelikYonetimi, { attachTo: document.body, global: { stubs: { Teleport: true, SozlesmeMatbu: true } } });
    await flushPromises();
    await wrapper.get('[aria-label="Düzenle"]').trigger('click');
    const due = wrapper.get('[name="ilk_fatura_odeme_tarihi"]');
    expect(due.element.matches(':disabled')).toBe(false);
    expect(wrapper.get('fieldset.sf-wrapper').element.disabled).toBe(true);
    expect(due.element.readOnly).toBe(false);
    expect(due.element.value).toBe('2027-04-29');
    await due.setValue('2027-04-25');
    await vi.advanceTimersByTimeAsync(350);
    expect(post).toHaveBeenCalledWith('/api/abonelik/sozlesmeler/fatura-onizleme/',
      expect.objectContaining({ id: 12, ilk_fatura_odeme_tarihi: '2027-04-25' }), expect.anything());
    expect(wrapper.get('.sf-billing').text()).toContain('1 ay');
    expect(wrapper.get('.sf-billing').text()).toContain('15.04.2027');
    const save = wrapper.findAll('.eisa-modal button').find(b => /Kaydet|Güncelle/.test(b.text()));
    await save.trigger('click');
    await flushPromises();
    expect(patch).toHaveBeenCalledWith('/api/abonelik/sozlesmeler/12/', { notlar: '', ilk_fatura_odeme_tarihi: '2027-04-25' });
  });

  it('görüntüle ikonundan doğru sözleşme metnini açar, kapatır ve başka sözleşmeye geçer', async () => {
    const contracts = [7, 12].map(id => ({ id, eczane_ad: `Eczane ${id}`, tur: 'STANDART',
      durum: 'AKTIF', etkin_durum: 'AKTIF', kalan_gun: 100, cihaz_planlari: [] }));
    get.mockImplementation(url => Promise.resolve({ data:
      url === '/api/abonelik/sozlesmeler/' ? contracts
        : url.endsWith('/metin/') ? { html: `<h1>Sözleşme metni ${url.includes('/7/') ? 7 : 12}</h1>` } : [],
    }));
    mountPage({ realMatbu: true });
    await flushPromises();
    const buttons = wrapper.findAll('button[aria-label="Sözleşmeyi Görüntüle"]');
    await buttons[0].trigger('click');
    await flushPromises();
    expect(get).toHaveBeenCalledWith('/api/abonelik/sozlesmeler/7/metin/');
    expect(document.body.querySelector('.matbu-body').textContent).toContain('Sözleşme metni 7');
    document.body.querySelector('.eisa-modal-close').click();
    await flushPromises();
    expect(document.body.querySelector('.sozlesme-matbu')).toBeNull();
    await buttons[1].trigger('click');
    await flushPromises();
    expect(get).toHaveBeenCalledWith('/api/abonelik/sozlesmeler/12/metin/');
    expect(document.body.querySelector('.matbu-body').textContent).toContain('Sözleşme metni 12');
    expect(document.body.querySelector('.matbu-body').textContent).not.toContain('Sözleşme metni 7');
  });

  it('eklenen cihaz planına tanımlı cihaz KDV oranını kopyalar', async () => {
    const form = { tur: 'STANDART', cihaz_kdv_orani: 10, cihaz_planlari: [], baslangic_tarihi: '2026-11-03' };
    const component = mount(SozlesmeForm, { props: { form } });
    await component.get('.sf-add-plan').trigger('click');
    expect(form.cihaz_planlari[0].cihaz_kdv_orani).toBe(10);
    form.cihaz_planlari[0].cihaz_kdv_orani = 0;
    await component.get('.sf-add-plan').trigger('click');
    expect(form.cihaz_planlari[0].cihaz_kdv_orani).toBe(0);
    expect(form.cihaz_planlari[1].cihaz_kdv_orani).toBe(10);
    component.unmount();
  });

  it('yeni sözleşmede güncel fiyat ve KDV varsayılanlarını doldurur', async () => {
    let amount = '5200.00';
    get.mockImplementation((url) => Promise.resolve({ data: url === '/api/abonelik/fiyatlar/aktif/'
      ? { abonelik_bedeli: amount, abonelik_kdv_orani: 20, cihaz_kdv_orani: 10, iptal_ceza_orani: '3.00' }
      : [],
    }));
    mountPage();
    await flushPromises();
    amount = '5500.00';
    await openCreate();
    const form = wrapper.getComponent(SozlesmeForm).props('form');
    expect(form.aylik_kullanim_bedeli).toBe('5500.00');
    expect(form.kdv_orani).toBe(20);
    expect(form.cihaz_kdv_orani).toBe(10);
    expect(form.iptal_ceza_orani).toBe('3.00');
  });

  it('ıslak imzada tarih boş olsa da bekliyor göstermez, dijital durumları korur', async () => {
    const base = { eczane: 7, eczane_ad: 'Test Eczanesi', tur: 'STANDART', durum: 'AKTIF',
      etkin_durum: 'AKTIF', kalan_gun: 100, cihaz_planlari: [] };
    get.mockImplementation((url) => Promise.resolve({ data:
      url === '/api/abonelik/sozlesmeler/' ? [
        { ...base, id: 1, imza_tipi: 'ISLAK', eczaci_onay_tarihi: null },
        { ...base, id: 2, imza_tipi: 'DIJITAL', eczaci_onay_tarihi: null },
        { ...base, id: 3, imza_tipi: 'DIJITAL', eczaci_onay_tarihi: '2026-11-03T00:00:00Z' },
      ] : [],
    }));
    mountPage();
    await flushPromises();
    const rows = wrapper.findAll('tbody tr');
    expect(rows[0].text()).toContain('İmza bekliyor');
    expect(rows[0].text()).not.toContain('Onay bekliyor');
    expect(rows[1].text()).toContain('Onay bekliyor');
    expect(rows[2].text()).toContain('Onaylandı');
  });

  it.each(['array', 'paginated'])('%s API yanıtından eczaneleri yükler, arar ve seçer', async (format) => {
    get.mockImplementation((url) => Promise.resolve({
      data: url === '/api/pharmacies/'
        ? (format === 'array' ? pharmacies : { results: pharmacies })
        : [],
    }));
    mountPage();
    await flushPromises();
    const lookup = await openCreate();
    expect(get).toHaveBeenCalledWith('/api/pharmacies/');
    expect(lookup.props('options')).toHaveLength(2);

    await lookup.get('.lookup-trigger').trigger('click');
    await lookup.get('input').setValue('Kadıköy');
    const items = lookup.findAll('.lookup-item');
    expect(items).toHaveLength(1);
    expect(items[0].text()).toContain('Merkez Eczanesi');
    await items[0].trigger('click');
    expect(lookup.props('modelValue')).toBe(7);
    expect(lookup.get('.lookup-selected').text()).toContain('Merkez Eczanesi');
    expect(error).not.toHaveBeenCalled();
  });

  it('yükleme hatasını bildirir ve modal açılırken yeniden dener', async () => {
    get.mockImplementation((url) => url === '/api/pharmacies/'
      ? Promise.reject(new Error('unavailable'))
      : Promise.resolve({ data: [] }));
    mountPage();
    await flushPromises();
    expect(error).toHaveBeenCalledWith('Eczaneler yüklenemedi. Lütfen tekrar deneyin.');
    get.mockImplementation((url) => Promise.resolve({ data: url === '/api/pharmacies/' ? pharmacies : [] }));
    const lookup = await openCreate();
    await flushPromises();
    expect(lookup.props('options')).toHaveLength(2);
  });
});
