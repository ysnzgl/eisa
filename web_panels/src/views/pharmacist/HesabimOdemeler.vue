<script setup>
/**
 * Hesabım & Ödemeler (Eczacı) — sözleşme özeti, cari borç, fatura ödeme,
 * sözleşme talepleri (yeni/uzatma/iptal), ödeme ve sözleşme hareketleri.
 * Kısıtlı panelde (sözleşmesiz/ödeme gecikmiş) yalnız bu ekran erişilebilir.
 */
import { ref, reactive, computed, onMounted } from 'vue';
import { toast } from 'vue-sonner';
import {
  getHesabim, getFaturalarim,
  getOdemelerim, getHareketlerim, getTaleplerim, createTalep,
  onaylaSozlesme, getIslakImzaUrl,
} from '../../services/abonelik';
import { getOdemeBilgileri } from '../../services/sirket';
import { listMySponsorContributions } from '../../services/dooh';
import SozlesmeMatbu from '../../components/shared/SozlesmeMatbu.vue';
import FaturaPdfIndir from '../../components/shared/FaturaPdfIndir.vue';

const loading = ref(false);
const hesap = ref(null);
const faturalar = ref([]);
const odemeler = ref([]);
const hareketler = ref([]);
const talepler = ref([]);
const katkilar = ref([]);
const bankaHesabi = ref(null);

const aktifSozlesme = computed(() => hesap.value?.sozlesme || null);
const sozlesmeIptal = computed(() => aktifSozlesme.value?.etkin_durum === 'IPTAL' || aktifSozlesme.value?.durum === 'IPTAL');
const onayGerekli = computed(() => hesap.value?.onay_gerekli === true);
const panelOnaysiz = computed(() => hesap.value?.kisit_nedeni === 'SOZLESME_ONAYSIZ');
const cezaTutari = computed(() => hesap.value?.ceza_tutari || '0.00');
// İptal edilmiş sözleşme uzatılamaz/iptal edilemez — yalnızca aktif sözleşme işlem alır.
const islemYapilabilirSozlesme = computed(() => {
  const s = aktifSozlesme.value;
  return s && s.etkin_durum !== 'IPTAL' && s.durum !== 'IPTAL' ? s : null;
});
const bekleyenTalep = computed(() => talepler.value.some((t) => t.durum === 'BEKLIYOR'));

// ── Matbu sözleşme + onay ─────────────────────────────────────
const matbuOpen = ref(false);
const matbuOnaylaniyor = ref(false);

function openMatbu() { matbuOpen.value = true; }

async function handleOnay(payload = {}) {
  if (!aktifSozlesme.value) return;
  matbuOnaylaniyor.value = true;
  try {
    await onaylaSozlesme(aktifSozlesme.value.id, payload);
    toast.success('Sözleşme onaylandı. Teşekkürler.');
    matbuOpen.value = false;
    await load();
  } catch (e) {
    toast.error(e?.response?.data?.detail || 'Onay başarısız.');
  } finally { matbuOnaylaniyor.value = false; }
}

function daysUntil(dateStr) {
  if (!dateStr) return Infinity;
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' });
  return (Date.parse(dateStr) - Date.parse(today)) / 86400000;
}
const bitisYakin = computed(() => {
  const s = aktifSozlesme.value;
  if (!s || s.kalan_gun == null) return false;
  return s.kalan_gun >= 0 && s.kalan_gun <= 7;
});
const suresiDoldu = computed(() => aktifSozlesme.value?.suresi_doldu === true);
const odemeYakin = computed(() =>
  faturalar.value.some((f) =>
    (f.durum === 'BEKLIYOR' || f.durum === 'GECIKTI') && daysUntil(f.vade_tarihi) <= 10));
const gecikmisBorc = computed(() => faturalar.value.some(f =>
  ['BEKLIYOR', 'GECIKTI'].includes(f.durum) && daysUntil(f.vade_tarihi) < 0));
const odemeKritik = computed(() =>
  faturalar.value.some((f) =>
    (f.durum === 'BEKLIYOR' || f.durum === 'GECIKTI') && daysUntil(f.vade_tarihi) <= 3));

async function loadBankaBilgisi() {
  try {
    const data = await getOdemeBilgileri();
    bankaHesabi.value = data?.banka_hesabi || null;
  } catch {
    bankaHesabi.value = null;
  }
}

async function load() {
  loading.value = true;
  try {
    const [h, f, o, hr, t, k] = await Promise.all([
      getHesabim(), getFaturalarim(), getOdemelerim(), getHareketlerim(), getTaleplerim(),
      listMySponsorContributions(),
    ]);
    hesap.value = h.data;
    faturalar.value = (Array.isArray(f.data) ? f.data : (f.data?.results ?? []))
      .filter(invoice => invoice.durum !== 'IPTAL' && !invoice.silinme_tarihi);
    odemeler.value = o.data ?? [];
    hareketler.value = hr.data ?? [];
    talepler.value = t.data ?? [];
    katkilar.value = Array.isArray(k.data) ? k.data : (k.data?.results ?? []);
    await loadBankaBilgisi();
  } catch (e) {
    toast.error(e?.response?.data?.detail || 'Hesap bilgileri yüklenemedi.');
  } finally { loading.value = false; }
}

onMounted(load);

// Ödeme bilgileri: tahsilat yalnız yönetici tarafından doğrulanınca işlenir.
const odemeOpen = ref(false);
const odemeHedef = ref(null);

function openOdeme(f) {
  odemeHedef.value = f;
  odemeOpen.value = true;
}

// ── Talep ────────────────────────────────────────────────────────────────────
const talepOpen = ref(false);
const talepSaving = ref(false);
const emptyTalep = () => ({
  talep_tipi: 'YENI',
  istenen_tur: 'STANDART',
  istenen_tip_ay: 24,
  istenen_demo_gun: 30,
  ek_ay: 6,
  ek_gun: 15,
  aciklama: '',
});
const talepForm = reactive(emptyTalep());
const talepDemoUzatma = computed(() => islemYapilabilirSozlesme.value?.tur === 'DEMO');
const TALEP_BASLIK = {
  YENI: 'Yeni Sözleşme Talebi',
  UZATMA: 'Sözleşme Uzatma Talebi',
  IPTAL: 'Sözleşme İptal Talebi',
};

function openTalep(tip) {
  if (bekleyenTalep.value) {
    toast.info('Bekleyen bir talebiniz var. Sonuçlanmadan yeni talep oluşturamazsınız.');
    return;
  }
  Object.assign(talepForm, emptyTalep());
  talepForm.talep_tipi = tip;
  talepOpen.value = true;
}

async function saveTalep() {
  const payload = { talep_tipi: talepForm.talep_tipi, aciklama: talepForm.aciklama };
  if (talepForm.talep_tipi === 'YENI') {
    payload.istenen_tur = 'STANDART';
    payload.istenen_tip_ay = Number(talepForm.istenen_tip_ay);
  } else {
    if (!islemYapilabilirSozlesme.value) { toast.error('Aktif sözleşme bulunamadı.'); return; }
    payload.hedef_sozlesme = islemYapilabilirSozlesme.value.id;
    if (talepForm.talep_tipi === 'UZATMA') {
      if (talepDemoUzatma.value) payload.ek_gun = Number(talepForm.ek_gun);
      else payload.ek_ay = Number(talepForm.ek_ay);
    }
  }
  talepSaving.value = true;
  try {
    await createTalep(payload);
    toast.success('Talebiniz alındı. Yönetici onayına gönderildi.');
    talepOpen.value = false;
    await load();
  } catch (e) {
    toast.error(e?.response?.data?.detail
      || Object.values(e?.response?.data || {})?.[0]?.[0]
      || 'Talep gönderilemedi.');
  } finally { talepSaving.value = false; }
}

// ── Biçim ────────────────────────────────────────────────────────────────────
function fmtTL(v) {
  return Number(v || 0).toLocaleString('tr-TR', { style: 'currency', currency: 'TRY' });
}
function fmtDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' });
}
const PILL = {
  ODENDI: 'eisa-pill-success', BEKLIYOR: 'eisa-pill-warning',
  GECIKTI: 'eisa-pill-danger', IPTAL: 'eisa-pill-muted',
  ONAYLANDI: 'eisa-pill-success', REDDEDILDI: 'eisa-pill-danger',
};
function faturaDurum(d) {
  return { ODENDI: 'Ödendi', BEKLIYOR: 'Bekliyor', GECIKTI: 'Gecikti', IPTAL: 'İptal' }[d] || d;
}
function tipLabel(t) {
  return {
    KULLANIM_BEDELI: 'Kullanım Bedeli',
    CIHAZ_TAKSIT: 'Cihaz Taksiti',
    CIHAZ_KIRA: 'Cihaz Kira Bedeli',
    BIRLESIK: 'Birleşik Fatura',
  }[t] || t;
}
const HAREKET_ICON = {
  SOZLESME: 'fa-file-contract', UZATMA: 'fa-calendar-plus',
  TALEP: 'fa-paper-plane', ODEME: 'fa-credit-card',
};
</script>

<template>
  <div class="eisa-page">
    <div class="eisa-page-header">
      <div>
        <p class="eisa-eyebrow">ECZACI / HESABIM</p>
        <h1 class="eisa-page-title">Hesabım ve Ödemeler</h1>
        <p class="eisa-page-subtitle">Sözleşme, ödeme ve talep yönetimi.</p>
      </div>
      <div class="eisa-header-actions">
        <button v-if="aktifSozlesme" class="eisa-btn eisa-btn-ghost" @click="openMatbu">
          <i class="fa-solid fa-file-contract"></i>
          {{ onayGerekli ? 'Sözleşmeyi Görüntle ve Onayla' : 'Sözleşmemi Görüntle' }}
          <span v-if="onayGerekli" class="nav-badge" style="position:static;margin-left:.35rem;">!</span>
        </button>
        <span v-if="bekleyenTalep" class="eisa-pill eisa-pill-warning">
          <i class="fa-solid fa-hourglass-half"></i> Bekleyen talebiniz inceleniyor
        </span>
        <template v-else-if="islemYapilabilirSozlesme">
          <button class="eisa-btn eisa-btn-ghost" @click="openTalep('UZATMA')">
            <i class="fa-solid fa-calendar-plus"></i> Uzatma Talebi
          </button>
          <button class="eisa-btn eisa-btn-ghost" @click="openTalep('IPTAL')">
            <i class="fa-solid fa-ban"></i> İptal Talebi
          </button>
        </template>
        <button v-else class="eisa-btn eisa-btn-ghost" @click="openTalep('YENI')">
          <i class="fa-solid fa-file-circle-plus"></i> Yeni Sözleşme Talebi
        </button>
      </div>
    </div>

    <!-- Kısıtlı panel uyarısı -->
    <div v-if="hesap?.panel_kisitli" class="eisa-error-banner">
      <i class="fa-solid fa-lock"></i>
      <span>
        <strong>Paneliniz kısıtlı.</strong>
        {{ hesap.kisit_nedeni === 'SOZLESME_YOK'
          ? 'Aktif bir sözleşmeniz bulunmuyor. Lütfen yeni sözleşme talebi oluşturun; onaylanınca tüm özellikler açılır.'
          : hesap.kisit_nedeni === 'SOZLESME_ONAYSIZ'
          ? 'Sözleşmeniz henüz dijital olarak onaylanmamış. Lütfen sözleşmeyi okuyup onaylayın.'
          : 'Gecikmiş ödemeniz nedeniyle yalnızca bu ekranı kullanabilirsiniz. Ödemenizi tamamlayın.' }}
      </span>
      <button v-if="panelOnaysiz && aktifSozlesme" class="eisa-btn eisa-btn-cta eisa-btn--sm" style="margin-left:auto;" @click="openMatbu">
        <i class="fa-solid fa-signature"></i> Sözleşmeyi Onayla
      </button>
    </div>

    <!-- İptal olmuş sözleşme banner -->
    <div v-if="sozlesmeIptal" class="eisa-error-banner">
      <i class="fa-solid fa-ban"></i>
      <span><strong>Sözleşmeniz iptal edilmiştir.</strong> Hizmet erişiminiz kapanmıştır. Yeni sözleşme talebi oluşturabilirsiniz.</span>
    </div>

    <!-- Onay bekliyor banner -->
    <div v-if="onayGerekli && !sozlesmeIptal" class="eisa-error-banner" style="background:#FFFBEB;border-color:#FDE68A;color:#92400E;">
      <i class="fa-solid fa-signature"></i>
      <span><strong>Sözleşmeniz onay bekliyor.</strong> Lütfen sözleşmeyi okuyup dijital olarak onaylayınız.</span>
      <button class="eisa-btn eisa-btn-cta eisa-btn--sm" style="margin-left:auto;" @click="openMatbu">
        <i class="fa-solid fa-signature"></i> Onayla
      </button>
    </div>

    <!-- Demo -->
    <section v-if="hesap?.demo" class="eisa-panel">
      <div class="eisa-panel-body">
        <span class="eisa-pill eisa-pill-warning"><i class="fa-solid fa-flask"></i> DEMO AŞAMASI</span>
        <p class="eisa-reset-info">
          Demo sözleşmeniz aktif. Demo süresince kullanım bedeli faturalanmaz. Kalıcı kullanım için
          yeni sözleşme talebi oluşturabilirsiniz.
        </p>
      </div>
    </section>

    <!-- Yaklaşan bitiş / ödeme ısrarlı uyarıları -->
    <div v-if="suresiDoldu" class="eisa-error-banner">
      <i class="fa-solid fa-triangle-exclamation"></i>
      <span><strong>Sözleşmenizin süresi doldu.</strong> Hizmetin kesintisiz devamı için lütfen uzatma talebi oluşturun.</span>
    </div>
    <div v-else-if="bitisYakin" class="eisa-error-banner" style="background:#FFFBEB;border-color:#FDE68A;color:#B45309;">
      <i class="fa-solid fa-clock"></i>
      <span><strong>Sözleşmeniz {{ aktifSozlesme.kalan_gun }} gün içinde bitiyor.</strong> Uzatma talebi oluşturabilirsiniz.</span>
    </div>
    <div v-if="odemeYakin && !odemeKritik" class="eisa-error-banner" style="background:#FFFBEB;border-color:#FDE68A;color:#92400E;">
      <i class="fa-solid fa-clock"></i>
      <span><strong>Ödeme vadesi yaklaşıyor.</strong> 10 gün içinde vadesi dolan faturanız var. Hesabınızın kısıtlanmaması için ödemenizi tamamlayın.</span>
    </div>
    <div v-if="odemeKritik" class="eisa-error-banner">
      <i class="fa-solid fa-hand-holding-dollar"></i>
      <span v-if="gecikmisBorc"><strong>Son ödeme tarihi geçti.</strong> Ödenmemiş faturalarınızı aşağıda görebilirsiniz.</span>
      <span v-else><strong>Ödeme gününüz yaklaşıyor.</strong> Gecikmeden ödeme yaparak hesabınızın kısıtlanmasını önleyin.</span>
    </div>

    <!-- Özet -->
    <section v-if="aktifSozlesme" class="eisa-stats">
      <div class="eisa-stat-card"><span class="eisa-stat-label">Açık Fatura</span><span class="eisa-stat-value">{{ hesap?.acik_fatura_sayisi ?? 0 }}</span></div>
      <div class="eisa-stat-card"><span class="eisa-stat-label">Toplam Borç</span><span class="eisa-stat-value">{{ fmtTL(hesap?.toplam_borc) }}</span></div>
      <div class="eisa-stat-card"><span class="eisa-stat-label">Kalan Süre</span><span class="eisa-stat-value">{{ aktifSozlesme.kalan_gun }} gün</span></div>
      <div class="eisa-stat-card"><span class="eisa-stat-label">Bitiş</span><span class="eisa-stat-value">{{ aktifSozlesme.bitis_tarihi }}</span></div>
    </section>

    <!-- Sözleşme bilgileri -->
    <section v-if="aktifSozlesme" class="eisa-panel">
      <div class="eisa-panel-header"><h3 class="eisa-panel-title">Sözleşme Bilgileri</h3></div>
      <div class="eisa-panel-body">
        <div class="eisa-form-grid">
          <div class="eisa-form-row"><span class="eisa-field-label">Tür</span><strong>{{ aktifSozlesme.tur_display }}</strong></div>
          <div class="eisa-form-row">
            <span class="eisa-field-label">Süre + Öteleme Toplam</span>
            <strong>{{ aktifSozlesme.tur === 'DEMO'
              ? aktifSozlesme.toplam_gun + ' gün'
              : `${aktifSozlesme.tip_display}${aktifSozlesme.oteleme_ay ? ` + ${aktifSozlesme.oteleme_ay} ay öteleme (${aktifSozlesme.toplam_ay} ay toplam)` : ''}` }}</strong>
          </div>
          <div v-if="aktifSozlesme.tur !== 'DEMO'" class="eisa-form-row"><span class="eisa-field-label">Aylık Kullanım Bedeli</span><strong>{{ fmtTL(aktifSozlesme.aylik_kullanim_bedeli) }}</strong></div>
          <div v-if="aktifSozlesme.tur !== 'DEMO'" class="eisa-form-row"><span class="eisa-field-label">KDV Oranı</span><strong>%{{ aktifSozlesme.kdv_orani ?? 0 }}</strong></div>
          <div v-if="aktifSozlesme.tur !== 'DEMO' && Number(aktifSozlesme.kdv_orani) > 0" class="eisa-form-row"><span class="eisa-field-label">KDV Dahil Aylık</span><strong>{{ fmtTL(aktifSozlesme.kdv_dahil_aylik) }}</strong></div>
          <div v-for="p in (aktifSozlesme.cihaz_planlari || [])"
               :key="p.id"
               class="eisa-form-row">
            <span class="eisa-field-label">
              {{ p.tip === 'SATILIK' && p.taksit_sayisi === 1 ? 'Cihaz Peşin Bedeli' : 'Cihaz Taksiti' }} ({{ p.adet }}×)
            </span>
            <strong>
              {{ p.tip === 'SATILIK' && p.taksit_sayisi === 1 ? 'Peşin' : `${p.taksit_sayisi}×` }}
              {{ fmtTL(p.cihaz_kdv_orani > 0 ? (p.tip === 'SATILIK' && p.taksit_sayisi === 1 ? p.kdv_dahil_toplam : p.kdv_dahil_taksit) : (p.tip === 'SATILIK' && p.taksit_sayisi === 1 ? p.toplam_tutar : p.taksit_tutari)) }}
            </strong>
          </div>
        </div>
      </div>
    </section>

    <!-- Faturalar -->
    <section v-if="aktifSozlesme || faturalar.length" class="eisa-panel">
      <div class="eisa-panel-header"><h3 class="eisa-panel-title">Faturalarım</h3></div>
      <div v-if="hesap?.sonraki_fatura" class="eisa-panel-body">
        <strong>Sıradaki kullanım faturası · {{ fmtTL(hesap.sonraki_fatura.tutar) }}</strong>
        <p class="cell-muted">{{ hesap.sonraki_fatura.aciklama }}</p>
        <span>Planlanan kesim {{ hesap.sonraki_fatura.kesim_tarihi }} · Son ödeme {{ hesap.sonraki_fatura.vade_tarihi }}</span>
      </div>
      <div class="eisa-table-wrap">
        <table class="eisa-table invoice-list">
          <thead><tr><th>Tip</th><th>Dönem</th><th>Taksit</th><th>Tutar</th><th>Kesim</th><th>Son ödeme</th><th>Durum</th><th>Orijinal fatura</th><th>Ödeme</th></tr></thead>
          <tbody>
            <tr v-for="f in faturalar" :key="f.id" class="invoice-row">
              <td class="invoice-type">{{ tipLabel(f.tip) }}<div v-if="f.manuel && f.aciklama" class="cell-muted">{{ f.aciklama }}</div></td>
              <td data-label="Dönem">{{ f.donem }}</td>
              <td data-label="Taksit">{{ f.taksit_no ?? '—' }}</td>
              <td data-label="Tutar" class="invoice-amount">
                {{ fmtTL(f.tutar) }}
                <!-- Fatura kalem detayları -->
                <ul v-if="f.kalemler && f.kalemler.length" style="margin:.3rem 0 0;padding-left:1rem;font-size:.75rem;color:#6B7280;">
                  <li v-for="k in f.kalemler" :key="k.id">{{ k.tip === 'ABONELIK' && k.aciklama ? k.aciklama : k.tip_display }} · {{ fmtTL(k.tutar) }}</li>
                </ul>
              </td>
              <td class="cell-muted" data-label="Kesim">{{ f.kesim_tarihi || '—' }}</td>
              <td class="cell-muted" data-label="Son ödeme">{{ f.vade_tarihi }}</td>
              <td class="invoice-state"><span class="eisa-pill" :class="PILL[f.durum]">{{ faturaDurum(f.durum) }}</span></td>
              <td :data-label="f.orijinal_pdf ? null : 'Orijinal fatura'">
                <FaturaPdfIndir v-if="f.orijinal_pdf" :fatura-id="f.id" />
                <span v-else class="cell-muted">Yüklenmedi</span>
              </td>
              <td>
                <button v-if="f.durum === 'BEKLIYOR' || f.durum === 'GECIKTI'"
                        class="eisa-btn eisa-btn-success eisa-btn--sm" @click="openOdeme(f)">
                  <i class="fa-solid fa-credit-card"></i>
                  Ödeme Bilgileri
                </button>
              </td>
            </tr>
            <tr v-if="!faturalar.length && !loading"><td colspan="9" class="empty-row">Faturanız bulunmuyor.</td></tr>
          </tbody>
        </table>
      </div>
    </section>

    <section v-if="katkilar.length" class="eisa-panel">
      <div class="eisa-panel-header"><h3 class="eisa-panel-title">Sponsorluk Katkı Paylarım</h3></div>
      <div class="eisa-table-wrap">
        <table class="eisa-table">
          <thead><tr><th>Dönem</th><th>Uygun cihaz-gün</th><th>Brüt katkı</th><th>Ödeme vadesi</th><th>Durum</th></tr></thead>
          <tbody><tr v-for="row in katkilar" :key="row.id"><td>{{ row.donem_baslangic }} – {{ row.donem_bitis }}</td><td>{{ row.uygun_cihaz_gun }}</td><td>{{ fmtTL(row.brut_pay) }}</td><td>{{ row.odeme_son_tarihi || 'Fatura bekleniyor' }}</td><td><span class="eisa-pill eisa-pill-success">{{ row.durum }}</span></td></tr></tbody>
        </table>
      </div>
    </section>

    <!-- Taleplerim -->
    <section v-if="talepler.length" class="eisa-panel">
      <div class="eisa-panel-header"><h3 class="eisa-panel-title">Sözleşme Taleplerim</h3></div>
      <div class="eisa-table-wrap">
        <table class="eisa-table">
          <thead><tr><th>Tip</th><th>Açıklama</th><th>Durum</th><th>Tarih</th></tr></thead>
          <tbody>
            <tr v-for="t in talepler" :key="t.id">
              <td>{{ t.tip_display }}</td>
              <td class="cell-muted">{{ t.aciklama || t.red_nedeni || '—' }}</td>
              <td><span class="eisa-pill" :class="PILL[t.durum]">{{ t.durum_display }}</span></td>
              <td class="cell-muted">{{ fmtDate(t.olusturulma_tarihi) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <!-- Ödeme geçmişi -->
    <section v-if="odemeler.length" class="eisa-panel">
      <div class="eisa-panel-header"><h3 class="eisa-panel-title">Ödeme Geçmişi</h3></div>
      <div class="eisa-table-wrap">
        <table class="eisa-table">
          <thead><tr><th>Tarih</th><th>Kalem</th><th>Tutar</th><th>Yöntem</th></tr></thead>
          <tbody>
            <tr v-for="o in odemeler" :key="o.id">
              <td class="cell-muted">{{ fmtDate(o.odeme_tarihi) }}</td>
              <td>{{ o.fatura_tip }} · {{ o.fatura_donem }}</td>
              <td>{{ fmtTL(o.tutar) }}</td>
              <td>{{ o.yontem_display }}<span v-if="o.geri_alinma_tarihi" class="eisa-pill eisa-pill-muted">Geri alındı · {{ o.geri_alma_nedeni }}</span></td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <!-- Sözleşme hareketleri -->
    <section v-if="hareketler.length" class="eisa-panel">
      <div class="eisa-panel-header"><h3 class="eisa-panel-title">Sözleşme Hareketleri</h3></div>
      <div class="eisa-table-wrap">
        <table class="eisa-table">
          <thead><tr><th></th><th>Olay</th><th>Detay</th><th>Tarih</th></tr></thead>
          <tbody>
            <tr v-for="(h, i) in hareketler" :key="i">
              <td><i class="fa-solid" :class="HAREKET_ICON[h.tip] || 'fa-circle'"></i></td>
              <td>{{ h.baslik }}</td>
              <td class="cell-muted">{{ h.detay || '—' }}</td>
              <td class="cell-muted">{{ fmtDate(h.tarih) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <!-- Matbu sözleşme modal -->
    <Teleport to="body">
      <div v-if="matbuOpen" class="eisa-modal-backdrop">
        <div class="eisa-modal eisa-modal--medium" role="dialog" aria-modal="true">
          <div class="eisa-modal-header">
            <h3 class="eisa-modal-title">Sözleşmem</h3>
            <button class="eisa-modal-close" @click="matbuOpen = false"><i class="fa-solid fa-xmark"></i></button>
          </div>
          <div class="eisa-modal-body">
            <SozlesmeMatbu
              v-if="aktifSozlesme"
              :sozlesme="aktifSozlesme"
              role="eczaci"
              :show-approve-button="onayGerekli"
              :approving="matbuOnaylaniyor"
              @approve="handleOnay"
            />
          </div>
          <div class="eisa-modal-footer">
            <button class="eisa-btn eisa-btn-ghost" @click="matbuOpen = false">Kapat</button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- EFT / havale bilgileri -->
    <Teleport to="body">
      <div v-if="odemeOpen" class="eisa-modal-backdrop">
        <div class="eisa-modal" role="dialog" aria-modal="true">
          <div class="eisa-modal-header">
            <h3 class="eisa-modal-title">Ödeme Bilgileri</h3>
            <button class="eisa-modal-close" @click="odemeOpen = false"><i class="fa-solid fa-xmark"></i></button>
          </div>
          <div class="eisa-modal-body">
            <div class="eisa-form-grid">
              <div class="eisa-info-box eisa-form-row-full">
                <strong>{{ odemeHedef?.eczane_ad || 'Fatura' }}</strong> &mdash; {{ fmtTL(odemeHedef?.tutar) }}
                <div class="cell-muted" style="font-size:.8rem;">Vade: {{ odemeHedef?.vade_tarihi }}</div>
              </div>
              <!-- EFT bilgileri -->
              <div class="eisa-info-box eisa-form-row-full" style="background:#F0FDF4;border-color:#86EFAC;">
                <p style="font-weight:700;margin-bottom:.4rem;"><i class="fa-solid fa-building-columns"></i> EFT / Havale Bilgileri</p>
                <template v-if="bankaHesabi">
                  <p>Banka: <strong>{{ bankaHesabi.banka_adi }}</strong></p>
                  <p>Hesap Sahibi: <strong>{{ bankaHesabi.hesap_sahibi }}</strong></p>
                  <p>IBAN: <strong>{{ bankaHesabi.iban }}</strong></p>
                  <p v-if="bankaHesabi.sube_adi" style="font-size:.8rem;color:#374151;">Şube: {{ bankaHesabi.sube_adi }}</p>
                </template>
                <template v-else>
                  <p style="color:#6B7280;">Banka bilgileri yüklenemedi. Lütfen yöneticinize danışın.</p>
                </template>
                <p style="margin-top:.4rem;color:#166534;">Havale açıklamasına <strong>Fatura No: {{ odemeHedef?.id }}</strong> yazın.</p>
                <p>Ödemeniz doğrulandıktan sonra hesabınıza işlenir. Bu ekran üzerinden kredi kartıyla ödeme alınmamaktadır.</p>
              </div>
            </div>
          </div>
          <div class="eisa-modal-footer">
            <button class="eisa-btn eisa-btn-ghost" @click="odemeOpen = false">Kapat</button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- Talep modal -->
    <Teleport to="body">
      <div v-if="talepOpen" class="eisa-modal-backdrop">
        <div class="eisa-modal" role="dialog" aria-modal="true">
          <div class="eisa-modal-header">
            <h3 class="eisa-modal-title">{{ TALEP_BASLIK[talepForm.talep_tipi] || 'Sözleşme Talebi' }}</h3>
            <button class="eisa-modal-close" title="Kapat" @click="talepOpen = false"><i class="fa-solid fa-xmark"></i></button>
          </div>
          <div class="eisa-modal-body">
            <div class="eisa-form-grid">
              <template v-if="talepForm.talep_tipi === 'YENI'">
                <label class="eisa-form-row">
                  <span class="eisa-field-label">Süre</span>
                  <select v-model.number="talepForm.istenen_tip_ay" class="eisa-field">
                    <option :value="24">24 Ay</option>
                  </select>
                </label>
              </template>

              <template v-else-if="talepForm.talep_tipi === 'UZATMA'">
                <label v-if="talepDemoUzatma" class="eisa-form-row">
                  <span class="eisa-field-label">Ek Gün</span>
                  <input type="number" min="1" max="30" v-model.number="talepForm.ek_gun" class="eisa-field" />
                </label>
                <label v-else class="eisa-form-row">
                  <span class="eisa-field-label">Ek Ay</span>
                  <input type="number" min="1" max="60" v-model.number="talepForm.ek_ay" class="eisa-field" />
                </label>
              </template>

              <div v-else-if="talepForm.talep_tipi === 'IPTAL'" class="eisa-form-row-full">
                <div class="eisa-info-box">
                  <p><i class="fa-solid fa-circle-info"></i> Aktif sözleşmenizin iptalini talep ediyorsunuz. Onaylanırsa hizmet erişiminiz kapanır.</p>
                  <p v-if="Number(cezaTutari) > 0" style="margin-top:.5rem;color:#DC2626;">
                    <i class="fa-solid fa-triangle-exclamation"></i>
                    <strong> Erken İptal Cezası: {{ fmtTL(cezaTutari) }}</strong>
                    (kalan süre × katsayı × aylık bedel)
                  </p>
                </div>
              </div>

              <label class="eisa-form-row eisa-form-row-full">
                <span class="eisa-field-label">Açıklama / Neden</span>
                <textarea v-model="talepForm.aciklama" rows="2" class="eisa-field"></textarea>
              </label>
            </div>
          </div>
          <div class="eisa-modal-footer">
            <button class="eisa-btn eisa-btn-ghost" :disabled="talepSaving" @click="talepOpen = false">İptal</button>
            <button class="eisa-btn eisa-btn-cta" :disabled="talepSaving" @click="saveTalep">
              <i :class="talepSaving ? 'fa-solid fa-circle-notch fa-spin' : 'fa-solid fa-paper-plane'"></i>
              {{ talepSaving ? 'Gönderiliyor…' : 'Talep Gönder' }}
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
@media (max-width: 768px) {
  .invoice-list, .invoice-list tbody { display: block; }
  .invoice-list thead { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .invoice-row {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: .8rem;
    align-items: center;
    padding: 1rem;
    border-bottom: 1px solid var(--border);
  }
  .invoice-list .invoice-row td { padding: 0; border: 0; overflow-wrap: anywhere; }
  .invoice-row td[data-label]::before {
    content: attr(data-label);
    display: block;
    color: var(--muted);
    font-size: .75rem;
  }
  .invoice-type { font-weight: 700; }
  .invoice-state { grid-area: 1 / 2; justify-self: end; }
  .invoice-amount { grid-column: 1 / -1; }
  .invoice-row :deep(.eisa-btn) { width: 100%; padding-inline: .4rem; white-space: normal; }
}
</style>
