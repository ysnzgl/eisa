/** Yönetici Abonelik ve Ödeme ekranının mantığı: sözleşmeler, talepler, faturalar, ödemeler ve pencereleri. */
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { toast } from 'vue-sonner';
import { http, humanError } from '../services/api';
import {
  createSozlesme, deleteSozlesme, downloadGeneratedContract, faturalandir, getAktifFiyat, getContractDataCheck, getSozlesmeGecmis,
  iptalSozlesme, kararVerTalep, listFaturalar, listOdemeler, listSozlesmeler, listTalepler, odeFaturaAdmin, restoreSozlesme,
  updateSozlesme, uploadIslakImza, uzatSozlesme,
} from '../services/abonelik';
import { getPharmacies } from '../services/devices';
import { contractDetails, contractPlans, CURRENT_CONTRACT_VERSION, isSmsContract, missingDevicePlan } from '../services/contractForm';
import { bugunIst, dosyaIndir, liste, sunucuHatasi, tarihSaat, tl } from './abonelikBicim';
import { useExcelExport } from './useExcelExport';

function ucAyOnce() {
  const [y, a] = bugunIst().split('-').map(Number);
  return new Date(Date.UTC(y, a - 3, 1)).toISOString().slice(0, 10);
}
function buAySonu() {
  const [y, a] = bugunIst().split('-').map(Number);
  return new Date(Date.UTC(y, a, 0)).toISOString().slice(0, 10);
}

export const DURUM_TONU = { AKTIF: 'olumlu', ODENDI: 'olumlu', ONAYLANDI: 'olumlu', BEKLIYOR: 'dikkat', GECIKTI: 'tehlike', REDDEDILDI: 'tehlike', IPTAL: 'notr' };
export const etkinDurum = (s) => ({ IPTAL: ['İptal', 'notr'], SURESI_DOLDU: ['Süresi Doldu', 'tehlike'], AKTIF: ['Aktif', 'olumlu'] })[s?.etkin_durum] ?? [s?.durum_display || 'Yok', 'notr'];
export function kalan(s) {
  const k = s?.kalan_gun;
  if (k == null) return ['—', 'notr'];
  return [k < 0 ? `${Math.abs(k)} gün geçti` : `${k} gün`, k < 0 ? 'tehlike' : k <= 30 ? 'dikkat' : 'olumlu'];
}
export function cihazPlani(s) {
  const p = s?.cihaz_plani || (Array.isArray(s?.cihaz_planlari) ? s.cihaz_planlari[0] : null);
  if (!p) return '';
  const pesin = p.tip === 'SATILIK' && p.taksit_sayisi === 1;
  const tutar = p.cihaz_kdv_orani > 0 ? (pesin ? p.kdv_dahil_toplam : p.kdv_dahil_taksit) : (pesin ? p.toplam_tutar : p.taksit_tutari);
  return `${pesin ? 'Peşin' : `${p.taksit_sayisi}x`} · ${tl(tutar)}`;
}
export function onayDurumu(s) {
  if (s.imza_tipi !== 'DIJITAL') return [`${{ DIJITAL: 'SMS onayı', ISLAK: 'Islak imza' }[s.imza_tipi] || s.imza_tipi} · ${s.islak_imza_url ? 'Belge yüklendi' : 'İmza bekliyor'}`, 'vurgu'];
  return s.eczaci_onay_tarihi ? ['Onaylandı', 'olumlu'] : ['Onay bekliyor', 'dikkat'];
}

export function useAbonelikYonetimi() {
  const route = useRoute();
  const { exportToExcel } = useExcelExport();
  const tab = ref('sozlesmeler');
  const sozlesmeler = ref([]), silinenSozlesmeler = ref([]), faturalar = ref([]), talepler = ref([]), odemeler = ref([]), eczaneler = ref([]);
  const yukleniyor = reactive({ sozlesme: false, fatura: false, talep: false, odeme: false, eczane: false });
  const silinenleriGoster = ref(false), showIptal = ref(false), arsivIslemi = ref(false);
  const faturaFilters = reactive({ eczane: null, tarih_baslangic: ucAyOnce(), tarih_bitis: buAySonu(), unpaid_only: false });
  const odemeFilters = reactive({ eczane: null, tarih_baslangic: ucAyOnce(), tarih_bitis: buAySonu() });
  const aktifFiyat = ref(null), fiyatOpen = ref(false), billingRunning = ref(false);

  /* ── Onay penceresi ── */
  const onay = ref(null);
  const sor = (secenek) => new Promise((resolve) => { onay.value = { ...secenek, resolve }; });
  function onayYanit(sonuc) { const o = onay.value; onay.value = null; o?.resolve(sonuc); }

  const gorunenSozlesmeler = computed(() => (silinenleriGoster.value ? silinenSozlesmeler.value
    : showIptal.value ? sozlesmeler.value : sozlesmeler.value.filter((s) => s.durum !== 'IPTAL')));
  const bosMetni = computed(() => (silinenleriGoster.value ? 'Silinmiş sözleşme yok.' : !sozlesmeler.value.length ? 'Henüz sözleşme yok.'
    : 'Görüntülenecek aktif sözleşme yok. İptal edilenleri görmek için filtreyi açın.'));
  const odemeOzeti = computed(() => {
    const gecerli = odemeler.value.filter((o) => !o.geri_alinma_tarihi);
    return { gecerli: gecerli.length, tutar: gecerli.reduce((t, o) => t + Number(o.tutar || 0), 0), geriAlinan: odemeler.value.length - gecerli.length };
  });
  const stats = computed(() => {
    const aktif = sozlesmeler.value.filter((s) => s.durum === 'AKTIF').length, iptal = sozlesmeler.value.filter((s) => s.durum === 'IPTAL').length;
    return {
      toplam: sozlesmeler.value.length, aktif, pasif: sozlesmeler.value.length - aktif - iptal, iptal,
      odenmeyenFatura: faturalar.value.filter((f) => f.durum === 'BEKLIYOR' || f.durum === 'GECIKTI').length,
      toplamOdeme: odemeOzeti.value.tutar,
      bekleyenTalepler: talepler.value.filter((t) => t.durum === 'BEKLIYOR').length,
    };
  });

  async function loadAktifFiyat() {
    try { aktifFiyat.value = (await getAktifFiyat()).data || null; return true; } catch { aktifFiyat.value = null; return false; }
  }

  /* ── Yükleme ── */
  const updates = ref({}), updating = ref(null);
  async function loadSozlesmeler() {
    yukleniyor.sozlesme = true;
    try {
      const params = route.query.eczane ? { eczane: route.query.eczane } : {};
      const rows = liste((await listSozlesmeler({ ...params, silinen: 'tumu' })).data);
      sozlesmeler.value = rows.filter((s) => !s.silinme_tarihi);
      silinenSozlesmeler.value = rows.filter((s) => s.silinme_tarihi);
      updates.value = {};
      if (sozlesmeler.value.length) {
        try { updates.value = (await http.get('/api/belgeler/', { params: { ...params, updates: 1 } })).data || {}; } catch { toast.error('Sözleşme sürümleri kontrol edilemedi.'); }
      }
    } catch (e) { toast.error(e?.response?.data?.detail || 'Sözleşmeler yüklenemedi.'); } finally { yukleniyor.sozlesme = false; }
  }
  const tarihParametreleri = (f) => Object.fromEntries(Object.entries({ eczane: f.eczane, tarih_baslangic: f.tarih_baslangic, tarih_bitis: f.tarih_bitis, unpaid_only: f.unpaid_only || undefined }).filter(([, v]) => v));
  async function loadFaturalar() {
    yukleniyor.fatura = true;
    try { faturalar.value = liste((await listFaturalar(tarihParametreleri(faturaFilters))).data); } catch (e) { toast.error(e?.response?.data?.detail || 'Faturalar yüklenemedi.'); } finally { yukleniyor.fatura = false; }
  }
  async function loadTalepler() {
    yukleniyor.talep = true;
    try { talepler.value = liste((await listTalepler()).data); } catch (e) { toast.error(e?.response?.data?.detail || 'Talepler yüklenemedi.'); } finally { yukleniyor.talep = false; }
  }
  async function loadOdemeler() {
    yukleniyor.odeme = true;
    try { odemeler.value = liste((await listOdemeler(tarihParametreleri(odemeFilters))).data); } catch (e) { toast.error(e?.response?.data?.detail || 'Ödemeler yüklenemedi.'); } finally { yukleniyor.odeme = false; }
  }
  async function loadEczaneler() {
    yukleniyor.eczane = true;
    try { eczaneler.value = await getPharmacies(); } catch { toast.error('Eczaneler yüklenemedi. Lütfen tekrar deneyin.'); } finally { yukleniyor.eczane = false; }
  }
  function faturaTemizle() { Object.assign(faturaFilters, { eczane: null, tarih_baslangic: '', tarih_bitis: '', unpaid_only: false }); loadFaturalar(); }
  function odemeTemizle() { Object.assign(odemeFilters, { eczane: null, tarih_baslangic: '', tarih_bitis: '' }); loadOdemeler(); }

  onMounted(() => Promise.all([loadSozlesmeler(), loadAktifFiyat(), loadFaturalar(), loadOdemeler(), loadEczaneler(), loadTalepler()]));
  watch(() => route.query.eczane, loadSozlesmeler);

  function switchTab(t) {
    tab.value = t;
    if (t === 'faturalar' && !faturalar.value.length) loadFaturalar();
    if (t === 'talepler' && !talepler.value.length) loadTalepler();
    if (t === 'odemeler' && !odemeler.value.length) loadOdemeler();
  }
  function odenmeyenleriAc() { faturaFilters.unpaid_only = true; switchTab('faturalar'); loadFaturalar(); }

  function exportOdemeler() {
    if (!odemeler.value.length) { toast.info('Dışa aktarılacak ödeme yok.'); return; }
    exportToExcel(odemeler.value, [
      { label: 'Tarih', fn: (o) => tarihSaat(o.odeme_tarihi) }, { label: 'Eczane', key: 'eczane_ad' }, { label: 'Fatura Tipi', key: 'fatura_tip' },
      { label: 'Dönem', key: 'fatura_donem' }, { label: 'Tutar (TL)', fn: (o) => Number(o.tutar || 0) }, { label: 'Yöntem', key: 'yontem_display' },
      { label: 'Açıklama', key: 'aciklama' }, { label: 'Tahsilat Durumu', fn: (o) => (o.geri_alinma_tarihi ? 'Geri alındı' : 'Geçerli') },
      { label: 'Geri Alma Nedeni', key: 'geri_alma_nedeni' },
    ], `odemeler-${bugunIst()}.xlsx`, 'Ödemeler');
  }

  async function runFaturalandir() {
    billingRunning.value = true;
    try {
      const yeni = (await faturalandir()).data?.toplam_yeni ?? 0;
      toast.success(yeni > 0 ? `${yeni} yeni fatura oluşturuldu.` : 'Bu dönem için oluşturulacak yeni fatura yok.');
      await Promise.all([loadSozlesmeler(), faturalar.value.length ? loadFaturalar() : Promise.resolve()]);
    } catch (e) { toast.error(e?.response?.data?.detail || 'Faturalandırma başarısız.'); } finally { billingRunning.value = false; }
  }

  async function applyLatest(s) {
    const update = updates.value[s.id];
    if (updating.value || !update || update.review) return;
    const ok = await sor({
      baslik: 'Yeni sözleşmeyi uygula',
      mesaj: `${s.eczane_ad} · SZ-${s.id} · ${update.specific ? 'Eczaneye özel' : 'Standart'} v${update.version}. ${update.stage
        ? `${update.custom ? 'Özel metin sürüm geçmişinde korunacak. ' : ''}İnceleme için revizyon taslağı hazırlanacak. Mevcut belge siz onaylayana kadar geçerli kalacak.`
        : 'Mevcut belge arşivlenip ekleriyle yenilenecek. Bekleyen SMS kodu geçersiz olacak.'}`,
      dugme: update.stage ? 'Revizyon taslağı hazırla' : 'Yeni sözleşmeyi uygula',
    });
    if (!ok) return;
    updating.value = s.id;
    try {
      const { data } = await http.post('/api/belgeler/', { action: 'applyLatest', contract: s.id, update, overwrite: update.custom });
      toast.success(data.staged ? 'Revizyon taslağı incelemeye hazır.' : 'Sözleşme ve ekleri güncellendi.');
    } catch (e) { toast.error(humanError(e)); } finally { await loadSozlesmeler(); updating.value = null; }
  }

  async function changeArchive(s) {
    if (arsivIslemi.value) return;
    const restore = !!s.silinme_tarihi;
    const ok = await sor({
      baslik: restore ? 'Sözleşmeyi geri al' : 'Sözleşmeyi sil',
      mesaj: `${s.eczane_ad} · #${s.id} — ${restore ? 'Sözleşme eski durumuna dönecek. Aktifse faturalanmamış dönemler bir sonraki kesimde işlenecek.'
        : 'Sözleşme Silinenler listesine taşınacak ve yeni fatura kesimi duracak. Belgeler, mevcut borçlar ve ödemeler korunacak.'}`,
      dugme: restore ? 'Geri al' : 'Sil', tehlike: !restore,
    });
    if (!ok) return;
    arsivIslemi.value = true;
    try {
      if (restore) await restoreSozlesme(s.id); else await deleteSozlesme(s.id);
      toast.success(restore ? 'Sözleşme geri alındı.' : 'Sözleşme Silinenler listesine taşındı.');
      await loadSozlesmeler();
    } catch (e) { toast.error(e?.response?.data?.detail || 'Sözleşme işlemi tamamlanamadı.'); } finally { arsivIslemi.value = false; }
  }

  /* ── Sözleşme formu ── */
  const formOpen = ref(false), editingId = ref(null), saving = ref(false), islakImzaDosya = ref(null), islakImzaYukleniyor = ref(false), createLoading = ref(false), teslimHedefi = ref(null);
  const emptySozlesme = () => ({
    ...contractDetails(), id: null, eczaci_onay_tarihi: null, eczane: null, tur: 'STANDART', sozlesme_tipi_ay: 24, demo_gun: 30,
    baslangic_tarihi: bugunIst(), oteleme_ay: 0, aylik_kullanim_bedeli: aktifFiyat.value?.abonelik_bedeli ?? '3900.00',
    cihaz_durumu: 'TAHSIS', cihaz_kira_bedeli: '', pesin_fiyat: '', vade_farki_orani: '0.00', taksit_sayisi: 1, cihaz_baslangic_tarihi: '',
    durum: 'AKTIF', notlar: '', kdv_orani: aktifFiyat.value?.abonelik_kdv_orani ?? 0, cihaz_kdv_orani: aktifFiyat.value?.cihaz_kdv_orani ?? 0,
    tevkifat_orani: '', iptal_ceza_orani: aktifFiyat.value?.iptal_ceza_orani ?? '2.00', cihaz_fiyatlari_snapshot: null, imza_tipi: 'DIJITAL',
    sozlesme_surumu: CURRENT_CONTRACT_VERSION, gercek_imza_tarihi: '', islak_imza_url: '', ek2_islak_imza_url: '', cihaz_planlari: [],
  });
  const form = reactive(emptySozlesme());
  const eczaneSecenekleri = computed(() => eczaneler.value.map((p) => ({ deger: p.id, ad: p.name, alt: [p.ilAdi, p.ilceAdi].filter(Boolean).join(' / ') })));
  const imzaSecenekleri = computed(() => [
    ...(['2026-EK1', 'LEGACY-ISLAK'].includes(form.sozlesme_surumu) && form.imza_tipi !== 'DIJITAL' ? [] : [{ deger: 'DIJITAL', ad: 'SMS onayı' }]),
    { deger: 'ISLAK', ad: 'Islak İmza (taranıp yüklenir)' },
  ]);

  async function openCreate() {
    if (createLoading.value) return;
    createLoading.value = true;
    if (!(await loadAktifFiyat())) toast.error('Aktif fiyat yüklenemedi. Sözleşme tutarlarını kontrol edin.');
    editingId.value = null; islakImzaDosya.value = null;
    Object.assign(form, emptySozlesme());
    formOpen.value = true;
    if (!eczaneler.value.length && !yukleniyor.eczane) loadEczaneler();
    createLoading.value = false;
  }
  function openEdit(s) {
    editingId.value = s.id; islakImzaDosya.value = null;
    Object.assign(form, {
      ...contractDetails(s), id: s.id, eczaci_onay_tarihi: s.eczaci_onay_tarihi, eczane: s.eczane, tur: s.tur,
      sozlesme_tipi_ay: s.sozlesme_tipi_ay ?? 24, demo_gun: s.demo_gun ?? 30, baslangic_tarihi: s.baslangic_tarihi, oteleme_ay: s.oteleme_ay,
      aylik_kullanim_bedeli: s.aylik_kullanim_bedeli, cihaz_durumu: s.cihaz_durumu || 'TAHSIS', cihaz_kira_bedeli: s.cihaz_kira_bedeli || '0.00',
      pesin_fiyat: s.cihaz_plani?.pesin_fiyat || '', vade_farki_orani: s.cihaz_plani?.vade_farki_orani || '0.00', taksit_sayisi: s.cihaz_plani?.taksit_sayisi || 1,
      cihaz_baslangic_tarihi: s.cihaz_planlari?.[0]?.baslangic_tarihi || s.baslangic_tarihi, durum: s.durum, notlar: s.notlar || '',
      kdv_orani: s.kdv_orani || 0, tevkifat_orani: s.tevkifat_orani || '', iptal_ceza_orani: s.iptal_ceza_orani || '0.00',
      cihaz_fiyatlari_snapshot: s.cihaz_fiyatlari_snapshot || {}, imza_tipi: s.imza_tipi || 'ISLAK', sozlesme_surumu: s.sozlesme_surumu || 'LEGACY',
      gercek_imza_tarihi: s.gercek_imza_tarihi || '', islak_imza_url: s.islak_imza_url || '', ek2_islak_imza_url: s.ek2_islak_imza_url || '',
      cihaz_planlari: (s.cihaz_planlari || []).map((p) => ({
        id: p.id, cihazlar: p.cihazlar || [], tip: p.tip || 'SATILIK', adet: p.adet || 1, cihaz_bilgisi: p.cihaz_bilgisi || '',
        pesin_fiyat: p.pesin_fiyat || '', vade_farki_orani: p.vade_farki_orani || '0.00', taksit_sayisi: p.taksit_sayisi || 1,
        aylik_kira_bedeli: p.aylik_kira_bedeli || '', tahsis_bedeli: p.tahsis_bedeli || '', donanim_degeri: p.donanim_degeri || '',
        cihaz_kdv_orani: p.cihaz_kdv_orani || 0, tevkifat_orani: p.tevkifat_orani || '', oteleme_ay: p.oteleme_ay ?? 0,
        baslangic_tarihi: p.baslangic_tarihi || s.baslangic_tarihi, ilk_taksit_tarihi: p.ilk_taksit_tarihi || null, taksit_gunu: p.taksit_gunu || null,
      })),
    });
    formOpen.value = true;
  }
  // Pencere her kapanışta listeyi yeniler.
  function closeForm() { if (saving.value) return; formOpen.value = false; editingId.value = null; islakImzaDosya.value = null; loadSozlesmeler(); }

  async function saveSozlesme() {
    const approved = isSmsContract(form.sozlesme_surumu) && (form.eczaci_onay_tarihi || form.islak_imza_url);
    if (!approved && missingDevicePlan(form)) { toast.error(missingDevicePlan(form)); return; }
    if (!form.eczane) { toast.error('Eczane seçin.'); return; }
    if (!form.baslangic_tarihi) { toast.error('Başlangıç tarihi girin.'); return; }
    saving.value = true;
    const eski = form.sozlesme_surumu?.startsWith('LEGACY');
    try {
      const payload = {
        ...contractDetails(form), eczane: form.eczane, tur: form.tur, sozlesme_tipi_ay: form.sozlesme_tipi_ay, demo_gun: form.demo_gun,
        baslangic_tarihi: form.baslangic_tarihi, oteleme_ay: form.oteleme_ay, aylik_kullanim_bedeli: form.aylik_kullanim_bedeli,
        cihaz_durumu: eski ? form.cihaz_durumu : (form.cihaz_planlari?.some((p) => p.tip === 'SATILIK') ? 'SATILIK' : 'TAHSIS'),
        cihaz_kira_bedeli: eski ? (form.cihaz_kira_bedeli || '0.00') : '0.00', notlar: form.notlar, kdv_orani: Number(form.kdv_orani || 0),
        tevkifat_orani: form.tevkifat_orani || '', iptal_ceza_orani: String(form.iptal_ceza_orani || '0.00'), imza_tipi: form.imza_tipi || 'DIJITAL',
        gercek_imza_tarihi: isSmsContract(form.sozlesme_surumu) ? form.baslangic_tarihi : (form.gercek_imza_tarihi || null),
        cihaz_planlari: contractPlans(form),
      };
      const saved = editingId.value ? await updateSozlesme(editingId.value, approved ? { notlar: form.notlar } : payload) : await createSozlesme(payload);
      const targetId = editingId.value ?? saved?.data?.id;
      if (targetId && form.imza_tipi === 'ISLAK' && islakImzaDosya.value) {
        islakImzaYukleniyor.value = true;
        try {
          form.islak_imza_url = (await uploadIslakImza(targetId, islakImzaDosya.value, 'SOZLESME_EK1')).data.object_key;
        } catch (e) {
          toast.error(e?.response?.data?.detail || 'Sözleşme kaydedildi fakat imzalı dosya yüklenemedi.');
          saving.value = false; closeForm();
          return;
        } finally { islakImzaDosya.value = null; islakImzaYukleniyor.value = false; }
      }
      toast.success(editingId.value ? 'Sözleşme güncellendi.' : 'Sözleşme oluşturuldu.');
      saving.value = false; closeForm();
      loadFaturalar();
    } catch (e) {
      toast.error(sunucuHatasi(e, 'Kaydedilemedi.', ['cihazlar', 'taksit_sayisi', 'oteleme_ay']));
    } finally { saving.value = false; }
  }

  async function downloadContract(kind) {
    if (!editingId.value) { toast.info('Belge oluşturmak için önce sözleşmeyi kaydedin.'); return; }
    try {
      const [{ data: check }, response] = await Promise.all([getContractDataCheck(editingId.value, kind), downloadGeneratedContract(editingId.value, kind, 'admin', 'pdf')]);
      dosyaIndir(response.data, `sozlesme-${editingId.value}-${kind.toLowerCase()}.pdf`);
      if (check.eksik_alanlar?.length) toast.warning(`Belge oluşturuldu. Elle tamamlanacak alanlar: ${check.eksik_alanlar.join(', ')}`);
      else toast.success('Belge indirildi.');
    } catch (e) { toast.error(e?.response?.data?.detail || 'Belge oluşturulamadı.'); }
  }

  /* ── Sözleşme metni ── */
  const matbuAdminSozlesme = ref(null);

  /* ── Talep kararı ── */
  const kararTarget = ref(null), kararSaving = ref(false);
  const kararForm = reactive({ onayla: true, red_nedeni: '', aciklama: '', ek_ay: 6, ek_gun: 15 });
  const kararSozlesme = reactive(emptySozlesme());
  const kararBasligi = computed(() => (kararForm.onayla
    ? ({ YENI: 'Talebi Onayla — Sözleşme Oluştur', UZATMA: 'Uzatma Talebini Onayla' }[kararTarget.value?.talep_tipi] ?? 'İptal Talebini Onayla')
    : 'Talebi Reddet'));
  function karar(t, onayla) {
    kararTarget.value = t;
    Object.assign(kararForm, { onayla, red_nedeni: t.red_nedeni || '', aciklama: t.aciklama || '', ek_ay: Number(t.ek_ay || 6), ek_gun: Number(t.ek_gun || 15) });
    if (onayla && t.talep_tipi === 'YENI') {
      Object.assign(kararSozlesme, emptySozlesme(), {
        tur: t.istenen_tur || 'STANDART', eczane: t.eczane, sozlesme_tipi_ay: 24, demo_gun: Number(t.istenen_demo_gun || 30), cihaz_baslangic_tarihi: '', cihaz_planlari: [],
      });
    }
  }
  function closeKarar() { if (!kararSaving.value) kararTarget.value = null; }
  async function saveKarar() {
    if (!kararTarget.value) return;
    const tip = kararTarget.value.talep_tipi, detail = { aciklama: kararForm.aciklama };
    if (kararForm.onayla && tip === 'YENI') {
      const f = kararSozlesme;
      if (missingDevicePlan(f)) { toast.error(missingDevicePlan(f)); return; }
      if (!f.baslangic_tarihi) { toast.error('Başlangıç tarihi girin.'); return; }
      Object.assign(detail, {
        ...contractDetails(f), imza_tipi: f.imza_tipi, istenen_tur: f.tur, istenen_tip_ay: Number(f.sozlesme_tipi_ay || 0), istenen_demo_gun: Number(f.demo_gun || 0),
        baslangic_tarihi: f.baslangic_tarihi, oteleme_ay: Number(f.oteleme_ay || 0), aylik_kullanim_bedeli: String(f.aylik_kullanim_bedeli || '0'),
        cihaz_durumu: f.cihaz_durumu, cihaz_kira_bedeli: String(f.cihaz_kira_bedeli || '0.00'), notlar: f.notlar || '', kdv_orani: Number(f.kdv_orani || 0),
        tevkifat_orani: f.tevkifat_orani || '', iptal_ceza_orani: String(f.iptal_ceza_orani || '0.00'), cihaz_planlari: contractPlans(f),
      });
    } else if (kararForm.onayla && tip === 'UZATMA') {
      detail.ek_ay = Number(kararForm.ek_ay || 0); detail.ek_gun = Number(kararForm.ek_gun || 0);
    }
    kararSaving.value = true;
    try {
      await kararVerTalep(kararTarget.value.id, kararForm.onayla, kararForm.red_nedeni, detail);
      toast.success(kararForm.onayla ? 'Talep onaylandı.' : 'Talep reddedildi.');
      kararSaving.value = false; kararTarget.value = null;
      window.dispatchEvent(new Event('eisa-nav-badges-refresh'));
      await Promise.all([loadTalepler(), loadSozlesmeler(), loadFaturalar()]);
    } catch (e) {
      toast.error(sunucuHatasi(e, 'İşlem başarısız.', ['cihazlar', 'oteleme_ay']));
    } finally { kararSaving.value = false; }
  }

  /* ── Manuel tahsilat ── */
  const odemeHedef = ref(null), odemeAciklama = ref(''), odemeSaving = ref(false);
  function openOdemeModal(f) { odemeHedef.value = f; odemeAciklama.value = `${f.donem} dönemi manuel tahsilat`; }
  function closeOdemeModal() { if (odemeSaving.value) return; odemeHedef.value = null; odemeAciklama.value = ''; }
  async function savePaid() {
    if (!odemeHedef.value) return;
    if (!odemeAciklama.value.trim()) { toast.error('Manuel ödeme için açıklama zorunludur.'); return; }
    odemeSaving.value = true;
    try {
      await odeFaturaAdmin(odemeHedef.value.id, 'MANUEL', odemeAciklama.value.trim());
      toast.success('Fatura ödendi olarak işaretlendi.');
      odemeSaving.value = false; closeOdemeModal();
      await Promise.all([loadFaturalar(), loadOdemeler()]);
    } catch (e) { toast.error(sunucuHatasi(e, 'İşaretlenemedi.', ['aciklama'])); } finally { odemeSaving.value = false; }
  }

  /* ── Fatura ayrıntısı, düzeltme ve manuel fatura ── */
  const faturaGoster = ref(null), faturaIslem = ref(null), manuelFatura = ref(null);
  const faturaSozlesmeleri = computed(() => sozlesmeler.value.filter((s) => s.tur === 'STANDART' && s.durum === 'AKTIF'));
  function faturaGuncellendi(data) { const i = faturalar.value.findIndex((r) => r.id === data.id); if (i !== -1) faturalar.value[i] = data; }
  function openManuelFatura(contractId = null, source = null) {
    if (!contractId && faturaFilters.eczane) {
      const m = faturaSozlesmeleri.value.filter((s) => String(s.eczane) === String(faturaFilters.eczane));
      if (m.length === 1) contractId = m[0].id;
    }
    manuelFatura.value = { contractId, source };
  }
  async function manuelFaturaSaved(invoice) {
    manuelFatura.value = null; tab.value = 'faturalar';
    if (faturaFilters.eczane && String(faturaFilters.eczane) !== String(invoice.eczane)) faturaFilters.eczane = invoice.eczane;
    if (invoice.vade_tarihi < faturaFilters.tarih_baslangic) faturaFilters.tarih_baslangic = invoice.vade_tarihi;
    if (faturaFilters.tarih_bitis && invoice.vade_tarihi > faturaFilters.tarih_bitis) faturaFilters.tarih_bitis = invoice.vade_tarihi;
    toast.success(`#${invoice.id} numaralı manuel fatura oluşturuldu.`);
    await loadFaturalar();
  }
  async function faturaIslemSaved(data, replace) {
    faturaIslem.value = null;
    if (faturaGoster.value?.id === data.id) faturaGoster.value = data;
    toast.success(data.silinme_tarihi ? 'Fatura silindi.' : 'Fatura işlemi kaydedildi.');
    if (replace) openManuelFatura(data.sozlesme, data);
    await Promise.all([loadFaturalar(), loadOdemeler()]);
  }

  /* ── Uzatma ── */
  const uzatHedef = ref(null), uzatSaving = ref(false), uzatForm = reactive({ ek_ay: 6, ek_gun: 15, neden: '' });
  const uzatDemo = computed(() => uzatHedef.value?.tur === 'DEMO');
  function openUzat(s) { uzatHedef.value = s; Object.assign(uzatForm, { ek_ay: 6, ek_gun: 15, neden: '' }); }
  async function saveUzat() {
    uzatSaving.value = true;
    try {
      await uzatSozlesme(uzatHedef.value.id, uzatDemo.value ? { ek_gun: Number(uzatForm.ek_gun), neden: uzatForm.neden } : { ek_ay: Number(uzatForm.ek_ay), neden: uzatForm.neden });
      toast.success('Sözleşme uzatıldı.');
      uzatHedef.value = null;
      await loadSozlesmeler();
    } catch (e) { toast.error(e?.response?.data?.detail || 'Uzatılamadı.'); } finally { uzatSaving.value = false; }
  }

  /* ── İptal ── */
  const iptalHedef = ref(null), iptalSaving = ref(false), iptalNeden = ref('');
  function openIptal(s) { iptalHedef.value = s; iptalNeden.value = ''; }
  function closeIptal() { if (!iptalSaving.value) { iptalHedef.value = null; iptalNeden.value = ''; } }

  /* ── Geçmiş ── */
  const gecmisHedef = ref(null), gecmisLoading = ref(false), gecmisUzatmalar = ref([]), gecmisSozlesmeler = ref([]);
  async function openGecmis(s) {
    gecmisHedef.value = s; gecmisLoading.value = true; gecmisUzatmalar.value = []; gecmisSozlesmeler.value = [];
    try {
      const { data } = await getSozlesmeGecmis(s.id);
      gecmisUzatmalar.value = data.uzatmalar ?? []; gecmisSozlesmeler.value = data.sozlesmeler ?? [];
    } catch (e) { toast.error(e?.response?.data?.detail || 'Geçmiş yüklenemedi.'); } finally { gecmisLoading.value = false; }
  }
  async function saveIptal() {
    if (!iptalHedef.value) return;
    iptalSaving.value = true;
    try {
      await iptalSozlesme(iptalHedef.value.id, { neden: iptalNeden.value.trim() || 'İptal edildi' });
      toast.success('Sözleşme iptal edildi.');
      const hedefId = iptalHedef.value.id;
      iptalSaving.value = false; closeIptal();
      await loadSozlesmeler();
      if (gecmisHedef.value?.id === hedefId) await openGecmis(sozlesmeler.value.find((x) => x.id === hedefId) || { id: hedefId });
    } catch (e) { toast.error(e?.response?.data?.detail || 'Sözleşme iptal edilemedi.'); } finally { iptalSaving.value = false; }
  }

  return {
    tab, switchTab, odenmeyenleriAc, stats, odemeOzeti, eczaneler, yukleniyor, sozlesmeler, silinenSozlesmeler, gorunenSozlesmeler, bosMetni,
    faturalar, talepler, odemeler, silinenleriGoster, showIptal, arsivIslemi, faturaFilters, odemeFilters, loadSozlesmeler, loadFaturalar, loadOdemeler,
    faturaTemizle, odemeTemizle, exportOdemeler, fiyatOpen, loadAktifFiyat, billingRunning, runFaturalandir, updates, updating, applyLatest, changeArchive,
    onay, onayYanit, formOpen, editingId, saving, form, eczaneSecenekleri, imzaSecenekleri, islakImzaDosya, islakImzaYukleniyor, createLoading, openCreate,
    openEdit, closeForm, saveSozlesme, downloadContract, teslimHedefi, matbuAdminSozlesme, kararTarget, kararForm, kararSozlesme, kararBasligi, kararSaving,
    karar, closeKarar, saveKarar, odemeHedef, odemeAciklama, odemeSaving, openOdemeModal, closeOdemeModal, savePaid, faturaGoster, faturaIslem, manuelFatura,
    faturaSozlesmeleri, faturaGuncellendi, openManuelFatura, manuelFaturaSaved, faturaIslemSaved, uzatHedef, uzatForm, uzatDemo, uzatSaving, openUzat, saveUzat,
    iptalHedef, iptalNeden, iptalSaving, openIptal, closeIptal, saveIptal, gecmisHedef, gecmisLoading, gecmisUzatmalar, gecmisSozlesmeler, openGecmis,
  };
}
