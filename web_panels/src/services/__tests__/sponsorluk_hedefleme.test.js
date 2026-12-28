/**
 * Sponsorluk hedeflemesi (eczane/il/ilçe/bölge) — panel testleri.
 *
 *   - HedeflemeSecici: seçenekleri yükler, v-model güncellemesi, boş hedef notu
 *   - KioskSponsorship: hedeflemeyle gelen atama etiketlenir, kaldırılamaz; kapasite uyarısı
 *   - SponsorshipDefinitions: hedef varken plan adedi zorunlu, payload hedef + plan içerir
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';

vi.mock('vue-sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() } }));
vi.mock('../../composables/useConfirm.js', () => ({ useConfirm: () => ({ confirm: vi.fn(() => Promise.resolve(true)) }) }));

const m = vi.hoisted(() => ({
  get: vi.fn(),
  getIller: vi.fn(), getIlceler: vi.fn(),
  dooh: {
    listSponsorshipRegions: vi.fn(), listSponsorshipTariffs: vi.fn(), listCampaignsV2: vi.fn(),
    createCampaignV2: vi.fn(), updateCampaignV2: vi.fn(), bulkActionCampaignsV2: vi.fn(),
    createCreative: vi.fn(), uploadMedia: vi.fn(), getCampaignKiosks: vi.fn(),
    getCampaignOtomatikAtamaSorunlari: vi.fn(), assignKiosksToCampaign: vi.fn(),
    listSponsorshipKiosks: vi.fn(), getKioskSponsorships: vi.fn(), putKioskSponsorships: vi.fn(),
    previewKioskSponsorships: vi.fn(), copyKioskSponsorships: vi.fn(), simulateKioskSponsorship: vi.fn(),
    getKioskDayStream: vi.fn(),
  },
}));
vi.mock('../../services/api', () => ({ http: { get: m.get } }));
vi.mock('../../services/lookups', () => ({ getIller: m.getIller, getIlceler: m.getIlceler }));
vi.mock('../../services/dooh', () => m.dooh);
vi.mock('../../services/dooh.js', () => m.dooh);

import HedeflemeSecici from '../../components/shared/HedeflemeSecici.vue';
import KioskSponsorship from '../../views/admin/KioskSponsorship.vue';
import SponsorshipDefinitions from '../../views/admin/SponsorshipDefinitions.vue';

beforeEach(() => {
  vi.clearAllMocks();
  document.body.innerHTML = '';
  m.get.mockResolvedValue({ data: [{ id: 5, ad: 'Merkez Eczanesi', il_adi: 'Kayseri', ilce_adi: 'Melikgazi' }] });
  m.getIller.mockResolvedValue([{ id: 38, ad: 'Kayseri' }]);
  m.getIlceler.mockResolvedValue([{ id: 1, ad: 'Melikgazi', il_id: 38 }]);
  m.dooh.listSponsorshipRegions.mockResolvedValue({ data: [
    { id: 7, ad: 'İç Anadolu', aktif: true, kapsamlar: [{ il_adi: 'Kayseri', ilce_adi: '' }, { il_adi: 'Ankara', ilce_adi: 'Çankaya' }] },
  ] });
});

describe('HedeflemeSecici', () => {
  it('bölge, il, ilçe ve eczane seçeneklerini yükler; boş hedefte notu gösterir', async () => {
    const wrapper = mount(HedeflemeSecici, { props: { bosAciklama: 'Hedef seçilmezse tüm kiosklar.' } });
    await flushPromises();
    expect(m.dooh.listSponsorshipRegions).toHaveBeenCalled();
    expect(wrapper.text()).toContain('Hedef seçilmezse tüm kiosklar.');
    const secenekler = wrapper.findAllComponents({ name: 'EisaMultiLookup' }).map((c) => c.props('options'));
    expect(secenekler[0]).toEqual([{ id: 7, label: 'İç Anadolu', sub: 'Kayseri, Ankara (Çankaya)' }]);
    expect(secenekler[3]).toEqual([{ id: 5, label: 'Merkez Eczanesi', sub: 'Kayseri / Melikgazi' }]);
  });

  it('seçimi ilgili v-model olayıyla bildirir; hedef varken boş notu gizlenir', async () => {
    const wrapper = mount(HedeflemeSecici, { props: { bolgeler: [], bosAciklama: 'BOŞ' } });
    await flushPromises();
    wrapper.findAllComponents({ name: 'EisaMultiLookup' })[0].vm.$emit('update:modelValue', [7]);
    expect(wrapper.emitted('update:bolgeler')[0]).toEqual([[7]]);
    await wrapper.setProps({ bolgeler: [7] });
    expect(wrapper.text()).not.toContain('BOŞ');
  });
});

describe('KioskSponsorship — hedeflemeyle gelen atama', () => {
  beforeEach(() => {
    m.dooh.listSponsorshipKiosks.mockResolvedValue({ data: [{ id: 1, ad: 'Kiosk A', sponsorship_count: 1 }] });
    m.dooh.listCampaignsV2.mockResolvedValue({ data: [] });
    m.dooh.previewKioskSponsorships.mockResolvedValue({ data: { hours: [], items: [], assignments: [] } });
    m.dooh.getKioskSponsorships.mockResolvedValue({ data: {
      kiosk: { id: 1, ad: 'Kiosk A' },
      items: [{ campaign_id: 'c1', campaign_name: 'Bayer', creative_durations: [15], window_start: '08:00',
                window_end: '19:00', count: 20, active_weekdays: [], is_active: true, otomatik: true, plan_ozel: true }],
      otomatik_atama_sorunlari: [{ campaign_id: 'c2', campaign_name: 'Pfizer', detay: [] }],
    } });
  });

  it('Hedefleme etiketi ve özel plan görünür, kaldırma kapalı, kapasite uyarısı listelenir', async () => {
    const wrapper = mount(KioskSponsorship);
    await flushPromises();
    await wrapper.vm.selectKiosk({ id: 1, ad: 'Kiosk A' });
    await flushPromises();
    expect(wrapper.find('.ks-kaynak').text()).toContain('Hedefleme');
    expect(wrapper.find('.ks-kaynak').text()).toContain('özel plan');
    expect(wrapper.find('button.eisa-icon-btn.danger').attributes('disabled')).toBeDefined();
    expect(wrapper.find('.ks-conflict--uyari').text()).toContain('Pfizer');
    wrapper.vm.removeRow(0);
    expect(wrapper.vm.rows).toHaveLength(1);
  });
});

describe('SponsorshipDefinitions — hedefleme ve varsayılan plan', () => {
  const kampanya = {
    id: 'k1', name: 'Bayer Kış', advertiser_name: 'Bayer', status: 'ACTIVE', effective_state: 'ACTIVE',
    start_date: '2026-12-01T00:00:00+03:00', end_date: '2027-01-01T00:00:00+03:00',
    sponsorluk_tarifesi: 3, bolge: null, creatives: [{ id: 'cr1', name: 'Görsel', duration_seconds: 15, media_url: 'https://x/a.png' }],
    hedef_eczaneler: [], hedef_iller: [38], hedef_ilceler: [], hedef_bolgeler: [7], hedef_ilce_detaylari: [],
    plan_baslangic: '08:00', plan_bitis: '24:00', plan_adet: 20, plan_gunleri: [1, 2],
  };
  beforeEach(() => {
    m.dooh.listCampaignsV2.mockResolvedValue({ data: [kampanya] });
    m.dooh.listSponsorshipTariffs.mockResolvedValue({ data: [{ id: 3, ad: 'Eczane', tur: 'ECZANE', brut_bedel: '100' }] });
    m.dooh.getCampaignKiosks.mockResolvedValue({ data: [
      { id: 'a1', kiosk_name: 'Kiosk A', window_start: '08:00', window_end: '24:00', count: 20, otomatik: true, is_active: true },
    ] });
    m.dooh.getCampaignOtomatikAtamaSorunlari.mockResolvedValue({ data: [{ kiosk_id: 2, kiosk_name: 'Kiosk B', eczane_adi: 'Sahil' }] });
    m.dooh.updateCampaignV2.mockResolvedValue({ data: { ...kampanya, hedef_atama: { kiosk: 2, eklenen: 1, sorunlu: 1 } } });
  });

  async function hedeflemeAdimi() {
    const wrapper = mount(SponsorshipDefinitions, { attachTo: document.body });
    await flushPromises();
    await wrapper.vm.openEdit(kampanya);
    await flushPromises();
    wrapper.vm.step = 3;
    await flushPromises();
    return wrapper;
  }

  it('atanmış kioskları kaynağıyla ve kapasite nedeniyle atanamayanları gösterir', async () => {
    const wrapper = await hedeflemeAdimi();
    const govde = document.body.textContent;
    expect(govde).toContain('Varsayılan yayın planı');
    expect(govde).toContain('Hedefleme');
    expect(document.body.querySelector('.sd-uyari').textContent).toContain('Kiosk B — Sahil');
    wrapper.unmount();
  });

  it('cihaz seçiminde kayıtlı birim fiyatı kullanır ve aynı cihazı iki kez ücretlendirmez', async () => {
    m.dooh.listCampaignsV2.mockResolvedValue({ data: [{ ...kampanya,
      tarife_snapshot: { brut_bedel: '125.35', ucretlendirme: 'CIHAZ_BASI' },
    }] });
    m.dooh.getCampaignKiosks.mockResolvedValue({ data: [{ kiosk_id: 1 }, { kiosk_id: 2 }] });
    const wrapper = await hedeflemeAdimi();
    expect(wrapper.vm.kampanyaToplami).toBe(250.7);
    wrapper.vm.assign.kiosk_ids = ['2', 3, 3];
    wrapper.vm.assignOpen = true;
    await flushPromises();
    expect(wrapper.vm.atamaCihazSayisi).toBe(3);
    expect(document.body.textContent).toContain('Seçim sonrası toplam: 376,05 TL');
    // Formda kaydedilmemiş başka bir tarife seçilmesi atamanın fiyatını değiştirmez.
    wrapper.vm.form.sponsorluk_tarifesi = '';
    wrapper.vm.assign.kiosk_ids = [];
    await flushPromises();
    expect(wrapper.vm.atamaToplami).toBe(250.7);
    wrapper.unmount();
  });

  it('plan adedi boşsa kaydetmez; doluysa hedef ve planı gönderir (00:00 = gün sonu)', async () => {
    const wrapper = await hedeflemeAdimi();
    wrapper.vm.form.plan_adet = '';
    await wrapper.vm.save();
    expect(m.dooh.updateCampaignV2).not.toHaveBeenCalled();
    expect(wrapper.vm.stepError).toContain('günlük gösterim adedi');
    wrapper.vm.form.plan_adet = 25;
    await wrapper.vm.save();
    await flushPromises();
    expect(m.dooh.updateCampaignV2).toHaveBeenCalledWith('k1', expect.objectContaining({
      hedef_iller: [38], hedef_bolgeler: [7], plan_baslangic: '08:00', plan_bitis: '24:00', plan_adet: 25, plan_gunleri: [1, 2],
    }));
    wrapper.unmount();
  });
});
