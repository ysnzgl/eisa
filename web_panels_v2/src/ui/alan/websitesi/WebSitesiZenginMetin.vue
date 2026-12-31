<script setup>
/**
 * TipTap tabanlı zengin metin (HTML) alanı. Araçlar: H2/H3, kalın, italik, altı çizili, listeler, alıntı, bağlantı,
 * tablo, görsel (gorselEkle iken medya kütüphanesinden), biçim temizleme, geri al/yinele.
 * Backend nh3 ile temizler; img src yalnız /api/media/website/ olabilir. Editörde yol API kökü ile mutlaklaşır, dışarı göreli verilir.
 */
import { onBeforeUnmount, ref, useId, watch } from 'vue';
import { EditorContent, useEditor } from '@tiptap/vue-3';
import StarterKit from '@tiptap/starter-kit';
import Image from '@tiptap/extension-image';
import { Table, TableCell, TableHeader, TableRow } from '@tiptap/extension-table';
import { toast } from 'vue-sonner';
import { htmlMedyaGoreli, htmlMedyaMutlak, izinliHref } from '../../../composables/webSitesiForm';
import { apiBase, medyaUrl } from '../../../services/website';
import Dugme from '../../temel/Dugme.vue';
import Isaret from '../../temel/Isaret.vue';
import WebSitesiMedyaPenceresi from './WebSitesiMedyaPenceresi.vue';

const props = defineProps({ modelValue: { type: String, default: '' }, gorselEkle: Boolean, tablo: { type: Boolean, default: true }, hatali: Boolean, uzun: Boolean, etiket: { type: String, default: 'İçerik' } });
const emit = defineEmits(['update:modelValue']);
const kimlik = useId();
let sonGiden = props.modelValue || '';
const linkAcik = ref(false), linkHref = ref(''), linkYeniSekme = ref(false), medyaAcik = ref(false);

const editor = useEditor({
  content: htmlMedyaMutlak(props.modelValue || '', apiBase()),
  extensions: [
    StarterKit.configure({ heading: { levels: [2, 3] }, codeBlock: false, link: { openOnClick: false, autolink: true, HTMLAttributes: { rel: 'noopener noreferrer', target: null } } }),
    Image.configure({ inline: false }), Table.configure({ resizable: false }), TableRow, TableHeader, TableCell,
  ],
  editorProps: { attributes: { 'aria-label': props.etiket, 'aria-multiline': 'true', role: 'textbox', id: kimlik } },
  onUpdate: ({ editor: ed }) => { sonGiden = htmlMedyaGoreli(ed.isEmpty ? '' : ed.getHTML(), apiBase()); emit('update:modelValue', sonGiden); },
});
watch(() => props.modelValue, (v) => {
  const yeni = v || '';
  if (!editor.value || yeni === sonGiden) return;
  sonGiden = yeni;
  editor.value.commands.setContent(htmlMedyaMutlak(yeni, apiBase()), { emitUpdate: false });
});
onBeforeUnmount(() => editor.value?.destroy());

const c = () => editor.value.chain().focus();
const aktif = (ad, a) => !!editor.value?.isActive(ad, a);
function linkAc() {
  const a = editor.value?.getAttributes('link') ?? {};
  linkHref.value = a.href || ''; linkYeniSekme.value = a.target === '_blank'; linkAcik.value = true;
}
function linkUygula() {
  const href = linkHref.value.trim();
  if (!href) { c().extendMarkRange('link').unsetLink().run(); linkAcik.value = false; return; }
  if (!izinliHref(href)) { toast.warning('Bağlantı /, #, https://, mailto: veya tel: ile başlamalıdır.'); return; }
  c().extendMarkRange('link').setLink({ href, target: linkYeniSekme.value ? '_blank' : null }).run();
  linkAcik.value = false;
}
function gorselSecildi(m) { if (m?.yol) c().setImage({ src: medyaUrl(m.yol), alt: m.alt || '' }).run(); }
</script>

<template>
  <div class="ws-zengin" :class="{ hatali, uzun }">
    <div v-if="editor" class="arac" role="toolbar" :aria-label="`${etiket} biçimlendirme`">
      <button type="button" :aria-pressed="aktif('heading', { level: 2 })" title="Başlık 2" @click="c().toggleHeading({ level: 2 }).run()">H2</button>
      <button type="button" :aria-pressed="aktif('heading', { level: 3 })" title="Başlık 3" @click="c().toggleHeading({ level: 3 }).run()">H3</button>
      <i></i>
      <button type="button" :aria-pressed="aktif('bold')" aria-label="Kalın" title="Kalın" @click="c().toggleBold().run()"><b>K</b></button>
      <button type="button" :aria-pressed="aktif('italic')" aria-label="İtalik" title="İtalik" @click="c().toggleItalic().run()"><em>İ</em></button>
      <button type="button" :aria-pressed="aktif('underline')" aria-label="Altı çizili" title="Altı çizili" @click="c().toggleUnderline().run()"><u>A</u></button>
      <i></i>
      <button type="button" :aria-pressed="aktif('bulletList')" title="Madde listesi" @click="c().toggleBulletList().run()">Madde</button>
      <button type="button" :aria-pressed="aktif('orderedList')" title="Numaralı liste" @click="c().toggleOrderedList().run()">Numaralı</button>
      <button type="button" :aria-pressed="aktif('blockquote')" title="Alıntı" @click="c().toggleBlockquote().run()">Alıntı</button>
      <button type="button" :aria-pressed="aktif('link')" title="Bağlantı" @click="linkAc">Bağlantı</button>
      <button v-if="gorselEkle" type="button" title="Görsel ekle" @click="medyaAcik = true">Görsel</button>
      <template v-if="tablo">
        <i></i>
        <button v-if="!aktif('table')" type="button" title="Tablo ekle" @click="c().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()">Tablo</button>
        <template v-else>
          <button type="button" title="Satır ekle" @click="c().addRowAfter().run()">+ Satır</button>
          <button type="button" title="Sütun ekle" @click="c().addColumnAfter().run()">+ Sütun</button>
          <button type="button" title="Satırı sil" @click="c().deleteRow().run()">− Satır</button>
          <button type="button" title="Sütunu sil" @click="c().deleteColumn().run()">− Sütun</button>
          <button type="button" title="Tabloyu sil" @click="c().deleteTable().run()">Tabloyu sil</button>
        </template>
      </template>
      <i></i>
      <button type="button" title="Biçimi temizle" @click="c().unsetAllMarks().clearNodes().run()">Temizle</button>
      <button type="button" title="Geri al" :disabled="!editor.can().undo()" @click="c().undo().run()">Geri al</button>
      <button type="button" title="Yinele" :disabled="!editor.can().redo()" @click="c().redo().run()">Yinele</button>
    </div>
    <div v-if="linkAcik" class="link" @keydown.esc.prevent.stop="linkAcik = false">
      <input v-model="linkHref" aria-label="Bağlantı adresi" placeholder="https://… , /sayfa veya #bolum" @keydown.enter.prevent="linkUygula" />
      <Isaret v-model="linkYeniSekme" etiket="Yeni sekme" />
      <Dugme tur="ana" @click="linkUygula">Uygula</Dugme>
      <Dugme @click="linkAcik = false">Vazgeç</Dugme>
    </div>
    <EditorContent :editor="editor" class="icerik" />
    <WebSitesiMedyaPenceresi v-if="gorselEkle" :acik="medyaAcik" baslik="Görsel Ekle" @kapat="medyaAcik = false" @sec="gorselSecildi" />
  </div>
</template>

<style scoped>
.ws-zengin { overflow: hidden; border: 1.5px solid var(--alan-cizgi); border-radius: var(--kose-s); background: var(--alan-zemin); }
.ws-zengin.hatali { border-color: var(--renk-vurgu); }
.arac { display: flex; flex-wrap: wrap; align-items: center; gap: 2px; padding: var(--b1); border-bottom: 1px solid var(--renk-cizgi); background: var(--renk-zemin); }
.arac button { min-height: 34px; padding: 4px var(--b2); border-radius: var(--kose-s); font-size: var(--yazi-s); font-weight: 600; }
.arac button[aria-pressed='true'] { background: var(--renk-sahne); color: var(--renk-sahne-yazi); }
.arac button:disabled { opacity: 0.4; cursor: not-allowed; }
.arac i { width: 1px; height: 20px; margin: 0 var(--b1); background: var(--renk-cizgi); }
.link { display: flex; flex-wrap: wrap; align-items: center; gap: var(--b2); padding: var(--b2); border-bottom: 1px solid var(--renk-cizgi); }
.link input { flex: 1 1 220px; min-height: 40px; padding: 8px 11px; border: 1.5px solid var(--alan-cizgi); border-radius: var(--kose-s); background: var(--alan-zemin); }
.icerik :deep(.ProseMirror) { min-height: 180px; padding: var(--b3) var(--b4); outline: none; }
.uzun .icerik :deep(.ProseMirror) { min-height: 420px; }
.icerik :deep(.ProseMirror:focus-visible) { box-shadow: inset 0 0 0 2px var(--odak); }
.icerik :deep(h2) { margin: var(--b3) 0 var(--b2); font-size: var(--yazi-xl); }
.icerik :deep(h3) { margin: var(--b3) 0 var(--b2); font-size: var(--yazi-l); }
.icerik :deep(p) { margin: 0 0 var(--b2); }
.icerik :deep(ul), .icerik :deep(ol) { margin: 0 0 var(--b2); padding-left: var(--b5); }
.icerik :deep(ul) { list-style: disc; } .icerik :deep(ol) { list-style: decimal; }
.icerik :deep(blockquote) { margin: 0 0 var(--b2); padding-left: var(--b3); border-left: 3px solid var(--renk-cizgi); color: var(--renk-yazi-2); }
.icerik :deep(a) { color: var(--bag); text-decoration: underline; }
.icerik :deep(img) { max-width: 100%; height: auto; border-radius: var(--kose-s); }
.icerik :deep(table) { width: 100%; margin: 0 0 var(--b2); border-collapse: collapse; }
.icerik :deep(th), .icerik :deep(td) { padding: var(--b1) var(--b2); border: 1px solid var(--renk-cizgi); }
.icerik :deep(th) { background: var(--renk-dolgu); }
</style>
