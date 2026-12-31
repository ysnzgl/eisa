<script setup>
/** Yalnız geliştirmede açılan bileşen kataloğu. Yeni ekran yazmadan önce buradan bileşen seçilir. */
import { ref } from 'vue';
import {
  AcilirMenu, Adimlar, Alan, Anahtar, AramaliSecim, BilgiListesi, Bolum, BuyukSayi, Cekmece, Dagilim, DonemGezgini, DosyaSec, Dugme, Durum, Etiket, Isaret, Izgara, KisaBilgi, Medya, Metin, NoktaAlani, OzetSatiri, Pencere, Rozet,
  SatirListesi, SayfaPano, Sayfalama, Sayi, Secim, SecimKutulari, SiralamaCetveli, SutunGrafik, Tablo, Takvim, UyariSeridi,
} from '@/ui';

const isaret = ref(true), tekSecim = ref(null), cokSecim = ref([]), dosya = ref(null), sayfa = ref(1);
const sehirler = [{ deger: 34, ad: 'İstanbul', alt: 'Marmara' }, { deger: 6, ad: 'Ankara', alt: 'İç Anadolu' }, { deger: 35, ad: 'İzmir', alt: 'Ege' }];

const metin = ref(''), secim = ref('bir'), kutular = ref([1]), sayi = ref(128), cekmece = ref(false), pencere = ref(false), duzen = ref('zaman');
const noktalar = Array.from({ length: 24 }, (_, i) => ({ id: i, renk: ['dolu', 'halka', 'dikkat', 'dikkat-halka', 'sonuk'][i % 5], etiket: `Örnek ${i + 1}`, saat: 9 + (i * 7) % 10, serit: i % 2, sutun: i % 7, grup: ['İstanbul', 'Ankara', 'İzmir'][i % 3] }));
const gunler = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'].map((g, i) => ({ etiket: g, baslik: g, degerler: { a: 4 + i * 2, b: 2 + i } }));
const satirlar = [{ id: 1, ad: 'Giriş kiosku', durum: 'Çevrimiçi', sayi: 42 }, { id: 2, ad: 'Kasa yanı', durum: 'Çevrimdışı', sayi: 17 }];
</script>

<template>
  <SayfaPano baslik="Bileşen kataloğu" alt="Bütün ekranlar yalnız bu bileşenlerle kurulur.">
    <template #eylemler><Dugme>Dugme</Dugme><Dugme tur="ana">Dugme ana</Dugme><AcilirMenu etiket="AcilirMenu" :ogeler="[{ ad: 'Birinci' }, { ad: 'İkinci', rozet: 3 }]" /></template>
    <template #araclar><Secim v-model="duzen" etiket="NoktaAlani düzeni" :secenekler="[{ deger: 'zaman', ad: 'zaman' }, { deger: 'sutun', ad: 'sutun' }, { deger: 'grup', ad: 'grup' }]" /><Alan v-model="metin" etiket="Alan arama" gizli-etiket tur="arama" yer="Alan arama" /><DonemGezgini ad="DonemGezgini" /></template>
    <template #araclarSag><Anahtar :ogeler="[{ renk: 'dolu', ad: 'dolu' }, { renk: 'halka', ad: 'halka' }, { renk: 'dikkat', ad: 'dikkat' }, { renk: 'dikkat-halka', ad: 'dikkat-halka' }, { renk: 'sonuk', ad: 'sonuk' }]" /></template>
    <template #sahne><NoktaAlani :noktalar="noktalar" :duzen="duzen" :seritler="[{ id: 0, ad: 'Giriş' }, { id: 1, ad: 'Kasa', son: 14, not: 'Bağlantı yok' }]" :sutunlar="gunler" :simdi="16" etiket="Örnek noktalar"><template #balon="{ nokta }"><KisaBilgi :baslik="nokta.etiket" :satirlar="['Açıklama satırı']" /></template></NoktaAlani></template>
    <template #serit><UyariSeridi metin="UyariSeridi"><Dugme tur="bag">Dugme bag</Dugme></UyariSeridi><OzetSatiri :ogeler="[{ id: 1, ad: 'OzetSatiri', sayi: 128 }, { id: 2, ad: 'Tıklanır', sayi: 12, alt: '2 kiosk çevrimdışı', dikkat: true, tiklanir: true }]" /></template>
    <Izgara>
      <Bolum baslik="Form: Alan, SecimKutulari"><Izgara duzen="yigin"><Alan v-model="metin" etiket="Metin" /><Alan v-model="metin" etiket="Hatalı alan" hata="Bu alan boş bırakılamaz." /><Alan tur="tarih" etiket="Tarih" /><Alan v-model="secim" tur="secim" etiket="Seçim" :secenekler="[{ deger: 'bir', ad: 'Bir' }, { deger: 'iki', ad: 'İki' }]" /><Alan tur="uzun" etiket="Uzun metin" /><SecimKutulari v-model="kutular" etiket="SecimKutulari" :ogeler="[{ id: 1, ad: 'Magnezyum' }, { id: 2, ad: 'Çinko' }]" /></Izgara></Bolum>
      <Bolum baslik="Durum, Sayi, Rozet, pencereler"><Izgara duzen="yigin"><Durum tur="yukleniyor" metin="Yükleniyor" /><Durum metin="Kayıt yok." /><Durum tur="hata" metin="Veri alınamadı."><Dugme>Tekrar dene</Dugme></Durum><Izgara duzen="satir"><Dugme @click="sayi++">Artır</Dugme><Sayi :deger="sayi" /><Rozet :sayi="3" /></Izgara><Izgara duzen="satir"><Dugme @click="cekmece = true">Cekmece</Dugme><Dugme @click="pencere = true">Pencere</Dugme></Izgara></Izgara></Bolum>
      <Bolum baslik="SutunGrafik"><SutunGrafik yigin :seriler="[{ anahtar: 'a', ad: 'Satış', renk: 'vurgu' }, { anahtar: 'b', ad: 'Bekleyen', renk: 'dikkat-2' }]" :sutunlar="gunler" /></Bolum>
      <Dagilim baslik="Dagilim" :satirlar="[{ ad: 'Bağışıklık', sayi: 84 }, { ad: 'Uyku', sayi: 61 }, { ad: 'Enerji', sayi: 40 }]" />
      <Bolum baslik="Tablo"><Tablo etiket="Örnek" :sutunlar="[{ anahtar: 'ad', ad: 'Kiosk', vurgu: true }, { anahtar: 'durum', ad: 'Durum', dikkat: (s) => s.id === 2 }, { anahtar: 'sayi', ad: 'Danışma', sag: true }]" :satirlar="satirlar"><template #eylem><Dugme>Düzenle</Dugme></template></Tablo></Bolum>
      <Bolum baslik="Takvim"><Takvim ay="2026-12" bugun="2026-12-01" :secili="['2026-12-04']" /></Bolum>
      <Bolum baslik="Etiket, Metin, Isaret, Adimlar"><Izgara duzen="yigin"><Izgara duzen="satir"><Etiket metin="Notr" /><Etiket ton="olumlu" metin="Ödendi" /><Etiket ton="dikkat" metin="Bekliyor" /><Etiket ton="tehlike" metin="Gecikti" /><Etiket ton="vurgu" metin="Yayında" /></Izgara><Metin>Düz metin</Metin><Metin ton="soluk" kucuk>Soluk küçük metin</Metin><Metin ton="dikkat">Dikkat kutusu</Metin><Isaret v-model="isaret" etiket="Isaret" aciklama="Açıklama satırı" /><Isaret v-model="isaret" anahtar etiket="Isaret anahtar" /><Adimlar :adimlar="['Bilgiler', 'Medya', 'Hedefleme']" :aktif="1" /></Izgara></Bolum>
      <Bolum baslik="AramaliSecim, DosyaSec, Sayfalama, Medya"><Izgara duzen="yigin"><AramaliSecim v-model="tekSecim" etiket="AramaliSecim" :secenekler="sehirler" /><AramaliSecim v-model="cokSecim" coklu etiket="AramaliSecim coklu" :secenekler="sehirler" /><DosyaSec v-model="dosya" etiket="DosyaSec" aciklama="PNG ya da JPG, en çok 500 KB" /><Sayfalama v-model:sayfa="sayfa" :toplam="240" /><Medya ad="Önizleme yok" kucuk /></Izgara></Bolum>
      <Bolum baslik="SatirListesi"><SatirListesi :ogeler="[{ id: 1, on: '14:20', baslik: 'Uyku', alt: '35-44, Kadın', son: 'Yayında' }]"><template #eylem><Dugme>Aç</Dugme></template></SatirListesi></Bolum>
      <Bolum baslik="BuyukSayi, SiralamaCetveli"><BuyukSayi :sayi="42" ad="danışma satışla bitti" /><SiralamaCetveli ad="Satışta" :sira="7" :toplam="54" /></Bolum>
      <Bolum baslik="BilgiListesi"><BilgiListesi :ogeler="[{ ad: 'Yaş', deger: '35-44' }, { ad: 'Kiosk', deger: 'Giriş kiosku' }]" /></Bolum>
    </Izgara>
    <Cekmece :acik="cekmece" baslik="Cekmece" alt="Kayıt ayrıntısı ve düzenleme" @kapat="cekmece = false"><Alan etiket="Ad" /><template #eylemler><Dugme tur="ana" @click="cekmece = false">Kaydet</Dugme></template></Cekmece>
    <Pencere :acik="pencere" baslik="Pencere" @kapat="pencere = false"><Durum metin="Onay ve kısa bilgiler." /><template #eylemler><Dugme tur="ana" @click="pencere = false">Tamam</Dugme></template></Pencere>
  </SayfaPano>
</template>
