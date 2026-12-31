import { flushPromises, mount } from '@vue/test-utils';
import { createMemoryHistory, createRouter } from 'vue-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const { get, post, patch, del, error } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), patch: vi.fn(), del: vi.fn(), error: vi.fn() }));
vi.mock('../src/services/api', () => ({ http: { get, post, patch, delete: del } }));
vi.mock('vue-sonner', () => ({ toast: { success: vi.fn(), error, warning: vi.fn() } }));
import DanismaKategorileri from '../src/sayfalar/DanismaKategorileri.vue';

let wrapper, kayitlar;
const bul = (metin, kok = document) => [...kok.querySelectorAll('button')].find((b) => b.textContent.trim() === metin);
const yazi = (m) => [...document.querySelectorAll('.yazi')].find((s) => s.textContent.trim() === m)?.closest('button');
const tikla = async (el) => { el.click(); await flushPromises(); };
const metinVar = (m) => document.body.textContent.includes(m);
function alan(etiket) { const l = [...document.querySelectorAll('label')].find((x) => x.textContent.trim().startsWith(etiket)); return l.control ?? document.getElementById(l.htmlFor) ?? l.querySelector('input'); }
async function yaz(etiket, deger) { const el = alan(etiket); el.value = deger; el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input')); await flushPromises(); }
async function isaretle(etiket, deger) { const el = alan(etiket); el.checked = deger; el.dispatchEvent(new Event('change')); await flushPromises(); }

async function ac() {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/admin/danisma', component: DanismaKategorileri }] });
  await router.push('/admin/danisma'); await router.isReady();
  wrapper = mount(DanismaKategorileri, { global: { plugins: [router] }, attachTo: document.body });
  await flushPromises();
}

beforeEach(() => {
  kayitlar = [
    { id: 1, ad: 'Kadın Sağlığı', slug: 'kadin-sagligi', ikon: 'fa-solid fa-venus', aktif: true, ust_kategori: null, sira: 1 },
    { id: 2, ad: 'Gebelik', slug: 'gebelik', ikon: 'fa-solid fa-comments', aktif: false, ust_kategori: 1, sira: 2 },
    { id: 3, ad: 'Cilt', slug: 'cilt', ikon: 'fa-solid fa-comments', aktif: true, ust_kategori: null, sira: 3 },
  ];
  get.mockReset().mockImplementation(() => Promise.resolve({ data: kayitlar.map((k) => ({ ...k })) }));
  post.mockReset(); patch.mockReset(); del.mockReset(); error.mockReset();
});
afterEach(() => { wrapper?.unmount(); wrapper = null; document.body.innerHTML = ''; });

it('ilk kategoriyi seçer, alt kategorileri listeler; alt kategoride üstünü gösterir', async () => {
  await ac();
  expect(metinVar('1 alt kategori')).toBe(true);
  expect(metinVar('gebelik')).toBe(true); expect(metinVar('pasif')).toBe(true);
  await tikla(bul('Aç'));
  expect(metinVar('Danışma Alt Kategorisi')).toBe(true); expect(metinVar('Üst: Kadın Sağlığı')).toBe(true);
  expect(bul('Alt Kategori Ekle')).toBeFalsy();
  await tikla(yazi('Cilt'));
  expect(metinVar('Bu ana kategoriye henüz alt kategori eklenmedi.')).toBe(true);
});

it('alt kategori ekler, üst kategori dolu gelir ve yeni kayıt seçilir', async () => {
  await ac();
  post.mockImplementation((yol, veri) => { const yeni = { id: 9, ...veri }; kayitlar.push(yeni); return Promise.resolve({ data: yeni }); });
  await tikla(bul('Alt Kategori Ekle'));
  expect(alan('Üst Kategori *').value).toBe('1');
  await tikla(bul('Oluştur'));
  expect(metinVar('Kategori adı zorunludur.')).toBe(true);
  await yaz('Kategori Adı *', 'Emzirme');
  await isaretle('Aktif — kioskta göster', false);
  await tikla(bul('Oluştur'));
  expect(post).toHaveBeenCalledWith('/api/products/danisma/', { ad: 'Emzirme', ad_en: '', slug: 'emzirme', ikon: 'fa-solid fa-comments', aktif: false, ust_kategori: 1, sira: 100 });
  expect(metinVar('Üst: Kadın Sağlığı')).toBe(true);
});

it('ana kategori işareti kalkınca üst kategori zorunludur; düzenlemede kendisi listede olmaz', async () => {
  await ac();
  await tikla(bul('Düzenle'));
  await isaretle('Ana Kategori', false);
  const secenekler = [...alan('Üst Kategori *').querySelectorAll('option')].map((o) => o.textContent);
  expect(secenekler).toEqual(['— Seçin —', 'Cilt']);
  await tikla(bul('Güncelle'));
  expect(metinVar('Üst kategori seçin veya "Ana Kategori" olarak işaretleyin.')).toBe(true);
  expect(patch).not.toHaveBeenCalled();
});

it('silme onay ister, silinen seçiliyse ilk kategori seçilir; hata bildirilir', async () => {
  await ac();
  del.mockImplementationOnce(() => { kayitlar = kayitlar.filter((k) => k.id !== 1 && k.ust_kategori !== 1); return Promise.resolve({}); });
  await tikla(bul('Sil'));
  expect(metinVar('"Kadın Sağlığı" kategorisi silinecek.')).toBe(true);
  expect(del).not.toHaveBeenCalled();
  await tikla(bul('Evet, Sil'));
  expect(del).toHaveBeenCalledWith('/api/products/danisma/1/');
  expect(metinVar('Bu ana kategoriye henüz alt kategori eklenmedi.')).toBe(true);
  del.mockRejectedValueOnce({ response: { data: { detail: 'Kullanımda.' } } });
  await tikla(bul('Sil')); await tikla(bul('Evet, Sil'));
  expect(error).toHaveBeenCalledWith('Kullanımda.');
});
