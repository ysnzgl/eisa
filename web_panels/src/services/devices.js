/**
 * Cihaz Yönetimi Servisi — Eczane & Kiosk (ARC-003).
 *
 * Backend ile gerçek HTTP iletişimi. Form bileşeni `province` / `owner` /
 * `kioskCount` / `lastPing` isimlerini kullandığı için bu katman backend
 * Türkçe alanları (`ad` / `sahip_adi` / `kiosk_sayisi` / `son_goruldu`) ile
 * eşleştirme yapar.
 *
 * Backend endpoint'leri:
 *   GET    /api/pharmacies/                         — liste
 *   POST   /api/pharmacies/                         — oluştur
 *   PATCH  /api/pharmacies/{id}/                    — güncelle
 *   DELETE /api/pharmacies/{id}/                    — sil
 *   GET    /api/pharmacies/kiosks/                  — kiosk durum listesi
 *   POST   /api/pharmacies/kiosks/                  — kiosk oluştur
 *   DELETE /api/pharmacies/kiosks/{id}/             — kiosk sil
 */
import { http } from './api';

// ─── Eşleştiriciler ─────────────────────────────────────────────────────────

export function mapPharmacyFromApi(p) {
  if (!p) return null;
  return {
    id: p.id,
    name: p.ad,
    il: p.il,                              // FK id
    ilAdi: p.il_adi ?? '',
    ilce: p.ilce,                          // FK id
    ilceAdi: p.ilce_adi ?? '',
    adres: p.adres ?? '',
    owner: p.sahip_adi ?? '',
    tcNo: p.tc_no ?? '',
    vergiDairesi: p.vergi_dairesi ?? null,
    vergiDairesiAdi: p.vergi_dairesi_adi ?? '',
    vergiNo: p.vergi_no ?? '',
    bankaAdi: p.banka_adi ?? '',
    iban: p.iban ?? '',
    telefon: p.telefon ?? '',
    smsTelefon: p.eczaci_sms_telefon ?? '',
    kepAdresi: p.kep_adresi ?? '',
    eposta: p.eposta ?? '',
    eczaneKodu: p.eczane_kodu ?? '',
    kioskCount: p.kiosk_sayisi ?? 0,
    isActive: p.aktif !== false,
    aktifSozlesme: p.aktif_sozlesme ?? null,
    odemeDurumu: p.odeme_durumu ?? 'YOK',
  };
}

function mapPharmacyToApi(data) {
  const out = {};
  if (data.name      !== undefined) out.ad          = data.name;
  if (data.owner     !== undefined) out.sahip_adi   = data.owner;
  if (data.tcNo      !== undefined) out.tc_no        = data.tcNo;
  if (data.vergiDairesi !== undefined) out.vergi_dairesi = data.vergiDairesi;
  if (data.bankaAdi !== undefined) out.banka_adi = data.bankaAdi;
  if (data.iban !== undefined) out.iban = data.iban;
  if (data.vergiNo   !== undefined) out.vergi_no     = data.vergiNo;
  if (data.adres     !== undefined) out.adres        = data.adres;
  if (data.telefon   !== undefined) out.telefon      = data.telefon;
  if (data.smsTelefon !== undefined) out.eczaci_sms_telefon = data.smsTelefon;
  if (data.kepAdresi !== undefined) out.kep_adresi = data.kepAdresi;
  if (data.eposta    !== undefined) out.eposta       = data.eposta;
  if (data.eczaneKodu !== undefined) out.eczane_kodu = data.eczaneKodu || null;
  if (data.isActive  !== undefined) out.aktif        = data.isActive;
  if (data.il        !== undefined) out.il           = data.il;   // integer FK
  if (data.ilce      !== undefined) out.ilce         = data.ilce; // integer FK
  // Eczane oluştururken birlikte gönderilen sözleşme (atomik).
  if (data.sozlesme  !== undefined) out.sozlesme     = data.sozlesme;
  return out;
}

export function mapKioskFromApi(k) {
  if (!k) return null;
  return {
    id: k.id,
    pharmacyId: k.eczane,
    pharmacyName: k.eczane_adi ?? '',
    mac: k.mac_adresi,
    physicalDevice: k.fiziksel_cihaz ?? null,
    ad:k.ad,
    appKey: k.uygulama_anahtari,
    isActive: k.aktif !== false,
    lastPing: k.son_goruldu,
    lastIp: k.last_ip ?? null,
    buildNumber: k.kiosk_build_number ?? null,
    health: k.durum ?? null,
    interactionTimeoutSeconds: k.interaction_timeout_seconds ?? 20,
    idleContentMinSeconds: k.idle_content_min_seconds ?? 10,
    idleContentMaxSeconds: k.idle_content_max_seconds ?? 12,
    idleContentRefreshSeconds: k.idle_content_refresh_seconds ?? 300,
    idleAudioDelaySeconds: k.idle_audio_delay_seconds ?? 1200,
    idleAudioRepeatSeconds: k.idle_audio_repeat_seconds ?? 300,
    idleAudioScheduleMode: k.idle_audio_schedule_mode ?? 'ALL_DAY',
    idleAudioPlayOnDuty: k.idle_audio_play_on_duty === true,
    idleAudioEnabled: k.idle_audio_enabled === true,
    idleAudioCountdownVisible: k.idle_audio_countdown_visible === true,
    idleAudioUrl: k.idle_audio_media_url ?? '',
    idleAudioOriginalName: k.idle_audio_original_name ?? '',
    idleAudioFiles: Array.isArray(k.idle_audio_files) && k.idle_audio_files.length
      ? k.idle_audio_files.map(file => ({
          id: file.id, originalName: file.original_name, contentType: file.content_type, order: file.sira,
          assetId: file.asset_id ?? file.id,
        }))
      : (k.idle_audio_original_name ? [{ id: null, originalName: k.idle_audio_original_name, order: 0 }] : []),
    assignments: (k.atama_gecmisi ?? []).map(a => ({
      id: a.id, pharmacyId: a.eczane, pharmacyName: a.eczane_adi,
      startedAt: a.baslangic_zamani, endedAt: a.bitis_zamani,
      reason: a.tasima_nedeni, movedBy: a.tasiyan_admin_adi,
    })),
  };
}

// ─── Eczane Servisleri ──────────────────────────────────────────────────────

export async function getPharmacies() {
  const { data } = await http.get('/api/pharmacies/');
  const items = Array.isArray(data) ? data : (data?.results ?? []);
  return items.map(mapPharmacyFromApi);
}

export async function createPharmacy(data) {
  const { data: created } = await http.post('/api/pharmacies/', mapPharmacyToApi(data));
  return mapPharmacyFromApi(created);
}

export async function updatePharmacy(id, data) {
  const { data: updated } = await http.patch(
    `/api/pharmacies/${id}/`,
    mapPharmacyToApi(data),
  );
  return mapPharmacyFromApi(updated);
}

export async function deletePharmacy(id) {
  await http.delete(`/api/pharmacies/${id}/`);
}

// ─── Kiosk Servisleri ───────────────────────────────────────────────────────

export async function getKioskStatus(pharmacyId = null) {
  const params = pharmacyId ? { eczane: pharmacyId } : {};
  const { data } = await http.get('/api/pharmacies/kiosks/', { params });
  const items = Array.isArray(data) ? data : (data?.results ?? []);
  return items.map(mapKioskFromApi);
}

/**
 * Eczaneye yeni kiosk ekler.
 * @param {{ pharmacyId: number, mac: string, ad: string }} data
 */
export async function createKiosk(data) {
  const { data: created } = await http.post('/api/pharmacies/kiosks/', {
    eczane: data.pharmacyId,
    mac_adresi: data.mac,
    fiziksel_cihaz_id: data.physicalDeviceId,
    ad: data.ad,
    aktif: true,
  });
  return mapKioskFromApi(created);
}

/**
 * Kiosk bilgilerini günceller.
 * @param {number} id - Kiosk ID
 * @param {{ mac?: string, ad?: string, isActive?: boolean }} data
 */
export async function updateKiosk(id, data) {
  const payload = {};
  if (data.mac !== undefined) payload.mac_adresi = data.mac;
  if (data.ad !== undefined) payload.ad = data.ad;
  if (data.isActive !== undefined) payload.aktif = data.isActive;
  if (data.interactionTimeoutSeconds !== undefined) payload.interaction_timeout_seconds = data.interactionTimeoutSeconds;
  if (data.idleContentMinSeconds !== undefined) payload.idle_content_min_seconds = data.idleContentMinSeconds;
  if (data.idleContentMaxSeconds !== undefined) payload.idle_content_max_seconds = data.idleContentMaxSeconds;
  if (data.idleContentRefreshSeconds !== undefined) payload.idle_content_refresh_seconds = data.idleContentRefreshSeconds;
  if (data.idleAudioDelaySeconds !== undefined) payload.idle_audio_delay_seconds = data.idleAudioDelaySeconds;
  if (data.idleAudioRepeatSeconds !== undefined) payload.idle_audio_repeat_seconds = data.idleAudioRepeatSeconds;
  if (data.idleAudioScheduleMode !== undefined) payload.idle_audio_schedule_mode = data.idleAudioScheduleMode;
  if (data.idleAudioPlayOnDuty !== undefined) payload.idle_audio_play_on_duty = data.idleAudioPlayOnDuty;
  if (data.idleAudioEnabled !== undefined) payload.idle_audio_enabled = data.idleAudioEnabled;
  if (data.idleAudioCountdownVisible !== undefined) payload.idle_audio_countdown_visible = data.idleAudioCountdownVisible;
  const { data: updated } = await http.patch(`/api/pharmacies/kiosks/${id}/`, payload);
  return mapKioskFromApi(updated);
}

export async function deleteKiosk(id) {
  await http.delete(`/api/pharmacies/kiosks/${id}/`);
}

/**
 * Kiosk device_id'sini sifirlar (admin). Kiosk bir sonraki enrollment'ta yeniden baglanir.
 */
export async function resetKioskDeviceId(id) {
  const { data } = await http.post(`/api/pharmacies/kiosks/${id}/reset-device-id/`);
  return data;
}

export async function getKiosk(id) {
  const { data } = await http.get(`/api/pharmacies/kiosks/${id}/`);
  return mapKioskFromApi(data);
}

export async function uploadKioskIdleAudio(id, files) {
  const body = new FormData();
  for (const file of files) body.append('files', file);
  const { data } = await http.post(`/api/pharmacies/kiosks/${id}/upload-idle-audio/`, body);
  return mapKioskFromApi(data);
}

export async function listKioskAudioLibrary() {
  const { data } = await http.get('/api/pharmacies/kiosks/idle-audio-library/');
  const items = Array.isArray(data) ? data : (data?.results ?? []);
  return items.map(asset => ({
    id: asset.id,
    originalName: asset.original_name,
    contentType: asset.content_type,
    checksum: asset.checksum,
  }));
}

export async function previewKioskAudio(assetId) {
  const { data } = await http.get(`/api/pharmacies/kiosks/idle-audio-library/${assetId}/preview/`, { responseType: 'blob' });
  return URL.createObjectURL(data);
}

export async function deleteKioskLibraryAudio(assetId) {
  await http.delete(`/api/pharmacies/kiosks/idle-audio-library/${assetId}/`);
}

export async function uploadKioskAudioLibrary(files) {
  const body = new FormData();
  for (const file of files) body.append('files', file);
  const { data } = await http.post('/api/pharmacies/kiosks/idle-audio-library/', body);
  return data.map(asset => ({ id: asset.id, originalName: asset.original_name, contentType: asset.content_type }));
}

export async function setKioskIdleAudios(id, audioIds) {
  const { data } = await http.post(`/api/pharmacies/kiosks/${id}/set-idle-audios/`, { audio_ids: audioIds });
  return mapKioskFromApi(data);
}

export async function removeKioskIdleAudio(id, audioId = null) {
  const payload = audioId === null ? {} : { audio_id: audioId };
  const { data } = await http.post(`/api/pharmacies/kiosks/${id}/remove-idle-audio/`, payload);
  return mapKioskFromApi(data);
}

export async function transferKiosk(id, pharmacyId, reason = '') {
  const { data } = await http.post(`/api/pharmacies/kiosks/${id}/transfer/`, {
    eczane_id: pharmacyId,
    tasima_nedeni: reason,
  });
  return mapKioskFromApi(data);
}

// ── Provisioning (Onay Bekleyen Cihazlar) ───────────────────────────────────

export function mapProvisioningRequestFromApi(r) {
  if (!r) return null;
  return {
    id: r.id,
    mac: r.mac_adresi,
    physicalDevice: r.fiziksel_cihaz ?? null,
    reportedSerial: r.bildirilen_seri || "",
    hostname: r.hostname ?? '',
    deviceMetadata: r.device_metadata ?? {},
    status: r.status,
    firstSeenAt: r.first_seen_at,
    lastSeenAt: r.last_seen_at,
    requestCount: r.request_count ?? 1,
    approvedAt: r.approved_at,
    approvedBy: r.approved_by_username ?? null,
    rejectedAt: r.rejected_at,
    rejectedBy: r.rejected_by_username ?? null,
    rejectionReason: r.rejection_reason ?? '',
    kioskId: r.kiosk_id ?? null,
    kioskAd: r.kiosk_ad ?? null,
  };
}

/**
 * Onay bekleyen (veya reddedilen) cihaz listesini getirir.
 * Yalnızca SuperAdmin erişebilir.
 * @param {{ status?: string, mac?: string, hostname?: string }} filters
 */
export async function listProvisioningRequests(filters = {}) {
  const params = {};
  if (filters.status) params.status = filters.status;
  if (filters.mac) params.mac = filters.mac;
  if (filters.hostname) params.hostname = filters.hostname;
  const { data } = await http.get('/api/pharmacies/kiosks/provisioning/', { params });
  const items = Array.isArray(data) ? data : (data?.results ?? []);
  return items.map(mapProvisioningRequestFromApi);
}

/**
 * Cihazı eczaneye bağlayarak onaylar.
 * @param {string} id - KioskProvisioningRequest UUID
 * @param {{ eczane_id: number, ad: string }} data
 */
export async function approveProvisioningRequest(id, data) {
  const { data: result } = await http.post(
    `/api/pharmacies/kiosks/provisioning/${id}/approve/`,
    { eczane_id: data.eczane_id, ad: data.ad,
      ...(data.fiziksel_cihaz_id ? { fiziksel_cihaz_id: data.fiziksel_cihaz_id } : {}) },
  );
  return mapProvisioningRequestFromApi(result);
}

/**
 * Cihazı reddeder.
 * @param {string} id - KioskProvisioningRequest UUID
 * @param {{ rejection_reason?: string }} data
 */
export async function rejectProvisioningRequest(id, data = {}) {
  const { data: result } = await http.post(
    `/api/pharmacies/kiosks/provisioning/${id}/reject/`,
    { rejection_reason: data.rejection_reason ?? '' },
  );
  return mapProvisioningRequestFromApi(result);
}

