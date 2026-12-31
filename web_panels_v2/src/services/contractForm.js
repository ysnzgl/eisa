export const CURRENT_CONTRACT_VERSION = '2026-12-31-v3';
export const deviceTerms = [1, 2, 3, 4, 5, 6];
export const deviceTermLabel = term => term === 1 ? '1 taksit (Peşin)' : `${term} taksit`;
export function firstInvoiceDate(activation, deferral = 0) {
  if (!activation) return '';
  const [year, month] = activation.split('-').map(Number);
  const offset = Math.max(1, Number(deferral || 0) - 1);
  return new Date(Date.UTC(year, month - 1 + offset, 15)).toISOString().slice(0, 10);
}
export const signatureLabels = { DIJITAL: 'SMS onayı', ISLAK: 'Islak imza' };

export const isSmsContract = version => ['2026-12-13-v2', '2026-12-13-v2.1', CURRENT_CONTRACT_VERSION, 'LEGACY-SMS'].includes(version);
export function devicePrices(label, prices = {}) {
  const size = String(label || '').match(/(?:^|[^\d])(15[.,]6|18[.,]5|21[.,]5)(?!\d)/)?.[1]?.replace(',', '.');
  return prices[size];
}
export function contractDetails(source = {}) {
  return {
    depozito: source.depozito || '0.00',
  };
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
