/** Sponsorluk sayımı ve danışma kuralları: eski panelle aynı davranış. */
import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('../src/services/api', () => ({ http: { get, post } }));
import { gosterimleriGonder } from '../src/composables/useSponsorDongusu';
import { kayitEngeli, useDanisma } from '../src/composables/useDanisma';
import SponsorSeridi from '../src/ui/alan/SponsorSeridi.vue';
import SponsorUrunleri from '../src/ui/alan/SponsorUrunleri.vue';
import { zamanYerleri } from '../src/ui/veri/noktaYerlesimi';
import { qrGecerli } from '../src/yardimci/qr';

let sarmal;
const gorunurluk = (d) => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => d }); document.dispatchEvent(new Event('visibilitychange')); };
const sayilar = (cagri) => Object.fromEntries(cagri[1].kayitlar.map((k) => [`${k.campaign}|${k.yer}`, k.sayi]));
beforeEach(() => {
  vi.useFakeTimers(); document.body.innerHTML = ''; gorunurluk('visible');
  get.mockReset().mockResolvedValue({ data: [{ id: 'p1', name: 'Marka', media_url: 'https://cdn.test/p.png', duration_seconds: 15 }] });
  post.mockReset().mockResolvedValue({ data: {} });
});
afterEach(() => { sarmal?.unmount(); sarmal = null; vi.useRealTimers(); vi.unstubAllGlobals(); });
const ac = async () => { sarmal = mount(SponsorSeridi, { attachTo: document.body }); await vi.advanceTimersByTimeAsync(0); };

it('her dönüşü şerit, 90 sn sonra bekleme ekranı olarak sayar ve sekme gizlenince gönderir', async () => {
  await ac(); expect(sarmal.find('.serit img').attributes('src')).toBe('https://cdn.test/p.png');
  await vi.advanceTimersByTimeAsync(90_000); expect(document.querySelector('.bekleme')).not.toBeNull();
  gorunurluk('hidden'); await vi.advanceTimersByTimeAsync(0);
  expect(post.mock.calls[0][0]).toBe('/api/campaigns/v2/pharmacy-campaigns/gosterim/');
  const s = sayilar(post.mock.calls[0]); expect(s['p1|SERIT']).toBeGreaterThanOrEqual(6); expect(s['p1|BEKLEME']).toBeGreaterThanOrEqual(1);
});
it('sekme gizliyken saymaz, gönderilemeyen sayımı geri ekler', async () => {
  post.mockRejectedValueOnce(new Error('ağ')); await ac();
  gorunurluk('hidden'); await vi.advanceTimersByTimeAsync(60_000); gorunurluk('visible'); gorunurluk('hidden'); await vi.advanceTimersByTimeAsync(0);
  expect(sayilar(post.mock.calls[1])).toEqual({ 'p1|SERIT': 1 });
});
it('açık pencere varken bekleme ekranı ertelenir, dokununca kapanır', async () => {
  await ac(); const d = document.createElement('div'); d.setAttribute('role', 'dialog'); document.body.append(d);
  await vi.advanceTimersByTimeAsync(95_000); expect(document.querySelector('.bekleme')).toBeNull();
  d.remove(); await vi.advanceTimersByTimeAsync(90_000); expect(document.querySelector('.bekleme')).not.toBeNull();
  window.dispatchEvent(new Event('pointerdown')); await vi.advanceTimersByTimeAsync(400); expect(document.querySelector('.bekleme')).toBeNull();
});
it('kampanya yoksa şerit görünmez; çıkıştan önce bekleyen sayım gönderilir', async () => {
  await ac(); await gosterimleriGonder(); expect(sayilar(post.mock.calls[0])).toEqual({ 'p1|SERIT': 1 });
  sarmal.unmount(); get.mockResolvedValue({ data: [] }); await ac(); expect(sarmal.find('.serit').exists()).toBe(false);
});

it('ürün kutusu 1 sn yarısı görününce bir kez sayılır, tıklama ayrıca bildirilir', async () => {
  let gor; vi.stubGlobal('IntersectionObserver', class { constructor(f) { gor = f; } observe() {} disconnect() {} });
  post.mockImplementation((y) => Promise.resolve({ data: y.endsWith('/7/') ? { urunler: [{ id: 'u1', ad: 'Uyku Plus', gorsel_url: 'x', etken_maddeler: [{ id: 1, ad: 'Melatonin', eslesti: true }] }] } : {} }));
  sarmal = mount(SponsorUrunleri, { props: { oturumId: 7 }, attachTo: document.body }); await flushPromises();
  const kutu = sarmal.find('[data-urun]'); expect(kutu.text()).toContain('Melatonin içerir');
  const bildir = (oran) => gor([{ target: kutu.element, isIntersecting: oran > 0, intersectionRatio: oran }]), yollar = () => post.mock.calls.map((c) => c[0].split('/').at(-2));
  bildir(0.3); await vi.advanceTimersByTimeAsync(1500); bildir(0.6); await vi.advanceTimersByTimeAsync(600); bildir(0); await vi.advanceTimersByTimeAsync(1500);
  expect(yollar()).not.toContain('gosterim');
  bildir(0.6); await vi.advanceTimersByTimeAsync(1100); bildir(1); await vi.advanceTimersByTimeAsync(1100);
  expect(yollar().filter((y) => y === 'gosterim')).toHaveLength(1);
  await kutu.trigger('click'); expect(yollar()).toContain('tiklama');
});

it('sonuç kuralları: şikayette madde veya not gerekir, satış yokken madde seçilemez', () => {
  const s = { oturum_tipi: 'SIKAYET' };
  expect(kayitEngeli(s, 'sold', [], ' ')).not.toBe(''); expect(kayitEngeli(s, 'sold', [], 'not')).toBe(''); expect(kayitEngeli(s, 'sold', [3], '')).toBe('');
  expect(kayitEngeli({ oturum_tipi: 'OZEL_DANISMANLIK' }, 'sold', [], '')).toBe(''); expect(kayitEngeli(s, 'not_sold', [3], '')).not.toBe(''); expect(kayitEngeli(s, 'not_sold', [], '')).toBe('');
});
it('sonuç bekleyen danışma kilitlidir; satışsız biten satışa çevrilebilir, satılan değişmez', async () => {
  const d = useDanisma(), dene = async (o) => { get.mockImplementation((y) => Promise.resolve({ data: y.includes('sessions') ? { results: [{ id: 1, ...o }] } : [] })); await d.yukle('X'); return [d.duzenlenir.value, d.kilitli.value]; };
  expect(await dene({ tamamlandi: true, danisma_tamamlandi: false, status: 0 })).toEqual([true, true]);
  expect(await dene({ tamamlandi: true, danisma_tamamlandi: true, status: 3 })).toEqual([true, false]);
  expect(await dene({ tamamlandi: true, danisma_tamamlandi: true, status: 2 })).toEqual([false, false]);
  expect(await dene({ tamamlandi: false, danisma_tamamlandi: false, status: 0 })).toEqual([false, false]);
});
it('QR denetimi eski ve yeni kodu kabul eder, hatalı son haneyi reddeder', () => {
  expect(qrGecerli('ABCD1234')).toBe(true); expect(qrGecerli('0003VCWEF')).toBe(true); expect(qrGecerli('0003VCWEG')).toBe(false); expect(qrGecerli('ABC')).toBe(false);
});
it('kalabalık saatte hiçbir nokta ötekinin üstüne binmez', () => {
  const yer = zamanYerleri(Array.from({ length: 60 }, (_, id) => ({ id, saat: 12 + (id % 4) * 0.05, serit: 1 })), [{ id: 1 }], { G: 1000, Y: 150, bas: 8, son: 20 });
  expect(new Set([...yer.values()].map((p) => `${p.x}|${p.y}`)).size).toBe(60);
});
