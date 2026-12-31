/** Medya kütüphanesi: arama, sayfalama, çoklu yükleme, alt metin, bağlantı kopyalama ve silme. */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { toast } from 'vue-sonner';
import { humanError } from '../services/api';
import { deleteMedya, listMedya, medyaUrl, updateMedya, uploadMedya } from '../services/website';
import { useConfirm } from './useConfirm';
import { medyaDosyaHatasi } from './webSitesiForm';

export function boyutYaz(b) {
  if (!b && b !== 0) return '—';
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(0)} KB`;
  return `${(b / 1024 / 1024).toFixed(1)} MB`;
}

export function useWebSitesiMedya(props) {
  const { confirm } = useConfirm();
  const q = ref(props.baslangicArama || ''), sayfa = ref(1), toplam = ref(0), sonuclar = ref([]), yukleniyor = ref(false);
  const yuklemeler = ref([]), detay = ref(null), altMetin = ref(''), altKaydediliyor = ref(false);
  let zaman = null, temizle = null;

  async function yukle() {
    yukleniyor.value = true;
    try {
      const d = await listMedya({ q: q.value.trim() || undefined, page: sayfa.value, page_size: props.boyut });
      toplam.value = d.count; sonuclar.value = d.results;
      if (detay.value) detay.value = sonuclar.value.find((m) => m.id === detay.value.id) || detay.value;
    } catch { /* api.js hata bildirimini gösterir */ } finally { yukleniyor.value = false; }
  }
  watch(q, () => { clearTimeout(zaman); zaman = setTimeout(() => { if (sayfa.value !== 1) sayfa.value = 1; else yukle(); }, 300); });
  watch(sayfa, yukle);
  watch(() => props.baslangicArama, (v) => { q.value = v || ''; });
  onMounted(yukle);
  onBeforeUnmount(() => { clearTimeout(zaman); clearTimeout(temizle); });

  function detaySec(m) { detay.value = m; altMetin.value = m?.alt || ''; }

  async function dosyalariYukle(liste) {
    const dosyalar = Array.from(liste || []);
    if (!dosyalar.length) return;
    let basarili = 0, son = null;
    for (const dosya of dosyalar) {
      const hata = medyaDosyaHatasi(dosya);
      yuklemeler.value.push({ ad: dosya.name, ilerleme: 0, hata, bitti: !!hata });
      const kayit = yuklemeler.value[yuklemeler.value.length - 1];
      if (hata) { toast.error(hata); continue; }
      try {
        son = await uploadMedya(dosya, '', (p) => { kayit.ilerleme = p; });
        kayit.ilerleme = 100; kayit.bitti = true; basarili += 1;
      } catch (e) {
        const mesaj = e?.response?.data?.dosya?.[0] || humanError(e);
        kayit.hata = mesaj; kayit.bitti = true;
        toast.error(`${dosya.name}: ${mesaj}`);
      }
    }
    if (basarili) {
      toast.success(basarili === 1 ? 'Görsel yüklendi.' : `${basarili} görsel yüklendi.`);
      clearTimeout(zaman); q.value = ''; sayfa.value = 1;
      await yukle();
      clearTimeout(zaman);
      if (son) detaySec(sonuclar.value.find((m) => m.id === son.id) || son);
    }
    // Başarılı yüklemeler kısa süre sonra listeden kalkar; hatalılar kapatılana kadar kalır.
    clearTimeout(temizle);
    temizle = setTimeout(() => { yuklemeler.value = yuklemeler.value.filter((y) => y.hata); }, 2500);
  }

  async function altKaydet() {
    if (!detay.value) return;
    altKaydediliyor.value = true;
    try {
      const guncel = await updateMedya(detay.value.id, { alt: altMetin.value.trim() });
      const yeni = { ...detay.value, ...(guncel || {}), alt: guncel?.alt ?? altMetin.value.trim() };
      detay.value = yeni;
      sonuclar.value = sonuclar.value.map((m) => (m.id === yeni.id ? yeni : m));
      toast.success('Alt metin kaydedildi.');
    } catch { /* api.js */ } finally { altKaydediliyor.value = false; }
  }

  async function urlKopyala(m) {
    const url = medyaUrl(m.yol), tam = /^https?:/i.test(url) ? url : `${window.location.origin}${url}`;
    try { await navigator.clipboard.writeText(tam); toast.success('Bağlantı kopyalandı.'); } catch { toast.error('Bağlantı kopyalanamadı.'); }
  }

  async function sil(m) {
    const ok = await confirm({
      title: 'Görseli Sil', confirmLabel: 'Evet, Sil', variant: 'danger',
      message: `"${m.dosya_adi || m.alt || m.id}" kalıcı olarak silinecek. Kullanıldığı sayfalarda görsel görünmez olur.`,
    });
    if (!ok) return;
    try {
      await deleteMedya(m.id);
      toast.success('Görsel silindi.');
      if (detay.value?.id === m.id) detay.value = null;
      if (sonuclar.value.length === 1 && sayfa.value > 1) sayfa.value -= 1; else await yukle();
    } catch { /* api.js */ }
  }

  const altDegisti = computed(() => !!detay.value && altMetin.value !== (detay.value.alt || ''));
  return { q, sayfa, toplam, sonuclar, yukleniyor, yuklemeler, detay, altMetin, altKaydediliyor, altDegisti, yukle, detaySec, dosyalariYukle, altKaydet, urlKopyala, sil };
}
