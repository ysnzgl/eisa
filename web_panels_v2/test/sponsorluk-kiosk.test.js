/** Kiosk Sponsorluk ekranı: eski KioskSponsorship.vue davranışları (atama, kapasite, hedefleme, takvim, simülasyon, kopyalama). */
import { flushPromises, mount } from '@vue/test-utils';
import { createMemoryHistory, createRouter } from 'vue-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const { get, post, put, toast } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() } }));
vi.mock('../src/services/api', () => ({ http: { get, post, put } }));
vi.mock('vue-sonner', () => ({ toast }));
import KioskSponsorluk from '../src/sayfalar/KioskSponsorluk.vue';

const KIOSKLAR = [
  { id: 1, ad: 'Kiosk A', eczane_adi: 'Merkez Ecz.', il_adi: 'İstanbul', ilce_adi: 'Kadıköy', is_online: true, sponsorship_count: 2 },
  { id: 2, ad: 'Kiosk B', eczane_adi: 'Sahil Ecz.', il_adi: 'İzmir', ilce_adi: 'Konak', is_online: false, sponsorship_count: 0 },
];
const KAMPANYALAR = [
  { id: 'c1', name: 'Bayer', advertiser_name: 'Bayer İlaç', creatives: [{ duration_seconds: 15 }] },
  { id: 'c2', name: 'Pfizer', advertiser_name: 'Pfizer', creatives: [{ duration_seconds: 30 }] },
];
const BAYER = { campaign_id: 'c1', campaign_name: 'Bayer', advertiser_name: 'Bayer İlaç', creative_durations: [15], window_start: '08:00', window_end: '19:00', count: 50, active_weekdays: [], start_date: null, end_date: null, is_active: true };
let sponsorluklar, wrapper;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
  document.body.innerHTML = '';
  sponsorluklar = { kiosk: KIOSKLAR[0], items: [BAYER] };
  get.mockReset().mockImplementation((url) => {
    if (url === '/api/campaigns/v2/sponsorship-kiosks/') return Promise.resolve({ data: KIOSKLAR });
    if (url === '/api/campaigns/v2/campaigns/') return Promise.resolve({ data: KAMPANYALAR });
    if (url.endsWith('/sponsorships/')) return Promise.resolve({ data: sponsorluklar });
    if (url === '/api/campaigns/v2/playlists/day-stream/') return Promise.resolve({ data: { hours: [{ target_hour: 9, items: [{ estimated_start_offset_seconds: 60, duration_seconds: 15, campaign_name: 'Yayındaki', media_url: '' }] }] } });
    return Promise.reject(new Error(url));
  });
  post.mockReset().mockImplementation((url, body) => {
    if (url.endsWith('/preview/')) return Promise.resolve({ data: { hours: [{ hour: 8, used_seconds: 900, item_count: 2, utilization: 0.25 }], items: [{ hour: 8, offset: 0, duration: 15, start: '08:00:00', end: '08:00:15', campaign_name: 'Bayer' }], assignments: body.items.map((i) => ({ campaign_id: i.campaign_id, requested: i.count, placed: i.count - 5, unplaced: 5 })) } });
    if (url.endsWith('/copy/')) return Promise.resolve({ data: { item_count: 1, targets: [{ kiosk_id: 2, kiosk_name: 'Kiosk B', added: ['Bayer'], removed: [], kept: [] }] } });
    if (url.endsWith('/simulate/')) return Promise.resolve({ data: { probe: { duration_seconds: 15, window_start: '08:00', window_end: '19:00', max_shows_min: 2640, days: [{ date: '2026-05-01', max_shows: 2640, free_seconds: 39600 }] }, scenario: { feasible: false, lines: [{ label: 'Senaryo 1', requested: 50, placed_min: 40, unplaced_max: 10 }] } } });
    return Promise.reject(new Error(url));
  });
  put.mockReset().mockImplementation((url, body) => Promise.resolve({ data: { kiosk: KIOSKLAR[0], items: body.items.map((i) => ({ ...i, campaign_name: i.campaign_id === 'c1' ? 'Bayer' : 'Pfizer' })) } }));
  Object.values(toast).forEach((f) => f.mockReset());
});
afterEach(() => { wrapper?.unmount(); wrapper = null; vi.useRealTimers(); });

async function ac() {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/admin/kiosk-sponsorships', component: KioskSponsorluk }] });
  await router.push('/admin/kiosk-sponsorships'); await router.isReady();
  wrapper = mount(KioskSponsorluk, { global: { plugins: [router] }, attachTo: document.body });
  await flushPromises();
}
const bekle = async (ms = 500) => { await vi.advanceTimersByTimeAsync(ms); await flushPromises(); };
const dugme = (metin) => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === metin);
const tikla = async (metin) => { dugme(metin).click(); await flushPromises(); };
const alan = (etiket) => { const l = [...document.querySelectorAll('label')].find((x) => x.textContent.trim() === etiket); return document.getElementById(l.htmlFor || l.getAttribute('for')); };
async function yaz(etiket, deger) { const el = alan(etiket); el.value = deger; el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input')); await flushPromises(); }
async function secKiosk(ad = 'Kiosk A') {
  const satir = [...document.querySelectorAll('li')].find((l) => l.textContent.includes(ad));
  satir.querySelector('button').click(); await flushPromises(); await bekle();
}

it('kiosk listesini yükler, filtreyle yeniden arar ve seçilen kioskun sponsorluklarını gösterir', async () => {
  await ac();
  expect(document.body.textContent).toContain('Kiosk A');
  expect(document.body.textContent).toContain('Sahil Ecz. · İzmir / Konak · Çevrimdışı');
  await yaz('Kiosk / eczane ara', 'Merkez');
  alan('Atanmamış').click(); await bekle(350);
  expect(get).toHaveBeenLastCalledWith('/api/campaigns/v2/sponsorship-kiosks/', { params: { search: 'Merkez', unassigned: 1 } });
  await secKiosk();
  expect(get).toHaveBeenCalledWith('/api/campaigns/v2/sponsorship-kiosks/1/sponsorships/');
  expect(document.body.textContent).toContain('Bayer İlaç');
  expect(document.body.textContent).toContain('max ~2640');
  expect(document.body.textContent).toContain('45/50');
  expect(document.body.textContent).toContain('Toplam doluluk: 25%');
});

it('sponsorluk ekleyip kaydedince PUT doğru gövdeyle çağrılır', async () => {
  await ac(); await secKiosk();
  expect(dugme('Kaydet').disabled).toBe(true);
  alan('Sponsorluk ekle').focus(); await flushPromises();
  [...document.querySelectorAll('[role="option"]')].find((o) => o.textContent.includes('Pfizer')).click(); await flushPromises();
  await tikla('Ekle'); await bekle();
  await tikla('Kaydet'); await flushPromises();
  const [adres, govde] = put.mock.calls[0];
  expect(adres).toBe('/api/campaigns/v2/sponsorship-kiosks/1/sponsorships/');
  expect(govde.items[1]).toEqual({ campaign_id: 'c2', window_start: '08:00', window_end: '19:00', count: 10, active_weekdays: null, start_date: null, end_date: null, is_active: true });
  expect(toast.success).toHaveBeenCalledWith('Sponsorluklar kaydedildi.');
  expect(dugme('Kaydet').disabled).toBe(true);
});

it('satır doğrulaması kaydı engeller; Vazgeç kayıtlı hâle döner', async () => {
  await ac(); await secKiosk();
  await yaz('Bayer bitiş saati', '07:00');
  expect(document.body.textContent).toContain('Bayer: Bitiş saati başlangıçtan büyük olmalı.');
  expect(dugme('Kaydet').disabled).toBe(true);
  await yaz('Bayer gösterim sayısı', '3000'); await yaz('Bayer bitiş saati', '09:00');
  expect(document.body.textContent).toContain('Bu pencereye en fazla ~240 gösterim sığar.');
  await tikla('Vazgeç');
  expect(alan('Bayer bitiş saati').value).toBe('19:00');
  expect(dugme('Kaydet').disabled).toBe(true);
});

it('kapasite aşımında çakışmaları gösterir ve değişiklik kirli kalır', async () => {
  await ac(); await secKiosk();
  put.mockRejectedValueOnce({ response: { status: 400, data: { code: 'capacity_exceeded', detail: 'Kapasite aşıldı.', conflicts: [{ date: '2026-05-01', campaign_name: 'Bayer', requested: 60, placed: 40 }] } } });
  await yaz('Bayer gösterim sayısı', '60');
  await tikla('Kaydet');
  expect(toast.error).toHaveBeenCalledWith('Kapasite aşıldı.');
  expect(document.body.textContent).toContain('2026-05-01 — Bayer: istenen 60, yerleşen 40');
  expect(dugme('Kaydet').disabled).toBe(false);
});

it('hedeflemeyle gelen atama etiketlenir, kaldırılamaz ve kapasite sorunu listelenir', async () => {
  sponsorluklar = { kiosk: KIOSKLAR[0], items: [{ ...BAYER, otomatik: true, plan_ozel: true }], otomatik_atama_sorunlari: [{ campaign_id: 'c2', campaign_name: 'Pfizer' }] };
  await ac(); await secKiosk();
  expect(document.body.textContent).toContain('Hedefleme');
  expect(document.body.textContent).toContain('özel plan');
  expect(dugme('Kaldırılamaz').disabled).toBe(true);
  expect(document.body.textContent).toContain('Bu kiosk Pfizer hedefinde ama döngü kapasitesi dolu');
});

it('kaydedilmemiş değişiklikle başka kiosk seçilince onay ister', async () => {
  await ac(); await secKiosk();
  await yaz('Bayer gösterim sayısı', '20');
  await secKiosk('Kiosk B');
  expect(document.body.textContent).toContain('Bu kioskta kaydedilmemiş değişiklikler var.');
  await tikla('Vazgeç');
  expect(get).not.toHaveBeenCalledWith('/api/campaigns/v2/sponsorship-kiosks/2/sponsorships/');
  await secKiosk('Kiosk B'); await tikla('Devam Et'); await bekle();
  expect(get).toHaveBeenCalledWith('/api/campaigns/v2/sponsorship-kiosks/2/sponsorships/');
});

it('yayın takvimi taslağı ve yayındaki akışı gösterir, saat seçilince dakika listesi açılır', async () => {
  await ac(); await secKiosk();
  await tikla('Yayın Takvimi'); await bekle(0);
  expect(post).toHaveBeenLastCalledWith('/api/campaigns/v2/sponsorship-kiosks/1/preview/', expect.objectContaining({ items: [expect.objectContaining({ campaign_id: 'c1' })] }));
  document.querySelector('button[aria-label^="08:00"]').click(); await flushPromises();
  expect(document.body.textContent).toContain('08:00:00 – 08:00:15');
  await tikla('Yayında'); await bekle(0);
  expect(get).toHaveBeenLastCalledWith('/api/campaigns/v2/playlists/day-stream/', { params: { kiosk: 1, date: expect.any(String) } });
  document.querySelector('button[aria-label^="09:00"]').click(); await flushPromises();
  expect(document.body.textContent).toContain('09:01:00 – 09:01:15');
  expect(document.body.textContent).toContain('Yayındaki');
});

it('simülasyon probe ve senaryoyu gönderir, sonucu gösterir', async () => {
  await ac(); await secKiosk();
  await tikla('Simülasyon');
  await yaz('Süre (sn)', 'custom'); await yaz('Özel süre', '20');
  await tikla('Senaryo satırı ekle');
  await tikla('Simüle Et');
  const govde = post.mock.calls.find(([u]) => u.endsWith('/simulate/'))[1];
  expect(govde.probe).toEqual({ duration_seconds: 20, window_start: '08:00', window_end: '19:00', active_weekdays: null });
  expect(govde.scenario).toEqual([{ label: 'Senaryo 1', duration_seconds: 15, count: 50, window_start: '08:00', window_end: '19:00', active_weekdays: null }]);
  expect(document.body.textContent).toContain('En fazla 2640 gösterim');
  expect(document.body.textContent).toContain('Uygulanamaz');
});

it('kopyalama önce dry_run önizler, onaydan sonra üzerine yazar', async () => {
  await ac(); await secKiosk();
  await tikla('Kopyala');
  expect(dugme('Kopyala (Üzerine Yaz)').disabled).toBe(true);
  const kutu = [...document.querySelectorAll('label')].find((l) => l.textContent.includes('Sahil Ecz.')).querySelector('input');
  kutu.click(); await flushPromises();
  await tikla('Önizle');
  expect(post).toHaveBeenLastCalledWith('/api/campaigns/v2/sponsorship-kiosks/1/copy/', { target_kiosk_ids: [2], dry_run: true });
  expect(document.body.textContent).toContain('+ Bayer');
  await tikla('Kopyala (Üzerine Yaz)');
  expect(document.body.textContent).toContain('1 kioskun mevcut sponsorluk takvimi tamamen SİLİNİP');
  await tikla('Evet, Üzerine Yaz');
  expect(post).toHaveBeenLastCalledWith('/api/campaigns/v2/sponsorship-kiosks/1/copy/', { target_kiosk_ids: [2], dry_run: false });
  expect(toast.success).toHaveBeenCalledWith('Takvim kopyalandı.');
});
