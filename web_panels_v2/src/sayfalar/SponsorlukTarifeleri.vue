<script setup>
import { onMounted, ref } from 'vue';
import { Alan, Bolum, Cekmece, Dugme, Etiket, Isaret, Izgara, Metin, SayfaListe, Tablo } from '@/ui';
import { HAZIR_PAKETLER, TUR_ADI, tarihYaz, useSponsorlukTarifeleri } from '../composables/sponsorlukTarifeleri';

const t = useSponsorlukTarifeleri();
const { yukleniyor, hata, arama, tur, suzulmus, acik, kaydediliyor, formHatasi, form, hesapCihaz, hesapToplam, ucretliCihaz, hesapAralikDisi, yukle, hazirPaket, duzenle, kaydet, para } = t;

const paket = ref('');
const TURLER = [{ deger: 'BOLGE', ad: 'Bölge sponsorluğu' }, { deger: 'ECZANE', ad: 'Eczane sponsorluğu' }];
const UCRETLER = [{ deger: 'CIHAZ_BASI', ad: 'Cihaz başı ücret' }, { deger: 'SABIT', ad: 'Sabit bedel' }];
const KDV = [0, 1, 10, 20].map((x) => ({ deger: x, ad: `%${x}` }));
const PAKETLER = HAZIR_PAKETLER.map((p, i) => ({ deger: String(i), ad: `${p.ad} · ${para(p.brut_bedel)} KDV dahil` }));
const SUTUNLAR = [{ anahtar: 'ad', ad: 'Tarife' }, { anahtar: 'aralik', ad: 'Cihaz aralığı' }, { anahtar: 'bedel', ad: 'Bedel' }, { anahtar: 'gecerlilik', ad: 'Geçerlilik' }, { anahtar: 'durum', ad: 'Durum' }];
const sayi = (v) => (v === '' ? '' : Number(v));
function yeni() { paket.value = ''; duzenle(); }
function paketSec(v) { paket.value = v; if (v !== '') hazirPaket(Number(v)); }
onMounted(yukle);
</script>

<template>
  <SayfaListe baslik="Sponsorluk Tarifeleri" alt="Yalnız kiosk sponsorluğu paketleri: cihaz aralığı, bedel ve geçerlilik. Eczane paneli sponsorluklarında (Eczacı Ekran, Ürün Kutucuğu) ve barkod logoda tarife ve eczane katkı payı yoktur.">
    <template #eylemler><Dugme :bekliyor="yukleniyor" @click="yukle">Yenile</Dugme><Dugme tur="ana" @click="yeni">Yeni Tarife</Dugme></template>
    <template #araclar>
      <Alan v-model="arama" tur="arama" etiket="Kayıtlarda ara" gizli-etiket yer="Kayıtlarda ara" />
      <Alan v-model="tur" tur="secim" etiket="Sponsorluk türü" gizli-etiket yer="Tüm sponsorluk türleri" :secenekler="TURLER" />
    </template>

    <Bolum baslik="Tarifeler">
      <template #araclar><Etiket :metin="`${suzulmus.length} kayıt`" /><Dugme v-if="hata" @click="yukle">Tekrar dene</Dugme></template>
      <Tablo :sutunlar="SUTUNLAR" :satirlar="suzulmus" :yukleniyor="yukleniyor" :hata="hata" etiket="Sponsorluk tarifeleri"
        :bos="arama || tur ? 'Filtreye uygun tarife yok.' : 'Henüz tarife tanımlanmadı. Kampanya ve sözleşmelerde kullanılacak sponsorluk paketini ekleyin.'">
        <template #hucre-ad="{ satir }"><Metin kalin>{{ satir.ad }}</Metin><Metin ton="soluk" kucuk>{{ TUR_ADI[satir.tur] || satir.tur }}</Metin></template>
        <template #hucre-aralik="{ satir }"><Metin>{{ satir.min_cihaz }} – {{ satir.max_cihaz || 'Sınırsız' }} cihaz</Metin><Metin v-if="satir.tavan_cihaz" ton="soluk" kucuk>Tavan {{ satir.tavan_cihaz }} cihaz</Metin></template>
        <template #hucre-bedel="{ satir }"><Metin kalin>{{ para(satir.brut_bedel) }}{{ satir.ucretlendirme === 'CIHAZ_BASI' ? ' / cihaz' : ' (sabit)' }}</Metin><Metin ton="soluk" kucuk>KDV %{{ satir.kdv_orani }}</Metin></template>
        <template #hucre-gecerlilik="{ satir }"><Metin>{{ tarihYaz(satir.gecerlilik_baslangic) }}</Metin><Metin ton="soluk" kucuk>{{ tarihYaz(satir.gecerlilik_bitis) }}</Metin></template>
        <template #hucre-durum="{ satir }"><Etiket :metin="satir.aktif ? 'Aktif' : 'Pasif'" :ton="satir.aktif ? 'olumlu' : 'notr'" /></template>
        <template #eylem="{ satir }"><Dugme tur="bag" :aria-label="`${satir.ad} tarifesini düzenle`" @click="duzenle(satir)">Tarifeyi düzenle</Dugme></template>
      </Tablo>
    </Bolum>

    <Cekmece :acik="acik" :baslik="form.id ? 'Tarifeyi Düzenle' : 'Yeni Sponsorluk Tarifesi'" :kilitli="kaydediliyor" @kapat="acik = false">
      <Izgara duzen="yigin">
        <Alan v-if="!form.id" :model-value="paket" tur="secim" etiket="28.12.2026 belge setinden başlangıç değerleri" yer="Paket seçin veya elle girin" :secenekler="PAKETLER" @update:model-value="paketSec" />
        <Alan v-model="form.ad" etiket="Tarife adı *" yer="Örn. Bölge Sponsorluğu — 1 ila 15 Cihaz" />
        <Izgara>
          <Alan v-model="form.tur" tur="secim" etiket="Sponsorluk türü" :secenekler="TURLER" />
          <Alan v-model="form.ucretlendirme" tur="secim" etiket="Ücretlendirme" :secenekler="UCRETLER" />
        </Izgara>
        <Alan v-model="form.brut_bedel" tur="sayi" en-az="0" :etiket="form.ucretlendirme === 'CIHAZ_BASI' ? 'KDV dahil cihaz başı ücret (TL) *' : 'KDV dahil sabit bedel (TL) *'" />
        <Izgara>
          <Alan :model-value="form.min_cihaz" tur="sayi" en-az="1" etiket="En az cihaz" @update:model-value="form.min_cihaz = sayi($event)" />
          <Alan :model-value="form.max_cihaz" tur="sayi" :en-az="String(form.min_cihaz || 1)" etiket="En fazla cihaz" yer="Sınır yoksa boş bırakın" @update:model-value="form.max_cihaz = sayi($event)" />
          <Alan v-model="form.ek_kreatif_bedeli" tur="sayi" en-az="0" etiket="Ek kreatif bedeli (KDV hariç TL)" />
          <Alan v-if="form.ucretlendirme === 'CIHAZ_BASI'" :model-value="form.tavan_cihaz" tur="sayi" etiket="Ücret tavanı (cihaz sayısı)" yer="Tavan yok" @update:model-value="form.tavan_cihaz = sayi($event)" />
        </Izgara>
        <template v-if="form.ucretlendirme === 'CIHAZ_BASI'">
          <Alan :model-value="hesapCihaz" tur="sayi" en-az="0" etiket="Örnek hesaplama için cihaz sayısı" @update:model-value="hesapCihaz = sayi($event)" />
          <Metin v-if="hesapToplam !== null">{{ para(form.brut_bedel) }} × {{ ucretliCihaz }} ücretli cihaz = {{ para(hesapToplam) }} (KDV dahil)</Metin>
          <Metin v-if="hesapAralikDisi" ton="dikkat">Örnek cihaz sayısı tarifenin cihaz aralığı dışında.</Metin>
          <Metin ton="soluk" kucuk>Sponsorluk toplamı, kampanyaya atanan cihaz sayısına göre otomatik hesaplanır.</Metin>
        </template>
        <Izgara>
          <Alan v-model="form.gecerlilik_baslangic" tur="tarih" etiket="Başlangıç tarihi *" />
          <Alan v-model="form.gecerlilik_bitis" tur="tarih" :en-az="form.gecerlilik_baslangic || undefined" etiket="Bitiş tarihi" />
          <Alan :model-value="form.kdv_orani" tur="secim" etiket="KDV oranı" :secenekler="KDV" @update:model-value="form.kdv_orani = Number($event)" />
        </Izgara>
        <Isaret v-model="form.aktif" etiket="Tarife aktif" aciklama="Eczane katkı payı cihaz aralığına eşit bölünmez; o dönemdeki uygun aktif cihaz-günlere göre hesaplanır." />
        <Metin v-if="formHatasi" ton="hata">{{ formHatasi }}</Metin>
      </Izgara>
      <template #eylemler><Dugme :pasif="kaydediliyor" @click="acik = false">Vazgeç</Dugme><Dugme tur="ana" :bekliyor="kaydediliyor" @click="kaydet">{{ kaydediliyor ? 'Kaydediliyor' : 'Kaydet' }}</Dugme></template>
    </Cekmece>
  </SayfaListe>
</template>
