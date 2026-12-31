<script setup>
/** Menüdeki tek bağlantı. Taşınmamış ekran eski panelde, yeni sekmede açılır. yer: ust | yan */
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { sayaclar } from '../../composables/useKabuk';
import { baglanti } from '../../yardimci/gecis';
import DisIsaret from '../temel/DisIsaret.vue';
import Rozet from '../temel/Rozet.vue';

const props = defineProps({ oge: { type: Object, required: true }, yer: { type: String, default: 'yan' }, aktif: Boolean });
const b = computed(() => baglanti(props.oge.yol));
</script>

<template>
  <component :is="b.to ? RouterLink : 'a'" v-bind="b.to ? { to: b.to } : { href: b.href, target: '_blank', rel: 'noopener' }" class="menu-bagi" :class="`menu-bagi-${yer}`" :aria-current="aktif ? 'page' : null">
    <span>{{ oge.ad }}</span><Rozet v-if="oge.rozet" :sayi="sayaclar[oge.rozet]" /><DisIsaret v-if="b.href" />
  </component>
</template>

<style scoped>
.menu-bagi { display: flex; align-items: center; gap: var(--b2); color: var(--renk-yazi-2); text-decoration: none; white-space: nowrap; }
.menu-bagi-ust { height: 60px; } .menu-bagi-ust[aria-current] { color: var(--renk-yazi); font-weight: 650; box-shadow: inset 0 -3px var(--renk-vurgu); }
.menu-bagi-yan { min-height: 40px; padding: 8px 10px; border-radius: var(--kose-s); font-size: var(--yazi-s); white-space: normal; } .menu-bagi-yan > span:first-child { flex: 1; }
.menu-bagi-yan[aria-current] { background: var(--renk-sahne); color: var(--renk-sahne-yazi); font-weight: 620; }
@media (hover: hover) { .menu-bagi-ust:hover { color: var(--renk-yazi); } .menu-bagi-yan:not([aria-current]):hover { background: var(--renk-dolgu); } }
</style>
