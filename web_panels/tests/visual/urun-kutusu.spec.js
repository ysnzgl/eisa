import { test, expect } from '@playwright/test';

// Ürün kutucuğu sponsorluğu: sentetik API verileriyle admin tanım/rapor ekranı ve eczacı QR detayı.
const gorsel = (renk, metin) => `data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="480"><rect width="360" height="480" fill="${renk}"/><text x="180" y="250" font-size="34" font-family="sans-serif" fill="#fff" text-anchor="middle">${metin}</text></svg>`,
)}`;
const urun = (id, ad, renk, etken = []) => ({ id, ad, gorsel_url: gorsel(renk, ad.split(' ')[0]), object_key: null, etken_maddeler: etken, etken_madde_adlari: [], aktif: true, sira: 0, secilme_sayisi: 0 });
const tariff = { id: 7, ad: 'Ürün Kutucuğu CPM', tur: 'URUN_KUTUSU', min_cihaz: 1, max_cihaz: null, brut_bedel: '250.00', kdv_orani: 20, gecerlilik_baslangic: '2026-01-01', gecerlilik_bitis: null, aktif: true };
const kampanya = {
  id: 'c1', kanal: 'URUN_KUTUSU', name: 'Magnezyum Ocak', advertiser_name: 'Sponsor İlaç A.Ş.', status: 'ACTIVE', effective_state: 'ACTIVE',
  sponsorluk_tarifesi: 7, tarife_snapshot: { ad: tariff.ad, brut_bedel: '250.00', kdv_orani: 20 }, bolge: null,
  start_date: '2026-12-01T00:00:00+03:00', end_date: '2026-12-31T00:00:00+03:00', hedef_gosterim: 20000,
  hedef_tipi: 'IL_ILCE', hedef_iller: [38], hedef_ilceler: [], hedef_eczaneler: [], hedef_ilce_detaylari: [],
  urunler: [urun('u1', 'Magnezyum 30 Tablet', '#0D9488', [3])],
  sayac: { hedef_gosterim: 20000, gosterim: 5200, bonus_gosterim: 0, secilme: 6400, tiklama: 74, beklenen_gosterim: 8400, teslimat_hizi: 0.619, ilerleme: 0.26, tiklama_orani: 0.0142 },
};
const rapor = {
  ozet: kampanya.sayac,
  gunluk: Array.from({ length: 13 }, (_, i) => ({ gun: `2026-12-${String(i + 1).padStart(2, '0')}`, gosterim: 300 + ((i * 97) % 260), bonus: 0, tiklama: 3 + (i % 5) })),
  urunler: [{ urun_id: 'u1', ad: 'Magnezyum 30 Tablet', secilme: 6400, gosterim: 5200, bonus: 0, eslesme: 1900, tiklama: 74 }],
  kirilim: { ESLESME: 1900, NORMAL: 3300, BONUS: 0 },
  eczaneler: [{ eczane_id: 1, ad: 'Merkez Eczanesi', il: 'Kayseri', gosterim: 820, tiklama: 12 }],
};
const session = { id: 41, qr_kodu: 'ABCDEFGH', status: 1, durum: 'COMPLETED', tamamlandi: true, oturum_tipi: 'SIKAYET', kategori_adi: 'Uyku', eczane_adi: 'Merkez Eczanesi', kiosk_ad: 'Kiosk 1',
  onerilen_etken_maddeler: [{ id: 3, ad: 'Magnezyum' }], onerilen_etken_madde_detaylari: [{ id: 3, ad: 'Magnezyum', source: 'RECOMMENDED', satildi: false }], olusturulma_tarihi: '2026-12-13T10:00:00+03:00' };
const kutular = [
  urun('u1', 'Magnezyum 30 Tablet', '#0D9488'), urun('u2', 'B12 Damla 10 ml', '#4338CA'), urun('u3', 'Melatonin 3 mg', '#B45309'),
  urun('u4', 'Omega-3 1000 mg', '#B1121B'), urun('u5', 'D3 Vitamini 1000 IU', '#334155'),
].map((u, i) => ({ id: u.id, ad: u.ad, gorsel_url: u.gorsel_url, sira: i + 1 }));

async function fixtures(page, role) {
  await page.addInitScript((r) => { localStorage.setItem('eisa_role', r); localStorage.setItem('eisa_user_id', '1'); localStorage.setItem('eisa_pharmacy_id', '1'); }, role);
  const istekler = [];
  await page.route('**/api/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    let data = [];
    if (path === '/api/auth/csrf/') data = { csrfToken: 'test-csrf' };
    else if (path === '/api/campaigns/v2/urun-sponsorluklari/') data = request.method() === 'GET' ? [kampanya] : { ...kampanya, id: 'c2' };
    else if (path.endsWith('/rapor/')) data = rapor;
    else if (path.endsWith('/envanter/')) data = { eczane_sayisi: 42, son_30_gun_qr: 3800, gunluk_ortalama_qr: 126.7, gorunurluk_orani: 0.82, tahmini_kapasite: 15600, diger_taahhut: 9000, satilabilir: 6600 };
    else if (path === '/api/campaigns/v2/tarifeler/') data = [tariff];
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

test('admin ürün kutucuğu tanım adımları ve rapor', async ({ page }, info) => {
  await fixtures(page, 'superadmin');
  await page.goto('/admin/urun-sponsorluklari');
  await expect(page.getByRole('heading', { name: 'Ürün Kutucuğu Sponsorluk', exact: true })).toBeVisible();
  await expect(page.getByText('5.200 / 20.000')).toBeVisible();
  await capture(page, info, 'urun-sponsorluk-liste.png');

  await page.getByRole('button', { name: 'Düzenle', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText('5.000,00 TL')).toBeVisible();
  await capture(page, info, 'urun-sponsorluk-adim1.png');
  await dialog.getByRole('button', { name: 'İleri' }).click();
  await capture(page, info, 'urun-sponsorluk-adim2.png');
  await dialog.getByRole('button', { name: 'İleri' }).click();
  await expect(dialog.getByText('Satılabilir gösterim', { exact: true })).toBeVisible();
  await capture(page, info, 'urun-sponsorluk-adim3.png');
  await dialog.getByRole('button', { name: 'İleri' }).click();
  await capture(page, info, 'urun-sponsorluk-adim4.png');
  await dialog.getByRole('button', { name: 'Kapat' }).click();

  await page.getByRole('button', { name: 'Rapor', exact: true }).click();
  await expect(page.getByRole('dialog').getByText('Gösterim kaynağı')).toBeVisible();
  await page.locator('.us-grafik-sutun').nth(5).hover();
  await capture(page, info, 'urun-sponsorluk-rapor.png');
});

test('eczacı QR detayında 5 sponsorlu kutu, gösterim ve tıklama', async ({ page }, info) => {
  const istekler = await fixtures(page, 'pharmacist');
  await page.goto('/pharmacist/qr');
  await page.getByRole('button', { name: /ABCDEFGH/ }).first().click();
  const kutu = page.locator('.sk-kutu');
  await expect(kutu).toHaveCount(5);
  await kutu.first().scrollIntoViewIfNeeded();
  await page.waitForTimeout(1300);
  await expect.poll(() => istekler.some((p) => p.endsWith('/gosterim/'))).toBeTruthy();
  await capture(page, info, 'eczaci-qr-kutular.png');
  await kutu.nth(1).click();
  await expect(page.locator('.sk-buyuk')).toBeVisible();
  await expect.poll(() => istekler.some((p) => p.endsWith('/tiklama/'))).toBeTruthy();
  await capture(page, info, 'eczaci-qr-buyuk-gorsel.png');
  await page.locator('.sk-buyuk .eisa-modal-close').click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('.sk-liste').scrollIntoViewIfNeeded();
  const modal = await page.locator('.sdm-modal').boundingBox();
  expect(modal.x).toBeGreaterThanOrEqual(0);
  expect(modal.x + modal.width).toBeLessThanOrEqual(391);
  await page.waitForTimeout(400); // mobil menü kapanış geçişi
  await capture(page, info, 'eczaci-qr-kutular-mobil.png');
});