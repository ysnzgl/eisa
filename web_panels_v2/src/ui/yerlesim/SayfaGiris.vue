<script setup>
/** Giriş şablonu: solda nokta alanı, sağda form. */
import logo from '../../varlik/eisa_logo.svg';

defineProps({ baslik: { type: String, required: true }, alt: { type: String, default: '' } });
defineEmits(['gonder']);
// Panelin imzası olan noktalar: bir haftalık danışmayı andıran sabit desen.
const SUTUN = [9, 13, 11, 16, 12, 7, 0, 10, 14, 17, 12, 15, 8, 0, 11, 13, 18, 14, 16];
const noktalar = SUTUN.flatMap((n, x) => Array.from({ length: n }, (_, y) => ({ x, y, tur: y < n * 0.5 ? 'dolu' : y > n - 2 && x % 3 ? 'dikkat' : 'halka' })));
</script>

<template>
  <main class="giris">
    <section class="desen" aria-hidden="true">
      <svg viewBox="0 0 380 380" preserveAspectRatio="xMidYMax meet"><circle v-for="(n, i) in noktalar" :key="i" :class="n.tur" :cx="10 + n.x * 20" :cy="370 - n.y * 20" r="7" :style="{ animationDelay: `${n.x * 28 + n.y * 12}ms` }" /></svg>
    </section>
    <form class="form" novalidate @submit.prevent="$emit('gonder')">
      <img :src="logo" alt="e-isa" />
      <div><h1>{{ baslik }}</h1><p v-if="alt">{{ alt }}</p></div>
      <slot />
    </form>
  </main>
</template>

<style scoped>
.giris { display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(380px, 1fr); min-height: 100dvh; background: var(--renk-yuzey); }
.desen { display: grid; padding: 8vh 7vw 0; background: var(--renk-sahne); overflow: hidden; }
svg { width: 100%; height: 100%; }
circle { animation: belir 420ms ease backwards; }
.dolu { fill: var(--renk-sahne-yazi); } .dikkat { fill: var(--renk-dikkat); } .halka { fill: none; stroke: var(--renk-halka); stroke-width: 2; }
@keyframes belir { from { opacity: 0; } }
.form { display: grid; align-content: center; gap: 20px; width: min(420px, 100%); margin: 0 auto; padding: var(--b6) var(--b5); }
img { width: 132px; margin-bottom: var(--b3); }
p { margin-top: var(--b2); color: var(--renk-yazi-2); }
@media (max-width: 900px) { .giris { grid-template-columns: minmax(0, 1fr); grid-template-rows: 26dvh auto; } .desen { padding: var(--b5) var(--b5) 0; } .form { align-content: start; } }
</style>
