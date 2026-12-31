import { flushPromises, mount } from '@vue/test-utils';
import { createMemoryHistory, createRouter } from 'vue-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as XLSX from 'xlsx';

const { get, post, patch, del, error, warning, success } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), patch: vi.fn(), del: vi.fn(), error: vi.fn(), warning: vi.fn(), success: vi.fn() }));
vi.mock('../src/services/api', () => ({ http: { get, post, patch, delete: del } }));
vi.mock('vue-sonner', () => ({ toast: { success, error, warning } }));
import { excelSatirlari } from '../src/composables/useIcerikYonetimi';
import IcerikYonetimi from '../src/sayfalar/IcerikYonetimi.vue';

let wrapper, icerikler;
const bul = (metin, kok = document) => [...kok.querySelectorAll('button')].find((b) => b.textContent.trim() === metin);
const pencere = () => document.querySelector('dialog[open]');
const tikla = async (el) => { el.click(); await flushPromises(); };
const metinVar = (m) => document.body.textContent.includes(m);
function alan(etiket) { const l = [...(pencere() ?? document).querySelectorAll('label')].find((x) => x.textContent.trim().startsWith(etiket)); return l.control ?? document.getElementById(l.htmlFor) ?? l.querySelector('input'); }
async function yaz(etiket, deger) { const el = alan(etiket); el.value = deger; el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input')); await flushPromises(); }
async function isaretle(etiket, deger) { const el = alan(etiket); el.checked = deger; el.dispatchEvent(new Event('change')); await flushPromises(); }
const satirSayisi = () => document.querySelectorAll('tbody tr').length;

async function ac() {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/admin/content-management', component: IcerikYonetimi }] });
  await router.push('/admin/content-management'); await router.isReady();
  wrapper = mount(IcerikYonetimi, { global: { plugins: [router] }, attachTo: document.body });
  await flushPromises();
}

beforeEach(() => {
  icerikler = Array.from({ length: 17 }, (_, i) => ({ id: i + 1, baslik: i === 0 ? 'İyi Uyku' : `Başlık ${i + 1}`, metin: `Metin ${i + 1}`, aktif: i % 2 === 0, kategori: i < 3 ? 7 : null, updated_at: '2026-12-01T10:00:00Z' }));
  get.mockReset().mockImplementation((yol) => Promise.resolve({ data: yol === '/api/products/categories/' ? [{ id: 7, ad: 'Uyku', ikon: 'fa-solid fa-moon' }] : { results: icerikler.map((x) => ({ ...x })) } }));
  post.mockReset().mockResolvedValue({ data: {} }); patch.mockReset().mockResolvedValue({ data: {} }); del.mockReset().mockResolvedValue({});
  error.mockReset(); warning.mockReset(); success.mockReset();
});
afterEach(() => { wrapper?.unmount(); wrapper = null; document.body.innerHTML = ''; });

it('15 kayıtlık sayfalar, arama, kategori ve durum süzgeci ile Temizle çalışır', async () => {
  await ac();
  expect(satirSayisi()).toBe(15); expect(metinVar('17 içerik')).toBe(true);
  await tikla(bul('Sonraki'));
  expect(satirSayisi()).toBe(2);
  await yaz('Ara', 'iyi');
  expect(satirSayisi()).toBe(1); expect(metinVar('1 içerik (17 toplam)')).toBe(true);
  await yaz('Ara', 'yok böyle');
  expect(metinVar('Sonuç bulunamadı.')).toBe(true);
  await tikla(bul('Temizle'));
  await yaz('Kategori', '7'); await yaz('Durum', 'pasif');
  expect(satirSayisi()).toBe(1); expect(metinVar('Başlık 2')).toBe(true);
  await tikla(bul('Temizle'));
  expect(satirSayisi()).toBe(15);
});

it('durum düğmesi hemen değiştirir, hata olursa geri alır', async () => {
  await ac();
  patch.mockRejectedValueOnce(new Error('ağ'));
  const ilk = document.querySelector('tbody tr');
  await tikla(bul('Aktif', ilk));
  expect(patch).toHaveBeenCalledWith('/api/campaigns/v2/idle-contents/1/', { aktif: false });
  expect(error).toHaveBeenCalledWith('Durum güncellenemedi.');
  expect(bul('Aktif', ilk)).toBeTruthy();
  await tikla(bul('Aktif', ilk));
  expect(bul('Pasif', ilk)).toBeTruthy();
});

it('yeni içerik doğrulanır, TR/EN alanlar ve kategori kaydedilir; sunucu hatası gösterilir', async () => {
  await ac();
  await tikla(bul('Yeni İçerik'));
  await tikla(bul('Kaydet'));
  expect(warning).toHaveBeenCalledWith('Başlık zorunludur.');
  await yaz('Başlık *', ' Su için ');
  await tikla(bul('Kaydet'));
  expect(warning).toHaveBeenLastCalledWith('Metin zorunludur.');
  await yaz('Metin *', 'x'.repeat(301));
  expect(metinVar('Metin * (301/300)')).toBe(true);
  await tikla(bul('Kaydet'));
  expect(warning).toHaveBeenLastCalledWith('Metin en fazla 300 karakter olabilir.');
  await yaz('Metin *', 'Günde 2 litre.'); await yaz('Başlık (İngilizce)', 'Drink water'); await yaz('Kategori', '7');
  await isaretle('Aktif — kiosk', false);
  post.mockRejectedValueOnce({ response: { data: { baslik: ['Bu başlık zaten var.'] } } });
  await tikla(bul('Kaydet'));
  expect(error).toHaveBeenCalledWith('Bu başlık zaten var.');
  await tikla(bul('Kaydet'));
  expect(post).toHaveBeenLastCalledWith('/api/campaigns/v2/idle-contents/', { baslik: 'Su için', baslik_en: 'Drink water', metin: 'Günde 2 litre.', metin_en: '', aktif: false, kategori: 7 });
  expect(success).toHaveBeenCalledWith('İçerik oluşturuldu.');
  expect(bul('Kaydet')).toBeFalsy();
});

it('düzenleme mevcut değerlerle açılır ve PATCH gönderir', async () => {
  await ac();
  await tikla(bul('Düzenle', document.querySelector('tbody tr')));
  expect(alan('Başlık *').value).toBe('İyi Uyku'); expect(alan('Kategori').value).toBe('7');
  await tikla(bul('Kaydet'));
  expect(patch).toHaveBeenCalledWith('/api/campaigns/v2/idle-contents/1/', { baslik: 'İyi Uyku', baslik_en: '', metin: 'Metin 1', metin_en: '', aktif: true, kategori: 7 });
});

it('tek ve toplu silme onay ister', async () => {
  await ac();
  await tikla(bul('Sil', document.querySelector('tbody tr')));
  expect(pencere().textContent).toContain('"İyi Uyku" başlıklı içeriği silmek');
  await tikla(bul('Sil', pencere()));
  expect(del).toHaveBeenCalledWith('/api/campaigns/v2/idle-contents/1/');
  del.mockClear();
  await isaretle('Bu sayfadakilerin tümünü seç', true);
  expect(bul('15 Öğe Sil')).toBeTruthy();
  await tikla(bul('15 Öğe Sil'));
  expect(pencere().textContent).toContain('Seçili 15 içerik kalıcı olarak silinecek.');
  expect(del).not.toHaveBeenCalled();
  await tikla(bul('Evet, Sil', pencere()));
  expect(del).toHaveBeenCalledTimes(15);
  expect(success).toHaveBeenCalledWith('15 içerik silindi.');
});

it('Excel satırlarını denetler: tek hatalı satır bütün yüklemeyi durdurur', () => {
  expect(excelSatirlari([{ Baslik: ' A ', METIN: 'b' }, { 'başlık': 'C', metin: 'd' }]).gecerli).toEqual([{ baslik: 'A', metin: 'b', aktif: true }, { baslik: 'C', metin: 'd', aktif: true }]);
  const { hatalar } = excelSatirlari([{ baslik: 'A', metin: '' }, { baslik: 'x'.repeat(101), metin: 'b' }, { baslik: 'A', metin: 'y'.repeat(301) }]);
  expect(hatalar).toEqual(['Satır 2: Başlık veya metin boş.', 'Satır 3: Başlık 100 karakterden uzun.', 'Satır 4: Metin 300 karakterden uzun.']);
});

it('Excel dosyasındaki içerikleri aktif olarak oluşturur', async () => {
  await ac();
  await tikla(bul('İçe Aktar'));
  expect(bul('İçe Aktar', pencere()).disabled).toBe(true);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet([{ baslik: 'Bir', metin: 'Bir metin' }, { baslik: 'İki', metin: 'İki metin' }]), 'İçerikler');
  const dosya = new File([XLSX.write(wb, { type: 'array', bookType: 'xlsx' })], 'icerik.xlsx');
  const girdi = pencere().querySelector('input[type="file"]');
  Object.defineProperty(girdi, 'files', { value: [dosya], configurable: true });
  girdi.dispatchEvent(new Event('change')); await flushPromises();
  await tikla(bul('İçe Aktar', pencere()));
  await vi.waitFor(() => expect(success).toHaveBeenCalledWith('2 içerik başarıyla içe aktarıldı.'));
  expect(post.mock.calls.map((c) => c[1])).toEqual([{ baslik: 'Bir', metin: 'Bir metin', aktif: true }, { baslik: 'İki', metin: 'İki metin', aktif: true }]);
});
