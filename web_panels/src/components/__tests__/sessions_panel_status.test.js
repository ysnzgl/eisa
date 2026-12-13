import { mount } from '@vue/test-utils';
import { expect, it } from 'vitest';
import SessionsPanel from '../kiosk/SessionsPanel.vue';

const base = { qr_kodu: 'ABCDEFGH', oturum_tipi: 'SIKAYET', durum: 'COMPLETED', olusturulma_tarihi: null };

it('QR okutulan (status=1) kaydı Danışma sütununda Okutuldu gösterir', () => {
  const rows = [
    { ...base, id: 1, status: 0, danisma_tamamlandi: false },
    { ...base, id: 2, status: 1, danisma_tamamlandi: false },
  ];
  const wrapper = mount(SessionsPanel, { props: { rows, total: 2 } });
  const cells = wrapper.findAll('tbody tr').map(tr => tr.findAll('td')[3].text());
  expect(cells).toEqual(['Bekliyor', 'Okutuldu']);
});
