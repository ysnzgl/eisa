/** Abonelik ekranlarının ortak biçim ve indirme yardımcıları. */
export const tl = (v) => Number(v || 0).toLocaleString('tr-TR', { style: 'currency', currency: 'TRY' });
export const tarihSaat = (iso) => (iso ? new Date(iso).toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' }) : '—');
export const bugunIst = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' });
export const liste = (data) => (Array.isArray(data) ? data : data?.results ?? []);

/** Blob'u verilen adla indirir. */
export function dosyaIndir(blob, ad) {
  const href = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = href; a.download = ad;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}

/** Sunucu hata gövdesinden ilk okunur mesajı çıkarır. */
export function sunucuHatasi(e, yedek, alanlar = []) {
  const d = e?.response?.data;
  for (const a of alanlar) {
    const v = a.split('.').reduce((o, k) => o?.[k], d);
    if (v) return Array.isArray(v) ? String(v[0]) : String(v);
  }
  return d?.detail || yedek;
}
