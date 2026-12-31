/**
 * Yeni panele taşınmamış ekranlar eski panelde açılır. Bir ekranın taşındığını yalnız router bilir:
 * rotası `Tasinmadi` sayfasına gidiyorsa bağlantı eski panele, değilse yeni panele kurulur.
 */
import router from '../router';

export const eskiAdres = (yol) => { const kok = window.__APP_CONFIG__?.ESKI_PANEL_URL; return kok ? `${kok.replace(/\/$/, '')}${yol}` : null; };

/** Dugme, menü ve kart bileşenlerine v-bind ile verilir: { to } ya da { href, yeniSekme }. */
export function baglanti(hedef) {
  const r = router.resolve(hedef), eski = r.meta.tasinmadi ? eskiAdres(r.fullPath) : null;
  return eski ? { href: eski, yeniSekme: true } : { to: r.fullPath };
}

export function git(hedef) {
  const b = baglanti(hedef);
  if (b.href) window.open(b.href, '_blank', 'noopener'); else router.push(b.to);
}
