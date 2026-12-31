<script setup>
/** Düğmeyle açılan liste. ogeler: [{ ad, to?, href?, rozet?, deger? }]; bağlantı olmayan öğe `sec` olayı verir. */
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { RouterLink } from 'vue-router';
import DisIsaret from './DisIsaret.vue';
import Dugme from './Dugme.vue';
import Rozet from './Rozet.vue';

defineProps({ etiket: { type: String, required: true }, ogeler: { type: Array, required: true }, duz: Boolean, bekliyor: Boolean, rozet: { type: Number, default: 0 } });
const emit = defineEmits(['sec']);
const kap = ref(null), acik = ref(false);
const disari = (e) => { if (!kap.value?.contains(e.target)) acik.value = false; };
const tus = (e) => { if (e.key === 'Escape' && acik.value) { acik.value = false; kap.value.querySelector('button').focus(); } };
const sec = (o) => { acik.value = false; if (!o.to && !o.href) emit('sec', o.deger ?? o.ad); };
onMounted(() => { document.addEventListener('click', disari); });
onBeforeUnmount(() => { document.removeEventListener('click', disari); });
</script>

<template>
  <div ref="kap" class="kap" @keydown="tus">
    <button v-if="duz" type="button" class="duz" :aria-expanded="acik" @click="acik = !acik">{{ etiket }}<Rozet :sayi="rozet" /></button>
    <Dugme v-else :bekliyor="bekliyor" :aria-expanded="acik" @click="acik = !acik">{{ etiket }}<Rozet :sayi="rozet" /></Dugme>
    <div class="liste" :class="{ acik }">
      <component :is="o.to ? RouterLink : o.href ? 'a' : 'button'" v-for="o in ogeler" :key="o.ad" v-bind="o.to ? { to: o.to } : o.href ? { href: o.href, target: '_blank', rel: 'noopener' } : { type: 'button' }" class="oge" @click="sec(o)">
        {{ o.ad }}<span class="uc"><Rozet :sayi="o.rozet" /><DisIsaret v-if="o.href" /></span>
      </component>
    </div>
  </div>
</template>

<style scoped>
.kap { position: relative; display: inline-block; }
.duz { display: inline-flex; align-items: center; gap: var(--b2); min-height: 44px; color: var(--ikincil); }
.liste { position: absolute; right: 0; top: calc(100% + 6px); z-index: 30; min-width: 220px; max-height: 70dvh; overflow: auto; padding: 6px; border-radius: var(--kose-m); background: var(--renk-yuzey); color: var(--renk-yazi); box-shadow: var(--golge-acilir); transform-origin: 85% 0; transition: opacity 160ms var(--cikis), transform 160ms var(--cikis), visibility 160ms; }
.liste:not(.acik) { opacity: 0; transform: scale(0.96); visibility: hidden; }
.oge { display: flex; justify-content: space-between; align-items: center; gap: var(--b3); width: 100%; padding: 10px 12px; border-radius: var(--kose-s); text-decoration: none; font-weight: 550; }
.uc { display: inline-flex; align-items: center; gap: var(--b2); }
@media (hover: hover) { .oge:hover { background: var(--renk-dolgu); } }@media (prefers-reduced-motion: reduce) { .liste:not(.acik) { transform: none; } }
</style>
