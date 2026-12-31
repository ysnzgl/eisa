/**
 * Eczane paneli sponsorlukları — Ürün Kutucuğu servis katmanı.
 *
 * Admin  : /api/campaigns/v2/urun-kutusu-kampanyalari/  (CRUD, takip raporu)
 * Eczacı : /api/campaigns/v2/urun-kutulari/oturumlar/{oturumId}/  (seçim, gösterim, tıklama)
 * Tarife ve gösterim sözü yoktur; yalnız gösterim/tıklama takip edilir.
 */
import { http } from './api';

const ADMIN = '/api/campaigns/v2/urun-kutusu-kampanyalari/';
const ECZACI = (oturumId) => `/api/campaigns/v2/urun-kutulari/oturumlar/${oturumId}/`;
// Kayıt hataları ekranda satır içi gösterilir; eczacı tarafında kutu hatası
// satış akışını bölmemeli (bileşen bölümü gizler).
const SESSIZ = { __silent: true };

// ── Admin ────────────────────────────────────────────────────────────────────
export const listUrunKutusuKampanyalari = (params = {}) => http.get(ADMIN, { params });
export const createUrunKutusuKampanyasi = (data) => http.post(ADMIN, data, SESSIZ);
export const updateUrunKutusuKampanyasi = (id, data) => http.patch(`${ADMIN}${id}/`, data, SESSIZ);
export const deleteUrunKutusuKampanyasi = (id) => http.delete(`${ADMIN}${id}/`, SESSIZ);
export const getUrunKutusuRaporu = (id) => http.get(`${ADMIN}${id}/rapor/`);

// ── Eczacı (QR detayı) ───────────────────────────────────────────────────────
/** Oturumun kutularını döndürür; ilk çağrıda backend seçer. */
export const getOturumUrunKutulari = (oturumId) => http.post(ECZACI(oturumId), null, SESSIZ);
export const kaydetUrunKutusuGosterim = (oturumId, urunId) =>
  http.post(`${ECZACI(oturumId)}gosterim/`, { urun: urunId }, SESSIZ);
export const kaydetUrunKutusuTiklama = (oturumId, urunId) =>
  http.post(`${ECZACI(oturumId)}tiklama/`, { urun: urunId }, SESSIZ);