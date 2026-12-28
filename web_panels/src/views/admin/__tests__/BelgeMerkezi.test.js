import { mount, flushPromises } from '@vue/test-utils';
import { vi, expect, it, afterEach } from 'vitest';
import BelgeMerkezi from '../BelgeMerkezi.vue';

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('../../../services/api', () => ({ http, humanError: () => 'Hata' }));
vi.mock('vue-router', () => ({ useRoute: () => ({query:{}}), onBeforeRouteLeave: vi.fn() }));
vi.mock('../BelgeEditor.vue', () => ({default:{template:'<div />'}}));
vi.mock('../../../components/shared/SozlesmeMatbu.vue', () => ({default:{template:'<div />'}}));

let panel;
afterEach(() => { panel?.unmount(); vi.resetAllMocks(); });
async function start(){
  http.get.mockResolvedValue({data:{
    docs:[],fields:[],campaigns:[],pharmacies:[],archives:[],
    catalog:{eczane:{title:'Eczane',parts:['<p>A</p>','<p>B</p>','<p>C</p>']}},
    contracts:[{id:2,eczane__ad:'Örnek',eligible:true,protected:true,privateVersion:0,sozlesmebelgesi__surum_id:null},
      {id:3,eligible:false,blocked:'İptal'}],
  }});
  http.post.mockResolvedValueOnce({data:{missing:[[]]}});
  panel=mount(BelgeMerkezi);
  await flushPromises();
  await panel.findAll('button').find(b=>b.text().includes('Düzenle')).trigger('click');
  await panel.get('header .primary').trigger('click');
  await flushPromises();
  await panel.get('textarea').setValue('Yeni ekler');
}
it('eczane şablonunu sözleşme seçtirmeden yayınlar',async()=>{
  await start();
  expect(panel.find('input[type=radio]').exists()).toBe(false);
  expect(panel.find('select[aria-label="Sözleşme"]').exists()).toBe(false);
  expect(panel.text()).not.toContain('Word v2’den al');
  expect(panel.findAll('.settings button').some(b => b.text() === 'Kopyala')).toBe(false);
  expect(panel.get('select[aria-label="Kayıt kapsamı"]').text()).toContain('Eczaneye özel');
  expect(panel.text()).toContain('Sözleşmeler ekranını açın');
  await panel.get('.popup button.primary').trigger('click');
  expect(http.post.mock.calls[1][1].targets).toBeUndefined();
});

it('onay sayacı ve listesi ana sözleşmenin onayına bakar, Ek-2 ve revizyon durumuna bakmaz', async () => {
  const contracts = [
    { eczane__ad: 'Dijital onaylı', eczaci_onay_tarihi: '2026-12-20' },
    { eczane__ad: 'Islak imzalı', islak_imza_url: 'imza.pdf', staged: true },
    { eczane__ad: 'Revizyonlu', eczaci_onay_tarihi: '2026-12-21', staged: true },
    { eczane__ad: 'İptal', eligible: false },
    { eczane__ad: 'SMS bekleyen', ek2_islak_imza_url: 'ek2.pdf' },
    { eczane__ad: 'İmza bekleyen', imza_tipi: 'ISLAK' },
  ].map((c, i) => ({ id: i + 1, eligible: true, ...c }));
  http.get.mockResolvedValue({ data: { contracts, docs: [], catalog: {}, archives: [] } });
  panel = mount(BelgeMerkezi);
  await flushPromises();
  const card = panel.findAll('.stats button').find(b => b.text().includes('Onay bekleyen'));
  expect(card.get('strong').text()).toBe('2');
  await card.trigger('click');
  expect(panel.findAll('article h3').map(row => row.text())).toEqual(['SMS bekleyen', 'İmza bekleyen']);
  expect(panel.findAll('article .pill').map(row => row.text())).toEqual(['Onay bekliyor', 'İmza bekliyor']);
});
