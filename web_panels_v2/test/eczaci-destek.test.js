import { flushPromises, mount } from '@vue/test-utils';
import { createMemoryHistory, createRouter } from 'vue-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const { get, post, success, error } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), success: vi.fn(), error: vi.fn() }));
vi.mock('../src/services/api', () => ({ http: { get, post } }));
vi.mock('../src/router', () => ({ default: { resolve: (y) => ({ fullPath: y, meta: {} }) } }));
// Başka grupların yarım kalmış bileşenleri bu testleri bozmasın; bu sayfalar onları kullanmaz.
vi.mock('../src/ui/katalog/kiosk.js', () => ({}));
vi.mock('../src/ui/katalog/icerik.js', () => ({}));
vi.mock('../src/ui/katalog/sponsorluk.js', () => ({}));
vi.mock('../src/ui/katalog/eczanesponsor.js', () => ({}));
vi.mock('../src/ui/katalog/yonetim.js', () => ({}));
vi.mock('../src/ui/katalog/websitesi.js', () => ({}));
vi.mock('vue-sonner', () => ({ toast: { success, error } }));
import EczaciDestek from '../src/sayfalar/EczaciDestek.vue';
import EczaciDuyurular from '../src/sayfalar/EczaciDuyurular.vue';
import Alan from '../src/ui/temel/Alan.vue';
import AramaliSecim from '../src/ui/temel/AramaliSecim.vue';
import Dugme from '../src/ui/temel/Dugme.vue';

const PARAMETRELER = [
  { id: 1, grup: 'TALEP_TURU', ad: 'Arıza' }, { id: 2, grup: 'ALAN', ad: 'Kiosk', kod: 'KIOSK' }, { id: 3, grup: 'ALAN', ad: 'Portal', kod: 'PORTAL' },
  { id: 4, grup: 'ALT_KONU', ad: 'Cihaz', kod: 'KIOSK_CIHAZ', ust_parametre_id: 2 }, { id: 5, grup: 'ALT_KONU', ad: 'Giriş', kod: 'GIRIS', ust_parametre_id: 3 },
];
const TALEP = { id: 9, talep_no: 'DT-9', talep_turu_ad: 'Arıza', alan_ad: 'Kiosk', alt_konu_ad: 'Cihaz', durum_kod: 'YANITLANDI', durum_ad: 'Yanıtlandı', olusturan_adi: 'Ayşe', olusturulma_tarihi: '2026-12-01T10:00:00Z', son_hareket_tarihi: '2026-12-02T10:00:00Z' };
const AYRINTI = { ...TALEP, aciklama: 'Yazıcı çalışmıyor', yorumlar: [{ id: 1, yazar_adi: 'Destek', yazar_rol: 'superadmin', yorum_metni: 'Bakıyoruz', olusturulma_tarihi: '2026-12-02T10:00:00Z' }] };
let wrapper;
const dugme = (metin) => wrapper.findAllComponents(Dugme).filter((d) => d.text() === metin).at(-1);
const alan = (bas) => wrapper.findAllComponents(Alan).find((a) => a.props('etiket').startsWith(bas));
const talepCagrilari = () => get.mock.calls.filter(([u]) => u === '/api/destek/talepler/').map(([, c]) => c.params);
async function ac(Sayfa) {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/', component: Sayfa }] });
  await router.push('/'); await router.isReady();
  wrapper = mount(Sayfa, { global: { plugins: [router] } });
  await flushPromises();
}

beforeEach(() => {
  document.body.innerHTML = '';
  get.mockReset().mockImplementation(async (yol) => {
    if (yol === '/api/destek/parametreler/') return { data: PARAMETRELER };
    if (yol === '/api/destek/talepler/') return { data: { results: [TALEP], count: 25 } };
    if (yol === '/api/destek/talepler/9/') return { data: AYRINTI };
    if (yol === '/api/pharmacies/me/dashboard/') return { data: { kiosklar: [{ id: 7, ad: 'Giriş' }, { id: 8, ad: 'Arka' }] } };
    return { data: [] };
  });
  post.mockReset().mockResolvedValue({ data: {} }); success.mockReset(); error.mockReset();
});
afterEach(() => { wrapper?.unmount(); wrapper = null; });

it('açık talepleri listeler, durum ve sayfa değişince yeniden ister', async () => {
  await ac(EczaciDestek);
  expect(talepCagrilari()[0]).toEqual({ page: 1, page_size: 20, durum_kategori: 'acik' });
  expect(wrapper.text()).toContain('DT-9');
  await dugme('Sonraki').trigger('click'); await flushPromises();
  expect(talepCagrilari().at(-1)).toEqual({ page: 2, page_size: 20, durum_kategori: 'acik' });
  await dugme('Tümü').trigger('click'); await flushPromises();
  expect(talepCagrilari().at(-1)).toEqual({ page: 1, page_size: 20 });
});

it('yeni talepte zorunlu alanları ve birden çok kioskta kiosk seçimini ister', async () => {
  await ac(EczaciDestek);
  await dugme('Yeni Talep').trigger('click'); await flushPromises();
  await dugme('Talebi Gönder').trigger('click');
  expect(error).toHaveBeenCalledWith('Lütfen zorunlu alanları doldurun.');
  await alan('Talep Türü').find('select').setValue('1');
  await alan('İlgili Alan').find('select').setValue('2'); await flushPromises();
  expect(alan('Alt Konu').findAll('option').map((o) => o.text())).toEqual(['Seçin...', 'Cihaz']);
  await alan('Alt Konu').find('select').setValue('4');
  await alan('Açıklama').find('textarea').setValue('Ekran donuyor');
  expect(wrapper.findComponent(AramaliSecim).props('etiket')).toBe('İlgili Kiosk *');
  await dugme('Talebi Gönder').trigger('click');
  expect(error).toHaveBeenCalledTimes(2);
  wrapper.findComponent(AramaliSecim).vm.$emit('update:modelValue', 8); await flushPromises();
  await dugme('Talebi Gönder').trigger('click'); await flushPromises();
  expect(post).toHaveBeenCalledWith('/api/destek/talepler/', { talep_turu_id: 1, alan_id: 2, alt_konu_id: 4, kiosk_id: 8, aciklama: 'Ekran donuyor' });
  expect(success).toHaveBeenCalledWith('Talebiniz oluşturuldu.');
  await alan('Açıklama').find('textarea').setValue('x'.repeat(1200)); await flushPromises();
  expect(alan('Açıklama').props('modelValue')).toHaveLength(1000);
});

it('yazışmayı gösterir, yanıt gönderir; kapalı talepte yanıt alanı yoktur', async () => {
  await ac(EczaciDestek);
  await dugme('Aç').trigger('click'); await flushPromises();
  expect(document.body.textContent).toContain('Yazıcı çalışmıyor');
  expect(document.body.textContent).toContain('e-isa Destek');
  expect(dugme('Gönder').attributes('disabled')).toBeDefined();
  await alan('Yanıtınız').find('textarea').setValue('  Teşekkürler '); await flushPromises();
  await dugme('Gönder').trigger('click'); await flushPromises();
  expect(post).toHaveBeenCalledWith('/api/destek/talepler/9/yorum-ekle/', { yorum_metni: 'Teşekkürler' });
  expect(success).toHaveBeenCalledWith('Yanıtınız gönderildi.');
  get.mockImplementation(async (yol) => (yol === '/api/destek/talepler/9/' ? { data: { ...AYRINTI, durum_kod: 'KAPATILDI' } } : { data: { results: [TALEP], count: 1 } }));
  await dugme('Aç').trigger('click'); await flushPromises();
  expect(document.body.textContent).toContain('Bu talep kapatılmıştır.');
  expect(dugme('Gönder')).toBeUndefined();
});

it('duyurularda yalnız genel duyuruları gösterir ve okundu işaretler', async () => {
  get.mockReset().mockResolvedValue({ data: [
    { id: 1, kind: 'GENERAL', severity: 'ACTION_REQUIRED', title: 'Bakım', message: 'Gece bakım var', occurrence_date: '2026-12-10', is_read: false },
    { id: 2, kind: 'SYSTEM', severity: 'INFO', title: 'Nöbet', message: 'Nöbet girin', occurrence_date: '2026-12-10', is_read: false },
  ] });
  await ac(EczaciDuyurular);
  expect(get).toHaveBeenCalledWith('/api/announcements/me/active/', { params: { include_read: true }, __silent: true });
  expect(wrapper.text()).toContain('İşlem gerekli');
  expect(wrapper.text()).not.toContain('Nöbet girin');
  await dugme('Okudum').trigger('click'); await flushPromises();
  expect(post).toHaveBeenCalledWith('/api/announcements/1/read/');
  expect(wrapper.text()).toContain('✓ Okundu');
});

it('duyurular alınamazsa tekrar denemeye izin verir', async () => {
  get.mockReset().mockRejectedValueOnce(new Error('ağ')).mockResolvedValue({ data: [] });
  await ac(EczaciDuyurular);
  expect(wrapper.text()).toContain('Duyurular yüklenemedi');
  await dugme('Tekrar dene').trigger('click'); await flushPromises();
  expect(wrapper.text()).toContain('Bugün için genel duyuru yok.');
});
