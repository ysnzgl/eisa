/** Rol menüleri. Eski paneldeki öğelerin tamamı buradadır; rozet adları useKabuk içindeki sayaçlardır. */
const WEB_SITESI = [
  { yol: '/admin/web-sitesi', ad: 'Sayfalar', tam: true },
  { yol: '/admin/web-sitesi/menuler', ad: 'Menüler' },
  { yol: '/admin/web-sitesi/blog', ad: 'Blog' },
  { yol: '/admin/web-sitesi/medya', ad: 'Medya' },
  { yol: '/admin/web-sitesi/basvurular', ad: 'Başvurular', rozet: 'basvuru' },
  { yol: '/admin/web-sitesi/ayarlar', ad: 'Site Ayarları' },
];

const YONETICI = [
  { ogeler: [{ yol: '/admin', ad: 'Dashboard', tam: true }] },
  { ad: 'Eczane & Kiosk', ogeler: [
    { yol: '/admin/devices', ad: 'Eczane & Cihaz', rozet: 'cihaz' },
    { yol: '/admin/regions', ad: 'Bölge Tanımları' },
    { yol: '/admin/device-inventory', ad: 'Cihaz Tanımları' },
    { yol: '/admin/kiosk-activities', ad: 'Kiosk Hareketleri' },
    { yol: '/admin/eczane-sesleri', ad: 'Eczane Sesleri' },
  ] },
  { ad: 'Kiosk İçeriği', ogeler: [
    { yol: '/admin/medical-logic', ad: 'Algoritma Editörü' },
    { yol: '/admin/danisma', ad: 'Danışma Kategorileri' },
    { yol: '/admin/content-management', ad: 'İçerik Yönetimi' },
  ] },
  { ad: 'Kiosk Sponsorluk & Yayın', ogeler: [
    { yol: '/admin/dooh/control-center', ad: 'Kontrol Merkezi' },
    { yol: '/admin/kiosk-sponsorships', ad: 'Kiosk Sponsorluk' },
    { yol: '/admin/campaigns', ad: 'Sponsorluk Tanımları' },
    { yol: '/admin/sponsorship-tariffs', ad: 'Sponsorluk Tarifeleri' },
    { yol: '/admin/sponsor-payments', ad: 'Sponsor Tahsilatları' },
    { yol: '/admin/barkod-logolar', ad: 'Barkod Logo Sponsorluk' },
  ] },
  { ad: 'Eczane Paneli Sponsorluk', ogeler: [
    { yol: '/admin/pharmacy-campaigns', ad: 'Eczacı Ekran Sponsorluk' },
    { yol: '/admin/urun-sponsorluklari', ad: 'Ürün Kutucuğu Sponsorluk' },
  ] },
  { ad: 'Web Sitesi', ogeler: WEB_SITESI },
  { ad: 'Destek & İletişim', ogeler: [
    { yol: '/admin/destek', ad: 'Görüş ve Destek', rozet: 'destek' },
    { yol: '/admin/is-takip', ad: 'İş Takibi' },
    { yol: '/admin/announcements', ad: 'Duyuru Yönetimi' },
  ] },
  { ad: 'Yönetim', ogeler: [
    { yol: '/admin/belgeler', ad: 'Sözleşme ve Belgeler' },
    { yol: '/admin/abonelik', ad: 'Abonelik ve Ödeme', rozet: 'talep' },
    { yol: '/admin/sirket-tanimi', ad: 'Şirket Tanımı' },
    { yol: '/admin/users', ad: 'Kullanıcı Yönetimi' },
  ] },
  { ogeler: [{ yol: '/admin/yardim', ad: 'Yardım Merkezi' }] },
];

const EDITOR = [{ ogeler: [...WEB_SITESI, { yol: '/admin/web-sitesi/yardim', ad: 'Yardım Merkezi' }] }];

/** Eczacıda `one` öğeler üst satırda, kalanlar "Diğer" altında durur. */
const ECZACI = [{ ogeler: [
  { yol: '/pharmacist', ad: 'Ana Sayfa', tam: true, one: true },
  { yol: '/pharmacist/kiosk-activities', ad: 'Kiosk Hareketleri', one: true },
  { yol: '/pharmacist/hesabim', ad: 'Hesabım ve Ödemeler', rozet: 'onay', one: true },
  { yol: '/pharmacist/duty', ad: 'Nöbet Takvimi', one: true },
  { yol: '/pharmacist/qr', ad: 'QR Okutma' },
  { yol: '/pharmacist/sesler', ad: 'Kiosk Sesleri' },
  { yol: '/pharmacist/announcements', ad: 'Duyurular' },
  { yol: '/pharmacist/destek', ad: 'Görüş ve Destek' },
  { yol: '/pharmacist/yardim', ad: 'Yardım Merkezi' },
] }];

/** Ödemesi gecikmiş ya da sözleşmesiz eczacı yalnız Hesabım'ı görür. */
export function rolMenusu(rol, panelKisitli = false) {
  if (rol === 'superadmin') return YONETICI;
  if (rol === 'editor') return EDITOR;
  if (rol !== 'pharmacist') return [];
  return panelKisitli ? [{ ogeler: ECZACI[0].ogeler.filter((o) => o.yol === '/pharmacist/hesabim') }] : ECZACI;
}

export const aktifMi = (oge, yol) => yol === oge.yol || (!oge.tam && yol.startsWith(`${oge.yol}/`));
