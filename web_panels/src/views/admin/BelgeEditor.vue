<script setup>
import { computed, ref, watch, onMounted, onBeforeUnmount } from 'vue';
import { fieldRanges } from './belgeAlanlari';
import { http } from '../../services/api';
import { Plugin } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import { Extension, Mark } from '@tiptap/core';
import { useEditor, EditorContent } from '@tiptap/vue-3';
import Image from '@tiptap/extension-image';
import { toast } from 'vue-sonner';
import StarterKit from '@tiptap/starter-kit';
import { Table, TableRow, TableCell, TableHeader } from '@tiptap/extension-table';

const props = defineProps({
  modelValue: String,
  fields: Array,
  contract: [Number, String],
  campaign: [Number, String],
  header: String,
  footer: String,
  pharmacy: Boolean,
});
const emit = defineEmits(['update:modelValue', 'import']);
const filter = ref('');
const options = computed(() => props.fields.filter((key) => key.includes(filter.value.toLowerCase())));
const wordText = Mark.create({
  name: 'wordText',
  parseHTML: () => [{ tag: 'span[style]' }],
  renderHTML: ({ HTMLAttributes }) => ['span', HTMLAttributes, 0],
});
const layout = Extension.create({
  name: 'pageLayout',
  addGlobalAttributes() {
    const attributes = {
      condition: {
        default: null,
        parseHTML: (el) => el.getAttribute('data-condition'),
        renderHTML: (attrs) => (attrs.condition ? { 'data-condition': attrs.condition } : {}),
      },
    };
    for (const key of ['textAlign', 'fontSize', 'fontFamily', 'borderTop', 'borderBottom', 'color', 'backgroundColor', 'marginTop', 'marginBottom', 'marginLeft', 'textIndent']) {
      const css = key.replace(/[A-Z]/g, (s) => '-' + s.toLowerCase());
      attributes[key] = {
        default: null,
        parseHTML: (el) => el.style[key] || null,
        renderHTML: (attrs) => (attrs[key] ? { style: css + ':' + attrs[key] } : {}),
      };
    }
    return [
      { types: ['paragraph', 'heading'], attributes },
      { types: ['wordText'], attributes: {
        color: attributes.color, backgroundColor: attributes.backgroundColor,
        fontFamily: attributes.fontFamily, fontSize: attributes.fontSize,
      } },
      { types: ['tableCell', 'tableHeader'], attributes: { backgroundColor: attributes.backgroundColor } },
      { types: ['table'], attributes: {
        borderless: {
          default: false,
          parseHTML: el => el.getAttribute('data-border') === 'none',
          renderHTML: attrs => attrs.borderless ? { 'data-border': 'none' } : {},
        },
      }},
    ];
  },
});
const query = ref('');
const searchInput = ref(null);
const activeMatch = ref(0);
const matchCount = ref(0);
function findMatches(doc) {
  const term = query.value.trim().toLocaleLowerCase('tr');
  const matches = [];
  if (!term) return matches;
  doc.descendants((node, pos) => {
    if (!node.isTextblock) return;
    const text = node.textBetween(0, node.content.size, '', '\uFFFC').toLocaleLowerCase('tr');
    for (let i = text.indexOf(term); i !== -1; i = text.indexOf(term, i + term.length)) {
      matches.push(pos + 1 + i);
    }
    return false;
  });
  return matches;
}
function searchDocument(step = 0) {
  if (!editor.value) return;
  const view = editor.value.view;
  const count = findMatches(view.state.doc).length;
  matchCount.value = count;
  activeMatch.value = count && step ? (activeMatch.value + step + count) % count : 0;
  view.dispatch(view.state.tr.setMeta('search', true));
  view.dom.querySelector('.match-current')?.scrollIntoView({block:'center', inline:'nearest'});
}
function focusSearch() {
  searchInput.value?.focus();
  searchInput.value?.select();
}
const fieldHints = Extension.create({
  name: 'fieldHints',
  addProseMirrorPlugins() {
    return [new Plugin({
      props: {
        decorations(state) {
          const spans = [];
          state.doc.descendants((node, pos) => {
            if (!node.isText) return;
            for (const field of fieldRanges(node.text, props.fields)) {
              const start = pos + field.index;
              const attrs = field.valid ? { 'data-field': field.key }
                : { 'data-field': '', class: 'field-error', 'aria-invalid': 'true' };
              spans.push(Decoration.inline(start, start + field.raw.length, attrs));
            }
          });
          findMatches(state.doc).forEach((start, index) => {
            spans.push(Decoration.inline(start, start + query.value.trim().length, {
              class: index === activeMatch.value ? 'match-current' : 'match-other',
            }));
          });
          return DecorationSet.create(state.doc, spans);
        },
      },
    })];
  },
});
const values = ref({});
const status = ref('');
const hint = ref(null);
function hideHint() { hint.value = null; }
onMounted(() => window.addEventListener('scroll', hideHint, true));
onBeforeUnmount(() => window.removeEventListener('scroll', hideHint, true));
watch([() => props.contract, () => props.campaign], async ([contract,campaign], _, cleanup) => {
  const controller = new AbortController();
  cleanup(() => controller.abort());
  values.value = {};
  status.value = 'Yükleniyor…';
  try {
    const {data} = await http.get('/api/belgeler/', {
      params: {fields: 1, contract, campaign, sample: props.pharmacy && !contract ? 1 : undefined}, signal: controller.signal,
    });
    if (!controller.signal.aborted) {
      values.value = data;
      status.value = '';
    }
  } catch {
    if (!controller.signal.aborted) status.value = 'Önizleme alınamadı.';
  }
}, {immediate:true});
function fieldText(key) {
  if (!props.fields.includes(key)) return 'Tanımsız alan';
  if (status.value) return status.value;
  if (values.value[key]) return values.value[key];
  if (!props.campaign && /^(sponsor\.|kampanya\.|bolge\.|tablo\.yayin_noktalari)/.test(key))
    return 'Önizleme için kampanya seçin.';
  if (!props.contract && !key.startsWith('sirket.')) return 'Seçilen sözleşmenin bilgisi';
  return 'Değer girilmemiş. Belgede [' + key + '] görünür.';
}
function showHint(event) {
  const el = event.target.closest('[data-field]');
  if (!el) { hint.value = null; return; }
  const rect = el.getBoundingClientRect();
  const above = rect.top > window.innerHeight / 2;
  hint.value = {key: el.dataset.field || 'Geçersiz alan', style: {
    left: Math.max(10, Math.min(rect.left, window.innerWidth - 370)) + 'px',
    [above ? 'bottom' : 'top']: (above ? window.innerHeight - rect.top + 6 : rect.bottom + 6) + 'px',
  }};
}
const editor = useEditor({
  content: props.modelValue,
  extensions: [
    StarterKit.configure({ link: false, code: false, codeBlock: false }),
    wordText,
    fieldHints,
    layout,
    Image.configure({ allowBase64: true }),
    Table,
    TableRow,
    TableCell,
    TableHeader,
  ],
  onUpdate: ({ editor }) => {
    if (query.value) {
      matchCount.value = findMatches(editor.state.doc).length;
      if (activeMatch.value >= matchCount.value) activeMatch.value = 0;
    }
    emit('update:modelValue', editor.getHTML());
  },
});
watch(
  () => props.modelValue,
  (value) => {
    if (editor.value && editor.value.getHTML() !== value)
      editor.value.commands.setContent(value, { emitUpdate: false });
  },
);
const tools = [
  ['rotate-left', 'Geri al', 'undo'],
  ['rotate-right', 'Yinele', 'redo'],
  ['bold', 'Kalın', 'toggleBold'],
  ['italic', 'İtalik', 'toggleItalic'],
  ['underline', 'Altı çizili', 'toggleUnderline'],
  ['list-ol', 'Numaralı liste', 'toggleOrderedList'],
  ['list-ul', 'Liste', 'toggleBulletList'],
  ['file-circle-plus', 'Sayfa sonu', 'setHorizontalRule'],
];
const tablePanel = ref(false);
const rowCount = ref(3);
const colCount = ref(2);
const noBorders = ref(false);
function insertTable() {
  const rows = rowCount.value, cols = colCount.value;
  if (!Number.isInteger(rows) || !Number.isInteger(cols) || rows < 1 || rows > 100 || cols < 1 || cols > 24)
    return toast.error('1–100 satır ve 1–24 sütun seçin.');
  editor.value.chain().focus().insertTable({ rows, cols, withHeaderRow: !noBorders.value })
    .updateAttributes('table', {borderless: noBorders.value}).run();
  tablePanel.value = false;
}
function run(command) {
  editor.value.chain().focus()[command]().run();
}
function format(key, value) {
  const ed = editor.value;
  ed.chain()
    .focus()
    .updateAttributes(ed.isActive('heading') ? 'heading' : 'paragraph', { [key]: value })
    .run();
}
function addImage(file) {
  if (!file) return;
  if (file.size > 750000 || !['image/png', 'image/jpeg'].includes(file.type))
    return toast.error('750 KB altında PNG veya JPEG seçin.');
  const reader = new FileReader();
  reader.onload = () => editor.value.chain().focus().setImage({ src: reader.result }).run();
  reader.readAsDataURL(file);
}
function insert(key) {
  const chain = editor.value.chain().focus();
  if (key.startsWith('tablo.')) chain.insertContent('<p>{{' + key + '}}</p>').run();
  else chain.insertContent('{{' + key + '}}').run();
}
function jump(i) {
  editor.value?.view.dom.querySelectorAll('h1,h2,h3')[i]?.scrollIntoView({ block: 'center' });
}
defineExpose({ jump });
</script>

<template>
  <div class="canvas" @keydown.ctrl.f.prevent="focusSearch" @keydown.meta.f.prevent="focusSearch">
    <div v-if="editor" class="tools" @mousedown.self.prevent>
      <button
        v-for="[icon, label, cmd] in tools"
        :key="cmd"
        :title="label"
        :aria-label="label"
        @click="run(cmd)"
      >
        <i :class="'fa-solid fa-' + icon" />
      </button>
      <select
        aria-label="Paragraf türü"
        @change="
          Number($event.target.value)
            ? editor
                .chain()
                .focus()
                .setHeading({ level: Number($event.target.value) })
                .run()
            : editor.chain().focus().setParagraph().run()
        "
      >
        <option value="0">Metin</option>
        <option v-for="i in 3" :key="i" :value="i">Başlık {{ i }}</option>
      </select>
      <select aria-label="Yazı tipi" @change="format('fontFamily', $event.target.value)">
        <option value="Arial">Arial</option>
        <option value="serif">Serif</option>
      </select>
      <select
        v-if="pharmacy"
        aria-label="Paragraf koşulu"
        @change="format('condition', $event.target.value || null)"
      >
        <option value="">Her zaman</option>
        <option value="tahsis">Tahsis varsa</option>
        <option value="pesin">Peşin satışta</option>
        <option value="vadeli">Vadeli satışta</option>
        <option value="oteleme">Ötelemede</option>
      </select>
      <label class="upload"
        ><i class="fa-regular fa-image" /> Görsel<input
          type="file"
          accept="image/png,image/jpeg"
          hidden
          @change="
            addImage($event.target.files[0]);
            $event.target.value = '';
          "
      /></label>
      <select aria-label="Punto" @change="format('fontSize', $event.target.value + 'pt')">
        <option v-for="n in [10, 8, 9, 11, 12, 14, 16, 18, 22]" :key="n">{{ n }}</option>
      </select>
      <button
        v-for="a in ['left', 'center', 'right', 'justify']"
        :key="a"
        :aria-label="a"
        @click="format('textAlign', a)"
      >
        <i :class="'fa-solid fa-align-' + a" />
      </button>
      <label class="upload"
        ><i class="fa-solid fa-file-word" /> Word al<input
          type="file"
          accept=".docx"
          hidden
          @change="
            emit('import', $event.target.files[0]);
            $event.target.value = '';
          "
      /></label>
      <button v-if="!editor.isActive('table')" aria-label="Tablo ekle" :aria-expanded="tablePanel"
        @click="tablePanel = !tablePanel"><i class="fa-solid fa-table" /> Tablo</button>
      <template v-if="editor.isActive('table')">
        <button :aria-pressed="editor.getAttributes('table').borderless"
          @click="editor.chain().focus().updateAttributes('table', {borderless: !editor.getAttributes('table').borderless}).run()">
          <i class="fa-solid fa-border-none" />
          {{ editor.getAttributes('table').borderless ? 'Kenarlıkları göster' : 'Kenarlıkları gizle' }}
        </button>
        <button @click="run('addRowBefore')">Üste satır</button>
        <button @click="run('addColumnBefore')">Sola sütun</button>
        <button @click="run('addRowAfter')">Alta satır</button
        ><button @click="run('addColumnAfter')">Sağa sütun</button>
        <button @click="run('deleteRow')">Satırı sil</button
        ><button @click="run('deleteColumn')">Sütunu sil</button
        ><button @click="run('deleteTable')">Tabloyu sil</button>
      </template>
    </div>
    <div v-if="tablePanel && editor && !editor.isActive('table')" class="table-panel" @keydown.esc="tablePanel = false">
      <label>Satır <input type="number" v-model.number="rowCount" min="1" max="100" /></label>
      <label>Sütun <input type="number" v-model.number="colCount" min="1" max="24" /></label>
      <label><input type="checkbox" v-model="noBorders" /> Kenarlıksız</label>
      <button @click="insertTable">Tabloyu ekle</button>
      <button @click="tablePanel = false">Vazgeç</button>
    </div>
    <div class="doc-find">
      <i class="fa-solid fa-magnifying-glass" />
      <input ref="searchInput" type="search" aria-label="Bölümde ara" placeholder="Bölümde ara…"
        :value="query" @input="query = $event.target.value; searchDocument()" @keydown.enter.prevent="searchDocument($event.shiftKey ? -1 : 1)"
        @keydown.esc.prevent="query = ''; searchDocument(); editor.commands.focus()" />
      <small v-if="query" aria-live="polite">{{ matchCount ? (activeMatch + 1) + ' / ' + matchCount : 'Sonuç yok' }}</small>
      <button aria-label="Önceki sonuç" :disabled="!matchCount" @click="searchDocument(-1)"><i class="fa-solid fa-chevron-up" /></button>
      <button aria-label="Sonraki sonuç" :disabled="!matchCount" @click="searchDocument(1)"><i class="fa-solid fa-chevron-down" /></button>
    </div>
    <div class="scroll" @mouseover="showHint" @mouseleave="hint = null" @keydown="hint = null" @pointerdown="hint = null">
      <div class="sheet">
        <div class="head">
          <img src="../../assets/belge-logo.png" alt="e-isa" />
          <span v-if="header && header !== 'e-isa'">{{ header }}</span>
        </div>
        <EditorContent :editor="editor" />
        <div class="foot">{{ footer }}</div>
      </div>
    </div>
  </div>
  <Teleport to="body">
    <div v-if="hint" role="tooltip" class="field-tip" :style="hint.style">
      <strong>{{ hint.key }}</strong>{{ fieldText(hint.key) }}
    </div>
  </Teleport>
  <aside class="variables">
    <strong>Otomatik alanlar</strong>
    <input v-model="filter" placeholder="Alan ara…" aria-label="Alan ara" />
    <button v-for="field in options" :key="field" :title="fieldText(field)" @click="insert(field)"><span>{ }</span> {{ field }}</button>
  </aside>
</template>

<style scoped>
.sheet :deep([data-field]) {
  background: var(--accent-soft);
  color: var(--accent);
  border-radius: 3px;
  cursor: text;
}
.sheet :deep(.field-error) {
  color: #aa1730;
  background: #fff1f1;
  text-decoration: underline wavy #cf1835 1.5px;
  text-underline-offset: 3px;
}
.table-panel {
  display:flex; align-items:center; flex-wrap:wrap; gap: 10px; padding: 8px 12px;
  background:var(--bg); font-size:13px; color:var(--text);
}
.table-panel input[type=number] { width:58px; border:1px solid var(--border); border-radius:5px; padding:4px; }
.table-panel button { cursor:pointer; padding:6px 10px; border-radius:6px; }
.table-panel button:first-of-type { background:var(--accent); color:white; }
.field-tip {
  position: fixed;
  z-index: 10000;
  pointer-events: none;
  width: max-content;
  max-width: min(360px, calc(100vw - 20px));
  max-height: 40vh;
  overflow: hidden;
  overflow-wrap: anywhere;
  white-space: pre-line;
  color: white;
  background: var(--text);
  padding: 10px 14px;
  border-radius: 8px;
  font: 13px/1.5 Arial, sans-serif;
  box-shadow: 0 4px 15px #122b4233;
}
.field-tip strong {display:block;color:#fecaca;font-size:12px;}
.doc-find {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 5px 12px;
  color: var(--text-secondary);
  background: white;
  font-size: 13px;
}
.doc-find input { flex: 1; min-width: 0; padding: 5px; }
.doc-find button { padding: 6px; cursor: pointer; }
.doc-find button:disabled { opacity: .35; }
.sheet :deep(.match-other) { background: #fff0a6; }
.sheet :deep(.match-current) { background: #ffc454; outline: 1px solid #c07310; }
.canvas {
  min-height: 0;
  overflow: hidden;
  min-width: 0;
  background: var(--faint);
  display: flex;
  flex-direction: column;
}
.tools {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 2px;
  background: white;
  border-bottom: 1px solid var(--border);
  padding: 7px;
}
.canvas .tools button,
.canvas .tools select,
.upload {
  font-size: 12px;
  padding: 7px;
  color: var(--text-secondary);
  cursor: pointer;
  border-radius: 5px;
  background: white;
  border: 0;
}
.tools button:hover,
.upload:hover {
  background: var(--accent-soft);
  color: var(--accent);
}
.scroll {
  min-height: 0;
  overflow: auto;
  padding: 20px;
  flex: 1;
}
.sheet {
  width: 210mm;
  max-width: 100%;
  margin: auto;
  background: white;
  color: #1d2b3e;
  padding: 6% 8%;
  min-height: 297mm;
  box-shadow: 0 2px 12px #21365017;
  font:
    10pt/1.55 Arial,
    sans-serif;
  overflow-wrap: anywhere;
}
.head { display: flex; align-items: center; gap: 6mm; }
.head img { width: 22.225mm; height: auto; }
.head,
.foot {
  color: #146367;
  font-weight: bold;
  font-size: 11pt;
  padding: 10px 0;
  margin-bottom: 20px;
}
.foot {
  font-size: 9pt;
  margin-top: 24px;
}
.sheet :deep(.tiptap) {
  caret-color: #0757bd;
  outline: none;
  min-height: 220mm;
}
.sheet :deep(img) {
  max-width: 100%;
  max-height: 100mm;
  margin: 8px auto;
  display: block;
}
.sheet :deep([data-condition]) {
  border-left: 3px solid #178681;
  padding-left: 6px;
}
.sheet :deep([data-condition])::before {
  content: attr(data-condition) ' • ';
  color: #087b71;
  font-weight: bold;
}
.sheet :deep(h1) {
  font-size: 15pt;
  text-align: center;
  margin: 12px 0;
}
.sheet :deep(h2),
.sheet :deep(h3) {
  font-size: 11pt;
  font-weight: 700;
  margin: 15px 0 6px;
}
.sheet :deep(strong) {
  font-weight: 700;
}
.sheet :deep(p) {
  margin: 5px 0;
}
.sheet :deep(ol) {
  list-style: decimal;
  padding-left: 22px;
}
.sheet :deep(ul) {
  list-style: disc;
  padding-left: 22px;
}
.sheet :deep(table) {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
  font-size: 9pt;
  margin: 10px 0;
}
.sheet :deep(td),
.sheet :deep(th) {
  border: 1px solid #aabfcb;
  padding: 4px;
  vertical-align: top;
}
.sheet :deep(tr:first-child),
.sheet :deep(.selectedCell) {
  background: #e6f2f4;
}
.sheet :deep(table[data-border="none"] td),
.sheet :deep(table[data-border="none"] th) { border-color: transparent; }
.sheet :deep(table[data-border="none"] tr:first-child) { background: transparent; }
.sheet :deep(table[data-border="none"]:focus-within td),
.sheet :deep(table[data-border="none"]:focus-within th) { outline:1px dashed #d6e2eb; }
.sheet :deep(hr) {
  border: 1px dashed #528888;
  margin: 25px 0;
}
.variables {
  min-width: 0;
  overflow: auto;
  padding: 14px;
  background: white;
  color: var(--text);
  font-size: 13px;
}
.variables input {
  width: 100%;
  padding: 8px;
  margin: 14px 0;
  border: 1px solid var(--border);
  border-radius: 7px;
}
.variables.variables button {
  display: block;
  width: 100%;
  text-align: left;
  color: var(--text-secondary);
  padding: 7px 2px;
  border: 0;
  background: none;
  font-size: 12px;
  cursor: pointer;
  overflow-wrap: anywhere;
}
.variables span {
  color: var(--accent);
  font-weight: 700;
}
.variables button:hover {
  background: var(--accent-soft);
}
</style>
