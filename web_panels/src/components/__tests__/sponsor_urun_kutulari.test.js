import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { getOturumUrunKutulari, kaydetUrunKutusuGosterim, kaydetUrunKutusuTiklama, get } = vi.hoisted(() => ({
  getOturumUrunKutulari: vi.fn(), kaydetUrunKutusuGosterim: vi.fn(), kaydetUrunKutusuTiklama: vi.fn(), get: vi.fn(),
}));
vi.mock('../../services/urunSponsorluk', () => ({ getOturumUrunKutulari, kaydetUrunKutusuGosterim, kaydetUrunKutusuTiklama }));
vi.mock('../../services/api', () => ({ http: { get } }));
vi.mock('../../services/analytics', () => ({ completeSession: vi.fn() }));

import SponsorUrunKutulari from '../pharmacist/SponsorUrunKutulari.vue';
import QrSessionCard from '../QrSessionCard.vue';

let gozlemciler = [];
class SahteGozlemci {
  constructor(cb) { this.cb = cb; gozlemciler.push(this); }
  observe() {}
  disconnect() {}
  tetikle(el, oran) { this.cb([{ target: el, isIntersecting: oran > 0, intersectionRatio: oran }]); }
}

const urunler = [
  { id: 'u1', ad: 'Magnezyum 30 Tablet', gorsel_url: 'https://cdn.test/1.png', sira: 1,
    etken_maddeler: [{ id: 3, ad: 'Magnezyum', eslesti: true }, { id: 9, ad: 'B6', eslesti: false }] },
  { id: 'u2', ad: 'B12 Damla', gorsel_url: 'https://cdn.test/2.png', sira: 2,
    etken_maddeler: [{ id: 4, ad: 'B12', eslesti: false }] },
  { id: 'u3', ad: 'Kolajen', gorsel_url: 'https://cdn.test/3.png', sira: 3, etken_maddeler: [] },
];

async function kur(props = { oturumId: 41 }) {
  const wrapper = mount(SponsorUrunKutulari, { props, attachTo: document.body });
  await flushPromises();
  return wrapper;
}

describe('eczacı sponsorlu ürün kutuları', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    gozlemciler = [];
    vi.stubGlobal('IntersectionObserver', SahteGozlemci);
    getOturumUrunKutulari.mockReset().mockResolvedValue({ data: { urunler } });
    kaydetUrunKutusuGosterim.mockReset().mockResolvedValue({ data: { kaydedildi: true } });
    kaydetUrunKutusuTiklama.mockReset().mockResolvedValue({ data: { kaydedildi: true } });
  });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  it('kutuları "Sponsorlu" rozeti ve ürün adıyla gösterir', async () => {
    const wrapper = await kur();
    expect(getOturumUrunKutulari).toHaveBeenCalledWith(41);
    const kutular = wrapper.findAll('.sk-kutu');
    expect(kutular).toHaveLength(3);
    expect(kutular[0].text()).toContain('Sponsorlu');
    expect(kutular[0].text()).toContain('Magnezyum 30 Tablet');
    wrapper.unmount();
  });

  it('önerilen etken maddeyle eşleşen ürünü vurgular, eşleşmeyeni vurgulamaz', async () => {
    const wrapper = await kur();
    const [eslesen, diger] = wrapper.findAll('.sk-kutu');
    expect(eslesen.classes()).toContain('sk-kutu--eslesme');
    expect(eslesen.find('.sk-eslesme').text()).toBe('Magnezyum');
    expect(eslesen.attributes('aria-label')).toContain('önerilen etken maddeyle eşleşiyor: Magnezyum');
    expect(diger.classes()).not.toContain('sk-kutu--eslesme');
    expect(diger.find('.sk-eslesme').exists()).toBe(false);
    wrapper.unmount();
  });

  it('büyük görünümde tüm etken maddeleri, eşleşenleri işaretli gösterir', async () => {
    const wrapper = await kur();
    await wrapper.findAll('.sk-kutu')[0].trigger('click');
    const cipler = [...document.body.querySelectorAll('.sk-buyuk .sk-cip')];
    expect(cipler.map((c) => c.textContent.replace('(önerilenle eşleşiyor)', '').trim())).toEqual(['Magnezyum', 'B6']);
    expect(cipler[0].classList.contains('sk-cip--eslesme')).toBe(true);
    expect(cipler[1].classList.contains('sk-cip--eslesme')).toBe(false);
    expect(document.body.querySelector('.sk-icerik-not')).not.toBeNull();
    wrapper.unmount();
  });

  it('etken maddesi olmayan üründe büyük görünüm yalnız görseldir', async () => {
    const wrapper = await kur();
    await wrapper.findAll('.sk-kutu')[2].trigger('click');
    const pencere = document.body.querySelector('.sk-buyuk');
    expect(pencere.classList.contains('sk-buyuk--tek')).toBe(true);
    expect(pencere.querySelector('.sk-icerik')).toBeNull();
    expect(pencere.querySelector('img').getAttribute('alt')).toBe('Kolajen');
    wrapper.unmount();
  });

  it('kutu en az %50 görünür 1 sn kalınca gösterimi bir kez bildirir', async () => {
    const wrapper = await kur();
    vi.useFakeTimers();
    const el = wrapper.findAll('.sk-kutu')[0].element;
    const io = gozlemciler[0];
    io.tetikle(el, 0.6);
    vi.advanceTimersByTime(500);
    io.tetikle(el, 0.2);
    vi.advanceTimersByTime(1500);
    expect(kaydetUrunKutusuGosterim).not.toHaveBeenCalled();
    io.tetikle(el, 0.6);
    vi.advanceTimersByTime(1000);
    expect(kaydetUrunKutusuGosterim).toHaveBeenCalledWith(41, 'u1');
    io.tetikle(el, 1);
    vi.advanceTimersByTime(3000);
    expect(kaydetUrunKutusuGosterim).toHaveBeenCalledTimes(1);
    wrapper.unmount();
  });

  it('tıklayınca büyük görseli açar, tıklamayı bildirir; yalnız çarpı ile kapanır', async () => {
    const wrapper = await kur();
    await wrapper.findAll('.sk-kutu')[1].trigger('click');
    expect(kaydetUrunKutusuTiklama).toHaveBeenCalledWith(41, 'u2');
    expect(document.body.querySelector('.sk-buyuk').textContent).toContain('B12 Damla');
    document.body.querySelector('.sk-buyuk-arkaplan').click();
    await flushPromises();
    expect(document.body.querySelector('.sk-buyuk')).not.toBeNull();
    document.body.querySelector('.sk-buyuk .eisa-modal-close').click();
    await flushPromises();
    expect(document.body.querySelector('.sk-buyuk')).toBeNull();
    wrapper.unmount();
  });

  it('servis hatasında bölüm sessizce gizlenir', async () => {
    getOturumUrunKutulari.mockRejectedValue(new Error('ağ'));
    const wrapper = await kur();
    expect(wrapper.find('.sk-bolum').exists()).toBe(false);
    wrapper.unmount();
  });

  it('QR kartında yalnız eczacı görünümünde yer alır; admin salt-okunur görünümde yoktur', async () => {
    get.mockResolvedValue({ data: [] });
    const session = { id: 41, qr_kodu: 'ABCDEFGH', status: 1, tamamlandi: true, onerilen_etken_madde_detaylari: [] };
    const eczaci = mount(QrSessionCard, { props: { session } });
    const admin = mount(QrSessionCard, { props: { session, readonly: true } });
    await flushPromises();
    expect(eczaci.findComponent(SponsorUrunKutulari).exists()).toBe(true);
    expect(admin.findComponent(SponsorUrunKutulari).exists()).toBe(false);
    expect(getOturumUrunKutulari).toHaveBeenCalledTimes(1);
    eczaci.unmount();
    admin.unmount();
  });
});