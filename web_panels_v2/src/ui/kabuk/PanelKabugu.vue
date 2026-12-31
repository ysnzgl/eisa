<script setup>
/** Oturum açılmış bütün ekranların çerçevesi: menü, sponsor şeridi, duyuru ve yardım. Yalnız App.vue kullanır. */
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { useKabuk } from '../../composables/useKabuk';
import { rolMenusu } from '../../menu';
import { useAuthStore } from '../../stores/auth';
import DuyuruPenceresi from '../alan/DuyuruPenceresi.vue';
import SponsorSeridi from '../alan/SponsorSeridi.vue';
import YardimCekmecesi from '../alan/YardimCekmecesi.vue';
import UstMenu from './UstMenu.vue';
import YanMenu from './YanMenu.vue';

const auth = useAuthStore(), route = useRoute(), { cikis } = useKabuk();
const yardim = ref(null), ana = ref(null);
const eczaci = computed(() => auth.role === 'pharmacist'), menu = computed(() => rolMenusu(auth.role, auth.panelKisitli));
watch(() => route.path, () => { if (ana.value) ana.value.scrollTop = 0; }, { flush: 'post' });
</script>

<template>
  <div class="kabuk" :class="eczaci ? 'ustte' : 'yanda'">
    <template v-if="eczaci">
      <UstMenu :ogeler="menu[0].ogeler" :yardim-yeni="yardim?.yeniVar" @yardim="yardim.ac()" @cikis="cikis" />
      <SponsorSeridi />
    </template>
    <YanMenu v-else :gruplar="menu" :rol="auth.role === 'editor' ? 'Editör' : 'Süper Admin'" :yardim-yeni="yardim?.yeniVar" @yardim="yardim.ac()" @cikis="cikis" />
    <main ref="ana"><slot /></main>
    <DuyuruPenceresi v-if="eczaci" />
    <YardimCekmecesi ref="yardim" />
  </div>
</template>

<style scoped>
.kabuk { height: 100dvh; }
.ustte { display: flex; flex-direction: column; } .ustte > :deep(*) { flex: none; } .ustte > main { flex: 1 1 0; }
.yanda { display: grid; grid-template-columns: 256px minmax(0, 1fr); grid-template-rows: minmax(0, 1fr); }
main { min-height: 0; overflow: auto; }
@media (max-width: 900px) { .yanda { grid-template-columns: minmax(0, 1fr); grid-template-rows: auto minmax(0, 1fr); } }
</style>
