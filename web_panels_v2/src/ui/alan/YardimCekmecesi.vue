<script setup>
/** Bulunulan ekranın yardımı (rotanın meta.yardim konuları), arama ve yenilikler. PanelKabugu kullanır. */
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { useYardimYenilikleri } from '../../composables/useYardimYenilikleri';
import { YARDIM, rolKonulari, rotaKonulari, yardimAra, yardimMerkeziYolu } from '../../data/yardim';
import { useAuthStore } from '../../stores/auth';
import { baglanti } from '../../yardimci/gecis';
import { gunYaz } from '../../yardimci/zaman';
import Cekmece from '../katman/Cekmece.vue';
import Alan from '../temel/Alan.vue';
import Dugme from '../temel/Dugme.vue';
import YardimKonusu from './YardimKonusu.vue';

const route = useRoute(), auth = useAuthStore(), rol = computed(() => auth.role);
const { gorulmemis, gorulduIsaretle } = useYardimYenilikleri(rol);
const acik = ref(false), sorgu = ref(''), secili = ref(null), duyurular = ref([]);
const konular = computed(() => { if (secili.value) return [secili.value.konu]; const l = rotaKonulari(route, rol.value); return l.length ? l : [YARDIM['yardim-kullanimi']]; });
const sonuclar = computed(() => yardimAra(sorgu.value, rolKonulari(rol.value)).slice(0, 8));
const araniyor = computed(() => sorgu.value.trim().length >= 2);
const ac = () => { sorgu.value = ''; secili.value = null; duyurular.value = gorulmemis.value.slice(0, 3); acik.value = true; };
const kapat = () => { acik.value = false; gorulduIsaretle(); };
const sec = (s) => { secili.value = s; sorgu.value = ''; };
watch(() => route.path, () => { if (acik.value) kapat(); });
defineExpose({ ac, yeniVar: computed(() => gorulmemis.value.length > 0) });
</script>

<template>
  <Cekmece :acik="acik" :baslik="`Yardım: ${konular[0].baslik}`" alt="Bu ekran ne işe yarar, ne nasıl yapılır?" @kapat="kapat">
    <div class="ara"><Alan v-model="sorgu" tur="arama" etiket="Yardımda ara" gizli-etiket yer="Yardımda arayın: fatura, dosya, nöbet" /></div>
    <template v-if="araniyor">
      <p v-if="!sonuclar.length">Eşleşen konu yok. Farklı bir kelime deneyin.</p>
      <button v-for="s in sonuclar" :key="s.konu.key" type="button" class="sonuc" @click="sec(s)"><b>{{ s.konu.baslik }}</b><span v-for="n in s.sorular.slice(0, 3)" :key="n.soru">{{ n.soru }}</span><span v-if="!s.sorular.length">{{ s.konu.ozet }}</span></button>
    </template>
    <template v-else>
      <Dugme v-if="secili" tur="bag" @click="secili = null">Bu ekranın yardımına dön</Dugme>
      <div v-for="y in secili ? [] : duyurular" :key="y.tarih + y.baslik" class="yeni"><b>Yeni: {{ y.baslik }}</b><p>{{ gunYaz(y.tarih) }}. {{ y.metin }}</p><Dugme tur="bag" @click="sec({ konu: YARDIM[y.konu], sorular: [] })">Konuyu aç</Dugme></div>
      <YardimKonusu v-for="(k, i) in konular" :key="k.key" :konu="k" :baslik-goster="i > 0" :acik-sorular="secili ? secili.sorular.map((n) => n.soru) : []" />
    </template>
    <template v-if="!auth.panelKisitli" #eylemler><Dugme v-bind="baglanti(`${yardimMerkeziYolu(rol)}#${konular[0].key}`)" @click="kapat">Yardım Merkezi</Dugme></template>
  </Cekmece>
</template>

<style scoped>
.ara { padding: 18px 0 6px; }
.sonuc { display: grid; gap: 3px; width: 100%; padding: 13px 0; border-top: 1px solid var(--renk-cizgi); } .sonuc span { color: var(--renk-yazi-2); }
.yeni { display: grid; gap: 4px; justify-items: start; margin-top: var(--b3); padding: 14px 16px; border-radius: var(--kose-s); background: var(--renk-dolgu); }
@media (hover: hover) { .sonuc:hover b { text-decoration: underline; text-underline-offset: 3px; } }
</style>
