<script setup>
/** Yükleniyor, boş ve hata durumları her ekranda aynı görünür. */
defineProps({ tur: { type: String, default: 'bos', validator: (v) => ['yukleniyor', 'bos', 'hata'].includes(v) }, metin: { type: String, required: true } });
</script>

<template>
  <div class="durum" :class="tur" :role="tur === 'hata' ? 'alert' : 'status'">
    <span v-if="tur === 'yukleniyor'" class="nokta" aria-hidden="true"><i></i><i></i><i></i></span>
    <p>{{ metin }}</p>
    <slot />
  </div>
</template>

<style scoped>
.durum { display: flex; flex-wrap: wrap; align-items: center; gap: var(--b3); padding: var(--b4) 0; color: var(--ikincil); }
.hata { color: var(--bag); font-weight: 600; }
.nokta { display: inline-flex; gap: 5px; }
.nokta i { width: 9px; height: 9px; border-radius: 50%; background: currentColor; animation: nefes 900ms ease-in-out infinite alternate; }
.nokta i:nth-child(2) { animation-delay: 150ms; } .nokta i:nth-child(3) { animation-delay: 300ms; }
@keyframes nefes { from { opacity: 0.25; } }
</style>
