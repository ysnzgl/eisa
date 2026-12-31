import { flushPromises, mount } from '@vue/test-utils';
import { reactive } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { get, post, sendCode, download } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), sendCode: vi.fn(), download: vi.fn() }));
vi.mock('../src/services/api', () => ({ http: { get, post }, humanError: (e) => e.message || 'Hata' }));
vi.mock('../src/services/abonelik', () => ({ requestContractCode: sendCode, downloadGeneratedContract: download, getIslakImzaUrl: () => '/signed' }));
import AbonelikSozlesmeFormu from '../src/ui/alan/abonelik/AbonelikSozlesmeFormu.vue';
import AbonelikSozlesmeMetni from '../src/ui/alan/abonelik/AbonelikSozlesmeMetni.vue';
import { contractDetails, firstInvoiceDate } from '../src/services/contractForm';

let wrapper;
const dugme = (metin) => wrapper.findAll('button').find((b) => b.text().includes(metin));
const alan = (etiket) => { const l = wrapper.findAll('label').find((x) => x.text() === etiket); return wrapper.find(`#${CSS.escape(l.attributes('for'))}`); };
afterEach(() => { wrapper?.unmount(); wrapper = null; vi.useRealTimers(); document.body.innerHTML = ''; });

describe('İlk fatura takvimi', () => {
  it.each([[0, '02'], [3, '03'], [4, '04'], [5, '05'], [6, '06']])('%i ay ötelemede ocak ayının her günü aynı ilk kesimi verir', (ay, hedef) => {
    for (let gun = 1; gun <= 31; gun++) expect(firstInvoiceDate(`2027-01-${String(gun).padStart(2, '0')}`, ay)).toBe(`2027-${hedef}-15`);
  });
  it('yıl değişiminde ayı esas alır, eski ödeme takvimini iletmez', () => {
    expect(firstInvoiceDate('2027-12-31', 3)).toBe('2028-02-15');
    expect(firstInvoiceDate('')).toBe('');
    expect(contractDetails({ tur: 'STANDART', depozito: '2500.00', ilk_fatura_odeme_tarihi: '2027-04-08' })).toEqual({ depozito: '2500.00' });
  });
});

describe('AbonelikSozlesmeFormu', () => {
  beforeEach(() => {
    get.mockReset().mockImplementation((url) => Promise.resolve({ data: url === '/api/abonelik/fiyatlar/aktif/' ? {} : [] }));
    post.mockReset();
  });

  it('geçerli ötelemeleri sunar, ilk kesimi gösterir ve sunucu önizlemesine vade göndermez', async () => {
    vi.useFakeTimers();
    post.mockResolvedValue({ data: { fatura: { kesim_tarihi: '2027-04-15', vade_tarihi: '2027-04-25', matrah: '3100.00', tutar: '3100.00', aciklama: 'Nisan · 1 ay' } } });
    const form = reactive({ tur: 'STANDART', sozlesme_tipi_ay: 24, baslangic_tarihi: '2027-01-20', oteleme_ay: 0, cihaz_planlari: [] });
    wrapper = mount(AbonelikSozlesmeFormu, { props: { form } });
    const oteleme = alan('Kullanım Bedeli Öteleme (ay)');
    expect(oteleme.findAll('option').map((o) => o.element.value)).toEqual(['0', '3', '4', '5', '6']);
    const ilk = alan('İlk Fatura Tarihi');
    expect(ilk.element.disabled).toBe(true);
    expect(ilk.element.value).toBe('2027-02-15');
    await oteleme.setValue('4');
    expect(form.oteleme_ay).toBe(4);
    expect(ilk.element.value).toBe('2027-04-15');
    await vi.advanceTimersByTimeAsync(350);
    const govde = post.mock.lastCall[1];
    expect(govde.oteleme_ay).toBe(4);
    expect(govde).not.toHaveProperty('ilk_fatura_odeme_tarihi');
    expect(wrapper.text()).toContain('15.04.2027');
    expect(wrapper.text()).toContain('25.04.2027');
    expect(wrapper.text()).not.toMatch(/kıst|gün farkı/i);
  });

  it('eklenen plana cihaz KDV oranını kopyalar ve onaylı sözleşmeyi kilitler', async () => {
    const form = reactive({ tur: 'STANDART', cihaz_kdv_orani: 10, cihaz_planlari: [], baslangic_tarihi: '2026-11-03' });
    wrapper = mount(AbonelikSozlesmeFormu, { props: { form } });
    await dugme('Cihaz Ekle').trigger('click');
    expect(form.cihaz_planlari[0].cihaz_kdv_orani).toBe(10);
    form.eczaci_onay_tarihi = '2027-01-01T00:00:00Z';
    await flushPromises();
    expect(dugme('Cihaz Ekle').element.disabled).toBe(true);
    expect(alan('Notlar').element.disabled).toBe(true);
  });

  it('başka sözleşmeye bağlı cihazı seçtirmez', async () => {
    get.mockImplementation((url) => Promise.resolve({ data: url === '/api/pharmacies/cihazlar/' ? [
      { id: 1, seri_no: 'SN-1', aktif: true, marka: 'A', model: 'B', ekran_boyutu: '21.5' },
      { id: 2, seri_no: 'SN-2', aktif: true, sozlesmeler: [{ id: 9, eczane_ad: 'Diğer' }] },
    ] : {} }));
    const form = reactive({ tur: 'STANDART', cihaz_planlari: [{ tip: 'TAHSIS', cihazlar: [] }] });
    wrapper = mount(AbonelikSozlesmeFormu, { props: { form } });
    await flushPromises();
    const secim = wrapper.findComponent({ name: 'AramaliSecim' });
    secim.vm.$emit('update:modelValue', [2]); await flushPromises();
    expect(form.cihaz_planlari[0].cihazlar).toEqual([]);
    expect(wrapper.text()).toContain('Bu cihaz seçilemez');
    secim.vm.$emit('update:modelValue', [1]); await flushPromises();
    expect(form.cihaz_planlari[0]).toMatchObject({ cihazlar: [1], adet: 1, cihaz_bilgisi: 'A B 21.5' });
  });

  it('yeni sözleşmede tarihli fiyat varsayılanlarını doldurur', async () => {
    get.mockImplementation((url) => Promise.resolve({ data: url === '/api/abonelik/fiyatlar/aktif/' ? { abonelik_bedeli: '5500.00', abonelik_kdv_orani: 20, cihaz_kdv_orani: 10 } : [] }));
    const form = reactive({ tur: 'STANDART', sozlesme_tipi_ay: 24, baslangic_tarihi: '2027-01-20', cihaz_planlari: [] });
    wrapper = mount(AbonelikSozlesmeFormu, { props: { form } });
    await flushPromises();
    expect(get).toHaveBeenCalledWith('/api/abonelik/fiyatlar/aktif/', { params: { tarih: '2027-01-20' }, __silent: true });
    expect(form).toMatchObject({ aylik_kullanim_bedeli: '5500.00', kdv_orani: 20, cihaz_kdv_orani: 10 });
  });
});

describe('AbonelikSozlesmeMetni', () => {
  const contract = { id: 5, sozlesme_surumu: '2026-12-13-v2', metin_tarihi: '2026-12-13', imza_tipi: 'DIJITAL' };
  beforeEach(() => {
    vi.clearAllMocks();
    get.mockReset().mockResolvedValue({ data: { html: '<p>Sözleşme ve Ek-1 Bölüm J</p>', belge_seti: 'EK1_EK2', belge_hash: 'hash-1' } });
    sendCode.mockResolvedValue({ data: { telefon: '+9053*****67', tekrar_gonder_saniye: 60 } });
  });
  const kutu = () => wrapper.find('input[type="checkbox"]');
  const kod = () => wrapper.find('input[autocomplete="one-time-code"]');

  it('Bölüm J kabulünden sonra kod ister ve onayı belge özetiyle gönderir', async () => {
    wrapper = mount(AbonelikSozlesmeMetni, { props: { sozlesme: contract, role: 'eczaci', showApproveButton: true } });
    await flushPromises();
    expect(get).toHaveBeenCalledWith('/api/abonelik/sozlesmelerim/5/metin/', { params: { belge_turu: 'EK1' } });
    expect(dugme('SMS Kodu Gönder').element.disabled).toBe(true);
    await kutu().setValue(true);
    await dugme('SMS Kodu Gönder').trigger('click'); await flushPromises();
    expect(sendCode).toHaveBeenCalledWith(5, { belge_hash: 'hash-1', onemli_hukumler_okundu: true });
    expect(dugme('SMS Koduyla Onayla').element.disabled).toBe(true);
    await kod().setValue('123456');
    await dugme('SMS Koduyla Onayla').trigger('click');
    expect(wrapper.emitted('approve')[0][0]).toEqual({ kod: '123456', belge_hash: 'hash-1', onemli_hukumler_okundu: true });
  });

  it('ıslak imzalı sözleşmede ana onayı gizler, Ek-2 teslimini SMS ile onaylatır', async () => {
    wrapper = mount(AbonelikSozlesmeMetni, { props: { sozlesme: { ...contract, imza_tipi: 'ISLAK' }, role: 'eczaci', showApproveButton: true } });
    await flushPromises();
    expect(dugme('SMS Kodu Gönder')).toBeUndefined();
    get.mockResolvedValueOnce({ data: { html: '<p>Tutanak</p>', belge_hash: 'teslim-2', ek2_sms: true } });
    await dugme('Ek-2 Teslim').trigger('click'); await flushPromises();
    await kutu().setValue(true);
    await dugme('SMS Kodu Gönder').trigger('click'); await flushPromises();
    expect(sendCode).toHaveBeenCalledWith(5, { belge_turu: 'EK2', belge_hash: 'teslim-2', teslim_okundu: true });
    post.mockResolvedValueOnce({});
    get.mockResolvedValueOnce({ data: { html: '<p>Tutanak</p>', belge_hash: 'teslim-2', ek2_sms: true, ek2_onay: '2027-01-01' } });
    await kod().setValue('654321');
    await dugme('SMS Koduyla Onayla').trigger('click'); await flushPromises();
    expect(post).toHaveBeenCalledWith('/api/abonelik/sozlesmelerim/5/onayla/', { kod: '654321', belge_turu: 'EK2', belge_hash: 'teslim-2', teslim_okundu: true });
    expect(wrapper.text()).toContain('Teslim tutanağı SMS ile onaylandı.');
    expect(wrapper.emitted('approve')).toBeUndefined();
  });

  it('metin yüklenemezse kabulü kapatır, tekrar denetir', async () => {
    get.mockRejectedValueOnce(new Error('Belge yüklenemedi'));
    wrapper = mount(AbonelikSozlesmeMetni, { props: { sozlesme: contract, role: 'eczaci', showApproveButton: true } });
    await flushPromises();
    expect(wrapper.text()).toContain('Belge yüklenemedi');
    expect(kutu().element.disabled).toBe(true);
    await dugme('Tekrar dene').trigger('click'); await flushPromises();
    expect(kutu().element.disabled).toBe(false);
  });

  it('başka sözleşmeye geçince kabulü sıfırlar ve geciken SMS yanıtını göstermez', async () => {
    let yanit;
    sendCode.mockReturnValueOnce(new Promise((r) => { yanit = r; }));
    wrapper = mount(AbonelikSozlesmeMetni, { props: { sozlesme: contract, role: 'eczaci', showApproveButton: true } });
    await flushPromises();
    await kutu().setValue(true);
    await dugme('SMS Kodu Gönder').trigger('click');
    await wrapper.setProps({ sozlesme: { ...contract, id: 9 } }); await flushPromises();
    yanit({ data: { telefon: 'x', tekrar_gonder_saniye: 60 } }); await flushPromises();
    expect(kutu().element.checked).toBe(false);
    expect(kod().exists()).toBe(false);
  });

  it('eski sözleşmede Ek-2 yazdırmayı kapatır; tümünü yazdır sunucudan PDF alır', async () => {
    get.mockResolvedValue({ data: { html: '<p>Eski kayıt</p>' } });
    wrapper = mount(AbonelikSozlesmeMetni, { props: { sozlesme: { id: 9, sozlesme_surumu: 'LEGACY' } } });
    await flushPromises();
    expect(get).toHaveBeenLastCalledWith('/api/abonelik/sozlesmeler/9/metin/');
    await dugme('Ek-2 Teslim').trigger('click'); await flushPromises();
    expect(dugme('Yazdır / PDF').element.disabled).toBe(true);
    wrapper.unmount();
    get.mockResolvedValue({ data: { html: '<p>x</p>', belge_seti: true } });
    globalThis.URL.createObjectURL = vi.fn(() => 'blob:pdf'); globalThis.URL.revokeObjectURL = vi.fn();
    wrapper = mount(AbonelikSozlesmeMetni, { props: { sozlesme: contract } });
    await flushPromises();
    download.mockResolvedValueOnce({ data: new Blob(['%PDF-']) });
    await dugme('Tümünü yazdır').trigger('click'); await flushPromises();
    expect(download).toHaveBeenCalledWith(5, 'TUM', 'admin', 'pdf');
    expect(wrapper.find('iframe').exists()).toBe(true);
  });
});
