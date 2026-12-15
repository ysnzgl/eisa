import { test, expect } from '@playwright/test';

// Eczane paneli sponsorlukları: sentetik API verileriyle ürün kutusu admin ekranı,
// Eczacı Ekran Sponsorluk gösterim sütunu ve eczacı QR detayı.
const gorsel = (renk, metin) => `data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="480"><rect width="360" height="480" fill="${renk}"/><text x="180" y="250" font-size="34" font-family="sans-serif" fill="#fff" text-anchor="middle">${metin}</text></svg>`,
)}`;
const urun = (id, ad, renk, etken = []) => ({ id, ad, gorsel_url: gorsel(renk, ad.split(' ')[0]), object_key: null, etken_maddeler: etken, etken_madde_adlari: [], aktif: true, sira: 0, secilme_sayisi: 0 });
const kampanya = {
  id: 'c1', name: 'Magnezyum Ocak', sponsor_adi: 'Sponsor İlaç A.Ş.', is_active: true,
  start_at: '2026-12-01T00:00:00+03:00', end_at: '2027-01-31T00:00:00+03:00',
  target_pharmacies: [], target_iller: [38], target_ilceler: [], hedef_ilce_detaylari: [],
  urunler: [urun('u1', 'Magnezyum 30 Tablet', '#0D9488', [3])],
  sayac: { uygun_oturum: 9100, secilme: 6400, gosterim: 5200, tiklama: 74, kutu_payi: 0.7033, tiklama_orani: 0.0142 },
};
const rapor = {
  ozet: kampanya.sayac,
  gunluk: Array.from({ length: 13 }, (_, i) => ({ gun: `2026-12-${String(i + 1).padStart(2, '0')}`, gosterim: 300 + ((i * 97) % 260), tiklama: 3 + (i % 5) })),
  urunler: [{ urun_id: 'u1', ad: 'Magnezyum 30 Tablet', secilme: 6400, gosterim: 5200, eslesme: 1900, tiklama: 74 }],
  kirilim: { ESLESME: 1900, DAGITIM: 3300 },
  eczaneler: [{ eczane_id: 1, ad: 'Merkez Eczanesi', il: 'Kayseri', gosterim: 820, tiklama: 12 }],
};
const panelKampanyasi = { id: 'p1', name: 'Kış Kampanyası', media_url: gorsel('#4338CA', 'Panel'), start_at: '2026-12-01T00:00:00+03:00', end_at: '2027-01-31T00:00:00+03:00', duration_seconds: 15, is_active: true, target_pharmacies: [1], target_iller: [], target_ilceler: [], gosterim: { toplam: 18420, serit: 17100, bekleme: 1320, son_7_gun: 2310 } };
const panelRaporu = {
  ozet: { toplam: 18420, serit: 17100, bekleme: 1320, son_7_gun: 2310, eczane_sayisi: 3 },
  gunluk: Array.from({ length: 13 }, (_, i) => ({ gun: `2026-12-${String(i + 1).padStart(2, '0')}`, toplam: 1200 + ((i * 131) % 500), serit: 1100 + ((i * 131) % 450), bekleme: 100 + ((i * 131) % 50) })),
  eczaneler: [{ eczane_id: 1, ad: 'Merkez Eczanesi', il: 'Kayseri', toplam: 9800, serit: 9100, bekleme: 700 }, { eczane_id: 2, ad: 'Hayat Eczanesi', il: 'Kayseri', toplam: 8620, serit: 8000, bekleme: 620 }],
};
const session = { id: 41, qr_kodu: 'ABCDEFGH', status: 1, durum: 'COMPLETED', tamamlandi: true, oturum_tipi: 'SIKAYET', kategori_adi: 'Uyku', eczane_adi: 'Merkez Eczanesi', kiosk_ad: 'Kiosk 1',
  onerilen_etken_maddeler: [{ id: 3, ad: 'Magnezyum' }], onerilen_etken_madde_detaylari: [{ id: 3, ad: 'Magnezyum', source: 'RECOMMENDED', satildi: false }], olusturulma_tarihi: '2026-12-13T10:00:00+03:00' };
const kutular = [
  urun('u1', 'Magnezyum 30 Tablet', '#0D9488'), urun('u2', 'B12 Damla 10 ml', '#4338CA'), urun('u3', 'Melatonin 3 mg', '#B45309'),
  urun('u4', 'Omega-3 1000 mg', '#B1121B'), urun('u5', 'D3 Vitamini 1000 IU', '#334155'),
].map((u, i) => ({ id: u.id, ad: u.ad, gorsel_url: u.gorsel_url, sira: i + 1, etken_maddeler: [
  [{ id: 3, ad: 'Magnezyum', eslesti: true }, { id: 9, ad: 'B6 Vitamini', eslesti: false }],
  [{ id: 4, ad: 'B12', eslesti: false }, { id: 10, ad: 'Folik Asit', eslesti: false }],
  [{ id: 5, ad: 'Melatonin', eslesti: true }, { id: 3, ad: 'Magnezyum', eslesti: true }],
  [],
  [{ id: 7, ad: 'D3 Vitamini', eslesti: false }, { id: 8, ad: 'K2 Vitamini', eslesti: false }],
][i] }));

async function fixtures(page, role) {
  await page.addInitScript((r) => { localStorage.setItem('eisa_role', r); localStorage.setItem('eisa_user_id', '1'); localStorage.setItem('eisa_pharmacy_id', '1'); }, role);
  const istekler = [];
  await page.route('**/api/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    let data = [];
    if (path === '/api/auth/csrf/') data = { csrfToken: 'test-csrf' };
    else if (path === '/api/campaigns/v2/urun-kutusu-kampanyalari/') data = request.method() === 'GET' ? [kampanya] : { ...kampanya, id: 'c2' };
    else if (path === '/api/campaigns/v2/pharmacy-campaigns/p1/rapor/') data = panelRaporu;
    else if (path.endsWith('/rapor/')) data = rapor;
    else if (path === '/api/campaigns/v2/pharmacy-campaigns/feed/') data = [{ id: panelKampanyasi.id, name: panelKampanyasi.name, media_url: panelKampanyasi.media_url, duration_seconds: 15 }];
    else if (path === '/api/campaigns/v2/pharmacy-campaigns/') data = [panelKampanyasi];
    else if (path === '/api/lookups/iller/') data = [{ id: 38, ad: 'Kayseri' }];
    else if (path === '/api/products/ingredients/') data = [{ id: 3, ad: 'Magnezyum', aktif: true }, { id: 4, ad: 'Melatonin', aktif: true }];
    else if (path === '/api/analytics/sessions/') data = url.searchParams.get('qr_kodu') ? session : (url.searchParams.get('danisma_tamamlandi') === 'false' ? [session] : []);
    else if (path.endsWith('/mark-reviewed/')) data = session;
    else if (path === '/api/campaigns/v2/urun-kutulari/oturumlar/41/') data = { urunler: kutular };
    else if (path.includes('/urun-kutulari/')) { istekler.push(path); data = { kaydedildi: true }; }
    else if (path.includes('sayisi') || path.endsWith('/ozet/')) data = { sayi: 0, yeni: 0 };
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(data) });
  });
  return istekler;
}

async function capture(page, testInfo, name) {
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: testInfo.outputPath(name), fullPage: true });
}

test('admin ürün kutucuğu tanım adımları ve takip raporu', async ({ page }, info) => {
  await fixtures(page, 'superadmin');
  await page.goto('/admin/urun-sponsorluklari');
  await expect(page.getByRole('heading', { name: 'Ürün Kutucuğu Sponsorluk', exact: true })).toBeVisible();
  await expect(page.getByText('Eczane Paneli Sponsorluk', { exact: true }).first()).toBeVisible();
  await expect(page.locator('tbody tr').first()).toContainText('5.200');
  await capture(page, info, 'urun-kutusu-liste.png');

  await page.getByRole('button', { name: 'Düzenle', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.locator('select, input').filter({ hasText: /tarife/i })).toHaveCount(0);
  await expect(dialog.getByLabel(/tarife|gösterim paketi/i)).toHaveCount(0);
  await capture(page, info, 'urun-kutusu-adim1.png');
  await dialog.getByRole('button', { name: 'İleri' }).click();
  await capture(page, info, 'urun-kutusu-adim2.png');
  await dialog.getByRole('button', { name: 'İleri' }).click();
  await expect(dialog.getByText('Kayseri', { exact: true }).first()).toBeVisible();
  await capture(page, info, 'urun-kutusu-adim3.png');
  await dialog.getByRole('button', { name: 'İleri' }).click();
  await capture(page, info, 'urun-kutusu-adim4.png');
  await dialog.getByRole('button', { name: 'Kapat' }).click();

  await page.getByRole('button', { name: 'Rapor', exact: true }).click();
  await expect(page.getByRole('dialog').getByText('Gösterim Raporu')).toBeVisible();
  await page.locator('.gg-sutun').nth(5).hover();
  await capture(page, info, 'urun-kutusu-rapor.png');
});

test('Eczacı Ekran Sponsorluk listesinde gösterim sayısı', async ({ page }, info) => {
  await fixtures(page, 'superadmin');
  await page.goto('/admin/pharmacy-campaigns');
  await expect(page.getByText('18.420', { exact: true })).toBeVisible();
  await capture(page, info, 'eczaci-ekran-gosterim.png');
  await page.getByRole('button', { name: 'Gösterim raporu', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText('Hayat Eczanesi', { exact: true })).toBeVisible();
  await page.locator('.gg-sutun').nth(4).hover();
  await capture(page, info, 'eczaci-ekran-rapor.png');
  await dialog.getByRole('button', { name: 'Kapat', exact: true }).first().click();
  await expect(dialog).toHaveCount(0);
});

test('eczacı QR detayında 5 sponsorlu kutu, gösterim ve tıklama', async ({ page }, info) => {
  const istekler = await fixtures(page, 'pharmacist');
  await page.goto('/pharmacist/qr');
  await page.getByRole('button', { name: /ABCDEFGH/ }).first().click();
  const kutu = page.locator('.sk-kutu');
  await expect(kutu).toHaveCount(5);
  await kutu.first().scrollIntoViewIfNeeded();
  await expect.poll(() => istekler.some((p) => p.endsWith('/gosterim/'))).toBeTruthy();
  await capture(page, info, 'eczaci-qr-kutular.png');
  await expect(page.locator('.sk-kutu--eslesme')).toHaveCount(2);
  await kutu.nth(2).click();
  await expect(page.locator('.sk-buyuk')).toBeVisible();
  await expect(page.locator('.sk-buyuk .sk-cip--eslesme')).toHaveCount(2);
  await capture(page, info, 'eczaci-qr-buyuk-etken.png');
  await page.locator('.sk-buyuk .eisa-modal-close').click();
  await kutu.nth(3).click();
  await expect(page.locator('.sk-buyuk--tek')).toBeVisible();
  await expect(page.locator('.sk-buyuk .sk-icerik')).toHaveCount(0);
  await capture(page, info, 'eczaci-qr-buyuk-tek.png');
  await expect.poll(() => istekler.some((p) => p.endsWith('/tiklama/'))).toBeTruthy();
  await page.locator('.sk-buyuk .eisa-modal-close').click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('.sk-liste').scrollIntoViewIfNeeded();
  const modal = await page.locator('.sdm-modal').boundingBox();
  expect(modal.x).toBeGreaterThanOrEqual(0);
  expect(modal.x + modal.width).toBeLessThanOrEqual(391);
  await page.waitForTimeout(400); // mobil menü kapanış geçişi
  await capture(page, info, 'eczaci-qr-kutular-mobil.png');
});
test('Eczacı Ekran Sponsorluk şeridi sayfa içeriğinin üstünde', async ({ page }, info) => {
  await fixtures(page, 'pharmacist');
  await page.goto('/pharmacist/qr');
  const serit = page.locator('.pharm-strip');
  await expect(serit).toBeVisible();
  const seritKutu = await serit.boundingBox();
  const baslik = await page.locator('.eisa-page-title, h1').first().boundingBox();
  expect(seritKutu.y + seritKutu.height).toBeLessThanOrEqual(baslik.y);
  await capture(page, info, 'eczaci-ekran-serit-ustte.png');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(400);
  const mobilSerit = await serit.boundingBox();
  const mobilBaslik = await page.locator('.eisa-page-title, h1').first().boundingBox();
  expect(mobilSerit.y + mobilSerit.height).toBeLessThanOrEqual(mobilBaslik.y);
  await capture(page, info, 'eczaci-ekran-serit-ustte-mobil.png');
});
