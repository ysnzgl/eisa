import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({
  listUrunSponsorluklari: vi.fn(), createUrunSponsorlugu: vi.fn(), updateUrunSponsorlugu: vi.fn(),
  deleteUrunSponsorlugu: vi.fn(), getUrunSponsorlukRaporu: vi.fn(), getUrunKutusuEnvanteri: vi.fn(),
  listSponsorshipTariffs: vi.fn(), listSponsorshipRegions: vi.fn(), uploadMedia: vi.fn(), get: vi.fn(),
}));
vi.mock('../../../services/urunSponsorluk', () => ({
  listUrunSponsorluklari: m.listUrunSponsorluklari, createUrunSponsorlugu: m.createUrunSponsorlugu,
  updateUrunSponsorlugu: m.updateUrunSponsorlugu, deleteUrunSponsorlugu: m.deleteUrunSponsorlugu,
  getUrunSponsorlukRaporu: m.getUrunSponsorlukRaporu, getUrunKutusuEnvanteri: m.getUrunKutusuEnvanteri,
}));
vi.mock('../../../services/dooh', () => ({
  listSponsorshipTariffs: m.listSponsorshipTariffs, listSponsorshipRegions: m.listSponsorshipRegions, uploadMedia: m.uploadMedia,
}));
vi.mock('../../../services/lookups', () => ({ getIller: vi.fn().mockResolvedValue([]), getIlceler: vi.fn().mockResolvedValue([]) }));
vi.mock('../../../services/api', () => ({ http: { get: m.get }, humanError: (e) => e?.message || 'hata' }));
vi.mock('vue-sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import UrunSponsorluklari from '../UrunSponsorluklari.vue';

const kayit = {
  id: 'c1', name: 'Magnezyum Ocak', advertiser_name: 'Sponsor A.Ş.', status: 'ACTIVE', effective_state: 'ACTIVE',
  sponsorluk_tarifesi: 5, tarife_snapshot: { ad: 'CPM', brut_bedel: '250.00', kdv_orani: 20 }, bolge: null,
  start_date: '2026-12-01T00:00:00+03:00', end_date: '2026-12-31T00:00:00+03:00',
  hedef_gosterim: 20000, hedef_tipi: 'TUMU', hedef_iller: [], hedef_ilceler: [], hedef_eczaneler: [], hedef_ilce_detaylari: [],
  urunler: [{ id: 'u1', ad: 'Mg 30 Tablet', gorsel_url: 'https://cdn.test/1.png', object_key: 'ads/1.png', etken_maddeler: [3], aktif: true }],
  sayac: { hedef_gosterim: 20000, gosterim: 5000, bonus_gosterim: 10, secilme: 6000, tiklama: 50, beklenen_gosterim: 8000, teslimat_hizi: 0.625, ilerleme: 0.25, tiklama_orani: 0.01 },
};

const $ = (sel) => document.body.querySelector(sel);
const $$ = (sel) => [...document.body.querySelectorAll(sel)];
const butonBul = (metin) => $$('button').find((b) => b.textContent.trim().includes(metin));
async function tikla(el) { el.click(); await flushPromises(); }

describe('Ürün Kutucuğu Sponsorluk ekranı', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    Object.values(m).forEach((fn) => fn.mockReset());
    m.listUrunSponsorluklari.mockResolvedValue({ data: [kayit] });
    m.listSponsorshipTariffs.mockResolvedValue({ data: [
      { id: 5, ad: 'CPM', tur: 'URUN_KUTUSU', brut_bedel: '250.00', kdv_orani: 20 },
      { id: 6, ad: 'Eczane paketi', tur: 'ECZANE', brut_bedel: '9000.00', kdv_orani: 20 },
    ] });
    m.listSponsorshipRegions.mockResolvedValue({ data: [] });
    m.get.mockResolvedValue({ data: [] });
    m.getUrunKutusuEnvanteri.mockResolvedValue({ data: { eczane_sayisi: 3, son_30_gun_qr: 300, gunluk_ortalama_qr: 10, gorunurluk_orani: 0.8, tahmini_kapasite: 1200, diger_taahhut: 200, satilabilir: 1000 } });
    m.updateUrunSponsorlugu.mockResolvedValue({ data: kayit });
  });

  it('listede teslimat ilerlemesini ve geride kalan sponsorluğu gösterir', async () => {
    const wrapper = mount(UrunSponsorluklari, { attachTo: document.body });
    await flushPromises();
    const satir = wrapper.find('tbody tr').text();
    expect(satir).toContain('Magnezyum Ocak');
    expect(satir).toContain('5.000 / 20.000');
    expect(satir).toContain('Geride');
    expect(wrapper.text()).toContain('Teslimatı Geride');
    wrapper.unmount();
  });

  it('düzenlemede yalnız ürün kutucuğu tarifelerini ve KDV dahil tutarı gösterir; hedefleme doğrulanır ve payload gönderilir', async () => {
    const wrapper = mount(UrunSponsorluklari, { attachTo: document.body });
    await flushPromises();
    await tikla($('button[aria-label="Düzenle"]'));

    const tarifeSecenekleri = $$('#us-tarife option').map((o) => o.textContent);
    expect(tarifeSecenekleri.some((t) => t.includes('CPM'))).toBe(true);
    expect(tarifeSecenekleri.some((t) => t.includes('Eczane paketi'))).toBe(false);
    expect($('.us-price').textContent).toContain('5.000,00 TL');
    expect($('.us-price').textContent).toContain('833,33 TL');

    await tikla(butonBul('İleri'));
    expect($('.us-urun').textContent).toContain('Mg 30 Tablet');
    await tikla(butonBul('İleri'));
    await tikla(butonBul('Seçili eczaneler'));
    await tikla(butonBul('İleri'));
    expect($('[role="alert"]').textContent).toContain('En az bir eczane seçin.');

    await tikla(butonBul('Tüm eczaneler'));
    await new Promise((r) => setTimeout(r, 450));
    await flushPromises();
    expect(m.getUrunKutusuEnvanteri).toHaveBeenCalledWith(expect.objectContaining({ hedef_tipi: 'TUMU', haric: 'c1' }));
    expect($('.us-envanter').textContent).toContain('Satılabilir gösterim');
    expect($('.us-uyari')).not.toBeNull();

    await tikla(butonBul('İleri'));
    expect($('.us-serit').textContent).toContain('Sponsorlu');
    await tikla(butonBul('Kaydet'));
    expect(m.updateUrunSponsorlugu).toHaveBeenCalledWith('c1', expect.objectContaining({
      hedef_tipi: 'TUMU', hedef_gosterim: 20000, bolge: null, hedef_eczaneler: [], sponsorluk_tarifesi: 5,
      urunler: [{ id: 'u1', ad: 'Mg 30 Tablet', gorsel_url: 'https://cdn.test/1.png', object_key: 'ads/1.png', etken_maddeler: [3], aktif: true }],
    }));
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
    const tarife = $('#us-tarife');
    tarife.value = '5';
    tarife.dispatchEvent(new Event('change'));
    await flushPromises();
    await tikla(butonBul('İleri'));
    await tikla(butonBul('İleri'));
    expect($('[role="alert"]').textContent).toContain('Her ürünün görseli olmalı.');
    expect(m.createUrunSponsorlugu).not.toHaveBeenCalled();
    wrapper.unmount();
  });
});