<script setup>
/** Ses kütüphanesindeki dosyanın dinleme oynatıcısı. Kaynak değişince baştan ve kendiliğinden çalar; oynatma hatasını kodu ile bildirir. */
defineProps({ kaynak: { type: String, required: true }, ad: { type: String, default: '' } });
const emit = defineEmits(['hata']);
const hataVar = (e) => emit('hata', e.target.error?.code ?? 0);
</script>

<template>
  <figure class="kiosk-ses-calar">
    <figcaption>{{ ad }}</figcaption>
    <audio :key="kaynak" :src="kaynak" :aria-label="ad ? `${ad} önizlemesi` : 'Ses önizlemesi'" controls autoplay @error="hataVar"></audio>
  </figure>
</template>

<style scoped>
.kiosk-ses-calar { display: grid; gap: var(--b2); padding: var(--b3); border-radius: var(--kose-m); background: var(--renk-dolgu); }
figcaption { font-weight: 620; overflow-wrap: anywhere; }
audio { width: 100%; }
</style>
