import { mount, flushPromises } from '@vue/test-utils';
import { beforeEach, afterEach, describe, it, expect, vi } from 'vitest';

const { get, sendCode, download } = vi.hoisted(() => ({ get: vi.fn(), sendCode: vi.fn(), download: vi.fn() }));
vi.mock('../../../services/api', () => ({ http: { get }, humanError: e => e.message || 'Hata' }));
vi.mock('../../../services/abonelik', () => ({
  requestContractCode: sendCode, downloadGeneratedContract: download, getIslakImzaUrl: () => '/signed',
}));
import SozlesmeMatbu from '../SozlesmeMatbu.vue';

let wrapper;
const contract = { id: 5, sozlesme_surumu: '2026-12-13-v2', metin_tarihi: '2026-12-13', imza_tipi: 'DIJITAL' };
const button = label => wrapper.findAll('button').find(b => b.text().includes(label));

beforeEach(() => {
  vi.clearAllMocks();
  get.mockResolvedValue({ data: { html: '<p>Sözleşme ve Ek-1 Bölüm J</p>', belge_seti: 'EK1_EK2', belge_hash: 'hash-1' } });
  sendCode.mockResolvedValue({ data: { telefon: '+9053*****67', tekrar_gonder_saniye: 60 } });
});
afterEach(() => { wrapper?.unmount(); vi.useRealTimers(); });

describe('Sözleşme SMS onayı', () => {
  it('ıslak imzalı sözleşme ve SMS ile onaylanacak teslim tutanağını ayırır', async () => {
    wrapper = mount(SozlesmeMatbu, { props: {
      sozlesme: { ...contract, imza_tipi: 'ISLAK' }, role: 'eczaci', showApproveButton: true,
    } });
    await flushPromises();
    expect(button('SMS Kodu Gönder')).toBeUndefined();
    get.mockResolvedValueOnce({ data: { html: '<p>Tutanak</p>', belge_hash: 'teslim-2', ek2_sms: true } });
    await button('Ek-2 Teslim').trigger('click');
    await flushPromises();
    await wrapper.get('input[type="checkbox"]').setValue(true);
    await button('SMS Kodu Gönder').trigger('click');
    expect(sendCode).toHaveBeenCalledWith(5, { belge_turu: 'EK2', belge_hash: 'teslim-2', teslim_okundu: true });
  });

  it('Bölüm J kabulünden sonra kod ister ve onayı belge özetiyle gönderir', async () => {
    wrapper = mount(SozlesmeMatbu, { props: { sozlesme: contract, role: 'eczaci', showApproveButton: true } });
    await flushPromises();
    expect(button('SMS Kodu Gönder').attributes('disabled')).toBeDefined();
    await wrapper.get('input[type="checkbox"]').setValue(true);
    await button('SMS Kodu Gönder').trigger('click'); await flushPromises();
    expect(sendCode).toHaveBeenCalledWith(5, { belge_hash: 'hash-1', onemli_hukumler_okundu: true });
    expect(button('SMS Koduyla Onayla').attributes('disabled')).toBeDefined();
    await wrapper.get('input[autocomplete="one-time-code"]').setValue('123456');
    await button('SMS Koduyla Onayla').trigger('click');
    expect(wrapper.emitted('approve')[0][0]).toEqual({ kod: '123456', belge_hash: 'hash-1', onemli_hukumler_okundu: true });
  });

  it('metin yüklenemediğinde SMS ve kabulü açmaz', async () => {
    get.mockRejectedValue(new Error('Belge yüklenemedi'));
    wrapper = mount(SozlesmeMatbu, { props: { sozlesme: contract, role: 'eczaci', showApproveButton: true } });
    await flushPromises();
    expect(wrapper.get('input[type="checkbox"]').attributes('disabled')).toBeDefined();
    expect(button('SMS Kodu Gönder').attributes('disabled')).toBeDefined();
    expect(sendCode).not.toHaveBeenCalled();
  });

  it('Ek-2 sekmesinde onay göstermez ve eczacıya Word indirtir', async () => {
    wrapper = mount(SozlesmeMatbu, { props: { sozlesme: contract, role: 'eczaci', showApproveButton: true } });
    await flushPromises();
    await button('Ek-2 Teslim').trigger('click'); await flushPromises();
    expect(wrapper.find('input[type="checkbox"]').exists()).toBe(false);
    expect(get).toHaveBeenLastCalledWith('/api/abonelik/sozlesmelerim/5/metin/', { params: { belge_turu: 'EK2' } });
    download.mockRejectedValue(new Error('test-download'));
    expect(button('PDF İndir')).toBeUndefined();
    await button('Word İndir').trigger('click'); await flushPromises();
    expect(download).toHaveBeenCalledWith(5, 'EK2', 'eczaci');
  });

  it('başka sözleşmeye geçildiğinde kabulü ve SMS alanını sıfırlar', async () => {
    wrapper = mount(SozlesmeMatbu, { props: { sozlesme: contract, role: 'eczaci', showApproveButton: true } });
    await flushPromises();
    await wrapper.get('input[type="checkbox"]').setValue(true);
    await button('SMS Kodu Gönder').trigger('click'); await flushPromises();
    await wrapper.setProps({ sozlesme: { ...contract, id: 9 } }); await flushPromises();
    expect(wrapper.get('input[type="checkbox"]').element.checked).toBe(false);
    expect(wrapper.find('input[autocomplete="one-time-code"]').exists()).toBe(false);
  });

  it('eski sözleşmenin geciken SMS yanıtını yeni sözleşmede göstermez', async () => {
    let resolveSend;
    sendCode.mockReturnValue(new Promise(resolve => { resolveSend = resolve; }));
    wrapper = mount(SozlesmeMatbu, { props: { sozlesme: contract, role: 'eczaci', showApproveButton: true } });
    await flushPromises();
    await wrapper.get('input[type="checkbox"]').setValue(true);
    await button('SMS Kodu Gönder').trigger('click');
    await wrapper.setProps({ sozlesme: { ...contract, id: 9 } }); await flushPromises();
    resolveSend({ data: { telefon: '+9053*****67', tekrar_gonder_saniye: 60 } });
    await flushPromises();
    expect(wrapper.find('input[autocomplete="one-time-code"]').exists()).toBe(false);
    await wrapper.get('input[type="checkbox"]').setValue(true);
    expect(button('SMS Kodu Gönder').attributes('disabled')).toBeUndefined();
  });
});

describe('Belge seti', () => {
  it('eski sözleşmede de teslim sekmesi açılır ve ana metne dönülebilir', async () => {
    get.mockResolvedValue({ data: { html: '<p>Eski kayıt</p>' } })
    wrapper = mount(SozlesmeMatbu, { props: { sozlesme: { id: 9, sozlesme_surumu: 'LEGACY' } } })
    await flushPromises()
    get.mockResolvedValueOnce({ data: { html: '<p>Ek-2 kaydı yok</p>' } })
    await button('Ek-2 Teslim').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('Ek-2 kaydı yok')
    expect(button('Yazdır / PDF').attributes('disabled')).toBeDefined()
    await button('Ana Sözleşme').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('Eski kayıt')
  })

  it('tümünü yazdır sunucudan PDF alır', async () => {
    wrapper = mount(SozlesmeMatbu, { props: { sozlesme: contract } })
    await flushPromises()
    download.mockResolvedValueOnce({data:new Blob(['%PDF-'],{type:'application/pdf'})})
    await button('Tümünü yazdır').trigger('click')
    await flushPromises()
    expect(download).toHaveBeenCalledWith(5,'TUM','admin','pdf')
    expect(wrapper.find('iframe').exists()).toBe(true)
  })
})
