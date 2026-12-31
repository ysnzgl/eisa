<script setup>
import { onMounted } from 'vue';
import { Alan, Bolum, Cekmece, DosyaSec, Dugme, Durum, EczaneSponsorHedefleme, EczaneSponsorTarihAraligi, Etiket, Isaret, Izgara, Medya, Metin, Pencere, SayfaListe, Tablo } from '@/ui';
import { hedefOzeti, useBarkodLogolar } from '../composables/useBarkodLogolar';

const {
  logolar, yukleniyor, hata, yukle,
  form, cekmece, duzenlenenId, ilceDetaylari, kaydediliyor, dosya, onizleme, yuklemeHatasi,
  yeniAc, duzenleAc, kapat, kapatIstegi, bitisDegisti, dosyaSec, kaydet, degisen, aktifDegistir,
} = useBarkodLogolar();
const { acik: formAcik, vazgecAcik } = cekmece;

const SUTUNLAR = [
  { anahtar: 'ad', ad: 'Ad', vurgu: true },
  { anahtar: 'gorsel', ad: 'Görsel' },
  { anahtar: 'baslangic', ad: 'Başlangıç', yaz: (l) => l.baslangic_zamani?.slice(0, 10) },
  { anahtar: 'bitis', ad: 'Bitiş', yaz: (l) => l.bitis_zamani?.slice(0, 10) },
  { anahtar: 'limit', ad: 'Limit', yaz: (l) => l.gunluk_baski_limiti ?? 'Sınırsız' },
  { anahtar: 'hedef', ad: 'Hedef', yaz: hedefOzeti },
  { anahtar: 'durum', ad: 'Durum' },
];

onMounted(yukle);
</script>

<template>
  <SayfaListe baslik="Barkod Logo Yönetimi" alt="Kiosk fiş baskısında e-ISA başlığının yerini alacak sponsor logoları.">
    <template #eylemler><Dugme tur="ana" @click="yeniAc">Yeni Logo</Dugme></template>

    <Bolum baslik="Logolar">
      <Durum v-if="hata && !logolar.length" tur="hata" :metin="hata"><Dugme @click="yukle">Tekrar dene</Dugme></Durum>
      <Tablo v-else etiket="Barkod logoları" :sutunlar="SUTUNLAR" :satirlar="logolar" :yukleniyor="yukleniyor" bos="Henüz logo eklenmedi.">
        <template #hucre-gorsel="{ satir }"><Medya :kaynak="satir.media_url" ad="logo önizleme" oran="1/1" kucuk /></template>
        <template #hucre-durum="{ satir }"><Etiket :ton="satir.aktif ? 'olumlu' : 'tehlike'" :metin="satir.aktif ? 'Aktif' : 'Pasif'" /></template>
        <template #eylem="{ satir }">
          <Dugme tur="bag" @click="duzenleAc(satir)">Düzenle</Dugme>
          <Dugme tur="bag" :dikkat="satir.aktif" :pasif="degisen === satir.id" @click="aktifDegistir(satir)">{{ satir.aktif ? 'Pasifleştir' : 'Aktifleştir' }}</Dugme>
        </template>
      </Tablo>
    </Bolum>

    <Cekmece :acik="formAcik" :baslik="duzenlenenId ? 'Logo Düzenle' : 'Yeni Logo'" kilitli @kapat="kapatIstegi">
      <Izgara duzen="yigin">
        <Alan v-model="form.ad" etiket="Ad *" yer="Logo adı" />
        <DosyaSec :model-value="dosya" etiket="PNG Görsel (max 336×336 px, ≤ 1 MB)" kabul="image/png" :hata="yuklemeHatasi" :pasif="kaydediliyor" @update:model-value="dosyaSec" />
        <Medya v-if="onizleme" :kaynak="onizleme" ad="Önizleme" oran="1/1" kucuk />
        <Metin ton="dikkat" kucuk>İnce çizgiler, düşük kontrast ve küçük yazılar termal baskıda iyi sonuç vermeyebilir. Siyah-beyaz veya yüksek kontrastlı görsel kullanın.</Metin>
        <EczaneSponsorTarihAraligi v-model:baslangic="form.baslangic_zamani" :bitis="form.bitis_zamani" baslangic-etiketi="Başlangıç Tarihi *" bitis-etiketi="Bitiş Tarihi *" @update:bitis="bitisDegisti" />
        <Alan v-model="form.gunluk_baski_limiti" tur="sayi" en-az="1" etiket="Günlük Baskı Limiti (kiosk başına)" yer="Boş = sınırsız" />
        <Metin ton="soluk" kucuk>Her bir kioskta, bir takvim günü içinde yapılabilecek en fazla baskı sayısıdır. Boş bırakılırsa sınırsızdır.</Metin>
        <Isaret v-model="form.aktif" anahtar :etiket="form.aktif ? 'Aktif' : 'Pasif'" />
        <Bolum baslik="Hedef">
          <EczaneSponsorHedefleme v-model:eczaneler="form.hedef_eczaneler" v-model:iller="form.hedef_iller" v-model:ilceler="form.hedef_ilceler" v-model:bolgeler="form.hedef_bolgeler"
            :ilce-detaylari="ilceDetaylari" bos-aciklama="Hedef seçilmezse logo tüm kiosklara dağıtılır." />
        </Bolum>
      </Izgara>
      <template #eylemler>
        <Dugme :pasif="kaydediliyor" @click="kapatIstegi">İptal</Dugme>
        <Dugme tur="ana" :bekliyor="kaydediliyor" @click="kaydet">{{ kaydediliyor ? 'Kaydediliyor…' : 'Kaydet' }}</Dugme>
      </template>
    </Cekmece>

    <Pencere :acik="vazgecAcik" baslik="Kaydedilmemiş değişiklikler" kilitli>
      <Metin>Formda kaydedilmemiş değişiklikler var. Kapatırsanız bu değişiklikler kaybolacak.</Metin>
      <template #eylemler>
        <Dugme @click="vazgecAcik = false">Düzenlemeye dön</Dugme>
        <Dugme tur="ana" @click="kapat">Değişiklikleri at</Dugme>
      </template>
    </Pencere>
  </SayfaListe>
</template>
