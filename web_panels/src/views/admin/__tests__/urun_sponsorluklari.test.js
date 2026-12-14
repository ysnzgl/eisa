import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({
  listUrunKutusuKampanyalari: vi.fn(), createUrunKutusuKampanyasi: vi.fn(), updateUrunKutusuKampanyasi: vi.fn(),
  deleteUrunKutusuKampanyasi: vi.fn(), getUrunKutusuRaporu: vi.fn(), uploadMedia: vi.fn(), get: vi.fn(),
}));
vi.mock('../../../services/urunSponsorluk', () => ({
  listUrunKutusuKampanyalari: m.listUrunKutusuKampanyalari, createUrunKutusuKampanyasi: m.createUrunKutusuKampanyasi,
  updateUrunKutusuKampanyasi: m.updateUrunKutusuKampanyasi, deleteUrunKutusuKampanyasi: m.deleteUrunKutusuKampanyasi,
  getUrunKutusuRaporu: m.getUrunKutusuRaporu,
}));
vi.mock('../../../services/dooh', () => ({ uploadMedia: m.uploadMedia }));
vi.mock('../../../services/lookups', () => ({ getIller: vi.fn().mockResolvedValue([{ id: 38, ad: 'Kayseri' }]), getIlceler: vi.fn().mockResolvedValue([]) }));
vi.mock('../../../services/api', () => ({ http: { get: m.get }, humanError: (e) => e?.message || 'hata' }));
vi.mock('vue-sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import UrunSponsorluklari from '../UrunSponsorluklari.vue';

const kayit = {
  id: 'c1', name: 'Magnezyum Ocak', sponsor_adi: 'Sponsor A.Ş.', is_active: true,
  start_at: '2026-01-01T00:00:00+03:00', end_at: '2099-12-31T00:00:00+03:00',
  target_pharmacies: [], target_iller: [38], target_ilceler: [], hedef_ilce_detaylari: [],
  urunler: [{ id: 'u1', ad: 'Mg 30 Tablet', gorsel_url: 'https://cdn.test/1.png', object_key: 'ads/1.png', etken_maddeler: [3], aktif: true }],
  sayac: { uygun_oturum: 900, secilme: 600, gosterim: 520, tiklama: 13, kutu_payi: 0.6667, tiklama_orani: 0.025 },
};

const $ = (sel) => document.body.querySelector(sel);
const $$ = (sel) => [...document.body.querySelectorAll(sel)];
const butonBul = (metin) => $$('button').find((b) => b.textContent.trim().includes(metin));
async function tikla(el) { el.click(); await flushPromises(); }

describe('Ürün Kutucuğu Sponsorluk ekranı (eczane paneli)', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    Object.values(m).forEach((fn) => fn.mockReset());
    m.listUrunKutusuKampanyalari.mockResolvedValue({ data: [kayit] });
    m.get.mockResolvedValue({ data: [] });
    m.updateUrunKutusuKampanyasi.mockResolvedValue({ data: kayit });
  });

  it('listede tarife/paket olmadan gösterim ve tıklama takibini gösterir', async () => {
    const wrapper = mount(UrunSponsorluklari, { attachTo: document.body });
    await flushPromises();
    const satir = wrapper.find('tbody tr').text();
    expect(satir).toContain('Magnezyum Ocak');
    expect(satir).toContain('520');
    expect(satir).toContain('kutu payı %66,7');
    expect(satir).toContain('Yayında');
    expect(wrapper.text()).not.toMatch(/tarife|paket|hedef gösterim/i);
    wrapper.unmount();
  });

  it('hedef seçilmeden hedefleme adımı geçilemez ve kayıt gönderilmez', async () => {
    m.listUrunKutusuKampanyalari.mockResolvedValue({ data: [{ ...kayit, target_iller: [] }] });
    const wrapper = mount(UrunSponsorluklari, { attachTo: document.body });
    await flushPromises();
    await tikla($('button[aria-label="Düzenle"]'));
    expect($('#us-tarife')).toBeNull();
    await tikla(butonBul('İleri'));
    expect($('.us-urun').textContent).toContain('Mg 30 Tablet');
    await tikla(butonBul('İleri'));
    await tikla(butonBul('İleri'));
    expect($('[role="alert"]').textContent).toContain('En az bir hedef seçin');
    await tikla(butonBul('Kaydet'));
    expect(m.updateUrunKutusuKampanyasi).not.toHaveBeenCalled();
    wrapper.unmount();
  });
  it('kayıt payloadı tarife, paket veya hedef gösterim alanı içermez', async () => {
    const wrapper = mount(UrunSponsorluklari, { attachTo: document.body });
    await flushPromises();
    await tikla($('button[aria-label="Düzenle"]'));
    await tikla(butonBul('Kaydet'));
    expect(m.updateUrunKutusuKampanyasi).toHaveBeenCalledTimes(1);
    const [id, payload] = m.updateUrunKutusuKampanyasi.mock.calls[0];
    expect(id).toBe('c1');
    expect(payload).toEqual(expect.objectContaining({
      name: 'Magnezyum Ocak', sponsor_adi: 'Sponsor A.Ş.', is_active: true, target_iller: [38],
      urunler: [{ id: 'u1', ad: 'Mg 30 Tablet', gorsel_url: 'https://cdn.test/1.png', object_key: 'ads/1.png', etken_maddeler: [3], aktif: true }],
    }));
    expect(Object.keys(payload)).not.toEqual(expect.arrayContaining(['sponsorluk_tarifesi']));
    expect(payload).not.toHaveProperty('hedef_gosterim');
    expect($('.us-modal')).toBeNull();
    wrapper.unmount();
  });

  it('yeni kayıtta görsel yüklenmeden ürün adımı geçilemez', async () => {
    const wrapper = mount(UrunSponsorluklari, { attachTo: document.body });
    await flushPromises();
    await tikla(butonBul('Yeni Ürün Sponsorluğu'));
    const ad = $('#us-ad');
    ad.value = 'Yeni kampanya';
    ad.dispatchEvent(new Event('input'));
    await flushPromises();
    await tikla(butonBul('İleri'));
    await tikla(butonBul('İleri'));
    expect($('[role="alert"]').textContent).toContain('Her ürünün görseli olmalı.');
    expect(m.createUrunKutusuKampanyasi).not.toHaveBeenCalled();
    wrapper.unmount();
  });
});