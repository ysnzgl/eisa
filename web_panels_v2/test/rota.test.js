/** Rotalar, yetki ve menü eski panelle aynı kalmalı. */
import fs from 'node:fs';
import path from 'node:path';
import { KOK } from '../arac/kurallar.mjs';
import { rolMenusu } from '../src/menu';
import router, { yetkiKontrolu } from '../src/router';
import { baglanti } from '../src/yardimci/gecis';

const auth = (role, ek = {}) => ({ role, isAuthenticated: Boolean(role), panelKisitli: false, ...ek });
const karar = (yol, a) => yetkiKontrolu(router.resolve(yol), a);
const eskiRouter = fs.readFileSync(path.join(KOK, '../web_panels/src/router/index.js'), 'utf8'), eskiKabuk = fs.readFileSync(path.join(KOK, '../web_panels/src/views/admin/AdminLayout.vue'), 'utf8');

it.each([
  ['/admin/users', 'superadmin', true], ['/admin/web-sitesi/ayarlar', 'superadmin', true], ['/admin/web-sitesi/sayfalar/1', 'editor', true], ['/pharmacist/qr', 'pharmacist', true],
  ['/admin', 'editor', { path: '/admin/web-sitesi' }], ['/pharmacist', 'editor', { path: '/admin/web-sitesi' }], ['/admin/web-sitesi', 'pharmacist', { path: '/login' }], ['/admin', '', { path: '/login' }],
])('%s, %s', (yol, rol, beklenen) => expect(karar(yol, auth(rol))).toEqual(beklenen));

it('kısıtlı eczacı yalnız Hesabım ekranına girer ve menüde yalnız onu görür', () => {
  const k = auth('pharmacist', { panelKisitli: true });
  expect(karar('/pharmacist/qr', k)).toEqual({ path: '/pharmacist/hesabim' });
  expect(karar('/pharmacist/hesabim', k)).toBe(true);
  expect(rolMenusu('pharmacist', true)[0].ogeler.map((o) => o.yol)).toEqual(['/pharmacist/hesabim']);
});

it('eski paneldeki hiçbir ekran, yardım konusu ve menü öğesi kaybolmaz', () => {
  let kok = '', sayi = 0;
  for (const s of eskiRouter.split('\n')) {
    kok = s.match(/^\s{4}path: '([^']+)'/)?.[1] ?? kok;
    const m = s.match(/\{ path: '([^']*)',\s+component.*yardim: \[([^\]]*)\]/); if (!m) continue;
    sayi++;
    const r = router.resolve(`${kok}${m[1] && `/${m[1].replace(':id', '1')}`}`);
    expect(r.meta.yardim, r.path).toEqual([...m[2].matchAll(/'([^']+)'/g)].map((x) => x[1]));
  }
  expect(sayi).toBeGreaterThan(40);
  const yeni = ['superadmin', 'editor', 'pharmacist'].flatMap((r) => rolMenusu(r).flatMap((g) => g.ogeler.map((o) => o.yol)));
  for (const [, yol] of eskiKabuk.matchAll(/\{ to: '([^']+)'/g)) expect(yeni).toContain(yol);
});

it('taşınmamış ekran eski panele, taşınan ekran yeni panele bağlanır', () => {
  window.__APP_CONFIG__ = { ESKI_PANEL_URL: 'http://eski:5174/' };
  expect(baglanti({ path: '/admin/devices', query: { kiosk_tab: 'online' } })).toEqual({ href: 'http://eski:5174/admin/devices?kiosk_tab=online', yeniSekme: true });
  expect(baglanti('/pharmacist/qr')).toEqual({ to: '/pharmacist/qr' });
  expect(baglanti({ path: '/pharmacist/duty', query: { month: '2027-01' } })).toEqual({ to: '/pharmacist/duty?month=2027-01' });
});
