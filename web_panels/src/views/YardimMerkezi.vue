<script setup>
/**
 * Yardım Merkezi — rolün görebildiği tüm yardım konuları (data/yardim).
 * Solda gruplu konu listesi, sağda seçili konu; üstte arama. Konu seçimi adres çubuğundaki
 * hash ile tutulur (#is-takibi gibi), böylece konu bağlantısı paylaşılabilir.
 * Rotalar: /admin/yardim, /admin/web-sitesi/yardim, /pharmacist/yardim
 */
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import YardimIcerik from '../components/yardim/YardimIcerik.vue';
import { useAuthStore } from '../stores/auth';
import { useYardimYenilikleri } from '../composables/useYardimYenilikleri';
import { YARDIM, grupla, rolKonulari, yardimAra } from '../data/yardim';
import { listBlokTipleri } from '../services/website';

const YENILIK_SINIRI = 5;

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const { liste: yenilikler, gorulduIsaretle } = useYardimYenilikleri(computed(() => auth.role));

const konular = computed(() => rolKonulari(auth.role));
const gruplar = computed(() => grupla(konular.value));
const sorgu = ref('');
const acikSorular = ref([]);
const bloklar = ref([]);
const govde = ref(null);

const seciliKonu = computed(() => {
  const konu = YARDIM[route.hash.slice(1)];
  return konu?.roller.includes(auth.role) ? konu : null;
});
const aramaAktif = computed(() => sorgu.value.trim().length >= 2);
const sonuclar = computed(() => yardimAra(sorgu.value, konular.value));

function sec(key, sorular = []) {
  sorgu.value = '';
  acikSorular.value = sorular.map((n) => n.soru);
  router.replace({ hash: key ? `#${key}` : '' });
}
function tarihYaz(tarih) {
  return new Date(`${tarih}T00:00:00`).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });
}

watch(() => route.hash, async () => {
  await nextTick();
  govde.value?.scrollIntoView?.({ block: 'start' });
});

onMounted(async () => {
  gorulduIsaretle();
  if (!konular.value.some((k) => k.blokListesi)) return;
  try {
    bloklar.value = await listBlokTipleri();
  } catch { /* blok kataloğu opsiyonel */ }
});
</script>

<template>
  <div class="eisa-page ws-sayfa yardim-merkez">
    <header class="eisa-page-header">
      <div>
        <p class="eisa-eyebrow">Yardım</p>
        <h1 class="eisa-page-title">Yardım Merkezi</h1>
        <p class="eisa-page-subtitle">Panelde ne, nasıl yapılır? Bir konu seçin veya yapmak istediğiniz işlemi yazın.</p>
      </div>
    </header>

    <div class="yardim-arama yardim-arama--buyuk">
      <i class="fa-solid fa-magnifying-glass"></i>
      <input v-model="sorgu" type="search" placeholder="Ne yapmak istiyorsunuz? Örn. fatura, dosya ekleme, nöbet" aria-label="Yardımda ara" />
    </div>

    <div class="ws-yardim-duzen">
      <nav class="ws-yardim-icindekiler eisa-panel" aria-label="Yardım konuları">
        <a href="#" class="ws-yardim-toc" :class="{ 'is-active': !seciliKonu && !aramaAktif }" @click.prevent="sec('')">
          <i class="fa-solid fa-house"></i> Başlangıç
        </a>
        <template v-for="g in gruplar" :key="g.grup">
          <p class="ws-mini-label yardim-grup-etiket">{{ g.grup }}</p>
          <a v-for="k in g.konular" :key="k.key" :href="`#${k.key}`" class="ws-yardim-toc"
            :class="{ 'is-active': !aramaAktif && seciliKonu?.key === k.key }" @click.prevent="sec(k.key)">
            <i class="fa-solid" :class="k.ikon"></i> {{ k.baslik }}
          </a>
        </template>
      </nav>

      <div ref="govde" class="ws-yardim-govde">
        <section v-if="aramaAktif" class="eisa-panel eisa-panel-body" aria-live="polite">
          <p class="yardim-sonuc-sayisi">
            {{ sonuclar.length ? `${sonuclar.length} konu bulundu.` : 'Aramanızla eşleşen konu bulunamadı. Farklı bir kelime deneyin.' }}
          </p>
          <div class="yardim-sonuclar">
            <button v-for="s in sonuclar" :key="s.konu.key" type="button" class="yardim-sonuc" @click="sec(s.konu.key, s.sorular)">
              <span class="yardim-sonuc-baslik">
                <i class="fa-solid" :class="s.konu.ikon"></i> {{ s.konu.baslik }}
                <span class="yardim-sonuc-grup">{{ s.konu.grup }}</span>
              </span>
              <span v-for="n in s.sorular.slice(0, 4)" :key="n.soru" class="yardim-sonuc-soru">
                <i class="fa-solid fa-circle-question"></i> {{ n.soru }}
              </span>
              <span v-if="!s.sorular.length && s.konu.ozet" class="yardim-sonuc-ozet">{{ s.konu.ozet }}</span>
            </button>
          </div>
        </section>

        <article v-else-if="seciliKonu" class="eisa-panel eisa-panel-body ws-yardim-kart">
          <div class="yardim-konu-ust">
            <button type="button" class="yardim-geri" @click="sec('')">
              <i class="fa-solid fa-arrow-left"></i> Tüm konular
            </button>
            <p class="ws-mini-label">{{ seciliKonu.grup }}</p>
          </div>
          <YardimIcerik :key="seciliKonu.key" :konu="seciliKonu" :bloklar="bloklar" :acik-sorular="acikSorular" />
          <RouterLink v-if="seciliKonu.rota" :to="seciliKonu.rota" class="ws-yardim-git">
            Ekrana git <i class="fa-solid fa-arrow-right"></i>
          </RouterLink>
        </article>

        <template v-else>
          <section v-if="yenilikler.length" class="eisa-panel eisa-panel-body">
            <h2 class="ws-yardim-baslik"><i class="fa-solid fa-bullhorn"></i> Yenilikler</h2>
            <ul class="yardim-yenilikler">
              <li v-for="y in yenilikler.slice(0, YENILIK_SINIRI)" :key="y.tarih + y.baslik" class="yardim-yenilik">
                <div class="yardim-yenilik-ust">
                  <strong>{{ y.baslik }}</strong>
                  <time :datetime="y.tarih">{{ tarihYaz(y.tarih) }}</time>
                </div>
                <p>{{ y.metin }}</p>
                <button type="button" class="yardim-geri" @click="sec(y.konu)">
                  Konuyu aç <i class="fa-solid fa-arrow-right"></i>
                </button>
              </li>
            </ul>
          </section>
          <section v-for="g in gruplar" :key="g.grup" class="eisa-panel eisa-panel-body">
            <h2 class="ws-yardim-baslik">{{ g.grup }}</h2>
            <div class="yardim-kartlar">
              <a v-for="k in g.konular" :key="k.key" :href="`#${k.key}`" class="yardim-kart" @click.prevent="sec(k.key)">
                <strong><i class="fa-solid" :class="k.ikon"></i> {{ k.baslik }}</strong>
                <span>{{ k.ozet }}</span>
              </a>
            </div>
          </section>
        </template>
      </div>
    </div>
  </div>
</template>
