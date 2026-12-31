<script setup>
/**
 * Danışma ayrıntısı ve sonuç girişi. Eczacının sonuç girdiği tek yer burasıdır; sponsorlu ürünler de burada gösterilir.
 * qr: açılacak danışmanın QR kodu, boşsa kapalı. Sonuç bekleyen danışma, sonuç girilmeden kapanmaz.
 */
import { computed, ref, watch } from 'vue';
import { DURUM_ADI, cinsiyetAdi, konuAdi, sonuclu, useDanisma } from '../../composables/useDanisma';
import { anYaz } from '../../yardimci/zaman';
import Cekmece from '../katman/Cekmece.vue';
import Alan from '../temel/Alan.vue';
import Dugme from '../temel/Dugme.vue';
import Durum from '../temel/Durum.vue';
import SecimKutulari from '../temel/SecimKutulari.vue';
import BilgiListesi from '../veri/BilgiListesi.vue';
import SponsorUrunleri from './SponsorUrunleri.vue';

const props = defineProps({ qr: { type: String, default: '' } });
const emit = defineEmits(['kapat', 'kaydedildi']);
const { oturum: o, yukleniyor, kaydediliyor, hata, secili, not, katalog, maddeler, duzenlenir, kilitli, yukle, kaydet } = useDanisma();
watch(() => props.qr, (q) => { if (q) yukle(q); }, { immediate: true });

const onerilen = computed(() => maddeler.value.filter((m) => !m.ekleyen).map((m) => ({ id: m.id ? Number(m.id) : null, ad: m.ad, vurgu: m.satildi, not: m.satildi ? 'satıldı' : '' })));
const eklenen = computed(() => maddeler.value.filter((m) => m.ekleyen).map((m) => ({ id: Number(m.id), ad: m.ad, vurgu: m.satildi, not: m.satildi ? 'satıldı' : '' })));
const secenekler = computed(() => katalog.value.filter((m) => m.aktif !== false));
const kutular = computed(() => [...onerilen.value, ...secenekler.value.filter((m) => secili.value.includes(Number(m.id)) && !onerilen.value.some((x) => x.id === Number(m.id))).map((m) => ({ id: Number(m.id), ad: m.ad }))]);
const tumunuSec = () => { secili.value = [...new Set([...secili.value, ...onerilen.value.map((m) => m.id).filter(Boolean)])]; };
const ara = ref('');
watch(ara, (ad) => { const m = secenekler.value.find((x) => x.ad === ad); if (!m) return; if (!secili.value.includes(Number(m.id))) secili.value = [...secili.value, Number(m.id)]; ara.value = ''; });

const bilgiler = computed(() => [
  { ad: 'Yaş', deger: o.value.yas_araligi_detay?.ad || o.value.yas_araligi_ad },
  { ad: 'Cinsiyet', deger: cinsiyetAdi(o.value) },
  { ad: 'Tür', deger: o.value.oturum_tipi === 'OZEL_DANISMANLIK' ? 'Özel danışmanlık' : 'Şikayet' },
  { ad: 'Eczane', deger: o.value.eczane?.ad || o.value.eczane_adi },
  { ad: 'Kiosk', deger: o.value.kiosk_detay?.ad || o.value.kiosk_ad },
  { ad: 'MAC adresi', deger: o.value.kiosk_detay?.mac_adresi || o.value.kiosk_mac },
  { ad: 'Durum', deger: DURUM_ADI[Number(o.value.status)] },
]);
const baslik = computed(() => (o.value ? konuAdi(o.value) : 'Danışma ayrıntısı'));
const alt = computed(() => (o.value ? `${anYaz(o.value.olusturulma_tarihi)}, fiş ${o.value.qr_kodu}` : ''));
async function bitir(sonuc) { const s = await kaydet(sonuc); if (s) emit('kaydedildi', s); }
</script>

<template>
  <Cekmece :acik="Boolean(qr)" :baslik="baslik" :alt="alt" :kilitli="kilitli" @kapat="$emit('kapat')">
    <Durum v-if="yukleniyor" tur="yukleniyor" metin="Danışma açılıyor" />
    <Durum v-else-if="!o" tur="hata" :metin="hata || 'Danışma açılamadı.'"><Dugme @click="yukle(qr)">Tekrar dene</Dugme></Durum>
    <template v-else>
      <p v-if="o.hassas_akis" class="hassas"><b>Hassas konu.</b> Hasta bu konuyu kalabalık içinde söylemek istemedi.</p>
      <section><BilgiListesi :ogeler="bilgiler" /></section>
      <section v-if="o.cevap_detaylari?.length"><h3>Sorular ve yanıtlar</h3><ol class="soru"><li v-for="c in o.cevap_detaylari" :key="`${c.soru_id}-${c.sira}`">{{ c.soru_metni }}<b>{{ c.cevap_metni }}</b></li></ol></section>
      <section v-if="kutular.length || duzenlenir">
        <div class="ust"><h3>Kioskun önerdikleri</h3><div v-if="duzenlenir && onerilen.length"><Dugme tur="bag" @click="tumunuSec">Tümünü seç</Dugme><Dugme tur="bag" :pasif="!secili.length" @click="secili = []">Temizle</Dugme></div></div>
        <SecimKutulari v-if="duzenlenir" v-model="secili" etiket="Satılan etken maddeler" :ogeler="kutular" />
        <SecimKutulari v-else salt etiket="Önerilen etken maddeler" :ogeler="onerilen" />
        <div v-if="duzenlenir" class="ekle"><Alan v-model="ara" tur="arama" etiket="Başka etken madde ekleyin" yer="Etken madde arayın" :oneriler="secenekler.map((m) => m.ad)" /></div>
      </section>
      <section v-if="!duzenlenir && eklenen.length"><h3>Sizin ekledikleriniz</h3><SecimKutulari salt etiket="Eczacının ekledikleri" :ogeler="eklenen" /></section>
      <SponsorUrunleri :oturum-id="o.id" />
      <section v-if="o.danisma_tamamlandi"><h3>Danışma tamamlandı</h3><p>{{ o.danisma_tamamlayan_eczaci_adi || 'Eczacı' }}, {{ anYaz(o.danisma_tamamlanma_tarihi) }}</p><p v-if="o.danisma_notu">Not: {{ o.danisma_notu }}</p></section>
      <section v-if="duzenlenir"><Alan v-model="not" tur="uzun" :satir="2" etiket="Danışma notu (isteğe bağlı)" yer="Hastaya verdiğiniz tavsiye" /></section>
      <p v-if="!o.tamamlandi && !o.danisma_tamamlandi" class="hassas">Hasta kiosktaki soruları yarıda bıraktığı için sonuç girilemez.</p>
    </template>
    <template v-if="o && duzenlenir" #eylemler>
      <Dugme tur="ana" :bekliyor="kaydediliyor" @click="bitir('sold')">Satış yaptım</Dugme>
      <Dugme v-if="!sonuclu(o)" :pasif="kaydediliyor" @click="bitir('not_sold')">Satış yapmadım</Dugme>
      <p v-if="hata" role="alert" class="hata">{{ hata }}</p>
      <p v-else>{{ kilitli ? 'Bu pencere sonuç girilince kapanır.' : 'Satış yapılmadı olarak kaydedildi. Hasta sonradan aldıysa satışa çevirebilirsiniz.' }}</p>
    </template>
  </Cekmece>
</template>

<style scoped>
section, :deep(.sponsor) { padding: 20px 0; border-bottom: 1px solid var(--renk-cizgi); }
section:last-child { border: 0; }
.hassas { margin-top: 18px; padding: 12px 16px; border-radius: var(--kose-s); background: var(--renk-dikkat-zemin); }
.soru { margin-top: 6px; } .soru li { display: flex; justify-content: space-between; gap: 14px; padding: 7px 0; } .soru b { font-weight: 660; text-align: right; }
.ust { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 10px; margin-bottom: 10px; } .ust div { display: flex; gap: 18px; }
h3 + :deep(.cipler) { margin-top: 10px; }
.ekle { margin-top: var(--b3); }
.hata { color: var(--renk-vurgu); font-weight: 620; }
</style>
