/** Nokta alanının yerleşim hesapları. Saf fonksiyonlardır; çıktı: Map(id → { x, y, olcek }). */
const R = 7;

/**
 * Bir güne ait noktalar: yatayda saat, dikeyde kiosk. Aynı dakikalara düşenler üst üste dizilir, yığın dolunca
 * en yakın boş yere kayar. Kalabalık günde noktalar küçülür; hiçbir nokta ötekinin altında kalmaz.
 */
export function zamanYerleri(noktalar, seritler, { G, Y, bas, son }) {
  const satir = (Y - 6) / seritler.length, sirali = [...noktalar].sort((a, b) => a.saat - b.saat);
  for (let adim = G < 600 ? 15 : 24; ; adim -= 2) {
    const yer = new Map(), dolu = new Map(), kat = Math.max(1, Math.floor((satir - 34) / adim)), sonKova = Math.floor((G - 2 * R) / adim);
    let enUzak = 0;
    for (const n of sirali) {
      const s = seritler.findIndex((x) => x.id === n.serit); if (s < 0) continue;
      const asil = Math.min(sonKova, Math.round((((Math.min(son, Math.max(bas, n.saat)) - bas) / (son - bas)) * (G - 2 * R)) / adim));
      const say = (k) => dolu.get(`${s}-${k}`) ?? 0;
      let k = asil;
      for (let u = 1; say(k) >= kat && u <= sonKova; u++) k = asil + u <= sonKova && say(asil + u) < kat ? asil + u : asil - u >= 0 && say(asil - u) < kat ? asil - u : k;
      yer.set(n.id, { x: k * adim, y: satir * (s + 1) - 26 - 2 * R - 4 - say(k) * adim, olcek: (adim - 4) / (2 * R) });
      dolu.set(`${s}-${k}`, say(k) + 1); enUzak = Math.max(enUzak, Math.abs(k - asil) * adim);
    }
    if (enUzak <= 50 || adim <= 7) return yer;
  }
}

/** Her sütun bir gün ya da değer; noktalar alttan yukarı dizilir ve alana sığacak kadar küçülür. */
export function sutunYerleri(noktalar, adet, { G, Y }) {
  const gruplar = Array.from({ length: adet }, () => []), en = G / adet, yer = new Map();
  for (const n of noktalar) gruplar[n.sutun]?.push(n);
  const enCok = Math.max(1, ...gruplar.map((g) => g.length));
  let adim = 29, yan = 1;
  for (; adim > 4; adim -= 0.5) { yan = Math.max(1, Math.floor((en - 3) / adim)); if (adim <= Math.max(en, 5) && Math.ceil(enCok / yan) * adim <= Y) break; }
  gruplar.forEach((g, i) => g.forEach((n, j) => yer.set(n.id, { x: (i + 0.5) * en - R + ((j % yan) - (yan - 1) / 2) * adim, y: Y - adim / 2 - R - Math.floor(j / yan) * adim, olcek: (adim - (adim > 12 ? 3 : 1.5)) / (2 * R) })));
  return yer;
}

/** Başlıklı kümeler: il, ilçe ya da durum. */
export function grupYerleri(gruplar, { G }) {
  const dar = G < 600, adim = dar ? 14 : 19, yer = new Map(), etiketler = [];
  let x = 0, y = 0, satir = 0;
  for (const { ad, noktalar } of gruplar) {
    const en = Math.min(Math.floor(G / adim), Math.max(Math.ceil((ad.length * 9 + 30) / adim), Math.ceil(Math.sqrt(noktalar.length * (dar ? 1.5 : 2.3)))));
    if (x && x + en * adim > G) { x = 0; y += satir; satir = 0; }
    etiketler.push({ ad, sayi: noktalar.length, x, y });
    noktalar.forEach((n, i) => yer.set(n.id, { x: x + (i % en) * adim, y: y + 30 + Math.floor(i / en) * adim, olcek: dar ? 0.8 : 1 }));
    satir = Math.max(satir, 30 + Math.ceil(noktalar.length / en) * adim + (dar ? 12 : 22));
    x += en * adim + (dar ? 18 : 42);
  }
  return { yer, etiketler, yukseklik: y + satir };
}
