<script setup>
/** Görsel, video veya ses önizlemesi. tur verilmezse adresin uzantısından anlaşılır. oran: '16/9', '3/4' gibi. */
import { computed } from 'vue';

const props = defineProps({ kaynak: { type: String, default: '' }, tur: { type: String, default: '' }, ad: { type: String, required: true }, oran: { type: String, default: '16/9' }, kucuk: Boolean, oynat: Boolean });
const cesit = computed(() => props.tur || (/\.(mp4|webm|mov)(\?|$)/i.test(props.kaynak) ? 'video' : /\.(mp3|wav|ogg|m4a)(\?|$)/i.test(props.kaynak) ? 'ses' : 'gorsel'));
</script>

<template>
  <audio v-if="kaynak && cesit === 'ses'" class="ses" :src="kaynak" controls preload="none" :aria-label="ad"></audio>
  <figure v-else class="medya" :class="{ kucuk }" :style="{ aspectRatio: oran }">
    <video v-if="kaynak && cesit === 'video'" :src="kaynak" :aria-label="ad" muted playsinline :controls="!kucuk" :autoplay="oynat" :loop="oynat" preload="metadata"></video>
    <img v-else-if="kaynak" :src="kaynak" :alt="ad" loading="lazy" />
    <figcaption v-else>Önizleme yok</figcaption>
  </figure>
</template>

<style scoped>
.medya { display: grid; place-items: center; width: 100%; overflow: hidden; border-radius: var(--kose-m); background: var(--renk-dolgu); }
.kucuk { width: 96px; border-radius: var(--kose-s); }
img, video { width: 100%; height: 100%; object-fit: contain; }
figcaption { color: var(--renk-yazi-2); font-size: var(--yazi-s); }
.ses { width: 100%; max-width: 420px; }
</style>
