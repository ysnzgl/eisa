/** Eczane seslerinin çalma planı: seçenekler, sınırlar ve okunur özetler. */
export const GUNLER = [
  { no: 1, ad: 'Pzt' }, { no: 2, ad: 'Sal' }, { no: 3, ad: 'Çar' }, { no: 4, ad: 'Per' },
  { no: 5, ad: 'Cum' }, { no: 6, ad: 'Cmt' }, { no: 7, ad: 'Paz' },
];

export const MODLAR = [
  { kod: 'SAATLI', ad: 'Seçtiğim saat aralıklarında', aciklama: 'Yalnız eklediğiniz gün ve aralıklarda, seçtiğiniz kadar çalar.' },
  { kod: 'DONGU', ad: 'Diğer seslerle karışık', aciklama: 'Kiosk boştayken çalan seslerin arasına girer.' },
  { kod: 'IKISI', ad: 'İkisi birden', aciklama: 'Hem seçtiğiniz aralıklarda hem diğer seslerin arasında çalar.' },
];

export const EN_FAZLA_ARALIK = 6;
const SAATTE_EN_FAZLA = 2;

export const enFazlaAdet = ({ baslangic, bitis }) => (bitis - baslangic) * SAATTE_EN_FAZLA;

const ikiHane = (sayi) => String(sayi).padStart(2, '0');
export const saatYaz = (saat) => `${ikiHane(saat)}:00`;

export function modAdi(kod) {
  return MODLAR.find((mod) => mod.kod === kod)?.ad ?? kod;
}

export function gunOzeti(gunler) {
  const secili = gunler.join('');
  if (secili === '1234567') return 'Her gün';
  if (secili === '12345') return 'Hafta içi';
  if (secili === '67') return 'Hafta sonu';
  return GUNLER.filter((gun) => gunler.includes(gun.no)).map((gun) => gun.ad).join(', ');
}

export function aralikOzeti({ baslangic, bitis, adet }) {
  return `${saatYaz(baslangic)}–${saatYaz(bitis)} · ${adet} kez`;
}

/** Sunucudaki `EczaneSesi.calma_saatleri` ile aynı dağıtım; formda önizleme için. */
export function calmaSaatleri(araliklar) {
  const dakikalar = new Set();
  for (const { baslangic, bitis, adet } of araliklar) {
    for (let sira = 0; sira < adet; sira += 1) {
      dakikalar.add(baslangic * 60 + Math.floor((sira * (bitis - baslangic) * 60) / adet));
    }
  }
  return [...dakikalar].sort((a, b) => a - b).map((dakika) => `${ikiHane(Math.floor(dakika / 60))}:${ikiHane(dakika % 60)}`);
}

export function aralikHatasi(araliklar) {
  if (!araliklar.length) return 'En az bir saat aralığı ekleyin.';
  const sirali = [...araliklar].sort((a, b) => a.baslangic - b.baslangic);
  if (sirali.some((aralik, index) => index > 0 && sirali[index - 1].bitis > aralik.baslangic)) return 'Saat aralıkları çakışmamalıdır.';
  return '';
}
