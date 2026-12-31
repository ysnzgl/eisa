/** Algoritma Editörü: kategori ağacı, sorular, soru–etken madde bağlantıları ve etken madde listesi. */
import { computed, reactive, ref } from 'vue';
import { toast } from 'vue-sonner';
import {
  addQuestionIngredient, createCategory, createIngredient, createQuestion, deleteQuestion, getActiveIngredients, getAllIngredients,
  getCategories, getQuestions, reactivateIngredient, removeQuestionIngredient, softDeleteIngredient, updateCategory, updateIngredient, updateQuestion,
} from '../services/algorithm';
import { getCinsiyetler, getYasAraliklari } from '../services/lookups';
import { cinsiyetSecenekleri, goruntu, hataMetni, hedefRozetleri, sayiya, yasSecenekleri } from './icerikOrtak';

export const ALGORITMA_IKONU = 'fa-solid fa-pills';

export function useAlgoritmaEditoru() {
  const kategoriler = ref([]), etkenler = ref([]), cinsiyetler = ref([]), yaslar = ref([]);
  const yukleniyor = ref(true), hata = ref('');
  const aktifId = ref(null), sorular = ref([]), sorularYukleniyor = ref(false), soruHata = ref(''), acikSoru = ref(null);
  const aktif = computed(() => kategoriler.value.find((c) => c.id === aktifId.value) ?? null);
  const bagli = computed(() => !!aktif.value && aktif.value.bagli_kategori !== null);
  const ustAdi = computed(() => (aktif.value?.bagli_kategori ? kategoriler.value.find((c) => c.id === aktif.value.bagli_kategori)?.name ?? `#${aktif.value.bagli_kategori}` : ''));
  const baglantiSayisi = computed(() => sorular.value.reduce((t, s) => t + s.hedef_etken_maddeler.length, 0));
  const agac = computed(() => kategoriler.value.map((c) => ({ id: c.id, ad: c.name, ust: c.bagli_kategori, aktif: c.is_active ?? true, rozetler: c.bagli_kategori === null ? hedefRozetleri(c, cinsiyetler.value) : [] })));
  const cinsiyetSecim = computed(() => cinsiyetSecenekleri(cinsiyetler.value));
  const yasSecim = computed(() => yasSecenekleri(yaslar.value));
  const rozetler = (s) => hedefRozetleri(s, cinsiyetler.value, s.hedef_etken_maddeler.length);
  let istek = 0;

  async function yukle() {
    yukleniyor.value = true; hata.value = '';
    try {
      const [k, e, c, y] = await Promise.all([getCategories(), getActiveIngredients(), getCinsiyetler(), getYasAraliklari()]);
      kategoriler.value = k; etkenler.value = e; cinsiyetler.value = c ?? []; yaslar.value = y ?? [];
      if (k.length && !aktifId.value) kategoriSec(k[0].id);
    } catch { hata.value = 'Kategoriler yüklenemedi. Tekrar deneyin.'; } finally { yukleniyor.value = false; }
  }

  async function sorulariGetir() {
    const sira = ++istek, id = aktifId.value;
    sorularYukleniyor.value = true; soruHata.value = '';
    try { const s = await getQuestions(id); if (sira === istek) sorular.value = s; }
    catch { if (sira === istek) soruHata.value = 'Sorular yüklenemedi. Tekrar deneyin.'; }
    finally { if (sira === istek) sorularYukleniyor.value = false; }
  }
  function kategoriSec(id) {
    if (aktifId.value === id) return;
    aktifId.value = id; acikSoru.value = null; sorular.value = [];
    sorulariGetir();
  }
  const soruAc = (id) => { acikSoru.value = acikSoru.value === id ? null : id; };

  // Kategori formu
  const kat = reactive({ acik: false, mod: 'ekle', hedef: null, hata: '', kaydediliyor: false, ilk: '', form: {} });
  const bosKategori = (ust = null) => ({ name: '', name_en: '', icon: ALGORITMA_IKONU, cinsiyet: '', yaslar: [], ana: ust === null, bagli: ust === null ? '' : String(ust), sira: '1' });
  const katKirli = computed(() => kat.acik && goruntu(kat.form) !== kat.ilk);
  const ustSecenekleri = computed(() => kategoriler.value.filter((c) => c.bagli_kategori === null && c.id !== kat.hedef?.id).map((c) => ({ deger: String(c.id), ad: c.name })));
  function katAc(mod, form, hedef = null) { Object.assign(kat, { acik: true, mod, hedef, hata: '', form, ilk: goruntu(form) }); }
  const kategoriEkle = (ust = null) => katAc('ekle', bosKategori(ust));
  function kategoriDuzenle(id) {
    const c = kategoriler.value.find((x) => x.id === id); if (!c) return;
    katAc('duzenle', { name: c.name, name_en: c.name_en ?? '', icon: c.icon || ALGORITMA_IKONU, cinsiyet: c.target_gender == null ? '' : String(c.target_gender), yaslar: [...(c.target_age_ranges ?? [])], ana: c.bagli_kategori === null, bagli: c.bagli_kategori === null ? '' : String(c.bagli_kategori), sira: String(c.sira ?? 1) }, c);
  }
  const kategoriKapat = () => { if (!kat.kaydediliyor) kat.acik = false; };
  async function kategoriKaydet() {
    const f = kat.form, sira = Number(f.sira);
    if (!f.name.trim()) { kat.hata = 'Kategori adı zorunludur.'; return; }
    if (!f.ana && !f.bagli) { kat.hata = 'Bağlı kategori seçin veya "Ana Kategori" olarak işaretleyin.'; return; }
    if (!f.sira || !(sira >= 1)) { kat.hata = 'Sıra en az 1 olmalıdır.'; return; }
    const veri = { name: f.name.trim(), name_en: f.name_en.trim(), icon: f.icon, target_gender: sayiya(f.cinsiyet), target_age_ranges: [...f.yaslar], bagli_kategori: f.ana ? null : sayiya(f.bagli), sira };
    kat.kaydediliyor = true; kat.hata = '';
    try {
      if (kat.mod === 'ekle') await createCategory(veri); else await updateCategory(kat.hedef.id, veri);
      kategoriler.value = await getCategories();
      kat.acik = false;
    } catch (e) { kat.hata = hataMetni(e, 'Kategori kaydedilemedi.'); } finally { kat.kaydediliyor = false; }
  }

  // Soru formu
  const soru = reactive({ acik: false, mod: 'ekle', hedef: null, hata: '', kaydediliyor: false, ilk: '', form: {} });
  const soruKirli = computed(() => soru.acik && goruntu(soru.form) !== soru.ilk);
  function soruFormAc(mod, form, hedef = null) { Object.assign(soru, { acik: true, mod, hedef, hata: '', form, ilk: goruntu(form) }); }
  const soruEkle = () => soruFormAc('ekle', { text: '', text_en: '', order: String(sorular.value.length), cinsiyet: '', yaslar: [] });
  const soruDuzenle = (s) => soruFormAc('duzenle', { text: s.text, text_en: s.text_en ?? '', order: String(s.order ?? 0), cinsiyet: s.target_gender == null ? '' : String(s.target_gender), yaslar: [...(s.target_age_ranges ?? [])] }, s);
  const soruKapat = () => { if (!soru.kaydediliyor) soru.acik = false; };
  async function soruKaydet() {
    const f = soru.form;
    if (!f.text.trim()) { soru.hata = 'Soru metni boş olamaz.'; return; }
    const veri = { text: f.text.trim(), text_en: (f.text_en ?? '').trim(), order: Number(f.order) || 0, target_gender: sayiya(f.cinsiyet), target_age_ranges: [...f.yaslar] };
    soru.kaydediliyor = true; soru.hata = '';
    try {
      if (soru.mod === 'ekle') {
        const yeni = await createQuestion(aktifId.value, veri);
        sorular.value.push(yeni); acikSoru.value = yeni.id;
      } else {
        const g = await updateQuestion(soru.hedef.id, veri), i = sorular.value.findIndex((s) => s.id === g.id);
        if (i !== -1) sorular.value[i] = g;
      }
      soru.acik = false;
    } catch (e) { soru.hata = hataMetni(e, 'İşlem başarısız.'); } finally { soru.kaydediliyor = false; }
  }

  // Soru silme
  const silinecek = ref(null), siliniyor = ref(false);
  const silKapat = () => { if (!siliniyor.value) silinecek.value = null; };
  async function soruSil() {
    const s = silinecek.value; if (!s) return;
    siliniyor.value = true;
    try {
      await deleteQuestion(s.id);
      sorular.value = sorular.value.filter((q) => q.id !== s.id);
      if (acikSoru.value === s.id) acikSoru.value = null;
      silinecek.value = null;
    } catch (e) { toast.error(hataMetni(e, 'Soru silinemedi.')); } finally { siliniyor.value = false; }
  }

  // Soruya etken madde bağlama
  const bag = reactive({ acik: false, soru: null, etken: null, rol: 'ana', hata: '', kaydediliyor: false });
  const etkenSecenekleri = computed(() => etkenler.value.map((e) => ({ deger: e.id, ad: e.name })));
  const kaldiriliyor = ref(null);
  function etkenEkle(s) { Object.assign(bag, { acik: true, soru: s, etken: null, rol: 'ana', hata: '' }); }
  const bagKapat = () => { if (!bag.kaydediliyor) bag.acik = false; };
  async function etkenBagla() {
    if (!bag.etken) { bag.hata = 'Etken madde seçin.'; return; }
    bag.kaydediliyor = true; bag.hata = '';
    try {
      const link = await addQuestionIngredient(bag.soru.id, Number(bag.etken), bag.rol);
      sorular.value.find((s) => s.id === bag.soru.id)?.hedef_etken_maddeler.push(link);
      bag.acik = false;
    } catch { bag.hata = 'Eklenemedi.'; } finally { bag.kaydediliyor = false; }
  }
  async function baglantiSil(s, linkId) {
    kaldiriliyor.value = linkId;
    try {
      await removeQuestionIngredient(linkId);
      const q = sorular.value.find((x) => x.id === s.id);
      if (q) q.hedef_etken_maddeler = q.hedef_etken_maddeler.filter((e) => e.id !== linkId);
    } catch (e) { toast.error(hataMetni(e, 'Bağlantı silinemedi.')); } finally { kaldiriliyor.value = null; }
  }

  return {
    kategoriler, cinsiyetler, yaslar, yukleniyor, hata, aktifId, aktif, bagli, ustAdi, baglantiSayisi, agac, cinsiyetSecim, yasSecim, rozetler,
    sorular, sorularYukleniyor, soruHata, acikSoru, yukle, sorulariGetir, kategoriSec, soruAc,
    kat, katKirli, ustSecenekleri, kategoriEkle, kategoriDuzenle, kategoriKapat, kategoriKaydet,
    soru, soruKirli, soruEkle, soruDuzenle, soruKapat, soruKaydet,
    silinecek, siliniyor, silKapat, soruSil,
    bag, etkenSecenekleri, kaldiriliyor, etkenEkle, bagKapat, etkenBagla, baglantiSil,
    etkenleriYenile: async () => { try { etkenler.value = await getActiveIngredients(); } catch { /* liste bir sonraki açılışta yenilenir */ } },
  };
}

/** Etken madde yönetimi: aktif ve pasif bütün maddeler, aynı ad engeli, pasifleştirme ve geri alma. */
export function useEtkenMaddeYonetimi(guncellendi = () => {}) {
  const hepsi = ref([]), yukleniyor = ref(false), hata = ref(''), yalnizAktif = ref(false);
  const form = reactive({ name: '', description: '' }), duzenlenen = ref(null), kaydediliyor = ref(false), formHata = ref(''), bekleyen = ref(null);
  const kucuk = (s) => s.trim().toLocaleLowerCase('tr');
  const liste = computed(() => { const q = kucuk(form.name); return hepsi.value.filter((i) => (!yalnizAktif.value || i.is_active) && (!q || i.name.toLocaleLowerCase('tr').includes(q))); });
  const pasifSayisi = computed(() => hepsi.value.filter((i) => !i.is_active).length);
  const ayni = computed(() => { const q = kucuk(form.name); return q ? hepsi.value.find((i) => i.name.toLocaleLowerCase('tr') === q && i.id !== duzenlenen.value) ?? null : null; });
  const bos = computed(() => (yalnizAktif.value ? 'Aktif etken madde yok.' : form.name.trim() ? 'Eşleşen etken madde yok.' : 'Henüz etken madde eklenmemiş.'));

  async function yukle() {
    yukleniyor.value = true; hata.value = '';
    try { hepsi.value = await getAllIngredients(); } catch { hata.value = 'Liste yüklenemedi.'; } finally { yukleniyor.value = false; }
  }
  function sifirla() { Object.assign(form, { name: '', description: '' }); duzenlenen.value = null; formHata.value = ''; }
  function duzenle(i) { Object.assign(form, { name: i.name, description: i.description ?? '' }); duzenlenen.value = i.id; formHata.value = ''; }
  async function kaydet() {
    const ad = form.name.trim();
    if (!ad) { formHata.value = 'Ad zorunludur.'; return; }
    if (ayni.value) { formHata.value = `"${ayni.value.name}" adıyla zaten bir kayıt mevcut.`; return; }
    kaydediliyor.value = true; formHata.value = '';
    try {
      const veri = { name: ad, description: form.description.trim() };
      if (duzenlenen.value) await updateIngredient(duzenlenen.value, veri); else await createIngredient(veri);
      await yukle(); sifirla(); guncellendi();
    } catch { formHata.value = 'Kaydedilemedi. Tekrar deneyin.'; } finally { kaydediliyor.value = false; }
  }
  async function pasiflestir(i) {
    bekleyen.value = i.id; hata.value = '';
    try {
      await softDeleteIngredient(i.id);
      hepsi.value = hepsi.value.map((x) => (x.id === i.id ? { ...x, is_active: false } : x));
      if (duzenlenen.value === i.id) sifirla();
      guncellendi();
    } catch { hata.value = 'Pasifleştirme başarısız.'; } finally { bekleyen.value = null; }
  }
  async function aktiflestir(i) {
    bekleyen.value = i.id; hata.value = '';
    try {
      const g = await reactivateIngredient(i.id);
      hepsi.value = hepsi.value.map((x) => (x.id === i.id ? g : x));
      guncellendi();
    } catch { hata.value = 'Aktifleştirme başarısız.'; } finally { bekleyen.value = null; }
  }
  return { hepsi, yukleniyor, hata, yalnizAktif, form, duzenlenen, kaydediliyor, formHata, bekleyen, liste, pasifSayisi, ayni, bos, yukle, sifirla, duzenle, kaydet, pasiflestir, aktiflestir };
}
