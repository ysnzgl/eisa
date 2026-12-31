<script setup>
/** Eczacı üst menüsü. ogeler: menu.js öğeleri. */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import { sayaclar } from '../../composables/useKabuk';
import { aktifMi } from '../../menu';
import { useAuthStore } from '../../stores/auth';
import logo from '../../varlik/eisa_logo.svg';
import { baglanti } from '../../yardimci/gecis';
import AcilirMenu from '../temel/AcilirMenu.vue';
import Dugme from '../temel/Dugme.vue';
import MenuBagi from './MenuBagi.vue';

const props = defineProps({ ogeler: { type: Array, required: true }, yardimYeni: Boolean });
const emit = defineEmits(['yardim', 'cikis']);
const route = useRoute(), auth = useAuthStore(), genis = ref(true);
let sorgu; const olc = () => { genis.value = sorgu.matches; };
onMounted(() => { sorgu = window.matchMedia('(min-width: 1240px)'); olc(); sorgu.addEventListener('change', olc); });
onBeforeUnmount(() => sorgu?.removeEventListener('change', olc));

const one = computed(() => (props.ogeler.length === 1 ? props.ogeler : props.ogeler.filter((o) => o.one).slice(0, genis.value ? 4 : 2)));
const cevir = (o) => ({ ad: o.ad, rozet: sayaclar[o.rozet] ?? 0, ...baglanti(o.yol) });
const diger = computed(() => props.ogeler.filter((o) => !one.value.includes(o)).map(cevir));
const hepsi = computed(() => [...props.ogeler.map((o) => ({ ...cevir(o), ad: auth.demo && o.yol === '/pharmacist/hesabim' ? `${o.ad} (demo)` : o.ad })), { ad: 'Yardım', deger: 'yardim' }, { ad: 'Çıkış', deger: 'cikis' }]);
const topla = (l) => l.reduce((t, o) => t + o.rozet, 0);
const qrVar = computed(() => !auth.panelKisitli && route.path !== '/pharmacist/qr');
</script>

<template>
  <header class="ust">
    <RouterLink :to="auth.anaSayfa" class="logo"><img :src="logo" alt="e-isa ana sayfa" /></RouterLink>
    <span v-if="auth.demo" class="demo">Demo hesap</span>
    <nav aria-label="Ana menü"><ul>
      <li v-for="o in one" :key="o.yol"><MenuBagi :oge="o" yer="ust" :aktif="aktifMi(o, route.path)" /></li>
      <li v-if="diger.length"><AcilirMenu duz etiket="Diğer" :ogeler="diger" :rozet="topla(diger)" /></li>
    </ul></nav>
    <div class="sag">
      <Dugme v-if="qrVar" tur="ana" v-bind="baglanti('/pharmacist/qr')">QR okut</Dugme>
      <span class="masa"><Dugme @click="emit('yardim')">Yardım<i v-if="yardimYeni" class="yeni"><span class="gizli">yenilik var</span></i></Dugme></span>
      <span class="masa"><Dugme @click="emit('cikis')">Çıkış</Dugme></span>
      <span class="mobil"><AcilirMenu etiket="Menü" :ogeler="hepsi" :rozet="sayaclar.onay" @sec="(d) => emit(d)" /></span>
    </div>
  </header>
</template>

<style scoped>
.ust { position: relative; z-index: 25; display: flex; align-items: center; gap: 26px; height: 60px; padding: 0 var(--kenar); background: var(--renk-yuzey); }
.logo { flex: none; } .logo img { display: block; width: 92px; }
.demo { padding: 3px 9px; border-radius: var(--kose-s); background: var(--renk-dikkat-zemin); font-size: var(--yazi-xs); font-weight: 640; white-space: nowrap; }
ul { display: flex; align-items: center; gap: var(--b5); }
.sag { display: flex; align-items: center; gap: var(--b2); margin-left: auto; }
.yeni { width: 8px; height: 8px; border-radius: 50%; background: var(--renk-vurgu); }
.mobil { display: none; }
@media (max-width: 900px) { nav, .masa, .demo { display: none; } .mobil { display: block; } }
</style>
