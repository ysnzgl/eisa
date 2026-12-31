import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

// Gerçek Word şablonları ve backend üreticisiyle oluşturulmuş tam metinler.
const contractDocuments = JSON.parse(readFileSync(new URL('./fixtures/contracts.json', import.meta.url), 'utf8'));

// Yalnız izole test tarayıcısı ve sentetik API verileri. Gerçek hesaba veya tahsilata yazılmaz.
const pharmacy = { id: 1, ad: 'Merkez Eczanesi', sahip_adi: 'Ecz. Test', il: 38, ilce: 1, il_adi: 'Kayseri', ilce_adi: 'Melikgazi', kiosk_sayisi: 1, aktif: true };
const physical = { id: 1, seri_no: 'EISA-SN-2026-001', marka: 'e-isa', model: 'K21', ekran_boyutu: '21,5 inç FHD', garanti_ay: 24, donanim_degeri: '42000.00', eczane: 1, eczane_ad: 'Merkez Eczanesi', kiosk: null, kiosk_ad: '', aktif: true };
const region = { id: 1, ad: 'Kayseri Merkez', aktif: true, kapsamlar: [{ il: 38, il_adi: 'Kayseri', ilce: 1, ilce_adi: 'Melikgazi' }, { il: 38, il_adi: 'Kayseri', ilce: 2, ilce_adi: 'Kocasinan' }] };
const tariff = { id: 1, ad: 'Bölge Sponsorluğu — 6 ila 15 Cihaz', tur: 'BOLGE', min_cihaz: 6, max_cihaz: 15, brut_bedel: '36000.00', kdv_orani: 20, gecerlilik_baslangic: '2026-01-01', gecerlilik_bitis: '2026-12-31', aktif: true };
const provision = { id: '00000000-0000-0000-0000-000000000001', mac_adresi: 'AA:BB:CC:DD:EE:01', hostname: 'eisa-kiosk-01', status: 'PENDING', first_seen_at: '2026-11-08T08:00:00+03:00', last_seen_at: '2026-11-08T09:00:00+03:00', request_count: 3 };
const contract = { id: 1, eczane: 1, eczane_ad: 'Merkez Eczanesi', tur: 'STANDART', sozlesme_tipi_ay: 24, tip_display: '24 Ay', baslangic_tarihi: '2026-11-08', bitis_tarihi: '2028-11-08', aylik_kullanim_bedeli: '3900.00', kdv_orani: 20, durum: 'AKTIF', etkin_durum: 'AKTIF', kalan_gun: 730, imza_tipi: 'ISLAK', sozlesme_surumu: '2026-EK1', oteleme_ay: 0, cihaz_planlari: [{ id: 1, tip: 'TAHSIS', adet: 1, cihaz_bilgisi: 'e-isa K21', cihazlar: [1], taksit_sayisi: 1, durum: 'AKTIF' }] };

async function fixtures(page) {
  await page.addInitScript(() => { localStorage.setItem('eisa_role', 'superadmin'); localStorage.setItem('eisa_user_id', '1'); });
  await page.route('**/api/**', async route => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    let data = [];
    if (path === '/api/auth/csrf/') data = { csrfToken: 'test-csrf' };
    else if (path === '/api/campaigns/v2/bolgeler/') data = [region];
    else if (path === '/api/campaigns/v2/tarifeler/') data = [tariff];
    else if (path === '/api/pharmacies/cihazlar/') data = url.searchParams.get('sozlesme_secimi') ? [
      {...physical, sozlesmeler:[{id:1, eczane_ad:pharmacy.ad}]},
      {...physical, id:9, seri_no:'SN-BAGLI', eczane:2, eczane_ad:'Umut Eczanesi', sozlesmeler:[{id:42,eczane_ad:'Umut Eczanesi'}]},
    ] : [physical];
    else if (path === '/api/pharmacies/') data = [pharmacy];
    else if (path === '/api/pharmacies/kiosks/provisioning/') data = [provision];
    else if (path === '/api/lookups/iller/') data = [{ id: 38, ad: 'Kayseri' }];
    else if (path === '/api/lookups/ilceler/') data = [{ id: 1, ad: 'Melikgazi' }, { id: 2, ad: 'Kocasinan' }];
    else if (path === '/api/abonelik/sozlesmeler/') data = [contract];
    else if (path.includes('/fiyatlar/aktif/')) data = { abonelik_bedeli: '3900.00', abonelik_kdv_orani: 20 };
    else if (path.endsWith('/metin/')) {
      const kind = url.searchParams.get('belge_turu') || 'EK1';
      data = contractDocuments[kind];
    } else if (path.endsWith('/belge-olustur/')) {
      await route.fulfill({ status: 200, contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', body: Buffer.from('PK-test-docx') }); return;
    } else if (path.includes('sayisi') || path.endsWith('/ozet/')) data = { sayi: 0, yeni: 0 };
    if (request.method() !== 'GET') data = { id: 2, ...request.postDataJSON() };
    await route.fulfill({ status: request.method() === 'POST' ? 201 : 200, contentType: 'application/json', body: JSON.stringify(data) });
  });
}

test.beforeEach(async ({ page }) => { await fixtures(page); });
for (const width of [1440, 390]) {
  test(`yeni eczane vadesi ve geçmiş aktivasyon (${width}px)`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 900 });
    await page.route('**/api/abonelik/sozlesmeler/fatura-onizleme/', route => route.fulfill({
      json: { fatura: { kesim_tarihi: '2025-04-15', vade_tarihi: '2025-04-25', matrah: '3900.00',
        tutar: '4680.00', aciklama: 'Kullanım bedeli · 01.04.2025 – 30.04.2025 · 1 ay' } },
    }));
    await page.goto('/admin/devices');
    await page.getByRole('button', { name: 'Yeni Eczane', exact: true }).click();
    const modal = page.locator('#pharmacy-modal');
    await expect(modal.getByText('Ek-1 Bilgileri', { exact: true })).toHaveCount(0);
    await expect(modal.getByLabel(/IBAN/)).toHaveCount(1);
    await expect(modal.getByLabel(/Banka adı/)).toHaveCount(1);
    await modal.locator('#ph-telefon').fill('03121234567');
    await modal.locator('#ph-sms').fill('05321234567');
    await modal.getByLabel(/Depozito/).scrollIntoViewIfNeeded();
    await capture(page, info, 'sozlesme-alanlari.png');
    await expect(modal.locator('.sf-billing input')).toHaveCount(0);
    const first = modal.getByLabel('İlk Fatura Tarihi', { exact: true });
    await expect(first).toHaveJSProperty('readOnly', true);
    await expect(first).toHaveValue(/-15$/);
    const activation = modal.getByLabel('Aktivasyon Tarihi', { exact: true });
    await activation.fill('2025-01-01');
    await expect(first).toHaveValue('2025-02-15');
    const delay = modal.locator('select[name="oteleme_ay"]');
    await expect(delay.locator('option[value="1"]')).toHaveCount(0);
    await expect(delay.locator('option[value="2"]')).toHaveCount(0);
    await delay.selectOption('4');
    await expect(first).toHaveValue('2025-04-15');
    await activation.fill('2025-01-31');
    await expect(first).toHaveValue('2025-04-15');
    await capture(page, info, 'nisan-kesim.png');
    await expect(modal.getByText('15.04.2025', { exact: true })).toBeVisible();
    await expect(modal.getByText('25.04.2025', { exact: true })).toBeVisible();
    await expect(modal.getByText(/Vadesi geçmiş borç oluşabilir/)).toBeVisible();
    await modal.locator('.sf-billing').scrollIntoViewIfNeeded();
    await capture(page, info, 'vade.png');
  });
}

async function capture(page, testInfo, name) {
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: testInfo.outputPath(name), fullPage: true });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBeTruthy();
  await expect(page.getByText('İstenen kaynak bulunamadı.', { exact: true })).toHaveCount(0);
}

test('bölge ayrı sayfa, kod alanı yok, tüm ilçelerle kayıt', async ({ page }, info) => {
  await page.goto('/admin/regions');
  await expect(page.getByRole('heading', { name: 'Bölge Tanımları', exact: true })).toBeVisible();
  await expect(page.getByText('Kayseri Merkez', { exact: true })).toBeVisible();
  await capture(page, info, 'regions-desktop.png');
  await page.getByRole('button', { name: 'Yeni Bölge', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText('Kod', { exact: true })).toHaveCount(0);
  await dialog.getByLabel('Bölge adı').fill('Kayseri İli');
  await dialog.getByLabel('İl', { exact: true }).selectOption('38');
  await dialog.getByRole('button', { name: 'Ekle', exact: true }).click();
  await expect(dialog.getByText('Kayseri / Tüm ilçeler', { exact: true })).toBeVisible();
  await capture(page, info, 'region-form-desktop.png');
  const saved = page.waitForRequest(req => req.url().endsWith('/api/campaigns/v2/bolgeler/') && req.method() === 'POST');
  await dialog.getByRole('button', { name: 'Kaydet', exact: true }).click();
  expect((await saved).postDataJSON()).toEqual({ ad: 'Kayseri İli', aktif: true, kapsamlar: [{ il: 38, ilce: null }] });
});

test('tarife ayrı sayfa ve ortak modal tasarımı', async ({ page }, info) => {
  await page.goto('/admin/sponsorship-tariffs');
  await expect(page.getByText(tariff.ad, { exact: true })).toBeVisible();
  await capture(page, info, 'tariffs-desktop.png');
  await page.getByRole('button', { name: 'Yeni Tarife', exact: true }).click();
  await expect(page.getByRole('dialog').getByText('Kod', { exact: true })).toHaveCount(0);
  await capture(page, info, 'tariff-form-desktop.png');
});

test('fiziksel cihaz kayıt ekranı ve seri alanları', async ({ page }, info) => {
  await page.goto('/admin/device-inventory');
  await expect(page.getByText(physical.seri_no, { exact: true })).toBeVisible();
  await capture(page, info, 'inventory-desktop.png');
  await page.getByRole('button', { name: 'Yeni Cihaz', exact: true }).click();
  await expect(page.getByRole('dialog').getByLabel('Üretici seri numarası')).toBeVisible();
  await capture(page, info, 'inventory-form-desktop.png');
});

test('provizyon onayında kayıtlı seri ile eşleştirme', async ({ page }, info) => {
  await page.goto('/admin/devices/pending');
  await page.getByRole('button', { name: 'Eşleştir ve Onayla', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByText('Eczane seçin…', { exact: true }).click();
  await page.getByText(pharmacy.ad, { exact: true }).last().click();
  await dialog.getByLabel('Kayıtlı fiziksel cihaz / seri numarası').selectOption('1');
  await capture(page, info, 'provision-match-desktop.png');
  const saved = page.waitForRequest(req => req.url().endsWith('/approve/') && req.method() === 'POST');
  await dialog.getByRole('button', { name: 'Eşleştir ve Onayla' }).click();
  expect((await saved).postDataJSON()).toMatchObject({ eczane_id: 1, fiziksel_cihaz_id: 1 });
});

test('cihaz satışında peşin ve 2–6 taksit seçilir', async ({ page }, info) => {
  const prices = { '21.5': { 1: '45000', 2: '47000', 3: '48000', 4: '49500', 5: '51000', 6: '54000' } };
  await page.route(url => url.pathname === '/api/abonelik/sozlesmeler/', route => route.request().method() === 'GET'
    ? route.fulfill({ json: [{ ...contract, sozlesme_surumu: '2026-12-31-v3', cihaz_fiyatlari_snapshot: prices,
        cihaz_planlari: [{ ...contract.cihaz_planlari[0], tip: 'SATILIK' }] }] })
    : route.fallback());
  await page.goto('/admin/abonelik');
  await page.getByRole('button', { name: 'Düzenle', exact: true }).click();
  const dialog = page.getByRole('dialog');
  const terms = dialog.getByRole('combobox', { name: 'Ödeme şekli', exact: true });
  await expect(terms.locator('option')).toHaveCount(6);
  for (const n of [1, 2, 3, 4, 5, 6]) await terms.selectOption(String(n));
  await expect(dialog.locator('.sf-plan-card')).toContainText('54.000,00');
  await expect(dialog.locator('.sf-plan-card')).toContainText('9.000,00');
  await capture(page, info, 'alti-taksit.png');
  const saved = page.waitForRequest(req => req.url().endsWith('/api/abonelik/sozlesmeler/1/') && req.method() === 'PATCH');
  await dialog.getByRole('button', { name: 'Kaydet', exact: true }).click();
  expect((await saved).postDataJSON().cihaz_planlari[0].taksit_sayisi).toBe(6);
});

test('sözleşme cihaz planında seri seçimi kayda taşınır', async ({ page }, info) => {
  await page.goto('/admin/abonelik');
  await page.getByRole('button', { name: 'Düzenle', exact: true }).click();
  const dialog = page.getByRole('dialog');
  const selector = dialog.locator('.eisa-multi-lookup');
  await expect(selector.locator('.eisa-multi-lookup__chip')).toContainText(physical.seri_no);
  await selector.locator('.eisa-multi-lookup__chip').click();
  await expect(dialog.locator('.sf-inventory')).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Kaydet', exact: true }).click();
  await expect(page.getByText('1. cihaz planı için envanterden seri numarası seçin.', { exact: true }).first()).toBeVisible();
  await expect(dialog).toBeVisible();
  await selector.getByPlaceholder('Kayıtlı seri numarasını seçin…').click();
  const occupied = selector.getByRole('button').filter({hasText:'SN-BAGLI'});
  await expect(occupied).toBeDisabled();
  await expect(occupied).toContainText('Umut Eczanesi · SZ-42');
  await selector.getByRole('button').filter({ hasText: physical.seri_no }).click();
  const deviceInfo = `${physical.marka} ${physical.model} ${physical.ekran_boyutu}`;
  await expect(dialog.getByLabel('Cihaz Bilgisi', { exact: true })).toHaveCount(0);
  await expect(dialog.getByLabel('Adet', { exact: true })).toHaveCount(0);
  await expect(dialog.locator('.sf-inventory')).toContainText(deviceInfo);
  await expect(selector.locator('.eisa-multi-lookup__dropdown')).toHaveCount(0);
  await capture(page, info, 'contract-device-selection-desktop.png');
  const saved = page.waitForRequest(req => req.url().endsWith('/api/abonelik/sozlesmeler/1/') && req.method() === 'PATCH');
  await dialog.getByRole('button', { name: 'Kaydet', exact: true }).click();
  const plan = (await saved).postDataJSON().cihaz_planlari[0];
  expect(plan.cihazlar).toEqual([1]);
  expect(plan.adet).toBeUndefined();
  expect(plan.cihaz_bilgisi).toBeUndefined();
  expect(plan.donanim_degeri).toBeUndefined();
});

test('sözleşmede dolu önizleme, Ek-2 sekmesi ve indirme', async ({ page }, info) => {
  await page.goto('/admin/abonelik');
  await page.getByRole('button', { name: 'Sözleşmeyi Görüntüle', exact: true }).click();
  await expect(page.locator('.matbu-body')).toContainText('EISA-SN-2026-001');
  await capture(page, info, 'contract-ek1-desktop.png');
  await page.locator('.matbu-body').getByText(physical.seri_no, { exact: false }).first().scrollIntoViewIfNeeded();
  await capture(page, info, 'contract-ek1-filled-fields-desktop.png');
  await page.getByRole('button', { name: 'Ek-2 Teslim Tutanağı', exact: true }).click();
  await expect(page.locator('.matbu-body')).toContainText('CİHAZ TESLİM & KURULUM TUTANAĞI');
  await capture(page, info, 'contract-ek2-desktop.png');
  await page.locator('.matbu-body').getByText(physical.seri_no, { exact: true }).scrollIntoViewIfNeeded();
  await capture(page, info, 'contract-ek2-filled-fields-desktop.png');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Word İndir', exact: true }).click();
  expect((await download).suggestedFilename()).toBe('sozlesme-1-ek2.docx');
});

test('mobilde bölge ve cihaz formları taşmıyor', async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/admin/regions');
  await page.getByRole('button', { name: 'Yeni Bölge', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await capture(page, info, 'region-form-mobile.png');
  await page.getByRole('button', { name: 'Vazgeç', exact: true }).click();
  await page.goto('/admin/device-inventory');
  await page.getByRole('button', { name: 'Yeni Cihaz', exact: true }).click();
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Kaydet', exact: true })).toBeInViewport();
  await page.getByRole('dialog').getByLabel('Notlar').scrollIntoViewIfNeeded();
  await expect(page.getByRole('dialog').getByLabel('Notlar')).toBeInViewport();
  await capture(page, info, 'inventory-form-mobile.png');
});

for (const width of [1440, 390]) {
  test(`Belge editörü kaydırma ve alan önizleme ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.route('**/api/belgeler/**', route => {
      const params = new URL(route.request().url()).searchParams;
      const json = params.get('fields') ? (params.get('sample') ? {'eczane.adi':'Örnek Eczanesi'} : {}) : {
        docs: [], fields:['eczane.adi'], campaigns:[], pharmacies:[], archives:[],
        contracts:[{id:2,eczane__ad:'Örnek'}],
        catalog:{eczane:{title:'Eczane',parts:['<p>{{eczane.adi}}</p>' + '<p>Madde</p>'.repeat(160) + '<p>Son madde</p>','<p>B</p>','<p>C</p>']}},
      };
      return route.fulfill({json});
    });
    await page.goto('/admin/belgeler');
    await page.getByRole('button', {name:/Düzenle/}).first().click();
    const field = page.locator('.sheet [data-field]').first();
    await field.hover();
    await expect(page.getByRole('tooltip')).toContainText('Örnek Eczanesi');
    await expect(page.locator('select[aria-label="Sözleşme"]')).toHaveCount(0);
    await page.mouse.wheel(0, 6000);
    await expect.poll(() => page.locator('.scroll').evaluate(el =>
      el.scrollHeight - el.scrollTop - el.clientHeight)).toBeLessThan(2);
    await expect(page.getByText('Son madde', {exact:true})).toBeInViewport();
    await expect(page.getByRole('tooltip')).toHaveCount(0);
    const search = page.getByLabel('Bölümde ara');
    await search.fill('madde');
    await expect(page.locator('.match-current')).toHaveCount(1);
    await expect(page.locator('.match-other')).toHaveCount(160);
    await search.press('Shift+Enter');
    await expect(page.locator('.match-current')).toBeInViewport();
    await expect(page.locator('.doc-find small')).toContainText('161 / 161');
    await search.press('Escape');
    const editor = page.locator('.sheet .tiptap');
    const line = editor.locator('p').nth(1);
    await line.click();
    await expect(editor).toBeFocused();
    await expect(line).toHaveCSS('caret-color', 'rgb(7, 87, 189)');
    await expect(field).toHaveCSS('caret-color', 'rgb(7, 87, 189)');
    await page.keyboard.press('End');
    await page.keyboard.type(' 1');
    await expect(line).toHaveText('Madde 1');
    await field.click();
    await expect(editor).toBeFocused();
    expect(await field.evaluate(el => el.contains(window.getSelection().anchorNode))).toBe(true);
  });
}

test('Sözleşmeler listesinden güncel şablonu uygula', async ({page}) => {
  let applied = false;
  await page.route('**/api/belgeler/**', async route => {
    if (route.request().method() === 'POST') {
      expect(route.request().postDataJSON()).toMatchObject({action:'applyLatest',contract:1,update:{revision:9}});
      applied = true;
      return route.fulfill({json:{updated:1}});
    }
    return route.fulfill({json:applied ? {} : {'1':{revision:9,version:3,stage:false,custom:false}}});
  });
  await page.goto('/admin/abonelik');
  const button = page.getByRole('button',{name:'Yeni sözleşmeyi uygula'});
  await button.click();
  await expect(page.getByText(/Standart v3/)).toBeVisible();
  await button.last().click();
  await expect(button).toHaveCount(0);
  expect(applied).toBeTruthy();
});

test('Tablo kenarlıkları, Word alanları ve hatalı alan engeli', async ({page}) => {
  const json = {
    docs: [], fields:['eczane.adi'], campaigns:[], pharmacies:[], archives:[], contracts:[],
    catalog:{eczane:{title:'Eczane',parts:['<p>Metin</p>', '<p>Ek</p>', '<p>Ek 2</p>']}},
  };
  await page.route('**/api/belgeler/**', route => {
    if (route.request().method() === 'POST') return route.fulfill({json:{
      parts:['<p>{{eczane.adi}}</p>', '<p>{{şitrkiy.sfi}}</p>', '<p>Ek 2</p>'],
    }});
    return route.fulfill({json:new URL(route.request().url()).searchParams.get('fields')
      ? {'eczane.adi':'Örnek Eczanesi'} : json});
  });
  await page.goto('/admin/belgeler');
  const button = name => page.getByRole('button', { name, exact:true });
  await button('Düzenle').first().click();
  const body = page.locator('.sheet .tiptap');
  await body.click();
  await button('Tablo ekle').click();
  await page.locator('.table-panel input[type=number]').first().fill('4');
  await page.getByLabel('Kenarlıksız').check();
  await button('Tabloyu ekle').click();
  await expect(body.locator('table[data-border=none] tr')).toHaveCount(4);
  await body.locator('td').first().click();
  await button('Kenarlıkları göster').click();
  await expect(body.locator('table[data-border=none]')).toHaveCount(0);
  await button('Kenarlıkları gizle').click();
  await expect(body.locator('table[data-border=none]')).toHaveCount(1);
  page.on('dialog', d => d.accept());
  await page.locator('input[accept=".docx"]').setInputFiles({
    name:'test.docx',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    buffer:Buffer.from('fixture'),
  });
  await expect(body.locator('[data-field]')).toHaveText('{{eczane.adi}}');
  await expect(button('Taslağı kaydet')).toBeDisabled();
  await expect(button('Yayınla')).toBeDisabled();
  await button('Bölüme git').click();
  await expect(body.locator('.field-error')).toHaveCSS('text-decoration-style','wavy');
  await body.click();
  await page.keyboard.press('Control+a');
  await page.keyboard.insertText('{{eczane.adi}}');
  await expect(button('Taslağı kaydet')).toBeEnabled();
  await page.keyboard.press('End');
  await page.keyboard.insertText(' {{şitrkiy.sfi}}');
  await expect(body.locator('.field-error')).toHaveText('{{şitrkiy.sfi}}');
  await expect(button('Taslağı kaydet')).toBeDisabled();
});

for (const width of [1440, 390]) {
  test(`Bağımsız teslim formu ${width}`, async ({page}, info) => {
    await page.setViewportSize({width, height:900});
    const delivery = {
      version:0, signed:false, editable:true, history:[], missing:[], devices:physical.seri_no,
      checks:['Güç adaptörü', 'Bağlantı kontrolü'],
      form:{eden:'',gorev:'',telefon:'',alan:'Ecz. Test',tarih:'2026-12-28',kontroller:[],hasar:'belirsiz',aciklama:''}
    };
    await page.route('**/api/abonelik/sozlesmeler/1/teslim-formu/',route=>{
      if(route.request().method()==='POST'){
        const form=route.request().postDataJSON();
        expect(form).toMatchObject({eden:'Ali Teknik',gorev:'Teknisyen',kontroller:['Güç adaptörü'],version:0});
        expect(form.telefon).toBe('5551112233');
        expect(form.saat).toBeUndefined();
        expect(form.yer).toBeUndefined();
        delivery.version=1;
        delivery.form=form;
      }
      return route.fulfill({json:delivery});
    });
    await page.goto('/admin/abonelik');
    await page.getByRole('button',{name:'Teslim formu oluştur'}).click();
    const modal=page.getByRole('dialog',{name:'Cihaz teslim ve kurulum tutanağı'});
    await modal.getByLabel('Ad soyad').fill('Ali Teknik');
    await modal.getByLabel('Görevi').fill('Teknisyen');
    const phone = modal.getByLabel('Telefon');
    await phone.fill('55a 53-2');
    await expect(phone).toHaveValue('55532');
    expect(await phone.evaluate(input => input.checkValidity())).toBe(false);
    await phone.fill('55511122334');
    await expect(phone).toHaveValue('5551112233');
    await expect(modal.getByLabel('Teslim saati')).toHaveCount(0);
    await expect(modal.getByLabel('Teslim yeri')).toHaveCount(0);
    await expect(modal.getByLabel('Teslim alan')).toHaveValue('Ecz. Test');
    await page.screenshot({path:info.outputPath('teslim.png')});
    await modal.getByText(/Aksesuar ve kurulum/).click();
    await modal.getByLabel('Güç adaptörü').check();
    await modal.getByText('Tutanağı oluştur').click();
    await expect(modal.getByText('PDF / Yazdır')).toHaveAttribute('href',/surum=1/);
    await expect(modal.getByText('Yeni sürümü kaydet')).toBeDisabled();
    expect(await modal.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBeTruthy();
  });
}

test('mevcut kiosk ile envanter eşleştirme', async ({ page }, info) => {
  const kiosk = { id: 31, ad: 'Kiosk 31', mac_adresi: 'AA:BB:CC:12:34:56', eczane: 1, eczane_adi: pharmacy.ad };
  await page.route('**/api/pharmacies/kiosks/', route => route.fulfill({ json: [kiosk] }));
  await page.route('**/api/pharmacies/cihazlar/1/eslestir/', async route => {
    expect(route.request().postDataJSON()).toEqual({ kiosk: 31 });
    kiosk.fiziksel_cihaz = physical;
    await route.fulfill({ json: physical });
  });
  await page.goto('/admin/devices');
  await page.getByRole('button', { name: 'Cihaz eşleştir', exact: true }).click();
  const modal = page.locator('#kiosk-modal');
  await modal.getByLabel('Kayıtlı fiziksel cihaz').selectOption('1');
  await expect(modal.locator('option')).toHaveCount(2);
  await capture(page, info, 'kiosk-match.png');
  await modal.getByRole('button', { name: 'Eşleştir', exact: true }).click();
  await expect(page.getByText(physical.seri_no, { exact: true })).toBeVisible();
});

test('eczane ekranından provizyon onayında cihaz seçimi', async ({ page }, info) => {
  await page.goto('/admin/devices?kiosk_tab=pending');
  await page.getByTitle('Onayla', { exact: true }).click();
  const modal = page.locator('.eisa-modal').filter({ hasText: 'MAC adresli cihazı onaylıyorsunuz' });
  await modal.getByText('Eczane adı, il veya ilçe ile ara…', { exact: true }).click();
  await modal.getByText(pharmacy.ad, { exact: true }).click();
  await modal.getByLabel('Kayıtlı fiziksel cihaz').selectOption('1');
  await modal.locator('input[placeholder="Örn: Kiosk 1"]').fill('Kiosk 1');
  await capture(page, info, 'kiosk-provision.png');
  const saved = page.waitForRequest(r => r.url().includes('/approve/') && r.method() === 'POST');
  await modal.getByRole('button', { name: 'Onayla', exact: true }).click();
  expect((await saved).postDataJSON()).toMatchObject({ eczane_id: 1, fiziksel_cihaz_id: 1 });
});

test('envanterde yalnız kullanılmamış cihaz silinir', async ({ page }, info) => {
  let rows = [
    { ...physical, silme_engeli: 'Sözleşmede kullanılmış cihaz silinemez.' },
    { ...physical, id: 57, seri_no: 'STOK-57', silme_engeli: '' },
  ];
  await page.route('**/api/pharmacies/cihazlar/**', async route => {
    if (route.request().method() === 'DELETE') {
      expect(route.request().url()).toContain('/cihazlar/57/');
      rows = rows.slice(0, 1);
      return route.fulfill({ status: 204 });
    }
    return route.fulfill({ json: rows });
  });
  await page.goto('/admin/device-inventory');
  const protectedRow = page.getByRole('row').filter({ hasText: physical.seri_no });
  await expect(protectedRow.getByLabel('Cihazı sil')).toBeDisabled();
  await expect(protectedRow.getByTitle('Sözleşmede kullanılmış cihaz silinemez.')).toBeVisible();
  const stock = page.getByRole('row').filter({ hasText: 'STOK-57' });
  await stock.getByLabel('Cihazı sil').click();
  await expect(page.getByText(/STOK-57 seri numaralı/)).toBeVisible();
  await capture(page, info, 'inventory-delete-confirm.png');
  await page.getByRole('button', { name: 'Sil', exact: true }).click();
  await expect(stock).toHaveCount(0);
  await expect(protectedRow).toBeVisible();
});
