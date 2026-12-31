/** İçerik ekranlarının (algoritma, danışma, bekleme içeriği) ortak yardımcıları. */

/** Hedef cinsiyet seçimi: '' tüm cinsiyetler demektir. */
export const cinsiyetSecenekleri = (cinsiyetler) => [{ deger: '', ad: 'Tümü' }, ...cinsiyetler.map((c) => ({ deger: String(c.id), ad: c.ad }))];

export const yasSecenekleri = (yaslar) => yaslar.map((y) => ({ id: y.id, ad: y.ad }));

/** Kategori ve soru rozetleri. etkenSayisi verilmezse etken madde rozeti çıkmaz. */
export function hedefRozetleri(kayit, cinsiyetler, etkenSayisi = null) {
  const r = [], yas = (kayit.target_age_ranges ?? []).length;
  const c = kayit.target_gender == null ? null : cinsiyetler.find((x) => x.id === kayit.target_gender);
  if (etkenSayisi !== null) r.push({ metin: `${etkenSayisi} etken madde`, ton: etkenSayisi > 0 ? 'olumlu' : 'notr' });
  r.push({ metin: yas ? `Yaş: ${yas} aralık` : 'Yaş: ∞', ton: yas ? 'dikkat' : 'notr' });
  r.push({ metin: `Cinsiyet: ${c ? c.ad : 'Tümü'}`, ton: c ? 'dikkat' : 'notr' });
  return r;
}

/** Form açılırken alınan anlık görüntüyle karşılaştırır; kaydedilmemiş değişiklik varsa true. */
export const goruntu = (deger) => JSON.stringify(deger);

/** Alan bileşeni değerleri metin döndürür; seçim listelerinde sayıya çevirir. */
export const sayiya = (d) => (d === '' || d === null || d === undefined ? null : Number(d));

export const hataMetni = (e, yedek) => {
  const d = e?.response?.data;
  if (typeof d?.detail === 'string') return d.detail;
  if (d && typeof d === 'object') { const ilk = Object.values(d).flat().find((v) => typeof v === 'string'); if (ilk) return ilk; }
  return yedek;
};
