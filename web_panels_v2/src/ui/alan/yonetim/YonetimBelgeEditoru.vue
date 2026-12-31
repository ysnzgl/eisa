<script setup>
/**
 * Belge Merkezi editörü: araç çubuğu, bölümde arama (Ctrl+F), A4 sayfa görünümü, otomatik alan ipuçları ve alan listesi.
 * Soldaki belge seti ve sayfa düzeni `#yan` yuvasıyla verilir. Alan vurguları ve arama işaretleri kaydedilen HTML'e girmez.
 */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { toast } from 'vue-sonner';
import { Plugin } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import { EditorContent, Extension, Mark, useEditor } from '@tiptap/vue-3';
import Image from '@tiptap/extension-image';
import StarterKit from '@tiptap/starter-kit';
import { Table, TableCell, TableHeader, TableRow } from '@tiptap/extension-table';
import { http } from '../../../services/api';
import { fieldRanges } from '../../../composables/belgeAlanlari';
import logo from './belge-logo.png';

const props = defineProps({
  modelValue: { type: String, default: '' },
  fields: { type: Array, default: () => [] },
  contract: { type: [Number, String], default: undefined },
  campaign: { type: [Number, String], default: undefined },
  header: { type: String, default: '' },
  footer: { type: String, default: '' },
  pharmacy: Boolean,
  pasif: Boolean,
});
const emit = defineEmits(['update:modelValue', 'import']);

const filtre = ref('');
const secenekler = computed(() => props.fields.filter((k) => k.includes(filtre.value.toLowerCase())));
const wordText = Mark.create({ name: 'wordText', parseHTML: () => [{ tag: 'span[style]' }], renderHTML: ({ HTMLAttributes }) => ['span', HTMLAttributes, 0] });
const duzen = Extension.create({
  name: 'pageLayout',
  addGlobalAttributes() {
    const a = {
      condition: { default: null, parseHTML: (el) => el.getAttribute('data-condition'), renderHTML: (x) => (x.condition ? { 'data-condition': x.condition } : {}) },
    };
    for (const k of ['textAlign', 'fontSize', 'fontFamily', 'borderTop', 'borderBottom', 'color', 'backgroundColor', 'marginTop', 'marginBottom', 'marginLeft', 'textIndent']) {
      const css = k.replace(/[A-Z]/g, (s) => `-${s.toLowerCase()}`);
      a[k] = { default: null, parseHTML: (el) => el.style[k] || null, renderHTML: (x) => (x[k] ? { style: `${css}:${x[k]}` } : {}) };
    }
    return [
      { types: ['paragraph', 'heading'], attributes: a },
      { types: ['wordText'], attributes: { color: a.color, backgroundColor: a.backgroundColor, fontFamily: a.fontFamily, fontSize: a.fontSize } },
      { types: ['tableCell', 'tableHeader'], attributes: { backgroundColor: a.backgroundColor } },
      { types: ['table'], attributes: { borderless: { default: false, parseHTML: (el) => el.getAttribute('data-border') === 'none', renderHTML: (x) => (x.borderless ? { 'data-border': 'none' } : {}) } } },
    ];
  },
});

const aranan = ref(''), aramaKutusu = ref(null), etkin = ref(0), sonucSayisi = ref(0);
function eslesmeler(doc) {
  const t = aranan.value.trim().toLocaleLowerCase('tr'), bulunan = [];
  if (!t) return bulunan;
  doc.descendants((node, pos) => {
    if (!node.isTextblock) return;
    const metin = node.textBetween(0, node.content.size, '', '\uFFFC').toLocaleLowerCase('tr');
    for (let i = metin.indexOf(t); i !== -1; i = metin.indexOf(t, i + t.length)) bulunan.push(pos + 1 + i);
    return false;
  });
  return bulunan;
}
function ara(adim = 0) {
  if (!editor.value) return;
  const view = editor.value.view, n = eslesmeler(view.state.doc).length;
  sonucSayisi.value = n;
  etkin.value = n && adim ? (etkin.value + adim + n) % n : 0;
  view.dispatch(view.state.tr.setMeta('search', true));
  view.dom.querySelector('.match-current')?.scrollIntoView?.({ block: 'center', inline: 'nearest' });
}
function aramayaOdaklan() { aramaKutusu.value?.focus(); aramaKutusu.value?.select(); }
function aramayiBirak() { aranan.value = ''; ara(); editor.value?.commands.focus(); }
const alanIpuclari = Extension.create({
  name: 'fieldHints',
  addProseMirrorPlugins() {
    return [new Plugin({
      props: {
        decorations(state) {
          const parcalar = [];
          state.doc.descendants((node, pos) => {
            if (!node.isText) return;
            for (const f of fieldRanges(node.text, props.fields)) {
              const bas = pos + f.index;
              parcalar.push(Decoration.inline(bas, bas + f.raw.length, f.valid ? { 'data-field': f.key } : { 'data-field': '', class: 'field-error', 'aria-invalid': 'true' }));
            }
          });
          eslesmeler(state.doc).forEach((bas, i) => parcalar.push(Decoration.inline(bas, bas + aranan.value.trim().length, { class: i === etkin.value ? 'match-current' : 'match-other' })));
          return DecorationSet.create(state.doc, parcalar);
        },
      },
    })];
  },
});

const degerler = ref({}), durum = ref(''), ipucu = ref(null);
const ipucuGizle = () => { ipucu.value = null; };
onMounted(() => window.addEventListener('scroll', ipucuGizle, true));
onBeforeUnmount(() => window.removeEventListener('scroll', ipucuGizle, true));
watch([() => props.contract, () => props.campaign], async ([contract, campaign], _, temizle) => {
  const kontrol = new AbortController();
  temizle(() => kontrol.abort());
  degerler.value = {}; durum.value = 'Yükleniyor…';
  try {
    const { data } = await http.get('/api/belgeler/', { params: { fields: 1, contract, campaign, sample: props.pharmacy && !contract ? 1 : undefined }, signal: kontrol.signal });
    if (!kontrol.signal.aborted) { degerler.value = data; durum.value = ''; }
  } catch { if (!kontrol.signal.aborted) durum.value = 'Önizleme alınamadı.'; }
}, { immediate: true });
function alanMetni(k) {
  if (!props.fields.includes(k)) return 'Tanımsız alan';
  if (durum.value) return durum.value;
  if (degerler.value[k]) return degerler.value[k];
  if (!props.campaign && /^(sponsor\.|kampanya\.|bolge\.|tablo\.yayin_noktalari)/.test(k)) return 'Önizleme için kampanya seçin.';
  if (!props.contract && !k.startsWith('sirket.')) return 'Seçilen sözleşmenin bilgisi';
  return `Değer girilmemiş. Belgede [${k}] görünür.`;
}
function ipucuGoster(e) {
  const el = e.target.closest?.('[data-field]');
  if (!el) { ipucu.value = null; return; }
  const r = el.getBoundingClientRect(), ustte = r.top > window.innerHeight / 2;
  ipucu.value = { ad: el.dataset.field || 'Geçersiz alan', konum: { left: `${Math.max(10, Math.min(r.left, window.innerWidth - 370))}px`, [ustte ? 'bottom' : 'top']: `${ustte ? window.innerHeight - r.top + 6 : r.bottom + 6}px` } };
}

const editor = useEditor({
  content: props.modelValue,
  editable: !props.pasif,
  extensions: [StarterKit.configure({ link: false, code: false, codeBlock: false }), wordText, alanIpuclari, duzen, Image.configure({ allowBase64: true }), Table, TableRow, TableCell, TableHeader],
  onUpdate: ({ editor: ed }) => {
    if (aranan.value) { sonucSayisi.value = eslesmeler(ed.state.doc).length; if (etkin.value >= sonucSayisi.value) etkin.value = 0; }
    emit('update:modelValue', ed.getHTML());
  },
});
watch(() => props.modelValue, (v) => { if (editor.value && editor.value.getHTML() !== v) editor.value.commands.setContent(v, { emitUpdate: false }); });
watch(() => props.pasif, (p) => editor.value?.setEditable(!p));

const ARACLAR = [['Geri al', 'undo'], ['Yinele', 'redo'], ['Kalın', 'toggleBold'], ['İtalik', 'toggleItalic'], ['Altı çizili', 'toggleUnderline'], ['Numaralı liste', 'toggleOrderedList'], ['Liste', 'toggleBulletList'], ['Sayfa sonu', 'setHorizontalRule']];
const HIZA = [['left', 'Sola yasla'], ['center', 'Ortala'], ['right', 'Sağa yasla'], ['justify', 'İki yana yasla']];
const KOSULLAR = [['', 'Her zaman'], ['tahsis', 'Tahsis varsa'], ['pesin', 'Peşin satışta'], ['vadeli', 'Vadeli satışta'], ['oteleme', 'Ötelemede']];
const tabloPaneli = ref(false), satirSayisi = ref(3), sutunSayisi = ref(2), kenarliksiz = ref(false);
function tabloEkle() {
  const s = Number(satirSayisi.value), c = Number(sutunSayisi.value);
  if (!Number.isInteger(s) || !Number.isInteger(c) || s < 1 || s > 100 || c < 1 || c > 24) { toast.error('1–100 satır ve 1–24 sütun seçin.'); return; }
  editor.value.chain().focus().insertTable({ rows: s, cols: c, withHeaderRow: !kenarliksiz.value }).updateAttributes('table', { borderless: kenarliksiz.value }).run();
  tabloPaneli.value = false;
}
const calistir = (komut) => editor.value.chain().focus()[komut]().run();
function bicim(k, v) { const ed = editor.value; ed.chain().focus().updateAttributes(ed.isActive('heading') ? 'heading' : 'paragraph', { [k]: v }).run(); }
function paragrafTuru(v) { const n = Number(v); if (n) editor.value.chain().focus().setHeading({ level: n }).run(); else editor.value.chain().focus().setParagraph().run(); }
const kenarlikGizli = () => editor.value.getAttributes('table').borderless;
const kenarlikDegistir = () => editor.value.chain().focus().updateAttributes('table', { borderless: !kenarlikGizli() }).run();
function gorselEkle(e) {
  const d = e.target.files?.[0]; e.target.value = '';
  if (!d) return;
  if (d.size > 750000 || !['image/png', 'image/jpeg'].includes(d.type)) { toast.error('750 KB altında PNG veya JPEG seçin.'); return; }
  const okuyucu = new FileReader();
  okuyucu.onload = () => editor.value.chain().focus().setImage({ src: okuyucu.result }).run();
  okuyucu.readAsDataURL(d);
}
function wordAl(e) { const d = e.target.files?.[0]; e.target.value = ''; if (d) emit('import', d); }
function alanEkle(k) {
  const z = editor.value.chain().focus();
  if (k.startsWith('tablo.')) z.insertContent(`<p>{{${k}}}</p>`).run(); else z.insertContent(`{{${k}}}`).run();
}
function jump(i) { editor.value?.view.dom.querySelectorAll('h1,h2,h3')[i]?.scrollIntoView?.({ block: 'center' }); }
defineExpose({ jump });
</script>

<template>
  <div class="calisma" :inert="pasif || undefined">
    <aside v-if="$slots.yan" class="yan"><slot name="yan" /></aside>
    <div class="tuval" @keydown.ctrl.f.prevent="aramayaOdaklan" @keydown.meta.f.prevent="aramayaOdaklan">
      <div v-if="editor" class="araclar" role="toolbar" aria-label="Biçim araçları">
        <button v-for="[ad, komut] in ARACLAR" :key="komut" type="button" :title="ad" @click="calistir(komut)">{{ ad }}</button>
        <select aria-label="Paragraf türü" @change="paragrafTuru($event.target.value)"><option value="0">Metin</option><option v-for="i in 3" :key="i" :value="i">Başlık {{ i }}</option></select>
        <select aria-label="Yazı tipi" @change="bicim('fontFamily', $event.target.value)"><option value="Arial">Arial</option><option value="serif">Serif</option></select>
        <select v-if="pharmacy" aria-label="Paragraf koşulu" @change="bicim('condition', $event.target.value || null)"><option v-for="[d, ad] in KOSULLAR" :key="d" :value="d">{{ ad }}</option></select>
        <label class="yukle">Görsel<input type="file" accept="image/png,image/jpeg" @change="gorselEkle" /></label>
        <select aria-label="Punto" @change="bicim('fontSize', `${$event.target.value}pt`)"><option v-for="n in [10, 8, 9, 11, 12, 14, 16, 18, 22]" :key="n">{{ n }}</option></select>
        <button v-for="[h, ad] in HIZA" :key="h" type="button" :aria-label="ad" :title="ad" @click="bicim('textAlign', h)">{{ ad }}</button>
        <label class="yukle">Word al<input type="file" accept=".docx" @change="wordAl" /></label>
        <button v-if="!editor.isActive('table')" type="button" :aria-expanded="tabloPaneli" @click="tabloPaneli = !tabloPaneli">Tablo</button>
        <template v-else>
          <button type="button" :aria-pressed="!!kenarlikGizli()" @click="kenarlikDegistir">{{ kenarlikGizli() ? 'Kenarlıkları göster' : 'Kenarlıkları gizle' }}</button>
          <button type="button" @click="calistir('addRowBefore')">Üste satır</button>
          <button type="button" @click="calistir('addColumnBefore')">Sola sütun</button>
          <button type="button" @click="calistir('addRowAfter')">Alta satır</button>
          <button type="button" @click="calistir('addColumnAfter')">Sağa sütun</button>
          <button type="button" @click="calistir('deleteRow')">Satırı sil</button>
          <button type="button" @click="calistir('deleteColumn')">Sütunu sil</button>
          <button type="button" @click="calistir('deleteTable')">Tabloyu sil</button>
        </template>
      </div>
      <div v-if="tabloPaneli && editor && !editor.isActive('table')" class="tablo-paneli" @keydown.esc="tabloPaneli = false">
        <label>Satır <input v-model.number="satirSayisi" type="number" min="1" max="100" /></label>
        <label>Sütun <input v-model.number="sutunSayisi" type="number" min="1" max="24" /></label>
        <label><input v-model="kenarliksiz" type="checkbox" /> Kenarlıksız</label>
        <button type="button" class="ana" @click="tabloEkle">Tabloyu ekle</button>
        <button type="button" @click="tabloPaneli = false">Vazgeç</button>
      </div>
      <div class="bul">
        <input ref="aramaKutusu" type="search" aria-label="Bölümde ara" placeholder="Bölümde ara…" :value="aranan"
          @input="aranan = $event.target.value; ara()" @keydown.enter.prevent="ara($event.shiftKey ? -1 : 1)" @keydown.esc.prevent="aramayiBirak" />
        <small v-if="aranan" aria-live="polite">{{ sonucSayisi ? `${etkin + 1} / ${sonucSayisi}` : 'Sonuç yok' }}</small>
        <button type="button" aria-label="Önceki sonuç" :disabled="!sonucSayisi" @click="ara(-1)">Önceki</button>
        <button type="button" aria-label="Sonraki sonuç" :disabled="!sonucSayisi" @click="ara(1)">Sonraki</button>
      </div>
      <div class="kaydir" @mouseover="ipucuGoster" @mouseleave="ipucu = null" @keydown="ipucu = null" @pointerdown="ipucu = null">
        <div class="sayfa">
          <div class="bas"><img :src="logo" alt="e-isa" /><span v-if="header && header !== 'e-isa'">{{ header }}</span></div>
          <EditorContent :editor="editor" />
          <div class="son">{{ footer }}</div>
        </div>
      </div>
    </div>
    <aside class="alanlar">
      <strong>Otomatik alanlar</strong>
      <input v-model="filtre" type="search" placeholder="Alan ara…" aria-label="Alan ara" />
      <button v-for="f in secenekler" :key="f" type="button" :title="alanMetni(f)" @click="alanEkle(f)"><span aria-hidden="true">{ }</span> {{ f }}</button>
    </aside>
  </div>
  <Teleport to="body">
    <div v-if="ipucu" role="tooltip" class="alan-ipucu" :style="ipucu.konum"><strong>{{ ipucu.ad }}</strong>{{ alanMetni(ipucu.ad) }}</div>
  </Teleport>
</template>

<style scoped>
.calisma { display: grid; grid-template-columns: 220px minmax(0, 1fr) 240px; min-height: 70dvh; border: 1px solid var(--renk-cizgi); border-radius: var(--kose-l); overflow: hidden; background: var(--renk-yuzey); }
.calisma[inert] { opacity: 0.7; }
.yan, .alanlar { display: grid; align-content: start; gap: var(--b2); padding: var(--b4); overflow: auto; max-height: 82dvh; }
.yan { border-right: 1px solid var(--renk-cizgi); }
.alanlar { border-left: 1px solid var(--renk-cizgi); font-size: var(--yazi-xs); }
.alanlar input, .bul input { width: 100%; min-width: 0; padding: var(--b2); border: 1px solid var(--alan-cizgi); border-radius: var(--kose-s); background: var(--alan-zemin); color: var(--renk-yazi); }
.alanlar button { display: block; width: 100%; padding: 6px 2px; text-align: left; color: var(--renk-yazi-2); overflow-wrap: anywhere; border-radius: var(--kose-s); }
.alanlar button:hover { background: var(--renk-dolgu); color: var(--renk-yazi); }
.alanlar span { color: var(--renk-vurgu); font-weight: 700; }
.tuval { display: flex; flex-direction: column; min-width: 0; min-height: 0; background: var(--renk-zemin); }
.araclar, .tablo-paneli, .bul { display: flex; flex-wrap: wrap; align-items: center; gap: var(--b1); padding: var(--b2); background: var(--renk-yuzey); border-bottom: 1px solid var(--renk-cizgi); font-size: var(--yazi-xs); }
.araclar button, .araclar select, .yukle, .tablo-paneli button, .bul button { padding: 6px var(--b2); border-radius: var(--kose-s); background: var(--dugme-zemin); color: var(--dugme-yazi); cursor: pointer; }
.araclar button:hover, .yukle:hover, .tablo-paneli button:hover, .bul button:hover:not(:disabled) { background: var(--dugme-zemin-2); }
.araclar [aria-pressed="true"] { background: var(--renk-vurgu); color: var(--renk-vurgu-yazi); }
.yukle { position: relative; overflow: hidden; }
.yukle input { position: absolute; inset: 0; opacity: 0; cursor: pointer; }
.yukle:focus-within { outline: 2px solid var(--odak); outline-offset: 2px; }
.tablo-paneli { gap: var(--b3); }
.tablo-paneli input[type="number"] { width: 64px; padding: var(--b1); border: 1px solid var(--alan-cizgi); border-radius: var(--kose-s); }
.tablo-paneli .ana { background: var(--renk-vurgu); color: var(--renk-vurgu-yazi); }
.bul input { flex: 1; }
.bul small { color: var(--renk-yazi-2); }
.bul button:disabled { opacity: 0.4; cursor: default; }
.kaydir { flex: 1; min-height: 0; overflow: auto; padding: var(--b5); max-height: 72dvh; }
.sayfa { width: 210mm; max-width: 100%; min-height: 297mm; margin: auto; padding: 6% 8%; background: var(--renk-yuzey); color: var(--renk-yazi); box-shadow: var(--golge-kart); font-size: var(--yazi-s); line-height: 1.55; overflow-wrap: anywhere; }
.bas, .son { display: flex; align-items: center; gap: 6mm; padding: 10px 0; margin-bottom: 20px; color: var(--renk-olumlu); font-weight: 700; }
.bas img { width: 22.225mm; height: auto; }
.son { margin: 24px 0 0; font-size: var(--yazi-xs); }
.sayfa :deep(.tiptap) { min-height: 220mm; outline: none; caret-color: var(--renk-vurgu); }
.sayfa :deep([data-field]) { background: var(--renk-dolgu); color: var(--renk-vurgu); border-radius: var(--kose-s); }
.sayfa :deep(.field-error) { background: var(--renk-dikkat-zemin); color: var(--renk-vurgu-2); text-decoration: underline wavy var(--renk-vurgu) 1.5px; text-underline-offset: 3px; }
.sayfa :deep(.match-other) { background: var(--renk-dikkat-zemin); }
.sayfa :deep(.match-current) { background: var(--renk-dikkat); outline: 1px solid var(--renk-dikkat-2); }
.sayfa :deep(img) { display: block; max-width: 100%; max-height: 100mm; margin: 8px auto; }
.sayfa :deep([data-condition]) { border-left: 3px solid var(--renk-olumlu); padding-left: 6px; }
.sayfa :deep([data-condition])::before { content: attr(data-condition) ' • '; color: var(--renk-olumlu); font-weight: 700; }
.sayfa :deep(h1) { margin: 12px 0; font-size: var(--yazi-xl); text-align: center; font-weight: 700; }
.sayfa :deep(h2), .sayfa :deep(h3) { margin: 15px 0 6px; font-size: var(--yazi-m); font-weight: 700; }
.sayfa :deep(strong) { font-weight: 700; }
.sayfa :deep(p) { margin: 5px 0; }
.sayfa :deep(ol) { list-style: decimal; padding-left: 22px; }
.sayfa :deep(ul) { list-style: disc; padding-left: 22px; }
.sayfa :deep(table) { width: 100%; margin: 10px 0; border-collapse: collapse; table-layout: fixed; font-size: var(--yazi-xs); }
.sayfa :deep(td), .sayfa :deep(th) { padding: 4px; border: 1px solid var(--renk-alan-cizgi); vertical-align: top; }
.sayfa :deep(tr:first-child), .sayfa :deep(.selectedCell) { background: var(--renk-zemin); }
.sayfa :deep(table[data-border="none"] td), .sayfa :deep(table[data-border="none"] th) { border-color: transparent; }
.sayfa :deep(table[data-border="none"] tr:first-child) { background: transparent; }
.sayfa :deep(table[data-border="none"]:focus-within td), .sayfa :deep(table[data-border="none"]:focus-within th) { outline: 1px dashed var(--renk-cizgi); }
.sayfa :deep(hr) { margin: 25px 0; border: 1px dashed var(--renk-olumlu); }
.alan-ipucu { position: fixed; z-index: 10000; width: max-content; max-width: min(360px, calc(100vw - 20px)); max-height: 40vh; overflow: hidden; padding: 10px 14px; border-radius: var(--kose-m); background: var(--renk-sahne); color: var(--renk-sahne-yazi); box-shadow: var(--golge-acilir); font-size: var(--yazi-xs); line-height: 1.5; white-space: pre-line; overflow-wrap: anywhere; pointer-events: none; }
.alan-ipucu strong { display: block; color: var(--renk-sahne-yazi-2); }
@media (max-width: 1100px) {
  .calisma { grid-template-columns: minmax(0, 1fr); }
  .yan { border-right: 0; border-bottom: 1px solid var(--renk-cizgi); max-height: none; }
  .alanlar { border-left: 0; border-top: 1px solid var(--renk-cizgi); max-height: 40dvh; }
  .kaydir { padding: var(--b2); }
}
</style>
