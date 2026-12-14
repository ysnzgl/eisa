import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('../../services/api', () => ({ http: { get, post } }));

import PharmacistCampaignDisplay from '../pharmacist/PharmacistCampaignDisplay.vue';

function gorunurluk(deger) {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => deger });
  document.dispatchEvent(new Event('visibilitychange'));
}

describe('Eczacı Ekran Sponsorluk gösterim takibi', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    get.mockReset().mockResolvedValue({ data: [{ id: 'p1', name: 'Panel', media_url: 'https://cdn.test/p.png', duration_seconds: 15 }] });
    post.mockReset().mockResolvedValue({ data: { kaydedilen: 1 } });
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
  });
  afterEach(() => { vi.useRealTimers(); });

  it('her rotasyonu ve bekleme ekranını sayar, sekme gizlenince toplu bildirir', async () => {
    vi.useFakeTimers();
    const wrapper = mount(PharmacistCampaignDisplay, { attachTo: document.body });
    await vi.advanceTimersByTimeAsync(0);
    expect(wrapper.find('.pharm-strip').exists()).toBe(true);
    await vi.advanceTimersByTimeAsync(15000);   // ikinci şerit gösterimi
    await vi.advanceTimersByTimeAsync(75000);   // 90 sn etkileşimsizlik → bekleme ekranı
    gorunurluk('hidden');
    await vi.advanceTimersByTimeAsync(0);
    expect(post).toHaveBeenCalledTimes(1);
    const [url, govde, ayar] = post.mock.calls[0];
    expect(url).toBe('/api/campaigns/v2/pharmacy-campaigns/gosterim/');
    expect(ayar).toEqual({ __silent: true });
    const adet = Object.fromEntries(govde.kayitlar.map((k) => [`${k.campaign}|${k.yer}`, k.sayi]));
    // 90. saniyede bekleme ekranı açılır; aynı anda gelen rotasyon da bekleme ekranında sayılır.
    expect(adet['p1|BEKLEME']).toBeGreaterThanOrEqual(1);
    expect(adet['p1|SERIT']).toBeGreaterThanOrEqual(2);
    wrapper.unmount();
  });

  it('sekme gizliyken gösterim sayılmaz; bildirim hatasında adetler korunur', async () => {
    vi.useFakeTimers();
    post.mockRejectedValueOnce(new Error('ağ'));
    const wrapper = mount(PharmacistCampaignDisplay, { attachTo: document.body });
    await vi.advanceTimersByTimeAsync(0);
    gorunurluk('hidden');                         // ilk bildirim başarısız
    await vi.advanceTimersByTimeAsync(30000);     // gizliyken rotasyon/sayım yok
    gorunurluk('visible');
    gorunurluk('hidden');                         // tekrar bildirim
    await vi.advanceTimersByTimeAsync(0);
    expect(post).toHaveBeenCalledTimes(2);
    expect(post.mock.calls[1][1].kayitlar).toEqual([{ campaign: 'p1', yer: 'SERIT', sayi: 1 }]);
    wrapper.unmount();
  });
});