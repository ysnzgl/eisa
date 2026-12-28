<script setup>
/**
 * YardimCekmecesi — her ekranda bulunan yardım çekmecesi (AdminLayout'ta tek kez yer alır).
 * Açıldığında bulunulan rotanın konularını (`meta.yardim`) gösterir; arama ile başka bir konu
 * aynı çekmecede açılabilir. Görülmemiş yenilikler üstte duyurulur.
 *
 * Dışa açılanlar: ac(), yeniVar (görülmemiş yenilik var mı)
 */
import { computed, ref, watch } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import WsCekmece from '../website/WsCekmece.vue';
import YardimIcerik from './YardimIcerik.vue';
import { useAuthStore } from '../../stores/auth';
import { useYardimYenilikleri } from '../../composables/useYardimYenilikleri';
import { YARDIM, rolKonulari, rotaKonulari, yardimAra, yardimMerkeziYolu } from '../../data/yardim';

const SONUC_SINIRI = 8;

const route = useRoute();
const auth = useAuthStore();
const { gorulmemis, gorulduIsaretle } = useYardimYenilikleri(computed(() => auth.role));

const acik = ref(false);
const sorgu = ref('');
/** Aramadan seçilen konu: { konu, sorular } | null */
const secili = ref(null);
/** Çekmece açıkken gösterilen yenilikler (kapanınca "görüldü" sayılır). */
const duyurular = ref([]);

const sayfaKonulari = computed(() => {
  const liste = rotaKonulari(route, auth.role);
  return liste.length ? liste : [YARDIM['yardim-kullanimi']];
});
const gosterilen = computed(() => (secili.value ? [secili.value.konu] : sayfaKonulari.value));
const sonuclar = computed(() => yardimAra(sorgu.value, rolKonulari(auth.role)).slice(0, SONUC_SINIRI));
const aramaAktif = computed(() => sorgu.value.trim().length >= 2);
// Panel kısıtlı eczacı yalnız Hesabım ekranına girebilir; Yardım Merkezi bağlantısı gösterilmez.
const merkezYolu = computed(() => (auth.panelKisitli ? null : yardimMerkeziYolu(auth.role)));

function ac() {
  sorgu.value = '';
  secili.value = null;
  duyurular.value = gorulmemis.value.slice(0, 3);
  acik.value = true;
}
function kapat() {
  acik.value = false;
  gorulduIsaretle();
}
function konuAc(sonuc) {
  secili.value = sonuc;
  sorgu.value = '';
}
function sayfayaDon() {
  secili.value = null;
  sorgu.value = '';
}
function tarihYaz(tarih) {
  return new Date(`${tarih}T00:00:00`).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });
}

watch(() => route.path, () => { if (acik.value) kapat(); });

defineExpose({ ac, yeniVar: computed(() => gorulmemis.value.length > 0) });
</script>

<template>
  <WsCekmece :open="acik" :title="`Yardım — ${gosterilen[0].baslik}`"
    :subtitle="secili ? 'Arama sonucu' : 'Bu ekran ne işe yarar, ne nasıl yapılır?'" width="540px" @close="kapat">
    <div class="yardim-arama">
      <i class="fa-solid fa-magnifying-glass"></i>
      <input v-model="sorgu" type="search" placeholder="Yardımda ara: fatura, dosya, nöbet…" aria-label="Yardımda ara" />
    </div>

    <template v-if="aramaAktif">
      <p class="yardim-sonuc-sayisi">
        {{ sonuclar.length ? 'Bir konu seçin; bu pencerede açılır.' : 'Aramanızla eşleşen konu bulunamadı. Farklı bir kelime deneyin.' }}
      </p>
      <div class="yardim-sonuclar">
        <button v-for="s in sonuclar" :key="s.konu.key" type="button" class="yardim-sonuc" @click="konuAc(s)">
          <span class="yardim-sonuc-baslik">
            <i class="fa-solid" :class="s.konu.ikon"></i> {{ s.konu.baslik }}
            <span class="yardim-sonuc-grup">{{ s.konu.grup }}</span>
          </span>
          <span v-for="n in s.sorular.slice(0, 3)" :key="n.soru" class="yardim-sonuc-soru">
            <i class="fa-solid fa-circle-question"></i> {{ n.soru }}
          </span>
          <span v-if="!s.sorular.length && s.konu.ozet" class="yardim-sonuc-ozet">{{ s.konu.ozet }}</span>
        </button>
      </div>
    </template>

    <template v-else>
      <button v-if="secili" type="button" class="yardim-geri" @click="sayfayaDon">
        <i class="fa-solid fa-arrow-left"></i> Bu ekranın yardımına dön
      </button>
      <ul v-else-if="duyurular.length" class="yardim-yenilikler yardim-cekmece-yenilikler" aria-label="Yenilikler">
        <li v-for="y in duyurular" :key="y.tarih + y.baslik" class="yardim-yenilik">
          <div class="yardim-yenilik-ust">
            <strong><i class="fa-solid fa-bullhorn"></i> Yeni: {{ y.baslik }}</strong>
            <time :datetime="y.tarih">{{ tarihYaz(y.tarih) }}</time>
          </div>
          <p>{{ y.metin }}</p>
          <button type="button" class="yardim-geri" @click="konuAc({ konu: YARDIM[y.konu], sorular: [] })">
            Konuyu aç <i class="fa-solid fa-arrow-right"></i>
          </button>
        </li>
      </ul>
      <YardimIcerik v-for="(k, i) in gosterilen" :key="k.key" :konu="k" :baslik-goster="i > 0"
        :acik-sorular="secili ? secili.sorular.map((n) => n.soru) : []" />
    </template>

    <template #footer>
      <RouterLink v-if="merkezYolu" :to="`${merkezYolu}#${gosterilen[0].key}`" class="eisa-btn" @click="kapat">
        <i class="fa-solid fa-book-open"></i> Yardım Merkezi
      </RouterLink>
      <button type="button" class="eisa-btn eisa-btn-ghost" @click="kapat">Kapat</button>
    </template>
  </WsCekmece>
</template>
