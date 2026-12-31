<script setup>
/** Her sayfanın koyu başlık alanı. Sayfa şablonları kullanır, sayfalar doğrudan kullanmaz. */
defineProps({ baslik: { type: String, required: true }, alt: { type: String, default: '' } });
</script>

<template>
  <section class="sahne">
    <div class="ust">
      <div><h1>{{ baslik }}</h1><p v-if="alt || $slots.alt" class="alt" aria-live="polite">{{ alt }} <slot name="alt" /></p></div>
      <div v-if="$slots.eylemler" class="eylemler"><slot name="eylemler" /></div>
    </div>
    <div v-if="$slots.araclar || $slots.araclarSag" class="araclar"><slot name="araclar" /><div v-if="$slots.araclarSag" class="sag"><slot name="araclarSag" /></div></div>
    <slot />
  </section>
</template>

<style scoped>
.sahne { padding: 26px var(--kenar) var(--b5); background: var(--renk-sahne); color: var(--renk-sahne-yazi);
  --dugme-zemin: var(--renk-sahne-2); --dugme-zemin-2: var(--renk-sahne-3); --dugme-yazi: var(--renk-sahne-yazi); --bag: var(--renk-dikkat);
  --alan-zemin: var(--renk-sahne-2); --alan-cizgi: transparent; --alan-yer: var(--renk-sahne-yazi-2); --odak: var(--renk-dikkat); --ikincil: var(--renk-sahne-yazi-2); }
.ust { display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 18px 32px; }
.alt { margin-top: 10px; font-size: var(--yazi-l); color: var(--renk-sahne-yazi-2); }
.eylemler { display: flex; flex-wrap: wrap; gap: var(--b2); }
.araclar { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; margin-top: 18px; }
.sag { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; margin-left: auto; }
@media (max-width: 900px) { .sag { margin-left: 0; width: 100%; } .sag > :deep(.alan) { flex: 1 1 100%; } }
</style>
