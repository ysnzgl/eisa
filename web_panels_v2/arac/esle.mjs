/**
 * Eski panelden kopyalanan iş mantığını izler. Eski panele yazmaz.
 *   npm run esle                eskide değişen dosyaları listeler
 *   npm run esle -- al          burada değiştirilmemiş dosyaları eskiden yeniden kopyalar
 *   npm run esle -- ekle <yol>  eski src altındaki dosyayı kopyalar ve kayda alır (ör. services/users.js)
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { KOK } from './kurallar.mjs';

const ESKI = path.resolve(KOK, '../web_panels/src'), YENI = path.join(KOK, 'src'), KAYIT = path.join(KOK, 'arac/kopyalar.json');
const ozet = (f) => (fs.existsSync(f) ? crypto.createHash('sha256').update(fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n')).digest('hex').slice(0, 16) : null);
const yaz = (k) => fs.writeFileSync(KAYIT, `${JSON.stringify(k, null, 2)}\n`);
const komut = process.argv[2];

if (komut === 'ekle') {
  const kayit = JSON.parse(fs.readFileSync(KAYIT, 'utf8')), yollar = process.argv.slice(3).map((y) => y.replace(/\\/g, '/'));
  if (!yollar.length) { console.error('Kopyalanacak yol verin: npm run esle -- ekle services/users.js'); process.exit(1); }
  for (const y of yollar) {
    const e = path.join(ESKI, y), h = path.join(YENI, y);
    if (!fs.existsSync(e)) { console.error('YOK', y); process.exitCode = 1; continue; }
    if (fs.existsSync(h) && ozet(h) !== ozet(e) && !kayit[y]) { console.error('ATLANDI', y, '(yeni panelde farklı bir dosya var)'); process.exitCode = 1; continue; }
    fs.mkdirSync(path.dirname(h), { recursive: true }); fs.copyFileSync(e, h); kayit[y] = ozet(e); console.log('EKLENDI', y);
  }
  yaz(Object.fromEntries(Object.entries(kayit).sort(([a], [b]) => a.localeCompare(b))));
} else if (komut === 'ilk') {
  const kayit = {};
  for (const k of ['services', 'stores', 'lib', 'composables', 'data', 'data/yardim']) for (const g of fs.existsSync(path.join(YENI, k)) ? fs.readdirSync(path.join(YENI, k), { withFileTypes: true }) : []) {
    const yol = `${k}/${g.name}`;
    if (g.isFile() && ozet(path.join(ESKI, yol)) === ozet(path.join(YENI, yol))) kayit[yol] = ozet(path.join(ESKI, yol));
  }
  yaz(kayit); console.log(`${Object.keys(kayit).length} dosya kayda alındı`);
} else {
  const kayit = JSON.parse(fs.readFileSync(KAYIT, 'utf8')), degisen = Object.keys(kayit).filter((y) => ozet(path.join(ESKI, y)) !== kayit[y]);
  for (const y of degisen) {
    const e = path.join(ESKI, y), h = path.join(YENI, y), burada = ozet(h) !== kayit[y];
    if (komut === 'al' && !burada && fs.existsSync(e)) { fs.copyFileSync(e, h); kayit[y] = ozet(e); console.log('ALINDI', y); }
    else console.log('DEGISTI', y, !fs.existsSync(e) ? '(eskide silinmiş)' : burada ? '(iki tarafta da değişmiş, elle birleştir)' : '');
  }
  if (komut === 'al') yaz(kayit);
  if (!degisen.length) console.log('Kopyalar eski panelle aynı');
}
