/** Web sitesi ekranlarının ortak işleri: önizleme sekmesi, menü rozeti, alan uzunluğu. */
import { toast } from 'vue-sonner';
import { humanError } from '../services/api';
import { listSayfalar, sayfaOnizleme } from '../services/website';

/**
 * Önizleme adresini yeni sekmede açar. Açılır pencere engelleyicisine takılmamak için sekme
 * tıklama anında açılır, adres gelince yönlendirilir. `adresGetir` false dönerse sekme kapanır.
 */
export async function sekmedeAc(adresGetir, { hataGoster = true } = {}) {
  const sekme = window.open('about:blank', '_blank');
  try {
    const url = await adresGetir();
    if (!url) { sekme?.close(); return false; }
    if (sekme) sekme.location.href = url;
    else window.open(url, '_blank', 'noopener');
    return true;
  } catch (e) {
    sekme?.close();
    if (hataGoster) toast.error(humanError(e));
    return false;
  }
}

/** Siteyi önizleme modunda açar (yayınlanmamış taslaklar dahil). Varsayılan: anasayfa. */
export function siteyiOnizle(sayfaId = null) {
  return sekmedeAc(async () => {
    let id = sayfaId;
    if (!id) {
      const sayfalar = await listSayfalar();
      id = (sayfalar.find((s) => s.slug === 'anasayfa') ?? sayfalar[0])?.id ?? null;
    }
    if (!id) { toast.error('Önizlenecek sayfa bulunamadı.'); return null; }
    return (await sayfaOnizleme(id)).url;
  });
}

/** Kabuk, menüdeki başvuru rozetini bu olayla yeniler. */
export function rozetleriYenile() {
  window.dispatchEvent(new Event('eisa-nav-badges-refresh'));
}

/** Eski ekrandaki maxlength sınırları; yeni paneldeki Alan bileşeni sınır koymadığı için kayıttan önce denetlenir. */
export function uzunlukHatalari(form, sinirlar) {
  const h = {};
  for (const [alan, enCok] of Object.entries(sinirlar)) {
    if (String(form[alan] ?? '').length > enCok) h[alan] = [`En fazla ${enCok} karakter olabilir.`];
  }
  return h;
}

/** "Sitede ara" sonucundan gelen alan adını yeni paneldeki alan seçicisine çevirir. */
export const alanSecicisi = (alanlar) => Object.fromEntries(alanlar.map((a) => [a, `[data-alan-yolu="${a}"]`]));
