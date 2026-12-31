<script setup>
import { onMounted, ref, watch } from 'vue';
import { Alan, Bolum, DanismaAyrintisi, Dugme, Durum, Izgara, SayfaListe, SatirListesi } from '@/ui';
import { DURUM_ADI, kisiAdi, konuAdi, oturumGetir, sonuclu } from '../composables/useDanisma';
import { getSessions } from '../services/analytics';
import { useAuthStore } from '../stores/auth';
import { qrDuzelt, qrGecerli } from '../yardimci/qr';
import { bugun, gunu, gunYaz, saatYaz } from '../yardimci/zaman';

const auth = useAuthStore(), ANAHTAR = `eisa:open-consultation:${auth.pharmacyId || 'none'}:${auth.userId || 'none'}`;
const kod = ref(''), acikQr = ref(''), hata = ref(''), araniyor = ref(false), bekleyen = ref([]), biten = ref([]), yukleniyor = ref(true);

const an = (t) => (gunu(t) === bugun() ? saatYaz(t) : gunYaz(gunu(t), { day: 'numeric', month: 'short' }));
async function liste(tamam, sirala) {
  const { data } = await getSessions({ danisma_tamamlandi: String(tamam), ordering: sirala, page_size: 50 });
  return (Array.isArray(data) ? data : data?.results ?? []).filter((o) => sonuclu(o) === tamam && o.qr_kodu && o.tamamlandi !== false).slice(0, 10)
    .map((o) => ({ id: o.id, qr: o.qr_kodu, on: an(tamam ? o.danisma_tamamlanma_tarihi ?? o.olusturulma_tarihi : o.olusturulma_tarihi), baslik: konuAdi(o), alt: kisiAdi(o), son: tamam ? DURUM_ADI[o.status] : '' }));
}
async function yukle() {
  const [b, s] = await Promise.allSettled([liste(false, '-olusturulma_tarihi'), liste(true, '-danisma_tamamlanma_tarihi')]);
  bekleyen.value = b.value ?? []; biten.value = s.value ?? []; yukleniyor.value = false;
}

/* Sonuç girilmeden sayfa yenilenirse aynı danışma yeniden açılır. */
function ac(qr) { hata.value = ''; kod.value = ''; acikQr.value = qr; sessionStorage.setItem(ANAHTAR, JSON.stringify({ qr })); }
function kapat() { acikQr.value = ''; sessionStorage.removeItem(ANAHTAR); }
function kaydedildi() { kapat(); yukle(); }

async function sorgula() {
  const qr = qrDuzelt(kod.value);
  if (araniyor.value) return;
  if (!qrGecerli(qr)) { hata.value = qr ? 'Kod geçersiz. Fişteki 9 haneyi kontrol edin.' : 'QR kodunu okutun ya da yazın.'; return; }
  araniyor.value = true; hata.value = '';
  try { await oturumGetir(qr); ac(qr); } catch (e) {
    const d = e?.response?.status;
    hata.value = [403, 404].includes(d) ? 'Bu koda ait danışma bulunamadı.' : d === 400 ? 'Kod geçersiz. Fişteki 9 haneyi kontrol edin.' : 'Sunucuya ulaşılamadı. Tekrar deneyin.';
  } finally { araniyor.value = false; }
}
// Okuyucu 9 haneyi yazınca Enter beklenmeden açılır.
watch(kod, (k) => { const qr = qrDuzelt(k); if (qr.length === 9 && qrGecerli(qr)) sorgula(); });

onMounted(() => {
  yukle();
  try { const { qr } = JSON.parse(sessionStorage.getItem(ANAHTAR)) ?? {}; if (qr) ac(qr); } catch { sessionStorage.removeItem(ANAHTAR); }
});
</script>

<template>
  <SayfaListe baslik="QR kodunu okutun" alt="Okuyucuyla okutun ya da fişteki kodu yazın.">
    <template #araclar>
      <Alan v-model="kod" etiket="QR kodu" gizli-etiket yer="Örnek: 7K2M9QXA4" odaklan :pasif="araniyor" @keydown.enter="sorgula" />
      <Dugme tur="ana" :bekliyor="araniyor" @click="sorgula">Danışmayı aç</Dugme>
      <Durum v-if="hata" tur="hata" :metin="hata" />
    </template>
    <Izgara>
      <Bolum baslik="Sonuç bekleyenler">
        <Durum v-if="!bekleyen.length" :tur="yukleniyor ? 'yukleniyor' : 'bos'" :metin="yukleniyor ? 'Yükleniyor' : 'Sonuç bekleyen danışma yok.'" />
        <SatirListesi v-else :ogeler="bekleyen"><template #eylem="{ oge }"><Dugme @click="ac(oge.qr)">Sonucu gir</Dugme></template></SatirListesi>
      </Bolum>
      <Bolum baslik="Son sonuçlar">
        <Durum v-if="!biten.length" :tur="yukleniyor ? 'yukleniyor' : 'bos'" :metin="yukleniyor ? 'Yükleniyor' : 'Henüz sonuç girilmedi.'" />
        <SatirListesi v-else :ogeler="biten"><template #eylem="{ oge }"><Dugme @click="ac(oge.qr)">Aç</Dugme></template></SatirListesi>
      </Bolum>
    </Izgara>
    <DanismaAyrintisi :qr="acikQr" @kapat="kapat" @kaydedildi="kaydedildi" />
  </SayfaListe>
</template>
