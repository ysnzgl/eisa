export const CURRENT_CONTRACT_VERSION = '2026-12-31-v3';
export const signatureLabels = { DIJITAL: 'SMS onayı', ISLAK: 'Islak imza' };

// Ötelemesiz katılım ayı ücretsiz; ötelemede katılım ayı birinci aydır.
export function defaultPaymentDate(start, deferredMonths = 0) {
  if (!start) return '';
  const [year, month, day] = start.split('-').map(Number);
  const deferred = Number(deferredMonths || 0);
  if (!deferred) return new Date(Date.UTC(year, month, 25)).toISOString().slice(0, 10);
  const target = month + deferred - 1;
  const lastDay = new Date(Date.UTC(year, target, 0)).getUTCDate();
  const due = new Date(Date.UTC(year, target - 1 + (Math.min(day, lastDay) > 15 ? 1 : 0), 25));
  return Number.isNaN(due.getTime()) ? '' : due.toISOString().slice(0, 10);
}
export const isSmsContract = version => ['2026-12-13-v2', '2026-12-13-v2.1', CURRENT_CONTRACT_VERSION, 'LEGACY-SMS'].includes(version);
export function devicePrices(label, prices = {}) {
  const size = String(label || '').match(/(?:^|[^\d])(15[.,]6|18[.,]5|21[.,]5)(?!\d)/)?.[1]?.replace(',', '.');
  return prices[size];
}
export const contractFields = [
  'ilk_fatura_odeme_tarihi',
  'eczane_unvani', 'eczane_adresi', 'eczaci_adi', 'eczaci_sms_telefon',
  'odeme_iban', 'odeme_banka', 'depozito',
];
export function contractDetails(source = {}) {
  return Object.fromEntries(contractFields.map(field => [field,
    field === 'ilk_fatura_odeme_tarihi' ? (source.tur === 'DEMO' ? null : source[field] || null)
      : field === 'depozito' ? (source[field] || '0.00') : (source[field] || ''),
  ]));
}

export function missingDevicePlan(form) {
  const index = (form.cihaz_planlari || []).findIndex(p => !p.cihazlar?.length);
  return index < 0 ? '' : (index + 1) + '. cihaz planı için envanterden seri numarası seçin.';
}

export function contractPlans(form) {
  return (form.cihaz_planlari || []).map(plan => {
    const data = { ...plan };
    delete data.adet;
    delete data.cihaz_bilgisi;
    delete data.donanim_degeri;
    return data;
  });
}
