import { test, expect } from '@playwright/test';

// Sponsorluk hedeflemesi (eczane/il/ilçe/bölge): kiosk sponsorluğu hedefleme adımı,
// kiosk takviminde hedeflemeyle gelen satır ve barkod logo hedefi — sentetik API verileriyle.
const bolgeler = [
  { id: 7, ad: 'İç Anadolu', aktif: true, kapsamlar: [{ il: 38, il_adi: 'Kayseri', ilce: null, ilce_adi: '' }, { il: 6, il_adi: 'Ankara', ilce: 1, ilce_adi: 'Çankaya' }] },
  { id: 8, ad: 'Ege Kıyı', aktif: true, kapsamlar: [{ il: 35, il_adi: 'İzmir', ilce: null, ilce_adi: '' }] },
];
const kampanya = {
  id: 'k1', name: 'Bayer Kış', advertiser_name: 'Bayer', status: 'ACTIVE', effective_state: 'ACTIVE', is_active: true,
  start_date: '2026-12-01T00:00:00+03:00', end_date: '2027-01-31T00:00:00+03:00', sponsorluk_tarifesi: 3, bolge: null,
  creatives: [{ id: 'cr1', name: 'kis.png', duration_seconds: 15, media_url: null, media_type: 'IMAGE' }],
  hedef_eczaneler: [], hedef_iller: [35], hedef_ilceler: [], hedef_bolgeler: [7], hedef_ilce_detaylari: [],
  plan_baslangic: '08:00', plan_bitis: '22:00', plan_adet: 20, plan_gunleri: [1, 2, 3, 4, 5],
  otomatik_kiosk_sayisi: 2, otomatik_atama_sorunu_sayisi: 1, kiosk_count: 3,
};
const atamalar = [
  { id: 'a1', kiosk_id: 1, kiosk_name: 'Kiosk 1', eczane_adi: 'Merkez Eczanesi', window_start: '08:00', window_end: '22:00', count: 20, otomatik: true, plan_ozel: false, is_active: true },
  { id: 'a2', kiosk_id: 2, kiosk_name: 'Kiosk 2', eczane_adi: 'Hayat Eczanesi', window_start: '10:00', window_end: '18:00', count: 12, otomatik: true, plan_ozel: true, is_active: true },
  { id: 'a3', kiosk_id: 3, kiosk_name: 'Kiosk 3', eczane_adi: 'Sahil Eczanesi', window_start: '09:00', window_end: '17:00', count: 10, otomatik: false, plan_ozel: false, is_active: true },
];
const logo = { id: 1, ad: 'Bayer Logo', gorsel_url: null, aktif: true, hedef_eczaneler: [], hedef_iller: [], hedef_ilceler: [], hedef_bolgeler: [8], hedef_ilce_detaylari: [], olusturulma_tarihi: '2026-12-10T10:00:00+03:00' };

async function fixtures(page) {
  await page.addInitScript(() => { localStorage.setItem('eisa_role', 'superadmin'); localStorage.setItem('eisa_user_id', '1'); });
  await page.route('**/api/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    let data = [];
    if (path === '/api/auth/csrf/') data = { csrfToken: 'test-csrf' };
    else if (path === '/api/campaigns/v2/campaigns/') data = [kampanya];
    else if (path === '/api/campaigns/v2/campaigns/k1/kiosks/') data = atamalar;
    else if (path === '/api/campaigns/v2/campaigns/k1/otomatik-atama-sorunlari/') data = [{ kiosk_id: 4, kiosk_name: 'Kiosk 4', eczane_adi: 'Çarşı Eczanesi', son_deneme: '2026-12-15T03:00:00+03:00' }];
    else if (path === '/api/campaigns/v2/tarifeler/') data = [{ id: 3, ad: 'Eczane Bazlı', tur: 'ECZANE', brut_bedel: '1000.00', aktif: true }];
    else if (path === '/api/campaigns/v2/bolgeler/') data = bolgeler;
    else if (path === '/api/lookups/iller/') data = [{ id: 6, ad: 'Ankara' }, { id: 35, ad: 'İzmir' }, { id: 38, ad: 'Kayseri' }];
    else if (path === '/api/pharmacies/') data = [{ id: 1, ad: 'Merkez Eczanesi', il_adi: 'Kayseri', ilce_adi: 'Melikgazi' }];
    else if (path === '/api/campaigns/v2/sponsorship-kiosks/') data = [{ id: 1, ad: 'Kiosk 1', eczane_adi: 'Merkez Eczanesi', sponsorship_count: 2, aktif: true }];
    else if (path === '/api/campaigns/v2/sponsorship-kiosks/1/sponsorships/') data = {
      kiosk: { id: 1, ad: 'Kiosk 1' },
      items: [
        { campaign_id: 'k1', campaign_name: 'Bayer Kış', creative_durations: [15], window_start: '08:00', window_end: '22:00', count: 20, active_weekdays: [1, 2, 3, 4, 5], is_active: true, otomatik: true, plan_ozel: false },
        { campaign_id: 'k2', campaign_name: 'Abdi İbrahim', creative_durations: [10], window_start: '09:00', window_end: '12:00', count: 6, active_weekdays: [], is_active: true, otomatik: false, plan_ozel: false },
      ],
      otomatik_atama_sorunlari: [{ campaign_id: 'k3', campaign_name: 'Pfizer Bahar', detay: [] }],
    };
    else if (path.endsWith('/preview/')) data = { hours: [], items: [], assignments: [] };
    else if (path === '/api/barkod-logo/logolar/') data = [logo];
    else if (path.includes('sayisi') || path.endsWith('/ozet/')) data = { sayi: 0, yeni: 0 };
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(data) });
  });
}

async function capture(page, testInfo, name) {
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: testInfo.outputPath(name), fullPage: true });
}

test('kiosk sponsorluğu hedefleme adımı: bölge/il hedefi, varsayılan plan, kaynak ve kapasite uyarısı', async ({ page }, info) => {
  await fixtures(page);
  await page.goto('/admin/campaigns');
  await page.getByRole('button', { name: 'Düzenle', exact: true }).first().click();
  const dialog = page.locator('.sd-drawer');
  await dialog.getByRole('button', { name: 'İleri' }).click();
  await dialog.getByRole('button', { name: 'İleri' }).click();
  await expect(dialog.getByText('Varsayılan yayın planı')).toBeVisible();
  await expect(dialog.getByText('İç Anadolu', { exact: true }).first()).toBeVisible();
  await expect(dialog.getByText('İzmir', { exact: true }).first()).toBeVisible();
  await expect(dialog.locator('.sd-uyari')).toContainText('Kiosk 4');
  await expect(dialog.getByText('özel plan').first()).toBeVisible();
  await capture(page, info, 'kiosk-sponsorluk-hedefleme.png');
});

test('kiosk takviminde hedeflemeyle gelen satır kaldırılamaz', async ({ page }, info) => {
  await fixtures(page);
  await page.goto('/admin/kiosk-sponsorships');
  await page.getByText('Kiosk 1', { exact: true }).first().click();
  await expect(page.getByText('Hedefleme', { exact: true }).first()).toBeVisible();
  await expect(page.locator('.ks-conflict--uyari')).toContainText('Pfizer Bahar');
  await capture(page, info, 'kiosk-takvim-hedefleme.png');
});

test('barkod logo hedefi eczane/il/ilçe/bölge ile seçilir', async ({ page }, info) => {
  await fixtures(page);
  await page.goto('/admin/barkod-logolar');
  await expect(page.locator('tbody tr').first()).toContainText('1 bölge');
  await capture(page, info, 'barkod-logo-liste.png');
  await page.getByRole('button', { name: /Yeni Logo/ }).click();
  await expect(page.getByText('Hedef seçilmezse logo tüm kiosklara dağıtılır.')).toBeVisible();
  await capture(page, info, 'barkod-logo-hedef.png');
});