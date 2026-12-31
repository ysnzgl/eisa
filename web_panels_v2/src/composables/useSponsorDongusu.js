/**
 * Eczacı ekran sponsorluğu: şerit ve bekleme ekranı aynı döngüyü kullanır.
 * Sayım kuralları eski panelle birebir aynıdır (PharmacistCampaignDisplay.vue):
 *   - her dönüşte görünen kampanya SERIT ya da BEKLEME olarak bir kez sayılır, sekme gizliyken sayılmaz;
 *   - 90 sn hareketsizlikte bekleme ekranı açılır, açık pencere varken ertelenir;
 *   - sayımlar 5 dakikada bir, sekme gizlenince ve ekrandan çıkınca gönderilir, gönderilemeyen geri eklenir.
 */
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { http } from '../services/api';

const YOL = '/api/campaigns/v2/pharmacy-campaigns/';
const YENILEME = 5 * 60_000, HAREKETSIZ = 90_000, FARE = 500;

/** Sayımlar ekrandan bağımsız durur; çıkışta oturum kapanmadan gönderilebilsin diye tek kopyadır. */
const bekleyen = new Map();
export async function gosterimleriGonder() {
  if (!bekleyen.size) return;
  const giden = new Map(bekleyen); bekleyen.clear();
  try {
    await http.post(`${YOL}gosterim/`, { kayitlar: [...giden].map(([a, sayi]) => { const [campaign, yer] = a.split('|'); return { campaign, yer, sayi }; }) }, { __silent: true });
  } catch {
    giden.forEach((n, a) => bekleyen.set(a, (bekleyen.get(a) ?? 0) + n));
  }
}

export function useSponsorDongusu() {
  const simdiki = ref(null), bekleme = ref(false);
  let liste = [], torba = [], donus, yenile, bosta, sonFare = 0, kapandi = false;
  const gizli = () => document.visibilityState === 'hidden';

  function say(yer) {
    if (!simdiki.value || gizli()) return;
    const a = `${simdiki.value.id}|${yer}`;
    bekleyen.set(a, (bekleyen.get(a) ?? 0) + 1);
  }

  function doldur() {
    torba = [...liste];
    for (let i = torba.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [torba[i], torba[j]] = [torba[j], torba[i]]; }
    // Aynı kampanya art arda gelmesin.
    if (torba.length > 1 && torba[0].id === simdiki.value?.id) torba.push(torba.shift());
  }
  function sonraki() {
    if (!torba.length) doldur();
    simdiki.value = torba.shift() ?? null;
    say(bekleme.value ? 'BEKLEME' : 'SERIT');
  }
  function planla() {
    clearTimeout(donus);
    if (!simdiki.value) return;
    donus = setTimeout(() => { if (gizli()) return; sonraki(); planla(); }, (simdiki.value.duration_seconds ?? 10) * 1000);
  }

  function bostaKur() {
    clearTimeout(bosta);
    if (!liste.length) return;
    bosta = setTimeout(() => {
      if (document.querySelector('dialog[open], [role="dialog"]')) { bostaKur(); return; }
      bekleme.value = true; say('BEKLEME');
    }, HAREKETSIZ);
  }
  const hareket = () => { bekleme.value = false; bostaKur(); };
  const fare = () => { const an = Date.now(); if (an - sonFare < FARE) return; sonFare = an; hareket(); };
  const gorunurluk = () => { if (gizli()) { clearTimeout(donus); gosterimleriGonder(); } else planla(); };

  async function cek() {
    try {
      const { data } = await http.get(`${YOL}feed/`, { __silent: true });
      if (kapandi) return;
      liste = Array.isArray(data) ? data : [];
      // Yayından kalkan kampanya torbada beklemesin; ekrandaki gösterim yarıda kesilmez.
      torba = torba.filter((t) => liste.some((k) => k.id === t.id));
      if (!liste.length) { clearTimeout(donus); clearTimeout(bosta); simdiki.value = null; bekleme.value = false; } else if (!simdiki.value) { sonraki(); planla(); bostaKur(); }
    } catch { /* yayın alınamazsa eldeki döngü sürer */ }
  }

  const OLAYLAR = [['pointerdown', hareket], ['keydown', hareket], ['touchstart', hareket], ['mousemove', fare]];
  onMounted(() => {
    bekleyen.clear(); // önceki oturumdan kalan sayım başka eczaneye yazılmasın
    cek();
    yenile = setInterval(() => { cek(); gosterimleriGonder(); }, YENILEME);
    OLAYLAR.forEach(([o, f]) => window.addEventListener(o, f, { passive: true }));
    document.addEventListener('visibilitychange', gorunurluk);
  });
  onBeforeUnmount(() => {
    kapandi = true;
    clearTimeout(donus); clearTimeout(bosta); clearInterval(yenile);
    gosterimleriGonder();
    OLAYLAR.forEach(([o, f]) => window.removeEventListener(o, f));
    document.removeEventListener('visibilitychange', gorunurluk);
  });
  return { simdiki, bekleme };
}
