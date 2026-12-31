/** Sponsorluk Tanımları ekranı: eski SponsorshipDefinitions.vue davranışları (adımlar, medya yükleme, hedefleme, tutar, kiosk atama, silme). */
import { flushPromises, mount } from '@vue/test-utils';
import { createMemoryHistory, createRouter } from 'vue-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const { get, post, patch, toast } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), patch: vi.fn(), toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() } }));
vi.mock('../src/services/api', () => ({ http: { get, post, patch } }));
vi.mock('vue-sonner', () => ({ toast }));
import SponsorlukTanimlari from '../src/sayfalar/SponsorlukTanimlari.vue';

const KAMPANYA = {
  id: 'k1', name: 'Bayer Kış', advertiser_name: 'Bayer', status: 'ACTIVE', assigned_kiosk_count: 2,
  start_date: '2026-12-01T00:00:00+03:00', end_date: '2027-01-01T00:00:00+03:00', sponsorluk_tarifesi: 3, bolge: null,
  creatives: [{ id: 'cr1', name: 'Görsel', duration_seconds: 15, media_url: 'https://x/a.png' }],
  hedef_eczaneler: [], hedef_iller: [38], hedef_ilceler: [], hedef_bolgeler: [7], hedef_ilce_detaylari: [],
  plan_baslangic: '08:00', plan_bitis: '24:00', plan_adet: 20, plan_gunleri: [1, 2],
  fiyat_ozeti: { toplam_tutar: '200.00', ucretlendirme: 'CIHAZ_BASI', brut_bedel: '100.00' },
};
const DURAKLAMIS = { ...KAMPANYA, id: 'k2', name: 'Pfizer Yaz', advertiser_name: '', status: 'PAUSED', assigned_kiosk_count: 1, creatives: [], fiyat_ozeti: null };
const TARIFELER = [{ id: 3, ad: 'Eczane', tur: 'ECZANE', brut_bedel: '100', ucretlendirme: 'CIHAZ_BASI' }, { id: 4, ad: 'Bölge', tur: 'BOLGE', brut_bedel: '500', ucretlendirme: 'SABIT' }];
let kampanyalar, atanmis, wrapper;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  document.body.innerHTML = '';
  kampanyalar = [KAMPANYA, DURAKLAMIS];
  atanmis = [{ id: 'a1', kiosk_id: 1, kiosk_name: 'Kiosk A', eczane_adi: 'Merkez', window_start: '08:00', window_end: '24:00', count: 20, active_weekdays: [], otomatik: true, plan_ozel: true, is_active: true }];
  get.mockReset().mockImplementation((url) => {
    const d = {
      '/api/campaigns/v2/campaigns/': kampanyalar, '/api/campaigns/v2/tarifeler/': TARIFELER, '/api/campaigns/v2/bolgeler/': [{ id: 7, ad: 'İç Anadolu', aktif: true, kapsamlar: [{ il_adi: 'Kayseri' }] }],
      '/api/campaigns/v2/campaigns/k1/kiosks/': atanmis, '/api/campaigns/v2/campaigns/k1/otomatik-atama-sorunlari/': [{ kiosk_id: 2, kiosk_name: 'Kiosk B', eczane_adi: 'Sahil' }],
      '/api/campaigns/v2/campaigns/yeni/kiosks/': [], '/api/campaigns/v2/campaigns/yeni/otomatik-atama-sorunlari/': [],
      '/api/lookups/iller/': [{ id: 38, ad: 'Kayseri' }], '/api/pharmacies/': [{ id: 5, ad: 'Merkez Eczanesi', il_adi: 'Kayseri' }],
      '/api/campaigns/v2/sponsorship-kiosks/': [{ id: 1, ad: 'Kiosk A' }, { id: 3, ad: 'Kiosk C', eczane_adi: 'Çarşı' }],
    }[url];
    return d ? Promise.resolve({ data: d }) : Promise.reject(new Error(url));
  });
  post.mockReset().mockImplementation((url, body) => {
    if (url === '/api/campaigns/upload-media/') return Promise.resolve({ data: { media_url: `https://cdn/${body.get('file').name}`, object_key: `ads/${body.get('file').name}`, checksum: 'sha256:x' } });
    if (url === '/api/campaigns/v2/campaigns/') return Promise.resolve({ data: { id: 'yeni', ...body } });
    if (url === '/api/campaigns/v2/creatives/') return Promise.resolve({ data: { id: 'cr-yeni' } });
    if (url.endsWith('/assign-kiosks/')) return Promise.resolve({ data: { assigned: body.kiosk_ids, skipped_already_assigned: [], rejected: [] } });
    if (url.endsWith('/bulk-action/')) return Promise.resolve({ data: {} });
    return Promise.reject(new Error(url));
  });
  patch.mockReset().mockImplementation((url, body) => Promise.resolve({ data: { ...KAMPANYA, ...body, hedef_atama: { kiosk: 2, eklenen: 1, sorunlu: 1 } } }));
  Object.values(toast).forEach((f) => f.mockReset());
});
afterEach(() => { wrapper?.unmount(); wrapper = null; vi.useRealTimers(); });

async function ac() {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/admin/campaigns', component: SponsorlukTanimlari }] });
  await router.push('/admin/campaigns'); await router.isReady();
  wrapper = mount(SponsorlukTanimlari, { global: { plugins: [router] }, attachTo: document.body });
  await flushPromises();
}
const metin = () => document.body.textContent;
const dugme = (m) => [...document.querySelectorAll('button')].filter((b) => b.textContent.trim() === m).at(-1);
const tikla = async (m) => { dugme(m).click(); await flushPromises(); };
const alan = (etiket) => { const l = [...document.querySelectorAll('label')].filter((x) => x.textContent.trim() === etiket).at(-1); return document.getElementById(l.getAttribute('for')); };
async function yaz(etiket, deger) { const el = alan(etiket); el.value = deger; el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input')); await flushPromises(); }
async function dosya(etiket, ad) { const el = alan(etiket); Object.defineProperty(el, 'files', { configurable: true, value: [new File(['x'], ad, { type: 'image/png' })] }); el.dispatchEvent(new Event('change')); await flushPromises(); }
async function secenek(etiket, ad) { alan(etiket).focus(); await flushPromises(); [...document.querySelectorAll('[role="option"]')].find((o) => o.textContent.includes(ad)).click(); await flushPromises(); }
async function duzenle(ad = 'Bayer Kış') {
  const satir = [...document.querySelectorAll('tr')].find((t) => t.textContent.includes(ad));
  [...satir.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Düzenle').click(); await flushPromises();
}

it('listeyi, özet sayıları, tutarı ve durum/arama süzgecini gösterir', async () => {
  await ac();
  expect(metin()).toContain('Kiosk Ataması');
  expect(metin()).toContain('200,00 TL');
  expect(metin()).toContain('KDV dahil · 100,00 TL / cihaz');
  expect(metin()).toContain('Sponsor yok');
  await tikla('Duraklatıldı');
  expect(metin()).not.toContain('Bayer Kış');
  await yaz('Ad / sponsor ara', 'yok');
  expect(metin()).toContain('Filtreye uyan sponsorluk bulunamadı.');
});

it('yeni sponsorlukta adımları doğrular, medyayı yükler ve kampanya ile medyayı bir kez oluşturur', async () => {
  await ac();
  await tikla('Yeni Sponsorluk');
  await tikla('İleri');
  expect(metin()).toContain('Sponsorluk adı zorunlu.');
  await yaz('Sponsorluk adı *', 'Yeni Kampanya');
  await yaz('Sponsorluk Tarifesi *', '4');
  await tikla('İleri');
  expect(metin()).toContain('Bölge tarifesinde bölge seçimi zorunlu.');
  await yaz('Bölge', '7');
  await tikla('İleri');
  expect(metin()).toContain('Adım 2 / 3');
  expect(alan('Dosya seç (yatay)').disabled).toBe(true);
  await tikla('İleri');
  expect(metin()).toContain('En az bir medya yükleyin.');
  await dosya('Dosya seç', 'dikey.png');
  expect(post.mock.calls[0][0]).toBe('/api/campaigns/upload-media/');
  expect(metin()).toContain('dikey.png');
  await dosya('Dosya seç (yatay)', 'yatay.png');
  await tikla('İleri');
  expect(metin()).toContain('Bölge tarifesinin bölgesi kaydedilince hedef bölgelere otomatik eklenir');
  expect(metin()).toContain('Varsayılan yayın planı');
  await tikla('Kaydet');
  const kampanya = post.mock.calls.find(([u]) => u === '/api/campaigns/v2/campaigns/')[1];
  expect(kampanya).toMatchObject({ name: 'Yeni Kampanya', status: 'ACTIVE', sponsorluk_tarifesi: 4, bolge: 7, plan_adet: 10, plan_bitis: '19:00', plan_gunleri: null });
  const medya = post.mock.calls.filter(([u]) => u === '/api/campaigns/v2/creatives/');
  expect(medya).toHaveLength(1);
  expect(medya[0][1]).toMatchObject({ campaign: 'yeni', media_url: 'https://cdn/dikey.png', active_media_url: 'https://cdn/yatay.png', object_key: 'ads/dikey.png', active_object_key: 'ads/yatay.png', checksum: 'sha256:x', duration_seconds: 15, name: 'dikey.png' });
  expect(toast.success).toHaveBeenCalledWith('Sponsorluk kaydedildi.');
  await tikla('Kaydet');
  expect(patch).toHaveBeenCalledWith('/api/campaigns/v2/campaigns/yeni/', expect.any(Object));
  expect(post.mock.calls.filter(([u]) => u === '/api/campaigns/v2/creatives/')).toHaveLength(1);
});

it('süre ve birim değişince bitiş tarihini hesaplar', async () => {
  await ac(); await tikla('Yeni Sponsorluk');
  await yaz('Başlangıç *', '2027-01-10T09:00');
  await yaz('Süre *', '2'); await yaz('Süre birimi', 'months');
  expect(alan('Bitiş (otomatik)').value).toBe('2027-03-10T09:00');
  await yaz('Süre birimi', 'days');
  expect(alan('Bitiş (otomatik)').value).toBe('2027-01-12T09:00');
});

it('hedefli sponsorlukta plan adedini zorunlu tutar, planı gönderir ve atamaları gösterir', async () => {
  await ac(); await duzenle();
  await tikla('Hedefleme');
  await tikla('İleri'); await tikla('İleri');
  expect(metin()).toContain('Kapasite dolu olduğu için atanamayan 1 kiosk: Kiosk B — Sahil');
  expect(metin()).toContain('1 kiosk atanmış · 1 hedeflemeyle');
  expect(metin()).toContain('özel plan');
  expect(alan('Bitiş (00:00 = gün sonu)').value).toBe('00:00');
  await yaz('Günlük gösterim *', '');
  await tikla('Kaydet');
  expect(patch).not.toHaveBeenCalled();
  expect(metin()).toContain('Hedefli sponsorlukta günlük gösterim adedi zorunlu.');
  await yaz('Günlük gösterim *', '25');
  await tikla('Kaydet');
  expect(patch).toHaveBeenCalledWith('/api/campaigns/v2/campaigns/k1/', expect.objectContaining({ hedef_iller: [38], hedef_bolgeler: [7], plan_baslangic: '08:00', plan_bitis: '24:00', plan_adet: 25, plan_gunleri: [1, 2] }));
  expect(toast.info).toHaveBeenCalledWith('Hedefleme: 1 kioska otomatik atandı.');
  expect(toast.warning).toHaveBeenCalledWith('1 kiosk döngü kapasitesi dolu olduğu için atanamadı; Hedefleme adımında listelenir.');
});

it('kayıtlı birim fiyatla toplamı hesaplar, aynı cihazı iki kez saymaz ve kiosk atamasını önizleyip kaydeder', async () => {
  kampanyalar = [{ ...KAMPANYA, tarife_snapshot: { brut_bedel: '125.35', ucretlendirme: 'CIHAZ_BASI' } }];
  atanmis = [{ id: 'a1', kiosk_id: 1, kiosk_name: 'Kiosk A' }, { id: 'a2', kiosk_id: 2, kiosk_name: 'Kiosk B' }];
  await ac(); await duzenle();
  expect(metin()).toContain('Toplam tutar (KDV dahil): 250,70 TL');
  await tikla('Hedefleme');
  await tikla('Elle Kiosk Ata');
  expect(dugme('Önizle').disabled).toBe(true);
  await secenek('Kiosklar *', 'Kiosk A');
  await secenek('Kiosklar *', 'Kiosk C');
  expect(metin()).toContain('Seçim sonrası toplam: 376,05 TL');
  await tikla('Önizle');
  expect(post).toHaveBeenLastCalledWith('/api/campaigns/v2/campaigns/k1/assign-kiosks/', { kiosk_ids: [1, 3], window_start: '08:00', window_end: '19:00', count: 10, active_weekdays: null, start_date: null, end_date: null, dry_run: true });
  expect(metin()).toContain('Atanacak (2): Kiosk A, Kiosk C');
  post.mockRejectedValueOnce({ response: { data: { code: 'capacity_exceeded', detail: 'Kapasite yok.', rejected: [{ kiosk_id: 3, conflicts: [{ date: '2027-01-02', placed: 3, requested: 10 }] }], skipped_already_assigned: [1] } } });
  await tikla('Ata');
  expect(toast.error).toHaveBeenCalledWith('Kapasite yok.');
  expect(metin()).toContain('Kiosk C (2027-01-02: 3/10)');
  expect(metin()).toContain('Zaten atanmış, atlanacak: Kiosk A');
});

it('kaydedilmemiş formu kapatırken onay ister ve silmeyi onayla yapar', async () => {
  await ac(); await duzenle();
  await yaz('Sponsor', 'Değişti');
  await tikla('Kapat');
  expect(metin()).toContain('Kaydedilmemiş değişiklikleriniz var.');
  await tikla('Değişiklikleri At');
  const satir = [...document.querySelectorAll('tr')].find((t) => t.textContent.includes('Pfizer Yaz'));
  [...satir.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Sil').click(); await flushPromises();
  expect(metin()).toContain("'Pfizer Yaz' silinecek. Emin misiniz?");
  await tikla('Sil');
  expect(post).toHaveBeenLastCalledWith('/api/campaigns/v2/campaigns/bulk-action/', { action: 'delete', ids: ['k2'] });
  expect(toast.success).toHaveBeenCalledWith('Sponsorluk silindi.');
});
