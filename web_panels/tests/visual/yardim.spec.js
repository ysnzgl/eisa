import { test, expect } from '@playwright/test';

// Panel içi yardım: sentetik API ile ekran yardımı çekmecesi (masaüstü + mobil) ve Yardım Merkezi.
async function fixtures(page, role) {
  await page.addInitScript((r) => {
    localStorage.setItem('eisa_role', r);
    localStorage.setItem('eisa_user_id', '1');
    localStorage.setItem('eisa_pharmacy_id', '1');
  }, role);
  await page.route('**/api/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    let data = [];
    if (path === '/api/auth/csrf/') data = { csrfToken: 'test-csrf' };
    else if (path === '/api/abonelik/hesabim/') data = { demo: false, panel_kisitli: false };
    else if (path.includes('sayisi') || path.endsWith('/ozet/') || path.endsWith('/onay-bekleyen/')) data = { sayi: 0, yeni: 0 };
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(data) });
  });
}

async function capture(page, testInfo, name) {
  await page.evaluate(() => Promise.all([document.fonts.ready, ...document.getAnimations().map((a) => a.finished)]));
  await page.screenshot({ path: testInfo.outputPath(name) });
}

test('yönetici: Yardım düğmesi bulunulan ekranın konusunu açar, arama başka konuya geçer', async ({ page }, testInfo) => {
  await fixtures(page, 'superadmin');
  await page.goto('/admin/is-takip');
  const yardim = page.locator('.admin-sidebar .yardim-btn');
  await expect(yardim.locator('.yardim-nokta')).toBeVisible();

  await yardim.click();
  const cekmece = page.getByRole('dialog', { name: 'Yardım — İş Takibi' });
  await expect(cekmece).toBeVisible();
  await expect(cekmece.getByText('Yeni: Her ekranda yardım')).toBeVisible();
  await cekmece.getByText('İşe dosya nasıl eklenir?').click();
  await expect(cekmece.getByText('(yüklenmeyi bekliyor)')).toBeVisible();
  await capture(page, testInfo, 'yardim-cekmece.png');

  await cekmece.getByLabel('Yardımda ara').fill('fatura iptal');
  await cekmece.getByRole('button', { name: /Faturalar ve tahsilatlar/ }).click();
  await expect(page.getByRole('dialog', { name: 'Yardım — Faturalar ve tahsilatlar' })).toBeVisible();
  await expect(page.locator('details[open] > summary')).toHaveText(['Fatura nasıl iptal edilir?']);
  await capture(page, testInfo, 'yardim-cekmece-arama.png');

  await page.getByRole('dialog').getByRole('button', { name: 'Kapat', exact: true }).last().click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(yardim.locator('.yardim-nokta')).toHaveCount(0);
});

test('yönetici: Yardım Merkezi konuları gruplar, konu adresle açılır ve ekrana götürür', async ({ page }, testInfo) => {
  await fixtures(page, 'superadmin');
  await page.goto('/admin/yardim');
  await expect(page.getByRole('heading', { name: 'Yardım Merkezi' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Yenilikler' })).toBeVisible();
  await capture(page, testInfo, 'yardim-merkezi.png');

  await page.getByRole('navigation', { name: 'Yardım konuları' }).getByRole('link', { name: 'Kullanıcı Yönetimi' }).click();
  await expect(page).toHaveURL(/\/admin\/yardim#kullanici-yonetimi$/);
  await expect(page.locator('article')).toContainText('Parola nasıl sıfırlanır?');
  await capture(page, testInfo, 'yardim-merkezi-konu.png');

  await page.getByRole('link', { name: 'Ekrana git' }).click();
  await expect(page).toHaveURL(/\/admin\/users$/);
});

test('eczacı (mobil): üst çubuktaki yardım düğmesi ve yalnız eczacı konuları', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await fixtures(page, 'pharmacist');
  await page.goto('/pharmacist/duty');
  await page.getByRole('button', { name: 'Bu ekranın yardımı' }).click();
  await expect(page.getByRole('dialog', { name: 'Yardım — Nöbet Takvimi' })).toBeVisible();
  await capture(page, testInfo, 'yardim-mobil-cekmece.png');

  await page.getByRole('dialog').getByRole('link', { name: 'Yardım Merkezi' }).click();
  await expect(page).toHaveURL(/\/pharmacist\/yardim#eczaci-nobet-takvimi$/);
  await page.getByRole('button', { name: 'Tüm konular' }).click();
  await expect(page.locator('.yardim-kart')).toHaveCount(10);
  await expect(page.getByText('Abonelik ve Ödeme')).toHaveCount(0);
  await capture(page, testInfo, 'yardim-mobil-merkez.png');
});
