<script setup>
/**
 * Kiosk Sesleri — eczacı kendi seslerini yükler ve ne zaman çalacağını seçer.
 * Sesler eczanenin tüm kiosklarında çalar; kiosklar değişikliği senkronlamada alır.
 */
import { computed, onMounted, ref } from 'vue';
import { toast } from 'vue-sonner';
import EisaDeleteConfirm from '../../components/shared/EisaDeleteConfirm.vue';
import SesFormu from '../../components/shared/SesFormu.vue';
import SesKarti from '../../components/shared/SesKarti.vue';
import { sesDinle, sesGuncelle, sesleriGetir, sesSil, sesYukle } from '../../services/eczaneSesleri';

const sesler = ref([]);
const enFazla = ref(5);
const gecerlilik = ref(30);
const kapali = ref(false);
const kapatmaNedeni = ref('');
const yukleniyor = ref(true);
const hata = ref(false);

const doluMu = computed(() => sesler.value.length >= enFazla.value);

async function yukle() {
  hata.value = false;
  try {
    const data = await sesleriGetir();
    sesler.value = data.sesler;
    enFazla.value = data.en_fazla;
    gecerlilik.value = data.gecerlilik_dakika;
    kapali.value = data.kapali;
    kapatmaNedeni.value = data.kapatma_nedeni;
  } catch {
    hata.value = true;
  } finally {
    yukleniyor.value = false;
  }
}

// null = kapalı, { ses: null } = yeni ses
const form = ref(null);

async function kaydet(alanlar) {
  const { ses } = form.value;
  if (ses) await sesGuncelle(ses.id, alanlar);
  else await sesYukle(alanlar);
  toast.success('Ses kaydedildi. Kiosklarınıza kısa süre içinde ulaşır.');
  await yukle();
}

async function aktifDegistir(ses) {
  try {
    Object.assign(ses, await sesGuncelle(ses.id, { aktif: !ses.aktif }));
    toast.success(ses.aktif ? 'Ses yeniden çalacak.' : 'Ses duraklatıldı.');
  } catch { /* hata mesajını istek katmanı gösterir */ }
}

const silinecek = ref(null);
const siliniyor = ref(false);

async function sil() {
  siliniyor.value = true;
  try {
    await sesSil(silinecek.value.id);
    silinecek.value = null;
    toast.success('Ses silindi.');
    await yukle();
  } catch { /* hata mesajını istek katmanı gösterir */ } finally {
    siliniyor.value = false;
  }
}

onMounted(yukle);
</script>

<template>
  <div class="eisa-page pharm-page">
    <div class="eisa-page-header">
      <div>
        <p class="eisa-eyebrow">ECZACI / KIOSK SESLERİ</p>
        <h1 class="eisa-page-title">Kiosk Sesleri</h1>
        <p class="eisa-page-subtitle">Kendi seslerinizi yükleyin, kiosklarınızda hangi saatlerde kaç kez çalacağını seçin.</p>
      </div>
      <div class="eisa-header-actions">
        <span v-if="!yukleniyor && !hata" class="eisa-record-count">{{ sesler.length }} / {{ enFazla }} ses</span>
        <button class="eisa-btn eisa-btn-cta" :disabled="yukleniyor || hata || kapali || doluMu" @click="form = { ses: null }">
          <i class="fa-solid fa-plus"></i> Ses Ekle
        </button>
      </div>
    </div>

    <p v-if="kapali" class="eisa-error-banner" role="status">
      Kiosk sesleriniz yönetici tarafından kapatıldı; sesleriniz şu an çalmıyor. Gerekçe: {{ kapatmaNedeni }}
    </p>
    <p v-else class="ses-bilgi">
      <i class="fa-solid fa-circle-info"></i>
      Zamanı gelen ses, kiosk boştaysa hemen çalar. Kiosk kullanılıyorsa ilk boş kaldığı anda çalar;
      {{ gecerlilik }} dakika içinde boş kalmazsa o çalma atlanır.
      <template v-if="doluMu"> Yeni ses eklemek için önce birini silin.</template>
    </p>

    <div v-if="yukleniyor" class="ses-durum"><i class="fa-solid fa-circle-notch fa-spin"></i></div>
    <div v-else-if="hata" class="eisa-panel ses-durum">
      <p>Sesler yüklenemedi.</p>
      <button class="eisa-btn eisa-btn-ghost" @click="yukle">Tekrar Dene</button>
    </div>
    <div v-else-if="!sesler.length" class="eisa-panel ses-durum">
      <i class="fa-solid fa-volume-high"></i>
      <p>Henüz ses eklemediniz.</p>
    </div>

    <ul v-else class="ses-liste">
      <SesKarti v-for="ses in sesler" :key="ses.id" :ses="ses" :dinle="sesDinle">
        <button v-if="!ses.engellendi" class="eisa-btn eisa-btn-ghost" @click="aktifDegistir(ses)">
          <i class="fa-solid" :class="ses.aktif ? 'fa-pause' : 'fa-rotate-left'"></i>
          {{ ses.aktif ? 'Duraklat' : 'Devam Ettir' }}
        </button>
        <button class="eisa-icon-btn ses-sag" title="Düzenle" aria-label="Düzenle" @click="form = { ses }"><i class="fa-solid fa-pen"></i></button>
        <button class="eisa-icon-btn danger" title="Sil" aria-label="Sil" @click="silinecek = ses"><i class="fa-solid fa-trash"></i></button>
      </SesKarti>
    </ul>

    <SesFormu v-if="form" :ses="form.ses" :baslik="form.ses ? 'Sesi Düzenle' : 'Ses Ekle'" :kaydet="kaydet" @kapat="form = null" />

    <EisaDeleteConfirm
      :open="!!silinecek" title="Sesi Sil" :loading="siliniyor"
      :message="`“${silinecek?.ad ?? ''}” silinecek ve kiosklarınızda artık çalmayacak. Bu işlem geri alınamaz.`"
      @confirm="sil" @cancel="silinecek = null"
    />
  </div>
</template>

<style scoped>
.ses-bilgi { margin: 0 0 1.25rem; color: var(--text-secondary); font-size: .86rem; line-height: 1.6; }
.ses-bilgi i { margin-right: .35rem; color: var(--eisa-info); }
.ses-durum { display: flex; flex-direction: column; align-items: center; gap: .75rem; padding: 3.5rem 1rem; color: var(--text-secondary); }
.ses-durum > i { font-size: 1.5rem; color: var(--text-muted); }
.ses-durum p { margin: 0; }
.ses-liste { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 340px), 1fr)); gap: 1rem; margin: 0; padding: 0; list-style: none; }
.ses-sag { margin-left: auto; }
</style>
