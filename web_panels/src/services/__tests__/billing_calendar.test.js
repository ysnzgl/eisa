import { expect, it } from 'vitest';
import { contractDetails, firstInvoiceDate } from '../contractForm';

it.each([[0, '02'], [3, '03'], [4, '04'], [5, '05'], [6, '06']])(
  '%i ay ötelemede ocak ayının her günü aynı ilk kesimi verir', (months, target) => {
    for (let day = 1; day <= 31; day++) {
      expect(firstInvoiceDate(`2027-01-${String(day).padStart(2, '0')}`, months)).toBe(`2027-${target}-15`);
    }
  },
);
it('yıl değişiminde de ayı esas alır', () => {
  expect(firstInvoiceDate('2027-12-31', 3)).toBe('2028-02-15');
  expect(firstInvoiceDate('')).toBe('');
});

it.each(['DEMO', 'STANDART'])('%s sözleşme formunda eski ödeme takvimini iletmez', tur => {
  const fields = contractDetails({
    tur, depozito: '2500.00', ilk_fatura_odeme_tarihi: '2027-04-08', ozel_fatura_takvimi: true,
  });
  expect(fields).toEqual({ depozito: '2500.00' });
});
