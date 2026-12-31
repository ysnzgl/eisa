<script setup>
/** Sayfa içindeki başlıklı bölüm. */
defineProps({ baslik: { type: String, default: '' }, not: { type: String, default: '' } });
</script>

<template>
  <section class="bolum">
    <div v-if="baslik || $slots.araclar" class="ust"><h2 v-if="baslik">{{ baslik }}</h2><div v-if="$slots.araclar" class="araclar"><slot name="araclar" /></div></div>
    <slot />
    <p v-if="not" class="not">{{ not }}</p>
  </section>
</template>

<style scoped>
.bolum { min-width: 0; }
.ust { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: var(--b3) 18px; margin-bottom: var(--b4); }
.araclar { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
.not { margin-top: var(--b4); color: var(--renk-yazi-2); font-size: var(--yazi-s); }
</style>
