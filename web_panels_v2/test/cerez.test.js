/** Yeni panelin oturumu eski panelinkinden ayrı kalır. */
import { cerezAl, cerezGonder, yalitilmisProxy } from '../arac/cerez.mjs';

it('backend yalnız yeni panelin çerezlerini öneksiz görür', () => {
  expect(cerezGonder('eisa_access=eski; yeni_eisa_access=yeni; csrftoken=e; yeni_csrftoken=y')).toBe('eisa_access=yeni; csrftoken=y');
  expect(cerezGonder('eisa_access=eski')).toBe('');
});
it('gelen çerez önekle ve alan adı olmadan saklanır', () => {
  expect(cerezAl(['eisa_access=a; Domain=.eisa.com.tr; HttpOnly; Path=/'])).toEqual(['yeni_eisa_access=a; HttpOnly; Path=/']);
});
it('proxy eski çerezleri iletmez, Origin değerini hedefe eşler', () => {
  const olay = {}; yalitilmisProxy('http://hedef').configure({ on: (a, f) => { olay[a] = f; } });
  const giden = {}, istek = { setHeader: (a, d) => { giden[a] = d; }, removeHeader: (a) => { giden[a] = null; } };
  olay.proxyReq(istek, { headers: { cookie: 'eisa_access=eski', origin: 'http://localhost:5175' } });
  expect(giden).toEqual({ cookie: null, origin: 'http://hedef' });
});
