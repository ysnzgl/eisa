/**
 * Sayfa Editörü: blok listesi (sıralama, göster/gizle, kopyala, sil, ekle), şemadan blok formu, sayfa ve SEO ayarları,
 * taslak kaydı (Ctrl+S), önizleme, yayınlama (notlu), yayından kaldırma, revizyona geri dönüş.
 * Kayıt: PATCH sayfalar/<id>/ (meta + surum) ve PUT sayfalar/<id>/bloklar/ (surum + bloklar). Sürüm uyuşmazsa 409.
 * Hata biçimi: 400 { bloklar: { "<sıra>": { "<alan>": ["mesaj"] } } }.
 */
import { computed, nextTick, onBeforeUnmount, onMounted, provide, reactive, ref, watch } from 'vue';
import { onBeforeRouteUpdate, useRoute } from 'vue-router';
import { toast } from 'vue-sonner';
import { alanaOdaklan } from '../lib/websiteArama';
import { humanError } from '../services/api';
import {
  geriAlRevizyon, getSayfa, listBlokTipleri, listRevizyonlar, sayfaOnizleme, saveBloklar, updateSayfa, yayindanKaldirSayfa, yayinlaSayfa,
} from '../services/website';
import { useConfirm } from './useConfirm';
import { useKaydedilmemisDegisiklik } from './useKaydedilmemisDegisiklik';
import {
  ANCHOR_REGEX, AYRILMIS_SLUGLAR, blokOzeti, hataMesajlari, hataVarMi, hatalariAgacaCevir, klonla, KORUMALI_SAYFALAR, SAYFA_DURUMLARI,
  SLUG_REGEX, tarihFormat, varsayilanVeri, veriyiDogrula, veriyiTamamla,
} from './webSitesiForm';
import { sekmedeAc, uzunlukHatalari } from './webSitesiOrtak';

const META_ALANLARI = ['baslik', 'slug', 'seo_baslik', 'seo_aciklama', 'og_gorsel', 'sira'];

export function useSayfaEditoru() {
  const route = useRoute(), { confirm } = useConfirm();
  const yukleniyor = ref(true), yuklemeHatasi = ref(''), sayfa = ref(null), blokTipleri = ref([]), bloklar = ref([]), seciliKey = ref(null);
  const islem = ref(''), cakisma = ref(false), blokHatalari = ref({}), metaHatalari = ref({});
  const meta = reactive({ baslik: '', slug: '', seo_baslik: '', seo_aciklama: '', og_gorsel: null, sira: 0 });
  const kayitliBloklar = ref('[]'), kayitliMeta = ref('{}');
  const seoAcik = ref(false), revizyonAcik = ref(false), revizyonlar = ref([]), revizyonYukleniyor = ref(false);
  const blokEkleAcik = ref(false), blokArama = ref(''), yayinlaAcik = ref(false), yayinNotu = ref('');
  let sayac = 0;
  const yeniKey = () => `k${++sayac}`;

  const tipHaritasi = computed(() => Object.fromEntries(blokTipleri.value.map((t) => [t.tip, t])));
  const seciliBlok = computed(() => bloklar.value.find((b) => b._key === seciliKey.value) || null);
  const korumali = computed(() => KORUMALI_SAYFALAR.includes(sayfa.value?.slug));
  const durum = computed(() => SAYFA_DURUMLARI[sayfa.value?.durum] || { etiket: sayfa.value?.durum || '—', ton: 'notr' });

  const blokPayload = () => bloklar.value.map((b) => ({ ...(b.id !== undefined && b.id !== null ? { id: b.id } : {}), tip: b.tip, veri: b.veri, gorunur: !!b.gorunur, anchor_id: b.anchor_id || '' }));
  const metaPayload = () => ({ baslik: meta.baslik, slug: meta.slug, seo_baslik: meta.seo_baslik || '', seo_aciklama: meta.seo_aciklama || '', og_gorsel: meta.og_gorsel || null, sira: Number(meta.sira) || 0 });
  const blokJson = computed(() => JSON.stringify(blokPayload()));
  const kirliBloklar = computed(() => blokJson.value !== kayitliBloklar.value);
  const kirliMeta = computed(() => JSON.stringify(metaPayload()) !== kayitliMeta.value);
  const kirli = computed(() => !!sayfa.value && (kirliBloklar.value || kirliMeta.value));
  const { onayla } = useKaydedilmemisDegisiklik(kirli);
  onBeforeRouteUpdate(() => onayla());

  function blokHazirla(b, key) {
    const tanim = tipHaritasi.value[b.tip];
    return { _key: key || yeniKey(), id: b.id ?? null, tip: b.tip, veri: tanim ? veriyiTamamla(tanim.alanlar, b.veri) : { ...(b.veri || {}) }, gorunur: b.gorunur !== false, anchor_id: b.anchor_id || '' };
  }
  function metaUygula(d) {
    Object.assign(meta, { baslik: d.baslik ?? '', slug: d.slug ?? '', seo_baslik: d.seo_baslik ?? '', seo_aciklama: d.seo_aciklama ?? '', og_gorsel: d.og_gorsel ?? null, sira: d.sira ?? 0 });
    kayitliMeta.value = JSON.stringify(metaPayload());
  }
  /** Sunucu detayını uygular. `anahtarKoru` iken (kayıt sonrası) yerel anahtarlar korunur; seçim kaybolmaz. */
  function sayfaUygula(d, { anahtarKoru = false } = {}) {
    if (!d) return;
    const { bloklar: sunucu, ...digeri } = d;
    sayfa.value = { ...(sayfa.value || {}), ...digeri };
    if (['baslik', 'slug', 'seo_baslik', 'seo_aciklama', 'sira'].some((k) => k in d)) metaUygula({ ...metaPayload(), ...d });
    if (Array.isArray(sunucu)) {
      const sirali = [...sunucu].sort((a, b) => (a.sira ?? 0) - (b.sira ?? 0)), eski = bloklar.value, koru = anahtarKoru && eski.length === sirali.length;
      bloklar.value = sirali.map((b, i) => blokHazirla(b, koru ? eski[i]._key : null));
      kayitliBloklar.value = JSON.stringify(blokPayload());
      if (!bloklar.value.some((b) => b._key === seciliKey.value)) seciliKey.value = bloklar.value[0]?._key ?? null;
    }
  }
  /** Yalnız durum ve sürüm alanlarını uygular; meta ve bloklara dokunmaz. */
  function durumUygula(d) {
    if (!d || typeof d !== 'object') return;
    const guncel = { ...sayfa.value };
    ['durum', 'taslak_degisti', 'surum', 'yayin_tarihi', 'guncellenme_tarihi'].forEach((k) => { if (k in d) guncel[k] = d[k]; });
    sayfa.value = guncel;
  }

  async function yukle() {
    yukleniyor.value = true; yuklemeHatasi.value = ''; cakisma.value = false; blokHatalari.value = {}; metaHatalari.value = {};
    try {
      const [detay, tipler] = await Promise.all([getSayfa(route.params.id), blokTipleri.value.length ? blokTipleri.value : listBlokTipleri()]);
      blokTipleri.value = tipler; sayfa.value = null; bloklar.value = []; seciliKey.value = null;
      sayfaUygula(detay);
    } catch (e) {
      yuklemeHatasi.value = e?.response?.status === 404 ? 'Sayfa bulunamadı.' : 'Sayfa yüklenemedi.';
    } finally { yukleniyor.value = false; }
    if (sayfa.value) aramaHedefineGit();
  }
  onMounted(yukle);
  watch(() => route.params.id, (y, e) => { if (y && y !== e) yukle(); });

  // "Sitede ara" sonucundan gelindiğinde: ?blok=<blok id>&alan=<veri yolu | meta:alan>&q=<aranan>
  const hedefYol = ref('');
  provide('wsHedefYol', hedefYol);
  async function aramaHedefineGit() {
    const { alan, blok, q } = route.query;
    if (typeof alan !== 'string' || !alan || !sayfa.value || String(sayfa.value.id) !== String(route.params.id)) return;
    const aranan = typeof q === 'string' ? q : '';
    if (alan.startsWith('meta:')) {
      seoAcik.value = true;
      if (META_ALANLARI.includes(alan.slice(5))) await alanaOdaklan({ seciciler: [`[data-alan-yolu="meta:${alan.slice(5)}"]`], aranan });
      return;
    }
    const hedef = bloklar.value.find((b) => String(b.id) === String(blok));
    if (!hedef) { toast.info('Aranan blok bu sayfada artık bulunmuyor (silinmiş veya kaydedilmemiş olabilir).'); return; }
    seciliKey.value = hedef._key; hedefYol.value = alan;
    await alanaOdaklan({ veriYolu: alan, aranan });
  }
  watch(() => [route.query.blok, route.query.alan, route.query.q], () => { if (!yukleniyor.value) aramaHedefineGit(); });

  const anchorHatalari = computed(() => {
    const sonuc = {}, sayim = {};
    bloklar.value.forEach((b) => { if (b.anchor_id) sayim[b.anchor_id] = (sayim[b.anchor_id] || 0) + 1; });
    bloklar.value.forEach((b) => {
      if (!b.anchor_id) return;
      if (!ANCHOR_REGEX.test(b.anchor_id)) sonuc[b._key] = 'Harf veya rakamla başlamalı; yalnızca küçük harf, rakam, tire ve alt çizgi kullanılabilir.';
      else if (sayim[b.anchor_id] > 1) sonuc[b._key] = 'Bu anchor başka bir blokta da kullanılıyor.';
    });
    return sonuc;
  });
  const blokHataliMi = (b) => hataVarMi(blokHatalari.value[b._key]) || !!anchorHatalari.value[b._key];
  function istemciDogrula() {
    const sonuc = {};
    for (const b of bloklar.value) {
      const tanim = tipHaritasi.value[b.tip];
      if (!tanim) continue;
      const h = veriyiDogrula(tanim.alanlar, b.veri);
      if (hataVarMi(h)) sonuc[b._key] = h;
    }
    return sonuc;
  }
  function metaDogrula() {
    const h = uzunlukHatalari(meta, { baslik: 160, slug: 80, seo_baslik: 160, seo_aciklama: 320 });
    if (!meta.baslik.trim()) h.baslik = ['Başlık zorunludur.'];
    if (!SLUG_REGEX.test(meta.slug)) h.slug = ['Slug yalnızca küçük harf, rakam ve tire içerebilir.'];
    else if (AYRILMIS_SLUGLAR.includes(meta.slug)) h.slug = ['Bu slug sistem tarafından ayrılmıştır.'];
    return h;
  }
  async function ilkHatayaGit() {
    const ilk = bloklar.value.find(blokHataliMi);
    if (ilk) seciliKey.value = ilk._key;
    await nextTick();
    document.querySelector('[data-blok-formu] .ws-alan--hatali')?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
  }

  function hataIsle(e, varsayilan = 'İşlem tamamlanamadı.') {
    const status = e?.response?.status, data = e?.response?.data;
    if (status === 409) {
      cakisma.value = true;
      toast.error('Bu sayfa siz düzenlerken başka bir oturumda değiştirildi. Değişiklikleriniz kaydedilmedi.', { duration: 8000 });
      return;
    }
    if (status === 400 && data && typeof data === 'object') {
      const { bloklar: bh, detail, ...metaH } = hatalariAgacaCevir(data) || {};
      if (bh && typeof bh === 'object' && !Array.isArray(bh)) {
        const yeni = {};
        for (const [i, h] of Object.entries(bh)) { const b = bloklar.value[Number(i)]; if (b) yeni[b._key] = h; }
        blokHatalari.value = yeni;
      }
      const metaAnahtarlar = Object.keys(metaH).filter((k) => hataVarMi(metaH[k]));
      if (metaAnahtarlar.length) { metaHatalari.value = metaH; if (metaAnahtarlar.some((k) => META_ALANLARI.includes(k))) seoAcik.value = true; }
      toast.error([...hataMesajlari(detail), ...hataMesajlari(bh)][0] || 'Kaydedilemedi: işaretli alanları kontrol edin.');
      ilkHatayaGit();
      return;
    }
    toast.error(e?.response ? humanError(e) : (e?.message || varsayilan));
  }

  async function kaydet({ sessiz = false } = {}) {
    if (!sayfa.value) return false;
    if (cakisma.value) { toast.warning('Önce sayfanın güncel halini yükleyin (çakışma uyarısı).'); return false; }
    const istemci = istemciDogrula(), mh = metaDogrula();
    blokHatalari.value = istemci; metaHatalari.value = mh;
    if (Object.keys(istemci).length || Object.keys(anchorHatalari.value).length || Object.keys(mh).length) {
      toast.warning('Kaydetmeden önce işaretli alanları düzeltin.');
      if (Object.keys(mh).length) seoAcik.value = true;
      ilkHatayaGit();
      return false;
    }
    if (!kirli.value) { if (!sessiz) toast.info('Kaydedilecek değişiklik yok.'); return true; }
    islem.value = islem.value || 'kaydet';
    try {
      if (kirliMeta.value) {
        const d = await updateSayfa(sayfa.value.id, { ...metaPayload(), surum: sayfa.value.surum });
        sayfaUygula({ ...(d || {}), bloklar: undefined }, { anahtarKoru: true });
        if (!d || !('slug' in d)) kayitliMeta.value = JSON.stringify(metaPayload());
      }
      if (kirliBloklar.value) {
        const d = await saveBloklar(sayfa.value.id, sayfa.value.surum, blokPayload());
        sayfaUygula(d, { anahtarKoru: true });
        if (!Array.isArray(d?.bloklar)) kayitliBloklar.value = blokJson.value;
      }
      blokHatalari.value = {}; metaHatalari.value = {};
      if (!sessiz) toast.success('Taslak kaydedildi.');
      return true;
    } catch (e) {
      hataIsle(e, 'Taslak kaydedilemedi.');
      return false;
    } finally { if (islem.value === 'kaydet') islem.value = ''; }
  }

  async function onizle() {
    if (!sayfa.value) return;
    islem.value = 'onizle';
    try {
      await sekmedeAc(async () => {
        if (kirli.value && !(await kaydet({ sessiz: true }))) return null;
        return (await sayfaOnizleme(sayfa.value.id)).url;
      }, { hataGoster: false });
    } finally { islem.value = ''; }
  }

  function yayinlaAc() { yayinNotu.value = ''; yayinlaAcik.value = true; }
  async function yayinla() {
    if (yayinNotu.value.length > 300) { toast.warning('Revizyon notu en fazla 300 karakter olabilir.'); return; }
    islem.value = 'yayinla';
    try {
      if (kirli.value && !(await kaydet({ sessiz: true }))) return;
      const d = await yayinlaSayfa(sayfa.value.id, yayinNotu.value.trim());
      if (d && typeof d === 'object') sayfaUygula(d, { anahtarKoru: true });
      sayfa.value = { ...sayfa.value, durum: d?.durum || 'yayinda', taslak_degisti: d?.taslak_degisti ?? false };
      yayinlaAcik.value = false;
      toast.success('Sayfa yayınlandı. Site birkaç saniye içinde güncellenir.');
      if (revizyonAcik.value) revizyonlariYukle();
    } catch { /* api.js hata bildirimini gösterir */ } finally { islem.value = ''; }
  }

  async function yayindanKaldir() {
    const ok = await confirm({
      title: 'Yayından Kaldır', confirmLabel: 'Yayından Kaldır', variant: 'warning',
      message: `"${sayfa.value.baslik}" sayfası sitede görünmez olacak (404). Menüdeki bağlantıları da gizlenir. Taslak içerik korunur.`,
    });
    if (!ok) return;
    islem.value = 'kaldir';
    try {
      const d = await yayindanKaldirSayfa(sayfa.value.id);
      durumUygula(d);
      sayfa.value = { ...sayfa.value, durum: d?.durum || 'taslak' };
      toast.success('Sayfa yayından kaldırıldı.');
    } catch { /* api.js */ } finally { islem.value = ''; }
  }

  async function revizyonlariYukle() {
    revizyonYukleniyor.value = true;
    try { revizyonlar.value = await listRevizyonlar(sayfa.value.id); } catch { revizyonlar.value = []; } finally { revizyonYukleniyor.value = false; }
  }
  function revizyonlariAc() { revizyonAcik.value = true; revizyonlariYukle(); }
  async function geriAl(r) {
    const ok = await confirm({
      title: 'Revizyona Geri Dön', confirmLabel: 'Geri Al ve Yayınla', variant: 'warning',
      message: `${tarihFormat(r.yayin_tarihi)} tarihli revizyon taslağa yüklenecek ve HEMEN yeniden yayınlanacak.${kirli.value ? ' Kaydedilmemiş değişiklikleriniz kaybolacak.' : ''}`,
    });
    if (!ok) return;
    islem.value = 'geri-al';
    try {
      await geriAlRevizyon(sayfa.value.id, r.id);
      toast.success('Revizyon geri alındı ve yayınlandı.');
      await yukle(); await revizyonlariYukle();
    } catch { /* api.js */ } finally { islem.value = ''; }
  }
  async function cakismaYenile() {
    const ok = await confirm({ title: 'Güncel Hali Yükle', message: 'Sayfanın sunucudaki son hali yüklenecek. Bu ekrandaki kaydedilmemiş değişiklikler kaybolur.', confirmLabel: 'Yükle', variant: 'warning' });
    if (ok) yukle();
  }

  const filtreliTipler = computed(() => {
    const q = blokArama.value.trim().toLocaleLowerCase('tr-TR');
    return q ? blokTipleri.value.filter((t) => `${t.ad} ${t.aciklama || ''} ${t.tip}`.toLocaleLowerCase('tr-TR').includes(q)) : blokTipleri.value;
  });
  function blokEkle(tanim) {
    const yeni = { _key: yeniKey(), id: null, tip: tanim.tip, veri: varsayilanVeri(tanim.alanlar || []), gorunur: true, anchor_id: '' };
    const i = bloklar.value.findIndex((b) => b._key === seciliKey.value), liste = [...bloklar.value];
    liste.splice(i >= 0 ? i + 1 : liste.length, 0, yeni);
    bloklar.value = liste; seciliKey.value = yeni._key; blokEkleAcik.value = false; blokArama.value = '';
  }
  function blokKopyala(b) {
    const kopya = { ...klonla({ tip: b.tip, veri: b.veri, gorunur: b.gorunur }), _key: yeniKey(), id: null, anchor_id: '' };
    const liste = [...bloklar.value];
    liste.splice(bloklar.value.indexOf(b) + 1, 0, kopya);
    bloklar.value = liste; seciliKey.value = kopya._key;
    toast.info('Blok kopyalandı (anchor boşaltıldı).');
  }
  async function blokSil(b) {
    const ad = tipHaritasi.value[b.tip]?.ad || b.tip;
    const ok = await confirm({ title: 'Bloğu Sil', message: `"${ad}" bloğu taslaktan kaldırılacak. Değişiklik "Taslağı Kaydet" ile kalıcı olur.`, confirmLabel: 'Sil', variant: 'danger' });
    if (!ok) return;
    const i = bloklar.value.indexOf(b);
    bloklar.value = bloklar.value.filter((x) => x !== b);
    if (seciliKey.value === b._key) seciliKey.value = bloklar.value[Math.min(i, bloklar.value.length - 1)]?._key ?? null;
  }
  const blokGorunurluk = (b) => { b.gorunur = !b.gorunur; };
  const ozet = (b) => blokOzeti(b.veri, tipHaritasi.value[b.tip]);

  function klavye(e) { if ((e.ctrlKey || e.metaKey) && e.key?.toLowerCase() === 's') { e.preventDefault(); if (!islem.value) kaydet(); } }
  onMounted(() => window.addEventListener('keydown', klavye));
  onBeforeUnmount(() => window.removeEventListener('keydown', klavye));

  const metaHata = (alan) => hataMesajlari(metaHatalari.value?.[alan]).join(' ');
  return {
    yukleniyor, yuklemeHatasi, sayfa, bloklar, seciliKey, seciliBlok, tipHaritasi, islem, cakisma, blokHatalari, meta, kirli, korumali, durum,
    seoAcik, revizyonAcik, revizyonlar, revizyonYukleniyor, blokEkleAcik, blokArama, yayinlaAcik, yayinNotu, anchorHatalari, filtreliTipler,
    blokHataliMi, kaydet, onizle, yayinlaAc, yayinla, yayindanKaldir, revizyonlariAc, geriAl, cakismaYenile, blokEkle, blokKopyala, blokSil, blokGorunurluk, ozet, metaHata,
  };
}
