/** Panelin bütün tarih işleri İstanbul gününe göre yapılır; tarayıcının saat dilimine güvenilmez. */
const DILIM = 'Europe/Istanbul';
const orta = (gun) => new Date(`${gun}T12:00:00Z`);
const iso = (d) => d.toISOString().slice(0, 10);

export const gunu = (an) => new Intl.DateTimeFormat('en-CA', { timeZone: DILIM }).format(new Date(an));
export const bugun = () => gunu(Date.now());
export const gunEkle = (gun, n) => { const d = orta(gun); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
export const haftaBasi = (gun) => gunEkle(gun, 1 - (orta(gun).getUTCDay() || 7));
export const ayEkle = (ay, n) => { const [y, a] = ay.split('-').map(Number); return iso(new Date(Date.UTC(y, a - 1 + n, 1, 12))).slice(0, 7); };

export const gunYaz = (gun, secenek = { day: 'numeric', month: 'long' }) => orta(gun).toLocaleDateString('tr-TR', { ...secenek, timeZone: DILIM });
export const ayYaz = (ay) => gunYaz(`${ay}-01`, { month: 'long', year: 'numeric' });
export const haftaYaz = (bas) => { const k = { day: 'numeric', month: 'short' }; return `${gunYaz(bas, k)} – ${gunYaz(gunEkle(bas, 6), k)}`; };
export const saatYaz = (an) => new Date(an).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', timeZone: DILIM });
export const anYaz = (an) => (an ? new Date(an).toLocaleString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: DILIM }) : 'Yok');
/** 14:30 → 14.5 */
export const saatDegeri = (an) => { const [s, d] = saatYaz(an).split(':').map(Number); return s + d / 60; };

export function oncesi(an) {
  if (!an) return 'Hiç bağlanmadı';
  const sn = Math.max(0, Math.floor((Date.now() - new Date(an).getTime()) / 1000));
  if (sn < 60) return `${sn} sn önce`;
  if (sn < 3600) return `${Math.floor(sn / 60)} dk önce`;
  if (sn < 86400) return `${Math.floor(sn / 3600)} sa önce`;
  return `${Math.floor(sn / 86400)} gün önce`;
}
