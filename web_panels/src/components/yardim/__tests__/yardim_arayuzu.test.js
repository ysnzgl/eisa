/**
 * Yardım arayüzü — ekran yardımı çekmecesi (YardimCekmecesi) ve Yardım Merkezi.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';
import { mount, flushPromises } from '@vue/test-utils';
import { createRouter, createMemoryHistory, RouterView } from 'vue-router';
import { createPinia, setActivePinia } from 'pinia';

vi.mock('../../../services/api', () => ({
  http: { defaults: { baseURL: '' }, get: vi.fn(), post: vi.fn() },
  login: vi.fn(),
  logout: vi.fn(),
}));
const { listBlokTipleri } = vi.hoisted(() => ({ listBlokTipleri: vi.fn(() => Promise.resolve([])) }));
vi.mock('../../../services/website', () => ({ listBlokTipleri }));

import YardimCekmecesi from '../YardimCekmecesi.vue';
import YardimMerkezi from '../../../views/YardimMerkezi.vue';
import { useAuthStore } from '../../../stores/auth';
import { YENILIKLER } from '../../../data/yardim/yenilikler';

let wrapper;
afterEach(() => { wrapper?.unmount(); document.body.innerHTML = ''; vi.clearAllMocks(); });

async function kur(bilesen, yol, rol) {
  setActivePinia(createPinia());
  useAuthStore().role = rol;
  const bos = { render: () => null };
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/ekran', component: bilesen, meta: { yardim: ['panel-temelleri'] } },
      { path: '/yonetici-ekrani', component: bilesen, meta: { yardim: ['dashboard'] } },
      { path: '/pharmacist/yardim', component: bilesen },
      { path: '/admin/yardim', component: bilesen },
      { path: '/admin/web-sitesi/yardim', component: bilesen },
      { path: '/:yol(.*)*', component: bos },
    ],
  });
  router.push(yol);
  await router.isReady();
  wrapper = mount(defineComponent({ render: () => h(RouterView) }), { global: { plugins: [router] }, attachTo: document.body });
  await flushPromises();
  return router;
}
const cekmece = () => wrapper.findComponent(YardimCekmecesi);
const govde = () => document.body.textContent;
const pencere = () => document.body.querySelector('[role="dialog"]');
const dugme = (metin) => [...document.body.querySelectorAll('button')].find((b) => b.textContent.includes(metin));
async function yaz(deger) {
  const girdi = document.body.querySelector('input[type="search"]');
  girdi.value = deger;
  girdi.dispatchEvent(new Event('input'));
  await flushPromises();
}

describe('YardimCekmecesi', () => {
  it('görülmemiş yeniliği duyurur; çekmece kapanınca görüldü sayılır', async () => {
    await kur(YardimCekmecesi, '/ekran', 'pharmacist');
    expect(cekmece().vm.yeniVar).toBe(true);

    cekmece().vm.ac();
    await flushPromises();
    expect(govde()).toContain('Yeni: Her ekranda yardım');

    dugme('Kapat').click();
    await flushPromises();
    expect(cekmece().vm.yeniVar).toBe(false);
    expect(localStorage.getItem('eisa-yardim-son-gorulen')).toBe(YENILIKLER[0].tarih);
  });

  it('bulunulan rotanın konusunu açar; rolün göremediği konu yerine yardım kullanımını gösterir', async () => {
    const router = await kur(YardimCekmecesi, '/ekran', 'pharmacist');
    cekmece().vm.ac();
    await flushPromises();
    expect(pencere().getAttribute('aria-label')).toBe('Yardım — Panelin temelleri');
    expect(govde()).toContain('Oturumu nasıl kapatırım?');

    await router.push('/yonetici-ekrani');
    await flushPromises();
    expect(pencere()).toBeNull();
    cekmece().vm.ac();
    await flushPromises();
    expect(pencere().getAttribute('aria-label')).toBe('Yardım — Yardım nasıl kullanılır?');
  });

  it('aramadan seçilen konu aynı çekmecede, eşleşen sorusu açık gelir; ekran yardımına dönülebilir', async () => {
    await kur(YardimCekmecesi, '/ekran', 'pharmacist');
    cekmece().vm.ac();
    await flushPromises();

    await yaz('başka bir konuyu ara');
    dugme('Yardım nasıl kullanılır?').click();
    await flushPromises();
    const acik = [...document.body.querySelectorAll('details[open] > summary')].map((s) => s.textContent);
    expect(acik).toEqual(['Başka bir konuyu nasıl ararım?']);

    dugme('Bu ekranın yardımına dön').click();
    await flushPromises();
    expect(pencere().getAttribute('aria-label')).toBe('Yardım — Panelin temelleri');
  });
});

describe('YardimMerkezi', () => {
  it('adresteki konu açılır; rolün göremediği konu açılmaz, başlangıç gösterilir', async () => {
    const router = await kur(YardimMerkezi, '/pharmacist/yardim#panel-temelleri', 'pharmacist');
    expect(wrapper.find('article').text()).toContain('Oturumu nasıl kapatırım?');
    expect(wrapper.text()).not.toContain('Dashboard');
    expect(listBlokTipleri).not.toHaveBeenCalled();

    await router.push('/pharmacist/yardim#dashboard');
    await flushPromises();
    expect(wrapper.find('article').exists()).toBe(false);
    expect(wrapper.text()).toContain('Yenilikler');
  });

  it('arama sonucuna tıklanınca konu açılır ve eşleşen soru açık gelir', async () => {
    await kur(YardimMerkezi, '/admin/web-sitesi/yardim', 'editor');
    expect(listBlokTipleri).toHaveBeenCalledTimes(1);

    await yaz('OTURUMU KAPAT');
    await wrapper.find('.yardim-sonuc').trigger('click');
    await flushPromises();
    expect(wrapper.find('article h2').text()).toContain('Panelin temelleri');
    expect(wrapper.findAll('details[open] > summary').map((s) => s.text())).toEqual(['Oturumu nasıl kapatırım?']);
  });
});
