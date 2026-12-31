<script setup>
/**
 * Yöneticinin danışma ayrıntısı: salt okunur. Sonuç girilmez, okundu işaretlenmez, sponsorlu ürün kutuları gösterilmez.
 * oturum: Kiosk Hareketleri listesindeki satır (qr_kodu zorunlu); boşsa çekmece kapalıdır.
 */
import { computed, ref, watch } from 'vue';
import { cinsiyetAdi } from '../../../composables/useDanisma';
import { http } from '../../../services/api';
import { anYaz } from '../../../yardimci/zaman';
import Cekmece from '../../katman/Cekmece.vue';
import Dugme from '../../temel/Dugme.vue';
import Durum from '../../temel/Durum.vue';
import Etiket from '../../temel/Etiket.vue';
import SecimKutulari from '../../temel/SecimKutulari.vue';
import BilgiListesi from '../../veri/BilgiListesi.vue';

const props = defineProps({ oturum: { type: Object, default: null } });
defineEmits(['kapat']);
const DURUM = { COMPLETED: ['Tamamlandı', 'olumlu'], ABANDONED: ['Terk Edildi', 'dikkat'], EXPIRED: ['Süresi Doldu', 'tehlike'] };
const CINSIYET = { F: 'Kadın', M: 'Erkek', O: 'Diğer', male: 'Erkek', female: 'Kadın' };
const tam = ref(null), yukleniyor = ref(false), hata = ref('');
let sira = 0;

async function yukle(qr) {
  const benim = ++sira;
  tam.value = null; hata.value = ''; yukleniyor.value = true;
  try {
    const { data } = await http.get('/api/analytics/sessions/', { params: { qr_kodu: qr }, __silent: true });
    const o = Array.isArray(data) ? data[0] : Array.isArray(data?.results) ? data.results[0] : data;
    if (benim !== sira) return;
    if (o) tam.value = o; else hata.value = 'Oturum detayı bulunamadı.';
  } catch (e) {
    if (benim === sira) hata.value = [403, 404].includes(e?.response?.status) ? 'Bu oturuma erişim yetkiniz yok veya oturum bulunamadı.' : 'Oturum detayı yüklenemedi.';
  } finally { if (benim === sira) yukleniyor.value = false; }
}
watch(() => props.oturum?.qr_kodu, (qr) => { if (qr) yukle(qr); }, { immediate: true });

const durum = computed(() => { const d = props.oturum?.durum; return d ? { metin: DURUM[d]?.[0] ?? d, ton: DURUM[d]?.[1] ?? 'notr' } : null; });
const alt = computed(() => (props.oturum ? `${anYaz(tam.value?.olusturulma_tarihi || props.oturum.olusturulma_tarihi)}, QR ${props.oturum.qr_kodu}` : ''));
const temel = computed(() => [
  { ad: 'QR Kodu', deger: props.oturum?.qr_kodu }, { ad: 'Kiosk', deger: props.oturum?.kiosk_ad || '—' }, { ad: 'Eczane', deger: props.oturum?.eczane_adi || '—' },
]);
const bilgiler = computed(() => {
  const o = tam.value; if (!o) return [];
  const danisma = o.oturum_tipi === 'OZEL_DANISMANLIK';
  return [
    { ad: 'Yaş Aralığı', deger: o.yas_araligi_detay?.ad || o.yas_araligi_ad || o.yas_araligi_kod || '—' },
    { ad: 'Cinsiyet', deger: cinsiyetAdi(o) || CINSIYET[o.cinsiyet_kod] || '—' },
    { ad: 'Şikayet Tipi', deger: danisma ? 'Özel Danışmanlık' : 'Şikayet' },
    { ad: 'Eczane', deger: o.eczane?.ad || o.eczane_adi || '—' },
    { ad: 'Kiosk', deger: o.kiosk_detay?.ad || o.kiosk_ad || o.kiosk_mac || '—' },
    { ad: 'Kategori', deger: (danisma ? o.danisma_kategorisi_detay?.ad || o.danisma_kategorisi_adi : o.kategori_detay?.ad ?? o.kategori_adi ?? o.category?.name) || '—' },
    { ad: 'Kiosk MAC', deger: o.kiosk_detay?.mac_adresi ?? o.kiosk_mac ?? '—' },
  ];
});
const maddeler = computed(() => {
  const o = tam.value; if (!o) return [];
  if (o.onerilen_etken_madde_detaylari?.length) return o.onerilen_etken_madde_detaylari.map((m) => ({ ...m, source: m.source || 'RECOMMENDED' }));
  return (o.onerilen_etken_maddeler || o.suggested_ingredients || []).map((v) => ({ id: v?.id ?? v, ad: v?.ad ?? v, source: 'RECOMMENDED' }));
});
const kutu = (m) => ({ id: m.id ?? m.ad, ad: m.ad, vurgu: Boolean(m.satildi), not: m.satildi ? 'satıldı' : '' });
const onerilen = computed(() => maddeler.value.filter((m) => m.source !== 'PHARMACIST_ADDED').map(kutu));
const eklenen = computed(() => maddeler.value.filter((m) => m.source === 'PHARMACIST_ADDED').map(kutu));
</script>

<template>
  <Cekmece :acik="Boolean(oturum)" baslik="QR Oturum Detayı" :alt="alt" @kapat="$emit('kapat')">
    <Durum v-if="yukleniyor" tur="yukleniyor" metin="Oturum açılıyor" />
    <template v-else-if="hata">
      <Durum tur="hata" :metin="hata"><Dugme @click="yukle(oturum.qr_kodu)">Tekrar dene</Dugme></Durum>
      <section><Etiket v-if="durum" v-bind="durum" /><BilgiListesi :ogeler="temel" /></section>
    </template>
    <template v-else-if="tam">
      <section class="ust"><Etiket v-if="durum" v-bind="durum" /><span class="qr">{{ tam.qr_kodu || oturum.qr_kodu }}</span></section>
      <p v-if="tam.hassas_akis || tam.is_sensitive_flow" class="hassas"><b>Hassas konu.</b> Hasta bu konuyu kalabalık içinde söylemek istemedi.</p>
      <section><BilgiListesi :ogeler="bilgiler" /></section>
      <section v-if="tam.cevap_detaylari?.length"><h3>Soru ve Cevaplar</h3><ol class="soru"><li v-for="c in tam.cevap_detaylari" :key="`${c.soru_id}-${c.cevap_id}-${c.sira}`">{{ c.soru_metni }}<b>{{ c.cevap_metni }}</b></li></ol></section>
      <section v-if="onerilen.length"><h3>Kiosk Tarafından Önerilen Etken Maddeler</h3><SecimKutulari salt etiket="Önerilen etken maddeler" :ogeler="onerilen" /></section>
      <section v-if="tam.danisma_tamamlandi && eklenen.length"><h3>Eczacı Tarafından Eklenen Etken Maddeler</h3><SecimKutulari salt etiket="Eczacının ekledikleri" :ogeler="eklenen" /></section>
      <section v-if="tam.danisma_tamamlandi">
        <h3>Danışma Tamamlandı</h3>
        <p v-if="tam.danisma_notu">Eczacı Notu: {{ tam.danisma_notu }}</p>
        <p>{{ tam.danisma_tamamlayan_eczaci_adi || '—' }} tarafından {{ anYaz(tam.danisma_tamamlanma_tarihi) }} tarihinde tamamlandı.</p>
        <p v-if="tam.sold !== null && tam.sold !== undefined">Satış: {{ tam.sold ? 'Yapıldı' : 'Yapılmadı' }}</p>
      </section>
    </template>
    <template #eylemler><Dugme @click="$emit('kapat')">Kapat</Dugme></template>
  </Cekmece>
</template>

<style scoped>
section { padding: 20px 0; border-bottom: 1px solid var(--renk-cizgi); }
section:last-child { border: 0; }
.ust { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--b3); }
.qr { font-weight: 700; font-size: var(--yazi-l); letter-spacing: 0.08em; }
.hassas { margin-top: 18px; padding: 12px 16px; border-radius: var(--kose-s); background: var(--renk-dikkat-zemin); }
h3 { margin-bottom: 10px; }
.soru li { display: flex; justify-content: space-between; gap: 14px; padding: 7px 0; } .soru b { font-weight: 660; text-align: right; }
p + p { margin-top: 6px; }
</style>
