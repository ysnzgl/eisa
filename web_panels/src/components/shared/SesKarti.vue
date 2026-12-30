<script setup>
/**
 * SesKarti — tek kiosk sesinin özeti ve oynatıcısı (eczacı ve yönetici ortak).
 * Ekrana özel düğmeler varsayılan slota yazılır.
 *
 * Props: ses, dinle(id) → Promise<blob URL>
 */
import { onBeforeUnmount, ref } from 'vue';
import { aralikOzeti, gunOzeti, modAdi } from '../../lib/sesPlani';

const props = defineProps({
  ses: { type: Object, required: true },
  dinle: { type: Function, required: true },
});

const url = ref('');
const yukleniyor = ref(false);

function kapat() {
  if (url.value) URL.revokeObjectURL(url.value);
  url.value = '';
}

async function ac() {
  if (url.value) { kapat(); return; }
  yukleniyor.value = true;
  try {
    url.value = await props.dinle(props.ses.id);
  } catch { /* hata mesajını istek katmanı gösterir */ } finally {
    yukleniyor.value = false;
  }
}

onBeforeUnmount(kapat);
</script>

<template>
  <li class="eisa-panel ses-kart" :class="{ pasif: !ses.aktif || ses.engellendi }">
    <div class="ses-ust">
      <div class="ses-ad">
        <strong>{{ ses.ad }}</strong>
        <small>{{ ses.original_name }}</small>
      </div>
      <span v-if="ses.engellendi" class="eisa-pill eisa-pill-danger">Engellendi</span>
      <span v-else class="eisa-pill" :class="ses.aktif ? 'eisa-pill-success' : 'eisa-pill-muted'">{{ ses.aktif ? 'Aktif' : 'Duraklatıldı' }}</span>
    </div>
    <p v-if="ses.engellendi" class="ses-engel"><strong>Gerekçe:</strong> {{ ses.engel_nedeni }}</p>
    <div class="ses-plan">
      <p>{{ modAdi(ses.mod) }}<template v-if="ses.mod !== 'DONGU'"> · {{ gunOzeti(ses.gunler) }}</template></p>
      <template v-if="ses.mod !== 'DONGU'">
        <p v-for="aralik in ses.araliklar" :key="aralik.baslangic" class="ses-aralik">{{ aralikOzeti(aralik) }}</p>
      </template>
      <p v-if="ses.yonetici_ekledi">Yönetici ekledi</p>
    </div>
    <audio v-if="url" :src="url" controls autoplay class="ses-oynatici"></audio>
    <div class="ses-islemler">
      <button class="eisa-btn eisa-btn-ghost" :disabled="yukleniyor" @click="ac">
        <i class="fa-solid" :class="url ? 'fa-stop' : 'fa-play'"></i> {{ url ? 'Kapat' : 'Dinle' }}
      </button>
      <slot></slot>
    </div>
  </li>
</template>

<style scoped>
.ses-kart { display: flex; flex-direction: column; gap: .7rem; padding: 1.1rem 1.25rem; }
.ses-kart.pasif .ses-ad, .ses-kart.pasif .ses-plan { opacity: .55; }
.ses-ust { display: flex; align-items: flex-start; justify-content: space-between; gap: .75rem; }
.ses-ad { min-width: 0; }
.ses-ad strong, .ses-ad small { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ses-ad small { margin-top: .15rem; color: var(--text-secondary); font-size: .76rem; }
.ses-engel { margin: 0; padding: .55rem .7rem; border-radius: 8px; background: #FEF2F2; color: #991B1B; font-size: .82rem; overflow-wrap: anywhere; }
.ses-plan p { margin: 0; font-size: .85rem; line-height: 1.65; color: var(--text-secondary); }
.ses-plan .ses-aralik { color: var(--text-primary); font-variant-numeric: tabular-nums; }
.ses-oynatici { width: 100%; height: 38px; }
.ses-islemler { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; margin-top: auto; padding-top: .3rem; }
</style>
