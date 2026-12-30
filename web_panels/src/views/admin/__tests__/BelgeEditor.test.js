import { mount, flushPromises } from '@vue/test-utils';
import { it, expect, vi } from 'vitest';
import BelgeEditor from '../BelgeEditor.vue';

vi.mock('../../../services/api', () => ({ http: { get: vi.fn() } }));

it('Word başlık ve satır içi renklerini düzenlemeden sonra korur', async () => {
  const wrapper = mount(BelgeEditor, { props: {
    fields: [],
    modelValue: '<h2 style="color:#B3141B;font-size:11pt;margin-top:13pt">Taraflar</h2>'
      + '<p><span style="color:#FF0000;font-size:9pt"><strong>Adres</strong></span></p>',
  } });
  try {
    await flushPromises();
    const editor = wrapper.vm.editor;
    editor.commands.insertContentAt(editor.state.doc.content.size, '<p>Yeni satır</p>');
    const html = wrapper.emitted('update:modelValue').at(-1)[0];
    const doc = new DOMParser().parseFromString(html, 'text/html');
    expect(['#B3141B', 'rgb(179, 20, 27)']).toContain(doc.querySelector('h2').style.color);
    expect(doc.querySelector('h2').style.marginTop).toBe('13pt');
    expect(['#FF0000', 'rgb(255, 0, 0)']).toContain(doc.querySelector('p span').style.color);
    expect(doc.querySelector('p span').style.fontSize).toBe('9pt');
    expect(doc.querySelector('strong').textContent).toBe('Adres');
  } finally {
    wrapper.unmount();
  }
});
