import { flushPromises, mount } from '@vue/test-utils';
import { createMemoryHistory, createRouter } from 'vue-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const { get, post, patch, del, error } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), patch: vi.fn(), del: vi.fn(), error: vi.fn() }));
vi.mock('../src/services/api', () => ({ http: { get, post, patch, delete: del } }));
vi.mock('vue-sonner', () => ({ toast: { success: vi.fn(), error, warning: vi.fn() } }));
import AlgoritmaEditoru from '../src/sayfalar/AlgoritmaEditoru.vue';

const KATEGORILER = [
  { id: 1, ad: 'Sindirim', ikon: 'fa-solid fa-pills', aktif: true, bagli_kategori: null, sira: 1, hedef_cinsiyet: null, hedef_yas_araliklari: [] },
  { id: 2, ad: 'Mide', ikon: 'fa-solid fa-pills', aktif: true, bagli_kategori: 1, sira: 1, hedef_cinsiyet: null, hedef_yas_araliklari: [] },
];
const SORU = { id: 10, kategori: 2, metin: 'Şişkinlik var mı?', sira: 1, hedef_cinsiyet: 1, hedef_yas_araliklari: [3], hedef_etken_maddeler: [{ id: 100, soru: 10, etken_madde: 5, etken_madde_ad: 'Magnezyum', rol: 'ana' }] };
const ETKENLER = [{ id: 5, ad: 'Magnezyum', aktif: true }, { id: 6, ad: 'Çinko', aktif: false }];

let wrapper;
const bul = (metin) => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === metin);
const yazi = (m) => [...document.querySelectorAll('.yazi, .metin')].find((s) => s.textContent.trim() === m)?.closest('button');
const tikla = async (el) => { el.click(); await flushPromises(); };
const metinVar = (m) => document.body.textContent.includes(m);
function alan(etiket) { const l = [...document.querySelectorAll('label')].find((x) => x.textContent.trim().startsWith(etiket)); return l.control ?? document.getElementById(l.htmlFor) ?? l.querySelector('input'); }
async function yaz(etiket, deger) { const el = alan(etiket); el.value = deger; el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input')); await flushPromises(); }
async function isaretle(etiket, deger) { const el = alan(etiket); el.checked = deger; el.dispatchEvent(new Event('change')); await flushPromises(); }

async function ac() {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/admin/medical-logic', component: AlgoritmaEditoru }] });
  await router.push('/admin/medical-logic'); await router.isReady();
  wrapper = mount(AlgoritmaEditoru, { global: { plugins: [router] }, attachTo: document.body });
  await flushPromises();
}

beforeEach(() => {
  get.mockReset().mockImplementation((yol, ayar) => {
    if (yol === '/api/products/categories/') return Promise.resolve({ data: KATEGORILER });
    if (yol === '/api/products/ingredients/') return Promise.resolve({ data: ayar?.params?.include_inactive ? ETKENLER : ETKENLER.filter((e) => e.aktif) });
    if (yol === '/api/lookups/cinsiyetler/') return Promise.resolve({ data: [{ id: 1, kod: 'K', ad: 'Kadın' }, { id: 2, kod: 'E', ad: 'Erkek' }] });
    if (yol === '/api/lookups/yas-araliklari/') return Promise.resolve({ data: [{ id: 3, ad: '18-25' }] });
    if (yol === '/api/products/questions/') return Promise.resolve({ data: ayar.params.kategori === 2 ? [structuredClone(SORU)] : [] });
    return Promise.reject(new Error(yol));
  });
  post.mockReset(); patch.mockReset(); del.mockReset().mockResolvedValue({}); error.mockReset();
});
afterEach(() => { wrapper?.unmount(); wrapper = null; document.body.innerHTML = ''; });

it('ana kategoride soru eklenemez; bağlı kategoride sorular, rozetler ve bağlantı sayısı görünür', async () => {
  await ac();
  expect(metinVar('Ana kategorilere soru eklenemez.')).toBe(true);
  expect(bul('Bağlı Kategori Ekle')).toBeTruthy(); expect(bul('Soru Ekle')).toBeFalsy();
  await tikla(yazi('Mide'));
  expect(get).toHaveBeenLastCalledWith('/api/products/questions/', { params: { kategori: 2 } });
  expect(metinVar('1 soru — 1 etken madde bağlantısı')).toBe(true);
  expect(metinVar('Cinsiyet: Kadın')).toBe(true); expect(metinVar('Yaş: 1 aralık')).toBe(true);
  expect(metinVar('Magnezyum')).toBe(false);
  await tikla(yazi('Şişkinlik var mı?'));
  expect(metinVar('Magnezyum')).toBe(true);
});

it('kategori formu eski doğrulamaları uygular ve bağlı kategoriyi kaydeder', async () => {
  await ac();
  post.mockResolvedValue({ data: { id: 3, ad: 'Bağırsak', bagli_kategori: 1 } });
  await tikla(bul('Yeni Kategori'));
  await tikla(bul('Oluştur'));
  expect(metinVar('Kategori adı zorunludur.')).toBe(true);
  await yaz('Kategori Adı *', 'Bağırsak');
  await isaretle('Ana Kategori', false);
  await tikla(bul('Oluştur'));
  expect(metinVar('Bağlı kategori seçin veya "Ana Kategori" olarak işaretleyin.')).toBe(true);
  await yaz('Bağlı Kategori *', '1'); await yaz('Sıra *', '0');
  await tikla(bul('Oluştur'));
  expect(metinVar('Sıra en az 1 olmalıdır.')).toBe(true);
  await yaz('Sıra *', '2');
  await tikla(bul('Erkek'));
  await tikla(bul('Oluştur'));
  expect(post).toHaveBeenCalledWith('/api/products/categories/', { ad: 'Bağırsak', ad_en: '', slug: 'bagirsak', ikon: 'fa-solid fa-pills', hedef_cinsiyet: 2, hedef_yas_araliklari: [], bagli_kategori: 1, sira: 2 });
  expect(bul('Oluştur')).toBeFalsy();
});

it('değişmiş form kilitlenir; yalnız İptal ile kapanır', async () => {
  await ac();
  await tikla(bul('Yeni Kategori'));
  expect(bul('Kapat')).toBeTruthy();
  await yaz('Kategori Adı *', 'X');
  expect(bul('Kapat')).toBeFalsy();
  await tikla(bul('İptal'));
  expect(bul('Oluştur')).toBeFalsy();
});

it('soru ekler, yeni soruyu açar; boş metni reddeder', async () => {
  await ac(); await tikla(yazi('Mide'));
  post.mockResolvedValue({ data: { id: 11, kategori: 2, metin: 'Ağrı var mı?', sira: 1, hedef_cinsiyet: null, hedef_yas_araliklari: [3], hedef_etken_maddeler: [] } });
  await tikla(bul('Soru Ekle'));
  await tikla(bul('Ekle'));
  expect(metinVar('Soru metni boş olamaz.')).toBe(true);
  await yaz('Soru Metni *', '  Ağrı var mı? ');
  await tikla(bul('18-25'));
  await tikla(bul('Ekle'));
  expect(post).toHaveBeenCalledWith('/api/products/questions/', { kategori: 2, metin: 'Ağrı var mı?', metin_en: '', sira: 1, hedef_cinsiyet: null, hedef_yas_araliklari: [3] });
  expect(metinVar('Bu soruya henüz etken madde eklenmemiş.')).toBe(true);
  expect(metinVar('2 soru')).toBe(true);
});

it('soru silme onay ister; etken madde bağlar ve bağlantıyı onaysız kaldırır', async () => {
  await ac(); await tikla(yazi('Mide'));
  await tikla(yazi('Şişkinlik var mı?'));
  await tikla(bul('Etken Madde Ekle'));
  await tikla(bul('Ekle'));
  expect(metinVar('Etken madde seçin.')).toBe(true);
  const kutu = alan('Etken Madde *'); kutu.focus(); kutu.dispatchEvent(new Event('focus')); await flushPromises();
  [...document.querySelectorAll('[role="option"]')].find((o) => o.textContent.includes('Magnezyum')).click(); await flushPromises();
  post.mockResolvedValue({ data: { id: 101, soru: 10, etken_madde: 5, etken_madde_ad: 'Magnezyum', rol: 'destekleyici' } });
  await tikla(bul('Destekleyici'));
  await tikla(bul('Ekle'));
  expect(post).toHaveBeenCalledWith('/api/products/question-ingredients/', { soru: 10, etken_madde: 5, rol: 'destekleyici' });
  expect(metinVar('2 etken madde bağlantısı')).toBe(true);

  await tikla(document.querySelectorAll('button')[[...document.querySelectorAll('button')].findIndex((b) => b.textContent.trim() === 'Bağlantıyı Sil')]);
  expect(del).toHaveBeenCalledWith('/api/products/question-ingredients/100/');
  expect(metinVar('1 etken madde bağlantısı')).toBe(true);

  await tikla(bul('Sil'));
  expect(metinVar('Bu soru ve bağlı 1 etken madde bağlantısı kalıcı olarak silinecek.')).toBe(true);
  expect(del).toHaveBeenCalledTimes(1);
  const onay = [...document.querySelectorAll('dialog[open] button')].find((b) => b.textContent.trim() === 'Sil');
  await tikla(onay);
  expect(del).toHaveBeenLastCalledWith('/api/products/questions/10/');
  expect(metinVar('Bu kategoride henüz soru yok.')).toBe(true);
});

it('etken madde yönetimi: aynı ad engellenir, pasifleştirme ve aktif süzgeci çalışır', async () => {
  await ac(); await tikla(yazi('Mide'));
  await tikla(bul('Etken Maddeler'));
  expect(get).toHaveBeenCalledWith('/api/products/ingredients/', { params: { include_inactive: 1 } });
  expect(metinVar('2 kayıt (1 pasif)')).toBe(true);
  await yaz('Ad *', 'magnezyum');
  expect(metinVar('Zaten mevcut')).toBe(true);
  expect(bul('Ekle').disabled).toBe(true);
  await yaz('Ad *', '');
  await tikla(bul('Pasifleştir'));
  expect(del).toHaveBeenCalledWith('/api/products/ingredients/5/');
  await isaretle('Yalnız aktifleri göster', true);
  expect(metinVar('Aktif etken madde yok.')).toBe(true);
});

it('kategori hızlı değişince geç gelen soru yanıtını yok sayar', async () => {
  let gecYanit;
  await ac();
  get.mockImplementationOnce(() => new Promise((r) => { gecYanit = r; }));
  await tikla(yazi('Mide'));
  await tikla(yazi('Sindirim'));
  gecYanit({ data: [structuredClone(SORU)] }); await flushPromises();
  expect(metinVar('Şişkinlik var mı?')).toBe(false);
  expect(metinVar('Ana kategorilere soru eklenemez.')).toBe(true);
});
