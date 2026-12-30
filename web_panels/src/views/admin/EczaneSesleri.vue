<script setup>
/**
 * Eczane Sesleri — yönetici, eczanelerin kiosk seslerini dinler, engeller, siler;
 * eczane adına ses ekler veya bir eczanenin ses özelliğini tümden kapatır.
 */
import { computed, onMounted, ref, watch } from 'vue';
import { toast } from 'vue-sonner';
import EczanePicker from '../../components/shared/EczanePicker.vue';
import EisaDeleteConfirm from '../../components/shared/EisaDeleteConfirm.vue';
import SesFormu from '../../components/shared/SesFormu.vue';
import SesKarti from '../../components/shared/SesKarti.vue';
import {
  yoneticiEczaneSesDurumu, yoneticiSesDinle, yoneticiSesEngel, yoneticiSesleriGetir, yoneticiSesSil, yoneticiSesYukle,
} from '../../services/eczaneSesleri';

const eczaneler = ref([]);
const enFazla = ref(5);
const eczaneId = ref(null);
const yukleniyor = ref(true);
const hata = ref(false);
let istekNo = 0;

async function yukle() {
  const no = ++istekNo;
  hata.value = false;
  try {
    const data = await yoneticiSesleriGetir(eczaneId.value);
    if (no !== istekNo) return;
    eczaneler.value = data.eczaneler;
    enFazla.value = data.en_fazla;
  } catch {
    if (no === istekNo) hata.value = true;
  } finally {
    if (no === istekNo) yukleniyor.value = false;
  }
}

watch(eczaneId, () => { yukleniyor.value = true; yukle(); });
onMounted(yukle);

const toplam = computed(() => eczaneler.value.reduce((sayi, eczane) => sayi + eczane.sesler.length, 0));

// ── Eczane adına yükleme ─────────────────────────────────────────────────────
const eklenecekEczane = ref(null);

async function sesEkle(alanlar) {
  await yoneticiSesYukle(eklenecekEczane.value.id, alanlar);
  toast.success('Ses eklendi. Kiosklara kısa süre içinde ulaşır.');
  await yukle();
}

// ── Engelleme / eczaneyi kapatma (gerekçeli) ─────────────────────────────────
const karar = ref(null);
const neden = ref('');
const nedenHatasi = ref('');
const isleniyor = ref(false);

function kararAc(yeni) {
  karar.value = yeni;
  neden.value = '';
  nedenHatasi.value = '';
}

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
  isleniyor.value = true;
  try {
    await islem();
    toast.success(sonuc);
    await yukle();
    return true;
  } catch {
    return false; // hata mesajını istek katmanı gösterir
  } finally {
    isleniyor.value = false;
  }
}

async function kararUygula() {
  const metin = neden.value.trim();
  if (!metin) { nedenHatasi.value = 'Gerekçe yazın.'; return; }
  if (await calistir(() => karar.value.uygula(metin), karar.value.sonuc)) karar.value = null;
}

const engeliKaldir = (ses) => calistir(() => yoneticiSesEngel(ses.id, false), 'Engel kaldırıldı.');
const eczaneyiAc = (eczane) => calistir(() => yoneticiEczaneSesDurumu(eczane.id, false), 'Eczanenin sesleri açıldı.');

// ── Silme ────────────────────────────────────────────────────────────────────
const silinecek = ref(null);

async function sil() {
  if (await calistir(() => yoneticiSesSil(silinecek.value.id), 'Ses silindi.')) silinecek.value = null;
}
</script>

<template>
  <div class="eisa-page">
    <div class="eisa-page-header">
      <div>
        <p class="eisa-eyebrow">ECZANE & KIOSK / ECZANE SESLERİ</p>
        <h1 class="eisa-page-title">Eczane Sesleri</h1>
        <p class="eisa-page-subtitle">Eczanelerin kiosklarında çalan kendi seslerini dinleyin ve yönetin.</p>
      </div>
      <div class="eisa-header-actions">
        <span v-if="!yukleniyor && !hata" class="eisa-record-count">{{ eczaneler.length }} eczane · {{ toplam }} ses</span>
      </div>
    </div>

    <div class="ses-filtre">
      <EczanePicker v-model="eczaneId" placeholder="Eczane seçin…" />
      <small class="eisa-form-note">Sesi olmayan bir eczaneye ses eklemek için eczaneyi buradan seçin.</small>
    </div>

    <div v-if="yukleniyor" class="ses-durum"><i class="fa-solid fa-circle-notch fa-spin"></i></div>
    <div v-else-if="hata" class="eisa-panel ses-durum">
      <p>Sesler yüklenemedi.</p>
      <button class="eisa-btn eisa-btn-ghost" @click="yukle">Tekrar Dene</button>
    </div>
    <div v-else-if="!eczaneler.length" class="eisa-panel ses-durum">
      <i class="fa-solid fa-volume-high"></i>
      <p>Henüz hiçbir eczane ses eklemedi.</p>
    </div>

    <section v-for="eczane in yukleniyor || hata ? [] : eczaneler" :key="eczane.id" class="ses-eczane">
      <header>
        <div>
          <h2>{{ eczane.ad }}</h2>
          <small>{{ eczane.il_adi }} / {{ eczane.ilce_adi }} · {{ eczane.sesler.length }} / {{ enFazla }} ses</small>
        </div>
        <div class="ses-eczane-islem">
          <button class="eisa-btn eisa-btn-ghost" :disabled="eczane.kapali || eczane.sesler.length >= enFazla" @click="eklenecekEczane = eczane">
            <i class="fa-solid fa-plus"></i> Ses Ekle
          </button>
          <button v-if="eczane.kapali" class="eisa-btn eisa-btn-ghost" :disabled="isleniyor" @click="eczaneyiAc(eczane)">Sesleri Aç</button>
          <button v-else class="eisa-btn eisa-btn-ghost" @click="eczaneyiKapat(eczane)">Sesleri Kapat</button>
        </div>
      </header>
      <p v-if="eczane.kapali" class="eisa-error-banner">Bu eczanenin sesleri kapalı. Gerekçe: {{ eczane.kapatma_nedeni }}</p>
      <ul v-if="eczane.sesler.length" class="ses-liste">
        <SesKarti v-for="ses in eczane.sesler" :key="ses.id" :ses="ses" :dinle="yoneticiSesDinle">
          <button v-if="ses.engellendi" class="eisa-btn eisa-btn-ghost" :disabled="isleniyor" @click="engeliKaldir(ses)">Engeli Kaldır</button>
          <button v-else class="eisa-btn eisa-btn-ghost" @click="engelle(ses)"><i class="fa-solid fa-ban"></i> Engelle</button>
          <button class="eisa-icon-btn danger ses-sag" title="Sil" aria-label="Sil" @click="silinecek = ses"><i class="fa-solid fa-trash"></i></button>
        </SesKarti>
      </ul>
      <p v-else class="ses-bos">Bu eczanenin sesi yok.</p>
    </section>

    <SesFormu
      v-if="eklenecekEczane" :baslik="`Ses Ekle — ${eklenecekEczane.ad}`" :kaydet="sesEkle"
      @kapat="eklenecekEczane = null"
    />

    <Teleport to="body">
      <div v-if="karar" class="eisa-modal-backdrop">
        <form class="eisa-modal" role="dialog" aria-modal="true" aria-labelledby="karar-baslik" @submit.prevent="kararUygula">
          <div class="eisa-modal-header">
            <h3 id="karar-baslik" class="eisa-modal-title">{{ karar.baslik }}</h3>
            <button type="button" class="eisa-modal-close" aria-label="Kapat" :disabled="isleniyor" @click="karar = null"><i class="fa-solid fa-xmark"></i></button>
          </div>
          <div class="eisa-modal-body">
            <p class="ses-karar">{{ karar.mesaj }}</p>
            <label class="eisa-field-label" for="karar-neden">Gerekçe</label>
            <textarea id="karar-neden" v-model="neden" class="eisa-field" rows="3" maxlength="250"></textarea>
            <small class="eisa-form-note">Eczacı bu metni kendi ekranında görür.</small>
            <p v-if="nedenHatasi" class="ses-hata" role="alert">{{ nedenHatasi }}</p>
          </div>
          <div class="eisa-modal-footer">
            <button type="button" class="eisa-btn eisa-btn-ghost" :disabled="isleniyor" @click="karar = null">Vazgeç</button>
            <button type="submit" class="eisa-btn eisa-btn-danger" :disabled="isleniyor">{{ karar.dugme }}</button>
          </div>
        </form>
      </div>
    </Teleport>

    <EisaDeleteConfirm
      :open="!!silinecek" title="Sesi Sil" :loading="isleniyor"
      :message="`“${silinecek?.ad ?? ''}” kalıcı olarak silinecek ve kiosklarda artık çalmayacak. Bu işlem geri alınamaz.`"
      @confirm="sil" @cancel="silinecek = null"
    />
  </div>
</template>

<style scoped>
.ses-filtre { max-width: 460px; margin-bottom: 1.5rem; }
.ses-durum { display: flex; flex-direction: column; align-items: center; gap: .75rem; padding: 3.5rem 1rem; color: var(--text-secondary); }
.ses-durum > i { font-size: 1.5rem; color: var(--text-muted); }
.ses-durum p { margin: 0; }
.ses-eczane + .ses-eczane { margin-top: 2rem; padding-top: 1.75rem; border-top: 1px solid var(--border); }
.ses-eczane header { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .75rem; margin-bottom: .9rem; }
.ses-eczane h2 { margin: 0; font-size: 1.05rem; font-weight: 700; }
.ses-eczane header small { color: var(--text-secondary); font-size: .8rem; }
.ses-eczane-islem { display: flex; flex-wrap: wrap; gap: .5rem; }
.ses-liste { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 340px), 1fr)); gap: 1rem; margin: 0; padding: 0; list-style: none; }
.ses-eczane .eisa-error-banner { margin: 0 0 .9rem; }
.ses-sag { margin-left: auto; }
.ses-bos { margin: 0; color: var(--text-secondary); font-size: .86rem; }
.ses-karar { margin: 0 0 1rem; font-size: .9rem; line-height: 1.6; }
.ses-hata { margin: .5rem 0 0; color: #B91C1C; font-size: .85rem; }
</style>
