/**
 * Tarayıcı çerezleri porta göre ayırmaz. localhost:5174 (eski) ile localhost:5175 (yeni) aynı
 * çerezi paylaşsaydı birinden çıkış yapmak ötekini de kapatırdı. Yeni panelin proxy'si bu yüzden
 * çerezlerini `yeni_` önekiyle saklar ve backend'e yalnız kendi çerezlerini öneksiz iletir.
 */
export const ONEK = 'yeni_';

export function cerezGonder(baslik = '') {
  return baslik.split(/;\s*/).filter((c) => c.startsWith(ONEK)).map((c) => c.slice(ONEK.length)).join('; ');
}

export function cerezAl(basliklar = []) {
  return basliklar.map((c) => `${ONEK}${c.replace(/;\s*domain=[^;]*/i, '')}`);
}

export function yalitilmisProxy(hedef) {
  return {
    target: hedef,
    changeOrigin: true,
    configure(proxy) {
      proxy.on('proxyReq', (istek, gelen) => {
        const c = cerezGonder(gelen.headers.cookie);
        if (c) istek.setHeader('cookie', c); else istek.removeHeader('cookie');
        // Django, CSRF için Origin ile Host'un aynı olmasını ister; backend ayarı değişmesin diye burada eşlenir.
        if (gelen.headers.origin) istek.setHeader('origin', hedef);
      });
      proxy.on('proxyRes', (yanit) => { if (yanit.headers['set-cookie']) yanit.headers['set-cookie'] = cerezAl(yanit.headers['set-cookie']); });
    },
  };
}
