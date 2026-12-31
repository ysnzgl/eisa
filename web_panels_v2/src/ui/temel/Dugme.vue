<script setup>
/** Tek düğme. tur: normal | ana | bag (metin). `to`/`href` verilirse bağlantı olur. */
import { computed } from 'vue';
import { RouterLink } from 'vue-router';

const props = defineProps({
  tur: { type: String, default: 'normal', validator: (v) => ['normal', 'ana', 'bag'].includes(v) },
  tip: { type: String, default: 'button' },
  to: { type: [String, Object], default: null },
  href: { type: String, default: null },
  yeniSekme: Boolean,
  indir: { type: String, default: null },
  pasif: Boolean,
  bekliyor: Boolean,
  genis: Boolean,
  dikkat: Boolean,
});
const etiket = computed(() => (props.to ? RouterLink : props.href ? 'a' : 'button'));
const nitelik = computed(() => {
  if (props.to) return { to: props.to };
  if (props.href) return { href: props.href, download: props.indir, ...(props.yeniSekme ? { target: '_blank', rel: 'noopener' } : {}) };
  return { type: props.tip, disabled: props.pasif || props.bekliyor };
});
</script>

<template>
  <component :is="etiket" v-bind="nitelik" class="dugme" :class="[tur, { genis, dikkat }]" :aria-busy="bekliyor || undefined"><slot /></component>
</template>

<style scoped>
.dugme { display: inline-flex; align-items: center; justify-content: center; gap: var(--b2); min-height: 42px; padding: 9px var(--b4); border-radius: var(--kose-s); font-weight: 620; text-align: center; text-decoration: none; white-space: nowrap; background: var(--dugme-zemin); color: var(--dugme-yazi); transition: transform 140ms var(--cikis), background-color 160ms ease; }
.dugme:active:not(:disabled) { transform: scale(0.97); }
.dugme:disabled { opacity: 0.45; cursor: not-allowed; }
.ana { background: var(--renk-vurgu); color: var(--renk-vurgu-yazi); }
.bag { min-height: 0; padding: 2px 0; background: none; color: var(--bag); font-weight: 650; text-decoration: underline; text-decoration-color: color-mix(in srgb, currentColor 35%, transparent); text-underline-offset: 4px; }
.dikkat { color: var(--renk-dikkat); }
.genis { width: 100%; }
@media (hover: hover) {
  .normal:hover:not(:disabled) { background: var(--dugme-zemin-2); }
  .ana:hover:not(:disabled) { background: var(--renk-vurgu-2); }
  .bag:hover { text-decoration-color: currentColor; }
}
</style>
