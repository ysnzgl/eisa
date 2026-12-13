import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';

describe('Excel library upgrade compatibility', () => {
  it.each(['xlsx', 'xls'])('preserves Turkish text and amounts in %s import/export', (bookType) => {
    const rows = [{ Eczane: 'Şişli Eczanesi', Tutar: 123.45, Adet: 2 }];
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(rows), 'Ödemeler');
    const bytes = XLSX.write(book, { bookType, type: 'array' });
    const imported = XLSX.read(bytes, { type: 'array', sheetRows: 201 });
    expect(XLSX.utils.sheet_to_json(imported.Sheets['Ödemeler'])).toEqual(rows);
  });
});
