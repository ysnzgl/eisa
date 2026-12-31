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
import UrunSponsorluklari from '../src/sayfalar/UrunSponsorluklari.vue';

const ADMIN = '/api/campaigns/v2/urun-kutusu-kampanyalari/';
const KAYIT = {
  id: 'c1', name: 'Magnezyum Ocak', sponsor_adi: 'Sponsor A.Ş.', is_active: true,
  start_at: '2026-01-01T00:00:00+03:00', end_at: '2099-12-31T00:00:00+03:00',
  target_pharmacies: [], target_iller: [38], target_ilceler: [], target_bolgeler: [], hedef_ilce_detaylari: [],
  urunler: [{ id: 'u1', ad: 'Mg 30 Tablet', gorsel_url: 'https://cdn.test/1.png', object_key: 'ads/1.png', etken_maddeler: [3], aktif: true }],
  sayac: { uygun_oturum: 900, secilme: 600, gosterim: 520, tiklama: 13, kutu_payi: 0.6667, tiklama_orani: 0.025 },
};
const PLANLI = { ...KAYIT, id: 'c2', name: 'Çinko Şubat', sponsor_adi: 'B Firma', start_at: '2098-01-01T00:00:00+03:00', urunler: [], sayac: { gosterim: 80, tiklama: 7 } };
const RAPOR = {
  ozet: { gosterim: 520, tiklama: 13, tiklama_orani: 0.025, uygun_oturum: 900, secilme: 600, kutu_payi: 0.6667 },
  kirilim: { ESLESME: 300, DAGITIM: 220 },
  gunluk: [{ gun: '2026-12-20', gosterim: 40, tiklama: 2 }],
  urunler: [{ urun_id: 'u1', ad: 'Mg 30 Tablet', secilme: 600, gosterim: 520, eslesme: 300, tiklama: 13 }],
  eczaneler: [{ eczane_id: 5, ad: 'Merkez Eczanesi', il: 'Kayseri', gosterim: 200, tiklama: 4 }],
};

let wrapper, kayitlar;
function yanit(url) {
  if (url === ADMIN) return { data: kayitlar };
  if (url === `${ADMIN}c1/rapor/`) return { data: RAPOR };
  if (url === '/api/products/ingredients/') return { data: [{ id: 3, ad: 'Magnezyum' }, { id: 4, ad: 'Çinko', aktif: false }] };
  if (url === '/api/lookups/iller/') return { data: [{ id: 38, ad: 'Kayseri' }] };
  return { data: [] };
}
async function ac() {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/admin/urun-sponsorluklari', component: UrunSponsorluklari }] });
  await router.push('/admin/urun-sponsorluklari'); await router.isReady();
  wrapper = mount(UrunSponsorluklari, { global: { plugins: [router] }, attachTo: document.body });
  await flushPromises();
}
const metin = () => document.body.textContent;
const dugme = (t) => [...document.body.querySelectorAll('button')].find((b) => b.textContent.trim() === t);
async function tikla(el) { el.click(); await flushPromises(); }
function alan(etiket, sira = 0) {
  const l = [...document.body.querySelectorAll('label')].filter((x) => x.textContent.trim() === etiket)[sira];
  return document.getElementById(l.htmlFor);
}
async function yaz(el, deger) { el.value = deger; el.dispatchEvent(new Event('input')); await flushPromises(); }
const hataMetni = () => document.body.querySelector('[role="alert"]')?.textContent ?? '';
const satirlar = () => [...document.body.querySelectorAll('tbody tr')].map((r) => r.textContent);
async function dosyaVer(el, dosya) {
  Object.defineProperty(el, 'files', { value: [dosya], configurable: true });
  el.dispatchEvent(new Event('change'));
  await new Promise((r) => setTimeout(r)); await flushPromises();
}
const dosya = (ad, tip, boyut = 1000) => { const f = new File(['x'], ad, { type: tip }); Object.defineProperty(f, 'size', { value: boyut }); return f; };
const boyutVer = (w, h) => vi.stubGlobal('Image', class { set src(_) { this.naturalWidth = w; this.naturalHeight = h; setTimeout(() => this.onload?.()); } });

beforeEach(() => {
  document.body.innerHTML = '';
  Object.values(m).forEach((f) => f.mockReset());
  kayitlar = [KAYIT];
  m.get.mockImplementation(async (url) => yanit(url));
  m.post.mockResolvedValue({ data: {} }); m.patch.mockResolvedValue({ data: KAYIT }); m.del.mockResolvedValue({ data: {} });
  URL.createObjectURL = vi.fn(() => 'blob:x'); URL.revokeObjectURL = vi.fn();
});
afterEach(() => { wrapper?.unmount(); wrapper = null; vi.unstubAllGlobals(); document.body.innerHTML = ''; });

describe('Ürün Kutucuğu Sponsorluk', () => {
  it('listede tarife/paket olmadan gösterim, kutu payı ve tıklama takibini gösterir', async () => {
    await ac();
    const satir = satirlar()[0];
    for (const s of ['Magnezyum Ocak', 'Sponsor A.Ş. · 1 ürün', '520', 'kutu payı %66,7', 'aday olduğu 900 QR oturumu', '13', '%2,5', 'Yayında', '1 il']) expect(satir).toContain(s);
    expect(metin()).not.toMatch(/tarife|paket|hedef gösterim/i);
  });

  it('KPI, arama ve durum filtresi çalışır', async () => {
    kayitlar = [KAYIT, PLANLI];
    await ac();
    const t = metin();
    expect(t).toContain('Toplam Gösterim'); expect(t).toContain('600'); expect(t).toContain('Toplam Tıklama'); expect(t).toContain('%3,3');
    await tikla([...document.body.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Planlı'));
    expect(satirlar()).toHaveLength(1);
    expect(satirlar()[0]).toContain('Çinko Şubat');
    expect(satirlar()[0]).toContain('Planlı');
    await tikla([...document.body.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Tümü'));
    await yaz(alan('Ara'), 'mg 30');
    expect(satirlar()).toHaveLength(1);
    expect(satirlar()[0]).toContain('Magnezyum Ocak');
    await yaz(alan('Ara'), 'yok böyle');
    expect(metin()).toContain('Filtreye uyan ürün sponsorluğu yok.');
  });

  it('hedef seçilmeden hedefleme adımı geçilemez ve kayıt gönderilmez', async () => {
    kayitlar = [{ ...KAYIT, target_iller: [] }];
    await ac();
    await tikla(dugme('Düzenle'));
    await tikla(dugme('İleri'));
    expect(alan('Ürün adı *').value).toBe('Mg 30 Tablet');
    expect(metin()).toContain('Magnezyum');
    await tikla(dugme('İleri'));
    await tikla(dugme('İleri'));
    expect(hataMetni()).toContain('En az bir hedef seçin');
    await tikla(dugme('Kaydet'));
    expect(m.patch).not.toHaveBeenCalled();
  });

  it('kayıt payloadı tarife, paket veya hedef gösterim alanı içermez', async () => {
    await ac();
    await tikla(dugme('Düzenle'));
    await tikla(dugme('Kaydet'));
    expect(m.patch).toHaveBeenCalledTimes(1);
    const [url, govde, ayar] = m.patch.mock.calls[0];
    expect(url).toBe(`${ADMIN}c1/`);
    expect(ayar).toEqual({ __silent: true });
    expect(govde).toEqual(expect.objectContaining({
      name: 'Magnezyum Ocak', sponsor_adi: 'Sponsor A.Ş.', is_active: true, target_iller: [38],
      urunler: [{ id: 'u1', ad: 'Mg 30 Tablet', gorsel_url: 'https://cdn.test/1.png', object_key: 'ads/1.png', etken_maddeler: [3], aktif: true }],
    }));
    expect(govde).not.toHaveProperty('sponsorluk_tarifesi');
    expect(govde).not.toHaveProperty('hedef_gosterim');
    expect(m.success).toHaveBeenCalledWith('Ürün kutucuğu sponsorluğu kaydedildi.');
  });

  it('kayıt hatası adımda gösterilir ve çekmece açık kalır', async () => {
    m.patch.mockRejectedValueOnce(new Error('Gösterim kaydı var'));
    await ac();
    await tikla(dugme('Düzenle'));
    await tikla(dugme('Kaydet'));
    expect(hataMetni()).toContain('Gösterim kaydı var');
    expect(dugme('İleri')).toBeTruthy();
  });

  it('yeni kayıtta görsel yüklenmeden ürün adımı geçilemez', async () => {
    await ac();
    await tikla(dugme('Yeni Ürün Sponsorluğu'));
    await tikla(dugme('İleri'));
    expect(hataMetni()).toContain('Kampanya adı zorunlu.');
    await yaz(alan('Kampanya adı *'), 'Yeni kampanya');
    expect(alan('Bitiş (otomatik)').value).not.toBe('');
    await tikla(dugme('İleri'));
    await tikla(dugme('İleri'));
    expect(hataMetni()).toContain('Her ürünün görseli olmalı.');
    expect(m.post).not.toHaveBeenCalled();
  });

  it('görseli istemcide doğrular, yükler ve adı dosyadan doldurur', async () => {
    m.post.mockResolvedValue({ data: { media_url: 'https://cdn.test/yeni.png', object_key: 'yeni.png' } });
    await ac();
    await tikla(dugme('Yeni Ürün Sponsorluğu'));
    await yaz(alan('Kampanya adı *'), 'Yeni');
    await tikla(dugme('İleri'));
    const girdi = alan('Ürün görseli *');
    await dosyaVer(girdi, dosya('u.gif', 'image/gif'));
    expect(metin()).toContain('Yalnız PNG, JPG veya WebP yüklenebilir.');
    await dosyaVer(girdi, dosya('u.png', 'image/png', 600 * 1024));
    expect(metin()).toContain('Görsel en fazla 500 KB olabilir.');
    boyutVer(300, 400);
    await dosyaVer(girdi, dosya('u.png', 'image/png'));
    expect(metin()).toContain('Görsel en az 360×480 piksel olmalı (yüklenen 300×400).');
    boyutVer(600, 600);
    await dosyaVer(girdi, dosya('u.png', 'image/png'));
    expect(metin()).toContain('Görsel 3:4 (dikey) oranında olmalı');
    expect(m.post).not.toHaveBeenCalled();
    boyutVer(720, 960);
    await dosyaVer(girdi, dosya('Magnezyum Kutu.webp', 'image/webp'));
    expect(m.post).toHaveBeenCalledWith('/api/campaigns/upload-media/', expect.any(FormData), expect.anything());
    expect(m.post.mock.calls[0][1].get('media_kind')).toBe('image');
    expect(alan('Ürün adı *').value).toBe('Magnezyum Kutu');
    await tikla(dugme('İleri'));
    expect(hataMetni()).toBe('');
    expect(alan('İller (ilin tamamı)')).toBeTruthy();
  });

  it('ürünleri sıralar, kaldırır ve en fazla 10 ürüne izin verir', async () => {
    kayitlar = [{ ...KAYIT, urunler: [...KAYIT.urunler, { id: 'u2', ad: 'Mg 60 Tablet', gorsel_url: 'https://cdn.test/2.png', etken_maddeler: [], aktif: false }] }];
    await ac();
    await tikla(dugme('Düzenle'));
    await tikla(dugme('İleri'));
    expect(alan('Ürün adı *', 1).value).toBe('Mg 60 Tablet');
    await tikla(document.body.querySelector('[aria-label="Ürün 2 yukarı taşı"]'));
    expect(alan('Ürün adı *', 0).value).toBe('Mg 60 Tablet');
    await tikla(document.body.querySelector('[aria-label="Ürün 1 kaldır"]'));
    expect(alan('Ürün adı *', 0).value).toBe('Mg 30 Tablet');
    for (let i = 0; i < 12; i++) if (!dugme(`Ürün Ekle (10/10)`)) await tikla([...document.body.querySelectorAll('button')].find((b) => b.textContent.startsWith('Ürün Ekle')));
    expect(dugme('Ürün Ekle (10/10)').disabled).toBe(true);
  });

  it('özet adımında 5\'li şerit önizlemesini ve bilgileri gösterir', async () => {
    await ac();
    await tikla(dugme('Düzenle'));
    await tikla(dugme('İleri')); await tikla(dugme('İleri')); await tikla(dugme('İleri'));
    const serit = document.body.querySelector('[aria-label="Eczacının göreceği şerit önizlemesi"]');
    expect(serit.querySelectorAll('li')).toHaveLength(5);
    expect(serit.textContent).toContain('Sponsorlu');
    expect(serit.textContent).toContain('Mg 30 Tablet');
    expect(serit.textContent.match(/Diğer sponsor/g)).toHaveLength(4);
    expect(metin()).toContain('1 yayında / 1');
    expect(metin()).toContain('Magnezyum');
    await tikla(document.body.querySelector('ol button'));
    expect(alan('Kampanya adı *').value).toBe('Magnezyum Ocak');
  });

  it('aktiflik değiştirir ve silmeden önce onay ister', async () => {
    await ac();
    await tikla(dugme('Pasife al'));
    expect(m.patch).toHaveBeenCalledWith(`${ADMIN}c1/`, { is_active: false }, { __silent: true });
    expect(m.success).toHaveBeenCalledWith('Sponsorluk pasife alındı.');
    await tikla(dugme('Sil'));
    expect(metin()).toContain('Gösterim kaydı olan sponsorluk silinemez; pasife alabilirsiniz.');
    expect(m.del).not.toHaveBeenCalled();
    await tikla([...document.body.querySelectorAll('dialog[open] button')].find((b) => b.textContent.trim() === 'Sil'));
    expect(m.del).toHaveBeenCalledWith(`${ADMIN}c1/`, { __silent: true });
  });

  it('rapor KPI, ürün ve eczane tablolarını ve çok sayfalı Excel\'i sunar', async () => {
    await ac();
    await tikla(dugme('Rapor'));
    const t = metin();
    for (const s of ['eczacı ekranında görünür', 'oran %2,5', '600 / 900 QR oturumu', 'Eşleşmeyle', 'Kutuya giriş', 'Merkez Eczanesi', 'Günlük tablo']) expect(t).toContain(s);
    await tikla(dugme('Excel'));
    const [wb, ad] = m.writeFile.mock.calls[0];
    expect(ad).toBe('urun-kutucugu-Magnezyum-Ocak.xlsx');
    expect(wb.sayfalar.map(([s]) => s)).toEqual(['Özet', 'Günlük', 'Ürünler', 'Eczaneler']);
    expect(wb.sayfalar[0][1]).toContainEqual(['Eşit dağıtımla gösterim', 220]);
    expect(wb.sayfalar[2][1][1]).toEqual(['Mg 30 Tablet', 600, 520, 300, 13]);
  });
});
