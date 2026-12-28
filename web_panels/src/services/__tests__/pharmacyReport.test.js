import { describe, expect, it } from 'vitest';
import { buildPharmacyReportHtml } from '../pharmacyReport';

const report = (dates = {}) => ({
  rapor_tarihi: '21.12.2026 12:00', eczaneler: [{
    eczane: { ad: 'Örnek Eczanesi', il: 'İstanbul', ilce: 'Kadıköy' },
    oturum: { toplam: 2, gunluk_ort: 1, ...dates }, satis: { toplam: 0, gunluk_ort: 0 },
    kategoriler: [], etken_maddeler: [], en_cok_onerilen_em: [],
    en_cok_satis_tarihler: [], en_cok_satis_saatler: [], en_cok_etkilesim_saatler: [],
  }],
});

describe('Dashboard PDF raporu', () => {
  it('başlıkta gömülü logo ve Türkiye saatinde ilk/son etkileşim tarihlerini gösterir', () => {
    const html = buildPharmacyReportHtml(report({
      ilk_etkilesim_tarihi: '2026-12-02T07:30:00Z', son_etkilesim_tarihi: '2026-12-20T14:45:00Z',
    }));
    expect(html).toContain('class="brand-logo"');
    expect(html).toContain('data:image/svg+xml');
    expect(html).not.toContain('class="brand-name"');
    expect(html).toContain('İlk Etkileşim Tarihi');
    expect(html).toContain('02.12.2026 10:30');
    expect(html).toContain('Son Etkileşim Tarihi');
    expect(html).toContain('20.12.2026 17:45');
  });
  it('etkileşim olmayan raporda uydurma tarih göstermez', () => {
    expect(buildPharmacyReportHtml(report())).toContain('Etkileşim yok');
  });
});
