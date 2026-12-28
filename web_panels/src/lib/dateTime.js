/** API'nin saat dilimli tarihini datetime-local alanına kayıpsız aktarır. */
export function toDateTimeLocal(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const pad = n => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function addDateDuration(start, amount, unit) {
  const date = new Date(start);
  const value = Number(amount);
  if (Number.isNaN(date.getTime()) || !Number.isFinite(value) || value <= 0) return '';
  if (unit === 'days') date.setMinutes(date.getMinutes() + Math.round(value * 1440));
  else if (unit === 'months' && Number.isInteger(value)) date.setMonth(date.getMonth() + value);
  else if (unit === 'years' && Number.isInteger(value)) date.setFullYear(date.getFullYear() + value);
  else return '';
  return toDateTimeLocal(date);
}

/** Süre ayrı kaydedilmediği için kayıtlı başlangıç/bitişten takvim aralığını çıkarır. */
export function dateDuration(start, end) {
  const first = new Date(start), last = new Date(end);
  if (Number.isNaN(first.getTime()) || Number.isNaN(last.getTime()) || last <= first) return null;
  const years = last.getFullYear() - first.getFullYear();
  if (years > 0 && addDateDuration(start, years, 'years') === toDateTimeLocal(last)) return { value: years, unit: 'years' };
  const months = years * 12 + last.getMonth() - first.getMonth();
  if (months > 0 && addDateDuration(start, months, 'months') === toDateTimeLocal(last)) return { value: months, unit: 'months' };
  // Takvim günleri: yaz/kış saati geçişindeki 23/25 saatlik günü de bir gün say.
  const wallTime = d => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes());
  return { value: Number(((wallTime(last) - wallTime(first)) / 86400000).toFixed(6)), unit: 'days' };
}
