import { flushPromises, mount } from '@vue/test-utils';
import { createMemoryHistory, createRouter } from 'vue-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), patch: vi.fn(), del: vi.fn(), success: vi.fn(), error: vi.fn(), warning: vi.fn(), writeFile: vi.fn() }));
vi.mock('../src/services/api', () => ({ http: { get: m.get, post: m.post, patch: m.patch, delete: m.del }, humanError: (e) => e?.message || 'hata' }));
vi.mock('vue-sonner', () => ({ toast: { success: m.success, error: m.error, warning: m.warning } }));
vi.mock('xlsx', () => ({
  utils: { book_new: () => ({ sayfalar: [] }), aoa_to_sheet: (s) => s, book_append_sheet: (wb, ws, ad) => wb.sayfalar.push([ad, ws]) },
  writeFile: m.writeFile,
}));
import EczaciEkranSponsorluk from '../src/sayfalar/EczaciEkranSponsorluk.vue';
import BarkodLogoYonetimi from '../src/sayfalar/BarkodLogoYonetimi.vue';

const KAMPANYA = {
  id: 7, name: 'Vitamin Kış', media_url: 'https://cdn.test/k.png', object_key: 'k.png', duration_seconds: 30, is_active: true,
  start_at: '2026-12-01T09:00:00+03:00', end_at: '2027-01-31T18:00:00+03:00',
  target_pharmacies: [5], target_iller: [38], target_ilceler: [], target_bolgeler: [], hedef_ilce_detaylari: [],
  gosterim: { toplam: 1525, son_7_gun: 410, serit: 1200, bekleme: 325 },
};
const RAPOR = {
  ozet: { toplam: 1525, serit: 1200, bekleme: 325, son_7_gun: 410, eczane_sayisi: 12 },
  gunluk: [{ gun: '2026-12-20', toplam: 100, serit: 80, bekleme: 20 }, { gun: '2026-12-21', toplam: 60, serit: 50, bekleme: 10 }],
  eczaneler: [{ eczane_id: 5, ad: 'Merkez Eczanesi', il: 'Kayseri', toplam: 900, serit: 700, bekleme: 200 }],
};
const LOGO = {
  id: 3, ad: 'Sponsor Logo', media_url: 'https://cdn.test/l.png', object_key: 'l.png', checksum: 'abc', aktif: true,
  baslangic_zamani: '2026-12-01T00:00:00+03:00', bitis_zamani: '2027-01-01T00:00:00+03:00', gunluk_baski_limiti: null,
  hedef_eczaneler: [], hedef_iller: [], hedef_ilceler: [], hedef_bolgeler: [], hedef_ilce_detaylari: [],
};

let wrapper, kampanyalar, logolar;
function yanit(url) {
  if (url === '/api/campaigns/v2/pharmacy-campaigns/') return { data: kampanyalar };
  if (url.endsWith('/rapor/')) return { data: RAPOR };
  if (url === '/api/barkod-logo/logolar/') return { data: logolar };
  if (url === '/api/lookups/iller/') return { data: [{ id: 38, ad: 'Kayseri' }] };
  if (url === '/api/pharmacies/') return { data: [{ id: 5, ad: 'Merkez Eczanesi', il_adi: 'Kayseri' }] };
  return { data: [] };
}
async function ac(Sayfa, yol) {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: yol, component: Sayfa }] });
  await router.push(yol); await router.isReady();
  wrapper = mount(Sayfa, { global: { plugins: [router] }, attachTo: document.body });
  await flushPromises();
}
const metin = () => document.body.textContent;
const dugmeler = (m) => [...document.body.querySelectorAll('button')].filter((b) => b.textContent.trim() === m);
const dugme = (m) => dugmeler(m)[0];
async function tikla(el) { el.click(); await flushPromises(); }
function alan(etiket) {
  const l = [...document.body.querySelectorAll('label')].find((x) => x.textContent.trim() === etiket);
  return document.getElementById(l.htmlFor);
}
async function yaz(el, deger) { el.value = deger; el.dispatchEvent(new Event('input')); await flushPromises(); }
async function dosyaVer(el, dosya) { Object.defineProperty(el, 'files', { value: [dosya], configurable: true }); el.dispatchEvent(new Event('change')); await flushPromises(); }
async function sec(etiket, secenek) {
  const g = alan(etiket); g.dispatchEvent(new Event('focus')); await flushPromises();
  await tikla([...document.body.querySelectorAll('[role="option"]')].find((o) => o.textContent.includes(secenek)));
}
const dosya = (ad, tip, boyut = 1000) => { const f = new File(['x'], ad, { type: tip }); Object.defineProperty(f, 'size', { value: boyut }); return f; };
function gorselBoyutuVer(w, h) {
  vi.stubGlobal('Image', class { set src(_) { this.naturalWidth = w; this.naturalHeight = h; setTimeout(() => this.onload?.()); } });
}

beforeEach(() => {
  document.body.innerHTML = '';
  Object.values(m).forEach((f) => f.mockReset());
  kampanyalar = [KAMPANYA]; logolar = [LOGO];
  m.get.mockImplementation(async (url) => yanit(url));
  m.post.mockResolvedValue({ data: {} }); m.patch.mockResolvedValue({ data: {} }); m.del.mockResolvedValue({ data: {} });
  URL.createObjectURL = vi.fn(() => 'blob:onizleme'); URL.revokeObjectURL = vi.fn();
});
afterEach(() => { wrapper?.unmount(); wrapper = null; vi.unstubAllGlobals(); document.body.innerHTML = ''; });

describe('Eczacı Ekran Sponsorluk', () => {
  it('Gösterim sütununda toplam, son 7 gün ve şerit/bekleme kırılımını gösterir', async () => {
    await ac(EczaciEkranSponsorluk, '/admin/pharmacy-campaigns');
    const satir = document.body.querySelector('tbody tr').textContent;
    expect(satir).toContain('Vitamin Kış');
    expect(satir).toContain('1.525');
    expect(satir).toContain('son 7 gün 410');
    expect(satir).toContain('Üst şerit 1.200 · Bekleme ekranı 325');
    expect(satir).toContain('30 sn');
    expect(satir).toContain('1 eczane, 1 il');
    expect(satir).toContain('Aktif');
  });

  it('liste yüklenemezse hata ve tekrar dene gösterir', async () => {
    m.get.mockRejectedValueOnce({ response: { data: { detail: 'Sunucu hatası' } } });
    await ac(EczaciEkranSponsorluk, '/admin/pharmacy-campaigns');
    expect(metin()).toContain('Sunucu hatası');
    expect(m.error).toHaveBeenCalledWith('Sunucu hatası');
    await tikla(dugme('Tekrar dene'));
    expect(metin()).toContain('Vitamin Kış');
  });

  it('yeni kampanyada zorunlu alanları sırayla ister, görseli yükler ve kaydeder', async () => {
    m.post.mockImplementation(async (url) => (url === '/api/campaigns/upload-media/' ? { data: { media_url: 'https://cdn.test/yeni.png', object_key: 'yeni.png' } } : { data: {} }));
    await ac(EczaciEkranSponsorluk, '/admin/pharmacy-campaigns');
    await tikla(dugme('Yeni Kampanya'));
    await tikla(dugme('Kaydet'));
    expect(m.warning).toHaveBeenLastCalledWith('Kampanya adı zorunludur.');
    await yaz(alan('Kampanya Adı *'), 'Yeni');
    await tikla(dugme('Kaydet'));
    expect(m.warning).toHaveBeenLastCalledWith('Görsel yükleyin.');
    await dosyaVer(alan('Yatay Görsel *'), dosya('yatay.png', 'image/png'));
    expect(m.post).toHaveBeenCalledWith('/api/campaigns/upload-media/', expect.any(FormData), expect.anything());
    await tikla(dugme('Kaydet'));
    expect(m.warning).toHaveBeenLastCalledWith('Tarih aralığı zorunludur.');
    await yaz(alan('Başlangıç *'), '2027-01-10T10:00');
    await yaz(alan('Bitiş *'), '2027-01-05T10:00');
    await tikla(dugme('Kaydet'));
    expect(m.warning).toHaveBeenLastCalledWith('Bitiş tarihi başlangıçtan sonra olmalıdır.');
    await yaz(alan('Bitiş *'), '2027-02-10T10:00');
    await tikla(dugme('Kaydet'));
    expect(m.warning).toHaveBeenLastCalledWith('En az bir hedef seçin: bölge, il, ilçe veya eczane.');
    expect(m.post).toHaveBeenCalledTimes(1);
    await sec('İller (ilin tamamı)', 'Kayseri');
    await tikla(dugme('Kaydet'));
    expect(m.post).toHaveBeenLastCalledWith('/api/campaigns/v2/pharmacy-campaigns/', expect.objectContaining({
      name: 'Yeni', media_url: 'https://cdn.test/yeni.png', object_key: 'yeni.png', duration_seconds: 15, is_active: true,
      start_at: new Date('2027-01-10T10:00').toISOString(), end_at: new Date('2027-02-10T10:00').toISOString(), target_iller: [38],
    }), { __silent: true });
    expect(m.success).toHaveBeenCalledWith('Kampanya oluşturuldu.');
  });

  it('düzenlemede süreyi ve hedefleri korur; kaydedilmemiş değişiklikte kapatmadan önce sorar', async () => {
    await ac(EczaciEkranSponsorluk, '/admin/pharmacy-campaigns');
    await tikla(dugme('Düzenle'));
    expect(alan('Gösterim Süresi').value).toBe('30');
    await yaz(alan('Kampanya Adı *'), 'Vitamin Kış 2');
    await tikla(dugme('İptal'));
    expect(metin()).toContain('Formda kaydedilmemiş değişiklikler var');
    await tikla(dugme('Düzenlemeye dön'));
    await tikla(dugme('Kaydet'));
    expect(m.patch).toHaveBeenCalledWith('/api/campaigns/v2/pharmacy-campaigns/7/', expect.objectContaining({
      name: 'Vitamin Kış 2', duration_seconds: 30, target_pharmacies: [5], target_iller: [38],
    }), { __silent: true });
    expect(m.success).toHaveBeenCalledWith('Kampanya güncellendi.');
  });

  it('silmeden önce onay ister', async () => {
    await ac(EczaciEkranSponsorluk, '/admin/pharmacy-campaigns');
    await tikla(dugme('Sil'));
    expect(metin()).toContain('"Vitamin Kış" kampanyası kalıcı olarak silinecek.');
    expect(m.del).not.toHaveBeenCalled();
    await tikla(dugme('Evet, Sil'));
    expect(m.del).toHaveBeenCalledWith('/api/campaigns/v2/pharmacy-campaigns/7/', { __silent: true });
    expect(m.success).toHaveBeenCalledWith('Kampanya silindi.');
  });

  it('gösterim raporu özet, ilk 10 eczane, günlük tablo ve Excel sunar', async () => {
    await ac(EczaciEkranSponsorluk, '/admin/pharmacy-campaigns');
    await tikla(dugme('Gösterim raporu'));
    expect(m.get).toHaveBeenCalledWith('/api/campaigns/v2/pharmacy-campaigns/7/rapor/');
    const t = metin();
    for (const s of ['Toplam gösterim', '12 eczanede', 'Üst şerit', 'Bekleme ekranı', 'Son 7 gün', 'Günlük gösterim', 'En çok gösterim alan 10 eczane', 'Merkez Eczanesi']) expect(t).toContain(s);
    expect(document.body.querySelector('button[aria-label^="20 Ara · 100 gösterim"]')).not.toBeNull();
    await tikla(dugme('Göster'));
    expect(document.body.querySelector('[role="region"][aria-label="Günlük tablo"]')).not.toBeNull();
    await tikla(dugme('Excel'));
    const [wb, ad] = m.writeFile.mock.calls[0];
    expect(ad).toBe('eczaci-ekran-Vitamin-Kış.xlsx');
    expect(wb.sayfalar.map(([s]) => s)).toEqual(['Özet', 'Günlük', 'Eczaneler']);
    expect(wb.sayfalar[1][1][1]).toEqual(['2026-12-20', 100, 80, 20]);
  });
});

describe('Barkod Logo Yönetimi', () => {
  it('listede sınırsız limiti, tüm kiosk hedefini gösterir ve pasifleştirir', async () => {
    await ac(BarkodLogoYonetimi, '/admin/barkod-logolar');
    const satir = document.body.querySelector('tbody tr').textContent;
    for (const s of ['Sponsor Logo', '2026-12-01', 'Sınırsız', 'Tüm kiosklar', 'Aktif']) expect(satir).toContain(s);
    await tikla(dugme('Pasifleştir'));
    expect(m.patch).toHaveBeenCalledWith('/api/barkod-logo/logolar/3/', { aktif: false }, { __silent: true });
    expect(m.success).toHaveBeenCalledWith('Logo pasifleştirildi.');
  });

  it('PNG, 1 MB ve 336×336 kurallarını uygular; yükleyip kaydeder', async () => {
    m.post.mockImplementation(async (url) => (url === '/api/barkod-logo/upload-gorsel/' ? { data: { media_url: 'https://cdn.test/y.png', object_key: 'y.png', checksum: 'c1' } } : { data: {} }));
    await ac(BarkodLogoYonetimi, '/admin/barkod-logolar');
    await tikla(dugme('Yeni Logo'));
    const girdi = alan('PNG Görsel (max 336×336 px, ≤ 1 MB)');
    await dosyaVer(girdi, dosya('l.jpg', 'image/jpeg'));
    expect(metin()).toContain('Yalnızca PNG formatı kabul edilir.');
    await dosyaVer(girdi, dosya('l.png', 'image/png', 2 * 1024 * 1024));
    expect(metin()).toContain('Dosya boyutu 1 MB\'ı aşamaz.');
    gorselBoyutuVer(400, 300);
    await dosyaVer(girdi, dosya('l.png', 'image/png')); await new Promise((r) => setTimeout(r)); await flushPromises();
    expect(metin()).toContain('Görsel en fazla 336×336 px olabilir (yüklenen: 400×300).');
    gorselBoyutuVer(300, 300);
    await dosyaVer(girdi, dosya('l.png', 'image/png')); await new Promise((r) => setTimeout(r)); await flushPromises();
    expect(metin()).not.toContain('336×336 px olabilir');

    await yaz(alan('Ad *'), 'Yeni Logo');
    await yaz(alan('Başlangıç Tarihi *'), '2027-03-15T09:00');
    expect(alan('Bitiş Tarihi *').value).toBe('2027-04-15T00:00');
    await yaz(alan('Günlük Baskı Limiti (kiosk başına)'), '25');
    await tikla(dugme('Kaydet'));
    expect(m.post).toHaveBeenNthCalledWith(1, '/api/barkod-logo/upload-gorsel/', expect.any(FormData), { __silent: true });
    expect(m.post).toHaveBeenLastCalledWith('/api/barkod-logo/logolar/', expect.objectContaining({
      ad: 'Yeni Logo', media_url: 'https://cdn.test/y.png', object_key: 'y.png', checksum: 'c1', aktif: true, gunluk_baski_limiti: 25,
      baslangic_zamani: new Date('2027-03-15T09:00').toISOString(), bitis_zamani: new Date('2027-04-15T00:00').toISOString(), hedef_iller: [],
    }), { __silent: true });
    expect(m.success).toHaveBeenCalledWith('Logo oluşturuldu.');
  });

  it('elle girilen bitişi değiştirmez ve boş limiti null gönderir', async () => {
    await ac(BarkodLogoYonetimi, '/admin/barkod-logolar');
    await tikla(dugme('Düzenle'));
    const bitis = alan('Bitiş Tarihi *').value;
    await yaz(alan('Başlangıç Tarihi *'), '2026-12-05T00:00');
    expect(alan('Bitiş Tarihi *').value).toBe(bitis);
    await tikla(dugme('Kaydet'));
    expect(m.patch).toHaveBeenCalledWith('/api/barkod-logo/logolar/3/', expect.objectContaining({ gunluk_baski_limiti: null, checksum: 'abc' }), { __silent: true });
  });
});
