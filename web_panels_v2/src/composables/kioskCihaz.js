/** Eczane & Kiosk ekranlarının ortak kuralları. Kurallar eski DeviceManagement, PendingDevices ve PhysicalDeviceSelect ile aynıdır. */
import { humanError } from '../services/api';

export const MAC_DESENI = /^([0-9A-Fa-f]{2}[:-]){5}[0-9A-Fa-f]{2}$/;
export const MAC_HATASI = 'Geçerli bir MAC adresi girin (örn: AA:BB:CC:DD:EE:FF).';
export const liste = (data) => (Array.isArray(data) ? data : data?.results ?? []);
export const hataMetni = (e, yedek = 'İşlem sırasında hata oluştu.') => { try { return humanError(e) || yedek; } catch { return yedek; } };

/** Son sinyali 10 dakikadan eski kiosk çevrimdışı sayılır. */
export function cevrimici(kiosk) {
  if (!kiosk?.lastPing) return false;
  return (Date.now() - new Date(kiosk.lastPing).getTime()) / 60000 <= 10;
}

export function pingYaz(an) {
  if (!an) return 'Hiç bağlanmadı';
  const dk = Math.round((Date.now() - new Date(an).getTime()) / 60000);
  if (dk < 1) return 'Az önce';
  if (dk < 60) return `${dk} dk önce`;
  const sa = Math.floor(dk / 60);
  return sa < 24 ? `${sa} sa önce` : `${Math.floor(sa / 24)} gün önce`;
}

export const tarihYaz = (an) => (an ? new Date(an).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—');

export const TALEP_DURUMU = { PENDING: 'Onay Bekliyor', APPROVED: 'Onaylandı', REJECTED: 'Reddedildi' };
export const TALEP_TONU = { PENDING: 'dikkat', APPROVED: 'olumlu', REJECTED: 'tehlike' };

function calismaSuresi(saniye) {
  const s = Number(saniye);
  if (!s) return '—';
  const sa = Math.floor(s / 3600), dk = Math.floor((s % 3600) / 60);
  return sa > 0 ? `${sa} sa ${dk} dk` : `${dk} dk`;
}

const GIZLI = new Set(['token', 'secret', 'hmac', 'authorization', 'app_key', 'iot_token']);
const METADATA_ADI = {
  hostname: 'Makine Adı', os_type: 'İşletim Sistemi', os_platform: 'Platform', os_release: 'OS Sürümü', arch: 'Mimari',
  cpu_model: 'İşlemci', cpu_cores: 'Çekirdek Sayısı', total_memory_mb: 'Toplam RAM (MB)', node_version: 'Node.js Sürümü', uptime_seconds: 'Çalışma Süresi',
};
/** Cihazın bildirdiği bilgiler; gizli anahtarlar hiç gösterilmez. BilgiListesi biçiminde döner. */
export function cihazBilgileri(metadata) {
  if (!metadata || typeof metadata !== 'object') return [];
  return Object.entries(metadata)
    .filter(([k]) => !GIZLI.has(k.toLowerCase()) && k !== 'ip_addresses')
    .map(([k, v]) => ({ ad: METADATA_ADI[k] || k, deger: k === 'uptime_seconds' ? calismaSuresi(v) : String(v) }));
}
export const ipAdresleri = (metadata) => (metadata?.ip_addresses ?? []).map((ip) => `${ip.address} (${ip.iface})`).join(', ');

/** Eczane seçimi için AramaliSecim seçenekleri. */
export const eczaneSecenekleri = (eczaneler) => eczaneler.map((e) => ({ deger: e.id, ad: e.name, alt: [e.ilAdi, e.ilceAdi].filter(Boolean).join(' / ') }));

/** Formun açıldığı andaki hâlini saklar; kapatırken değişiklik var mı diye bakılır. */
export function kirliTakibi(kaynak) {
  let ilk = '';
  return { baslat: () => { ilk = JSON.stringify(kaynak()); }, kirli: () => JSON.stringify(kaynak()) !== ilk };
}

/** Kayıtlı fiziksel cihazlardan seçilebilecek olanlar: aktif, eşleşmemiş, stokta ya da o eczaneye ayrılmış. */
export function uygunCihazlar(cihazlar, eczaneId, bildirilenSeri = '') {
  return cihazlar.filter((d) => d.aktif && !d.kiosk && (!d.eczane || Number(d.eczane) === Number(eczaneId))
    && (!bildirilenSeri || String(d.seri_no).toUpperCase() === bildirilenSeri.toUpperCase()));
}
