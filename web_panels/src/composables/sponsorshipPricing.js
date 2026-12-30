/** KDV dahil bedel; eski tarifeler sabit bedeldir. Kuruş üzerinden hesaplanır. */
export function sponsorshipTotal(tariff, deviceCount) {
  if (!tariff || tariff.brut_bedel === '' || tariff.brut_bedel == null) return null;
  const cents = Math.round(Number(tariff.brut_bedel) * 100);
  if (!Number.isFinite(cents) || cents < 0) return null;
  if (tariff.ucretlendirme !== 'CIHAZ_BASI') return cents / 100;
  if (!Number.isInteger(deviceCount) || deviceCount < 0) return null;
  if (tariff.tavan_cihaz && tariff.max_cihaz && deviceCount > tariff.max_cihaz) return null;
  return cents * Math.min(deviceCount, Number(tariff.tavan_cihaz) || deviceCount) / 100;
}

export function sponsorshipDeviceCount(assigned, selected = []) {
  return new Set([...assigned.map(row => row.kiosk_id), ...selected].map(String)).size;
}

export const sponsorshipMoney = value => Number(value).toLocaleString('tr-TR', {
  minimumFractionDigits: 2, maximumFractionDigits: 2,
}) + ' TL';
