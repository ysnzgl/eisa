/**
 * Ürün Kutucuğu Sponsorluğu servis katmanı.
 *
 * Admin  : /api/campaigns/v2/urun-sponsorluklari/  (CRUD, rapor, envanter)
 * Eczacı : /api/campaigns/v2/urun-kutulari/oturumlar/{oturumId}/  (seçim, gösterim, tıklama)
 */
import { http } from './api';

const ADMIN = '/api/campaigns/v2/urun-sponsorluklari/';
const ECZACI = (oturumId) => `/api/campaigns/v2/urun-kutulari/oturumlar/${oturumId}/`;
// Kayıt hataları ekranda satır içi gösterilir; eczacı tarafında kutu hatası
// satış akışını bölmemeli (bileşen bölümü gizler).
const SESSIZ = { __silent: true };

// ── Admin ────────────────────────────────────────────────────────────────────
export const listUrunSponsorluklari = (params = {}) => http.get(ADMIN, { params });
export const createUrunSponsorlugu = (data) => http.post(ADMIN, data, SESSIZ);
export const updateUrunSponsorlugu = (id, data) => http.patch(`${ADMIN}${id}/`, data, SESSIZ);
export const deleteUrunSponsorlugu = (id) => http.delete(`${ADMIN}${id}/`, SESSIZ);
export const getUrunSponsorlukRaporu = (id) => http.get(`${ADMIN}${id}/rapor/`);
/** Hedeflemedeki eczaneler için tahmini kutu kapasitesi ve diğer sponsorların taahhüdü. */
export const getUrunKutusuEnvanteri = (data) => http.post(`${ADMIN}envanter/`, data, SESSIZ);

// ── Eczacı (QR detayı) ───────────────────────────────────────────────────────
/** Oturumun kutularını döndürür; ilk çağrıda backend seçer. */
export const getOturumUrunKutulari = (oturumId) => http.post(ECZACI(oturumId), null, SESSIZ);
export const kaydetUrunKutusuGosterim = (oturumId, urunId) =>
  http.post(`${ECZACI(oturumId)}gosterim/`, { urun: urunId }, SESSIZ);
export const kaydetUrunKutusuTiklama = (oturumId, urunId) =>
  http.post(`${ECZACI(oturumId)}tiklama/`, { urun: urunId }, SESSIZ);