export const CURRENT_CONTRACT_VERSION = '2026-12-13-v2.1';

// Sözleşme tarihini ayın sonuna kırp, sonra 10 takvim günü ekle.
export function defaultPaymentDate(start, deferredMonths = 0) {
  if (!start) return '';
  const [year, month, day] = start.split('-').map(Number);
  const nextMonth = month + Number(deferredMonths || 0);
  const lastDay = new Date(Date.UTC(year, nextMonth, 0)).getUTCDate();
  const due = new Date(Date.UTC(year, nextMonth - 1, Math.min(day, lastDay) + 10));
  return Number.isNaN(due.getTime()) ? '' : due.toISOString().slice(0, 10);
}
export const isSmsContract = version => ['2026-12-13-v2', CURRENT_CONTRACT_VERSION].includes(version);
export const DEVICE_PRICES = { '15.6': { 1: 39500, 2: 41000, 4: 44000 }, '18.5': { 1: 44500, 2: 47000, 4: 50000 }, '21.5': { 1: 47500, 2: 50500, 4: 54000 } };
export function devicePrices(label) {
  const size = String(label || '').match(/(?:^|[^\d])(15[.,]6|18[.,]5|21[.,]5)(?!\d)/)?.[1]?.replace(',', '.');
  return DEVICE_PRICES[size];
}
export const contractFields = [
  'ilk_fatura_odeme_tarihi',
  'eczane_unvani', 'eczane_adresi', 'eczaci_adi', 'eczaci_sms_telefon',
  'odeme_iban', 'odeme_banka', 'depozito', 'teslim_eden',
  'teslim_eden_gorev', 'teslim_eden_telefon', 'teslim_saati',
];
export function contractDetails(source = {}) {
  return Object.fromEntries(contractFields.map(field => [field,
    field === 'ilk_fatura_odeme_tarihi' ? (source.tur === 'DEMO' ? null : source[field] || null)
      : field === 'teslim_saati' ? (source[field] || null)
      : field === 'depozito' ? (source[field] || '0.00') : (source[field] || ''),
  ]));
}
