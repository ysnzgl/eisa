/** Kiosk sesleri: ekleme formu kuralları ile eczacı ve yönetici ekranlarının mantığı. */
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { toast } from 'vue-sonner';
import { aralikHatasi, calmaSaatleri, enFazlaAdet, GUNLER } from '../lib/sesPlani';
import {
  sesDinle, sesGuncelle, sesleriGetir, sesSil, sesYukle,
  yoneticiEczaneSesDurumu, yoneticiSesDinle, yoneticiSesEngel, yoneticiSesleriGetir, yoneticiSesSil, yoneticiSesYukle,
} from '../services/eczaneSesleri';

export const EN_BUYUK_DOSYA = 20 * 1024 * 1024;
const yeniAralik = () => ({ baslangic: 9, bitis: 19, adet: 1 });

/** Ses formu. ses: düzenlenen kayıt, null ise yeni ses. */
export function useSesFormu() {
  const form = reactive({ ad: '', dosya: null, mod: 'SAATLI', araliklar: [], gunler: [] });
  const hata = ref(''), kaydediliyor = ref(false), duzenlenen = ref(null);
  const saatliMi = computed(() => form.mod !== 'DONGU');

  function doldur(ses) {
    duzenlenen.value = ses ?? null; hata.value = '';
    Object.assign(form, {
      ad: ses?.ad ?? '', dosya: null, mod: ses?.mod ?? 'SAATLI',
      araliklar: ses?.araliklar?.length ? ses.araliklar.map((a) => ({ ...a })) : [yeniAralik()],
      gunler: ses?.gunler?.length ? [...ses.gunler] : GUNLER.map((g) => g.no),
    });
  }
  watch(() => form.ad, (ad) => { if (ad.length > 100) form.ad = ad.slice(0, 100); });
  watch(() => form.dosya, (dosya) => {
    if (!dosya) return;
    if (dosya.size > EN_BUYUK_DOSYA) { hata.value = "Ses dosyası 20 MB'dan büyük olamaz."; form.dosya = null; return; }
    hata.value = '';
    if (!form.ad.trim()) form.ad = dosya.name.replace(/\.[^.]+$/, '').slice(0, 100);
  });

  const onizleme = computed(() => {
    if (aralikHatasi(form.araliklar)) return '';
    const saatler = calmaSaatleri(form.araliklar);
    return `Günde ${saatler.length} kez çalar: ${saatler.slice(0, 8).join(', ')}${saatler.length > 8 ? ' …' : ''}`;
  });

  function aralikEkle() {
    const sonBitis = Math.max(0, ...form.araliklar.map((a) => a.bitis));
    form.araliklar.push(sonBitis < 24 ? { baslangic: sonBitis, bitis: sonBitis + 1, adet: 1 } : { baslangic: 0, bitis: 1, adet: 1 });
  }
  /** Bitiş başlangıcın önünde kalmaz; adet aralığın alabileceği sayıya iner (saatte en fazla 2). */
  function aralikDegistir(aralik, alan, deger) {
    aralik[alan] = Number(deger);
    aralik.bitis = Math.max(aralik.bitis, aralik.baslangic + 1);
    aralik.adet = Math.min(aralik.adet, enFazlaAdet(aralik));
  }

  function eksikAlan() {
    if (!duzenlenen.value && !form.dosya) return 'Ses dosyası seçin.';
    if (!form.ad.trim()) return 'Sese bir ad verin.';
    if (!saatliMi.value) return '';
    return aralikHatasi(form.araliklar) || (form.gunler.length ? '' : 'En az bir gün seçin.');
  }

  /** kaydet(alanlar) başarılıysa true döner. */
  async function gonder(kaydet) {
    if (kaydediliyor.value) return false;
    hata.value = eksikAlan();
    if (hata.value) return false;
    kaydediliyor.value = true;
    const alanlar = { ad: form.ad.trim(), mod: form.mod };
    // Karışık seçilince önceki plan silinmez; geri dönülürse yerinde durur.
    if (saatliMi.value) Object.assign(alanlar, { araliklar: form.araliklar.map((a) => ({ ...a })), gunler: [...form.gunler].sort() });
    if (!duzenlenen.value) alanlar.dosya = form.dosya;
    try { await kaydet(alanlar); return true; } catch { return false; /* hata mesajını istek katmanı gösterir */ } finally { kaydediliyor.value = false; }
  }

  return { form, hata, kaydediliyor, duzenlenen, saatliMi, onizleme, doldur, aralikEkle, aralikDegistir, gonder };
}

/** Eczacının kendi sesleri. */
export function useEczaciSesleri() {
  const sesler = ref([]), enFazla = ref(5), gecerlilik = ref(30), kapali = ref(false), kapatmaNedeni = ref(''), yukleniyor = ref(true), hata = ref(false);
  const doluMu = computed(() => sesler.value.length >= enFazla.value);

  async function yukle() {
    hata.value = false;
    try {
      const data = await sesleriGetir();
      sesler.value = data.sesler ?? []; enFazla.value = data.en_fazla; gecerlilik.value = data.gecerlilik_dakika;
      kapali.value = Boolean(data.kapali); kapatmaNedeni.value = data.kapatma_nedeni ?? '';
    } catch { hata.value = true; } finally { yukleniyor.value = false; }
  }

  /** null: kapalı, { ses: null }: yeni ses */
  const form = ref(null);
  async function kaydet(alanlar) {
    const { ses } = form.value;
    if (ses) await sesGuncelle(ses.id, alanlar); else await sesYukle(alanlar);
    toast.success('Ses kaydedildi. Kiosklarınıza kısa süre içinde ulaşır.');
    await yukle();
  }

  const degisiyor = ref(null);
  async function aktifDegistir(ses) {
    if (degisiyor.value) return;
    degisiyor.value = ses.id;
    try {
      Object.assign(ses, await sesGuncelle(ses.id, { aktif: !ses.aktif }));
      toast.success(ses.aktif ? 'Ses yeniden çalacak.' : 'Ses duraklatıldı.');
    } catch { /* hata mesajını istek katmanı gösterir */ } finally { degisiyor.value = null; }
  }

  const silinecek = ref(null), siliniyor = ref(false);
  async function sil() {
    siliniyor.value = true;
    try { await sesSil(silinecek.value.id); silinecek.value = null; toast.success('Ses silindi.'); await yukle(); } catch { /* hata mesajını istek katmanı gösterir */ } finally { siliniyor.value = false; }
  }

  onMounted(yukle);
  return { sesler, enFazla, gecerlilik, kapali, kapatmaNedeni, yukleniyor, hata, doluMu, form, degisiyor, silinecek, siliniyor, yukle, kaydet, aktifDegistir, sil, dinle: sesDinle };
}

/** Yöneticinin eczane sesleri ekranı. */
export function useYoneticiEczaneSesleri() {
  const eczaneler = ref([]), enFazla = ref(5), eczaneId = ref(null), yukleniyor = ref(true), hata = ref(false);
  let istekNo = 0;
  async function yukle() {
    const no = ++istekNo;
    hata.value = false;
    try {
      const data = await yoneticiSesleriGetir(eczaneId.value);
      if (no !== istekNo) return;
      eczaneler.value = data.eczaneler ?? []; enFazla.value = data.en_fazla;
    } catch { if (no === istekNo) hata.value = true; } finally { if (no === istekNo) yukleniyor.value = false; }
  }
  watch(eczaneId, () => { yukleniyor.value = true; yukle(); });
  onMounted(yukle);
  const toplam = computed(() => eczaneler.value.reduce((n, e) => n + (e.sesler?.length ?? 0), 0));

  const eklenecekEczane = ref(null);
  async function sesEkle(alanlar) {
    await yoneticiSesYukle(eklenecekEczane.value.id, alanlar);
    toast.success('Ses eklendi. Kiosklara kısa süre içinde ulaşır.');
    await yukle();
  }

  const karar = ref(null), neden = ref(''), nedenHatasi = ref(''), isleniyor = ref(false);
  function kararAc(yeni) { karar.value = yeni; neden.value = ''; nedenHatasi.value = ''; }
  const engelle = (ses) => kararAc({
    baslik: 'Sesi Engelle', dugme: 'Engelle', mesaj: `“${ses.ad}” kiosklarda çalmaz ve eczacı engeli kaldıramaz.`,
    uygula: (metin) => yoneticiSesEngel(ses.id, true, metin), sonuc: 'Ses engellendi.',
  });
  const eczaneyiKapat = (eczane) => kararAc({
    baslik: 'Eczanenin Seslerini Kapat', dugme: 'Sesleri Kapat',
    mesaj: `${eczane.ad} için eklenmiş hiçbir ses çalmaz ve yeni ses eklenemez. Sesler silinmez.`,
    uygula: (metin) => yoneticiEczaneSesDurumu(eczane.id, true, metin), sonuc: 'Eczanenin sesleri kapatıldı.',
  });

  async function calistir(islem, sonuc) {
    if (isleniyor.value) return false;
    isleniyor.value = true;
    try { await islem(); toast.success(sonuc); await yukle(); return true; } catch { return false; /* hata mesajını istek katmanı gösterir */ } finally { isleniyor.value = false; }
  }
  async function kararUygula() {
    const metin = neden.value.trim();
    if (!metin) { nedenHatasi.value = 'Gerekçe yazın.'; return; }
    if (metin.length > 250) { nedenHatasi.value = 'Gerekçe en fazla 250 karakter olabilir.'; return; }
    nedenHatasi.value = '';
    if (await calistir(() => karar.value.uygula(metin), karar.value.sonuc)) karar.value = null;
  }
  const engeliKaldir = (ses) => calistir(() => yoneticiSesEngel(ses.id, false), 'Engel kaldırıldı.');
  const eczaneyiAc = (eczane) => calistir(() => yoneticiEczaneSesDurumu(eczane.id, false), 'Eczanenin sesleri açıldı.');

  const silinecek = ref(null);
  async function sil() { if (await calistir(() => yoneticiSesSil(silinecek.value.id), 'Ses silindi.')) silinecek.value = null; }

  return { eczaneler, enFazla, eczaneId, yukleniyor, hata, toplam, eklenecekEczane, karar, neden, nedenHatasi, isleniyor, silinecek, yukle, sesEkle, engelle, eczaneyiKapat, kararUygula, engeliKaldir, eczaneyiAc, sil, dinle: yoneticiSesDinle };
}
