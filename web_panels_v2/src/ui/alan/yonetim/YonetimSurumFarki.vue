<script setup>
/** Belge sürümleri arasındaki metin farkı. degisiklikler: [{ part, old, new }]; etiketler bölüm adlarıdır. */
defineProps({ degisiklikler: { type: Array, required: true }, etiketler: { type: Array, default: () => [] } });
</script>

<template>
  <div class="fark">
    <p class="not">Önceki metin kırmızı, çalışma alanındaki metin yeşil gösterilir.</p>
    <p v-if="!degisiklikler.length" class="bos">Metin farkı yok.</p>
    <section v-for="(d, i) in degisiklikler" :key="i">
      <h3>{{ etiketler[d.part] || 'Sayfa düzeni' }}</h3>
      <del v-if="d.old">{{ d.old }}</del>
      <ins v-if="d.new">{{ d.new }}</ins>
    </section>
  </div>
</template>

<style scoped>
.fark { display: grid; gap: var(--b4); }
.not, .bos { color: var(--renk-yazi-2); font-size: var(--yazi-s); }
section { display: grid; gap: var(--b2); padding-top: var(--b3); border-top: 1px solid var(--renk-cizgi); }
h3 { font-size: var(--yazi-m); font-weight: 640; }
del, ins { display: block; padding: var(--b2) var(--b3); border-radius: var(--kose-s); white-space: pre-wrap; overflow-wrap: anywhere; }
del { background: var(--renk-dolgu); color: var(--renk-vurgu-2); }
ins { background: var(--renk-olumlu-zemin); color: var(--renk-olumlu); text-decoration: none; }
</style>
