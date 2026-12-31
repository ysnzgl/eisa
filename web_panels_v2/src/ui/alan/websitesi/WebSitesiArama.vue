<script setup>
/**
 * "Sitede ara" penceresi (Ctrl/⌘ + K). Sayfa blokları, SEO, blog, menüler, ayarlar ve görsel alt metinlerinde arar;
 * sonuca gidilince ilgili editör açılır, alan bulunur ve aranan ifade seçili gelir. Açma: Ctrl/⌘+K ya da ref ile `ac()`.
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { hedefRotasi } from '../../../lib/websiteArama';
import { siteAra } from '../../../services/website';

const router = useRouter();
const el = ref(null), girdi = ref(null), liste = ref(null);
const acik = ref(false), q = ref(''), yukleniyor = ref(false), hata = ref(''), veri = ref(null), aktif = ref(0);
let zaman = null, iptal = null;
const DURUM = { yayinda: 'Yayında', taslak: 'Taslak', arsiv: 'Arşiv' };
const GRUP = { sayfa: 'Sayfa', blog: 'Blog', blog_kategori: 'Blog kategorisi', menu: 'Menü', ayarlar: 'Site ayarları', medya: 'Medya' };
const sonuclar = computed(() => veri.value?.sonuclar || []);
const gruplar = computed(() => {
  const h = new Map();
  sonuclar.value.forEach((s, i) => {
    const k = `${s.grup.tur}:${s.grup.id}`;
    if (!h.has(k)) h.set(k, { anahtar: k, grup: s.grup, ogeler: [] });
    h.get(k).ogeler.push({ s, i });
  });
  return [...h.values()];
});

function ac() { acik.value = true; nextTick(() => { girdi.value?.focus(); girdi.value?.select(); }); }
function kapat() { acik.value = false; }
defineExpose({ ac, kapat });
watch(acik, (a) => nextTick(() => { const e = el.value; if (!e) return; if (a && !e.open) e.showModal?.(); else if (!a && e.open) e.close?.(); }));

async function ara(sorgu) {
  iptal?.abort();
  if (sorgu.trim().length < 2) { veri.value = null; yukleniyor.value = false; hata.value = ''; return; }
  iptal = new AbortController();
  yukleniyor.value = true; hata.value = '';
  try { veri.value = await siteAra(sorgu.trim(), { signal: iptal.signal }); aktif.value = 0; } catch (e) {
    if (e?.code === 'ERR_CANCELED' || e?.name === 'CanceledError') return;
    hata.value = 'Arama yapılamadı. Bağlantınızı kontrol edip tekrar deneyin.';
  } finally { yukleniyor.value = false; }
}
watch(q, (y) => { clearTimeout(zaman); zaman = setTimeout(() => ara(y), 250); });

function git(s) { if (!s) return; kapat(); router.push(hedefRotasi(s, q.value.trim())); }
function gorunur() { nextTick(() => liste.value?.querySelector(`[data-sira="${aktif.value}"]`)?.scrollIntoView?.({ block: 'nearest' })); }
function girdiTus(e) {
  const n = sonuclar.value.length;
  if (e.key === 'ArrowDown' && n) { e.preventDefault(); aktif.value = (aktif.value + 1) % n; gorunur(); }
  else if (e.key === 'ArrowUp' && n) { e.preventDefault(); aktif.value = (aktif.value - 1 + n) % n; gorunur(); }
  else if (e.key === 'Enter') { e.preventDefault(); git(sonuclar.value[aktif.value]); }
}
function genelTus(e) {
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key?.toLowerCase() === 'k') { e.preventDefault(); if (acik.value) girdi.value?.focus(); else ac(); }
  else if (e.key === 'Escape' && acik.value) kapat();
}
function vazgec(e) { e.preventDefault(); kapat(); }
onMounted(() => window.addEventListener('keydown', genelTus));
onBeforeUnmount(() => { window.removeEventListener('keydown', genelTus); clearTimeout(zaman); iptal?.abort(); });
</script>

<template>
  <Teleport to="body">
    <dialog ref="el" class="ws-arama" aria-label="Sitede ara" @cancel="vazgec" @mousedown.self="kapat">
      <div v-if="acik" class="ic">
        <div class="girdi">
          <span class="nokta" :class="{ donuyor: yukleniyor }" aria-hidden="true"></span>
          <input ref="girdi" v-model="q" type="search" placeholder="Sitede ara… (ör. pilot, eczacı onayı)" aria-label="Aranacak ifade"
            aria-controls="ws-arama-sonuclar" autocomplete="off" spellcheck="false" @keydown="girdiTus" />
          <kbd>Esc</kbd>
        </div>
        <div id="ws-arama-sonuclar" ref="liste" class="govde" role="listbox" aria-label="Arama sonuçları">
          <p v-if="hata" class="bilgi hata" role="alert">{{ hata }}</p>
          <div v-else-if="q.trim().length < 2" class="bilgi">
            <strong>Sitenin her yerinde arayın</strong>
            <p>Sayfa blokları (metin, buton, sayı), SEO bilgileri, blog yazıları ve kategorileri, menüler, site ayarları ve görsel alternatif metinleri taranır. Sonuca tıklayınca ilgili alan açılır ve ifade seçili gelir.</p>
            <p class="ipucu">Büyük/küçük harf ve Türkçe karakter fark etmez: "saglik" → "Sağlık".</p>
          </div>
          <div v-else-if="!yukleniyor && veri && !sonuclar.length" class="bilgi">
            <strong>"{{ q.trim() }}" bulunamadı</strong><p>Farklı bir ifade veya daha kısa bir kelime deneyin.</p>
          </div>
          <template v-else>
            <section v-for="g in gruplar" :key="g.anahtar" class="grup">
              <header class="grup-baslik">
                <span class="tur">{{ GRUP[g.grup.tur] || 'İçerik' }}</span>
                <span>{{ g.grup.baslik }}</span>
                <code v-if="g.grup.slug">/{{ g.grup.slug === 'anasayfa' ? '' : g.grup.slug }}</code>
                <span v-if="g.grup.durum && g.grup.durum !== 'yayinda'" class="durum">{{ DURUM[g.grup.durum] || g.grup.durum }}</span>
              </header>
              <button v-for="{ s, i } in g.ogeler" :key="i" type="button" role="option" :data-sira="i" class="sonuc" :class="{ aktif: i === aktif }"
                :aria-selected="i === aktif" @mousemove="aktif = i" @click="git(s)">
                <span class="konum">{{ s.konum.join(' › ') }}<span v-if="s.blok?.gizli" class="ek" title="Bu blok sitede gizli">gizli blok</span><span v-if="s.adet > 1" class="ek">{{ s.adet }} eşleşme</span></span>
                <span class="parca">{{ s.parca.onceki }}<mark>{{ s.parca.eslesen }}</mark>{{ s.parca.sonraki }}</span>
              </button>
            </section>
          </template>
        </div>
        <footer>
          <span><kbd>↑</kbd><kbd>↓</kbd> gezin</span><span><kbd>Enter</kbd> aç</span><span><kbd>Esc</kbd> kapat</span>
          <span v-if="veri && sonuclar.length" class="sayi">{{ veri.toplam }} sonuç<template v-if="veri.kesildi"> · ilk {{ sonuclar.length }} gösteriliyor</template></span>
        </footer>
      </div>
    </dialog>
  </Teleport>
</template>

<style scoped>
.ws-arama { margin: 10dvh auto auto; width: min(680px, calc(100vw - 24px)); max-height: 76dvh; padding: 0; border-radius: var(--kose-l); opacity: 0; transform: scale(0.97); transition: opacity 200ms var(--cikis), transform 200ms var(--cikis), display 200ms allow-discrete, overlay 200ms allow-discrete; }
.ws-arama[open] { opacity: 1; transform: none; }
@starting-style { .ws-arama[open] { opacity: 0; transform: scale(0.97); } }
.ws-arama::backdrop { background: var(--renk-perde); }
.ic { display: grid; grid-template-rows: auto minmax(0, 1fr) auto; max-height: 76dvh; }
.girdi { display: flex; align-items: center; gap: var(--b3); padding: var(--b3) var(--b4); border-bottom: 1px solid var(--renk-cizgi); }
.girdi input { flex: 1; min-width: 0; min-height: 44px; border: 0; background: none; font-size: var(--yazi-l); outline: none; }
.nokta { width: 10px; height: 10px; border-radius: 50%; background: var(--renk-vurgu); }
.nokta.donuyor { animation: nabiz 620ms ease-in-out infinite alternate; }
kbd { padding: 1px 6px; border: 1px solid var(--renk-cizgi); border-radius: var(--kose-s); color: var(--renk-yazi-2); font-size: var(--yazi-xs); }
.govde { overflow: auto; padding: var(--b2); }
.bilgi { display: grid; gap: var(--b1); padding: var(--b4); color: var(--renk-yazi-2); }
.bilgi strong { color: var(--renk-yazi); }
.bilgi.hata { color: var(--renk-vurgu); font-weight: 620; }
.ipucu { font-size: var(--yazi-s); }
.grup + .grup { margin-top: var(--b2); }
.grup-baslik { display: flex; flex-wrap: wrap; align-items: center; gap: var(--b2); padding: var(--b2) var(--b2) var(--b1); font-weight: 650; }
.tur { color: var(--renk-yazi-2); font-size: var(--yazi-xs); text-transform: uppercase; }
code { color: var(--renk-yazi-2); font-size: var(--yazi-xs); }
.durum { padding: 1px 6px; border-radius: var(--kose-s); background: var(--renk-dikkat-zemin); font-size: var(--yazi-xs); }
.sonuc { display: grid; gap: 2px; width: 100%; padding: var(--b2) var(--b3); border-radius: var(--kose-s); text-align: left; }
.sonuc.aktif { background: var(--renk-dolgu); }
.konum { display: flex; flex-wrap: wrap; gap: var(--b2); color: var(--renk-yazi-2); font-size: var(--yazi-xs); }
.ek { padding: 0 6px; border-radius: var(--kose-s); background: var(--renk-yuzey); }
.parca { overflow-wrap: anywhere; }
mark { border-radius: 2px; background: var(--renk-dikkat-zemin); color: inherit; font-weight: 650; }
footer { display: flex; flex-wrap: wrap; gap: var(--b4); padding: var(--b2) var(--b4); border-top: 1px solid var(--renk-cizgi); color: var(--renk-yazi-2); font-size: var(--yazi-xs); }
.sayi { margin-left: auto; }
@keyframes nabiz { from { opacity: 0.3; } }
@media (prefers-reduced-motion: reduce) { .ws-arama { transform: none; } @starting-style { .ws-arama[open] { transform: none; } } .nokta.donuyor { animation: none; } }
</style>
