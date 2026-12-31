/** QR kodu denetimi: eski 8 haneli kod ya da son hanesi denetim olan 9 haneli Crockford Base32. */
const ALFABE = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

export const qrDuzelt = (ham) => String(ham ?? '').trim().toUpperCase();

export function qrGecerli(kod) {
  if (/^[0-9A-Z]{8}$/.test(kod)) return true;
  if (kod.length !== 9 || [...kod].some((k) => !ALFABE.includes(k))) return false;
  const toplam = [...kod.slice(0, 8)].reduce((t, k, i) => t + ALFABE.indexOf(k) * (i + 1), 0);
  return kod[8] === ALFABE[toplam % 32];
}
