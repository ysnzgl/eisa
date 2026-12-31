/**
 * Eczane kiosk sesleri.
 *   Eczacı   : /api/pharmacies/me/sesler/
 *   Yönetici : /api/pharmacies/eczane-sesleri/
 */
import { http } from './api';

const ECZACI = '/api/pharmacies/me/sesler/';
const YONETICI = '/api/pharmacies/eczane-sesleri/';

function yuklemeGovdesi({ dosya, araliklar, gunler, ...alanlar }) {
  const body = new FormData();
  body.append('dosya', dosya);
  for (const [alan, deger] of Object.entries(alanlar)) body.append(alan, String(deger));
  if (araliklar) body.append('araliklar', JSON.stringify(araliklar));
  for (const gun of gunler ?? []) body.append('gunler', String(gun));
  return body;
}

async function dinle(url) {
  const { data } = await http.get(url, { responseType: 'blob' });
  return URL.createObjectURL(data);
}

export async function sesleriGetir() {
  const { data } = await http.get(ECZACI);
  return data;
}

export async function sesYukle(alanlar) {
  const { data } = await http.post(ECZACI, yuklemeGovdesi(alanlar));
  return data;
}

export async function sesGuncelle(id, alanlar) {
  const { data } = await http.patch(`${ECZACI}${id}/`, alanlar);
  return data;
}

export async function sesSil(id) {
  await http.delete(`${ECZACI}${id}/`);
}

export const sesDinle = (id) => dinle(`${ECZACI}${id}/dinle/`);

export async function yoneticiSesleriGetir(eczaneId = null) {
  const { data } = await http.get(YONETICI, { params: eczaneId ? { eczane: eczaneId } : {} });
  return data;
}

export async function yoneticiSesYukle(eczaneId, alanlar) {
  const { data } = await http.post(YONETICI, yuklemeGovdesi({ ...alanlar, eczane: eczaneId }));
  return data;
}

export async function yoneticiSesEngel(id, engellendi, neden = '') {
  const { data } = await http.patch(`${YONETICI}${id}/`, { engellendi, neden });
  return data;
}

export async function yoneticiEczaneSesDurumu(eczaneId, kapali, neden = '') {
  const { data } = await http.patch(`${YONETICI}eczane/${eczaneId}/`, { kapali, neden });
  return data;
}

export async function yoneticiSesSil(id) {
  await http.delete(`${YONETICI}${id}/`);
}

export const yoneticiSesDinle = (id) => dinle(`${YONETICI}${id}/dinle/`);
