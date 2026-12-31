<script setup>
import { onMounted } from 'vue';
import {
  Adimlar, Alan, AramaliSecim, BilgiListesi, Bolum, BuyukSayi, Cekmece, DosyaSec, Dugme, Durum, EczaneSponsorHedefleme,
  EczaneSponsorTarihAraligi, EczaneSponsorUrunSeridi, Etiket, Isaret, Izgara, Medya, Metin, OzetSatiri, Pencere, SayfaListe, Secim, SutunGrafik, Tablo,
} from '@/ui';
import {
  ADIMLAR, FILTRELER, GORSEL, KUTU_SAYISI, MAX_URUN, aktifUrunSayisi, durum, hedeflemeMetni, ilkGorsel, useUrunSponsorluklari,
} from '../composables/useUrunSponsorluklari';
import { gunEtiketi, sayi, tarihYaz, yuzde } from '../composables/eczaneSponsor';

const {
  kayitlar, yukleniyor, hata, arama, filtre, yenile, filtrelenmis, bosMetin, ozet,
  etkenMaddeler, lookupYukleniyor,
  form, cekmece, duzenlenenId, adim, kaydediliyor, adimHatasiMetni, ilceDetaylari, yeniAc, duzenleAc,
  gorselSec, urunEkle, urunTasi, urunKaldir, ileri, geri, adimaGit, kaydet, onizlemeUrunu, ozetBilgileri,
  degisen, aktiflikDegistir, silinecek, siliniyor, silOnayla,
  rapor, raporAc, raporKapat, grafik, raporExcel,
} = useUrunSponsorluklari();
const { acik: formAcik, vazgecAcik, kapat: formKapat, kapatIstegi } = cekmece;

const KABUL = GORSEL.tipler.join(',');
const SUTUNLAR = [
  { anahtar: 'gorsel', ad: 'Görsel' },
  { anahtar: 'name', ad: 'Ürün Sponsorluğu' },
  { anahtar: 'tarih', ad: 'Tarih Aralığı', yaz: (c) => `${tarihYaz(c.start_at)} → ${tarihYaz(c.end_at)}` },
  { anahtar: 'hedef', ad: 'Hedefleme', yaz: hedeflemeMetni },
  { anahtar: 'gosterim', ad: 'Gösterim', sag: true },
  { anahtar: 'tiklama', ad: 'Tıklama', sag: true },
  { anahtar: 'durum', ad: 'Durum' },
];
const SERILER = [{ anahtar: 'gosterim', ad: 'Gösterim', renk: 'vurgu' }, { anahtar: 'tiklama', ad: 'Tıklama', renk: 'dikkat-2' }];
const URUN_SUTUNLARI = [
  { anahtar: 'ad', ad: 'Ürün', vurgu: true },
  { anahtar: 'secilme', ad: 'Kutuya giriş', sag: true, yaz: (u) => sayi(u.secilme) },
  { anahtar: 'gosterim', ad: 'Gösterim', sag: true, yaz: (u) => sayi(u.gosterim) },
  { anahtar: 'eslesme', ad: 'Eşleşmeyle', sag: true, yaz: (u) => sayi(u.eslesme) },
  { anahtar: 'tiklama', ad: 'Tıklama', sag: true, yaz: (u) => sayi(u.tiklama) },
];
const ECZANE_SUTUNLARI = [
  { anahtar: 'ad', ad: 'Eczane', vurgu: true }, { anahtar: 'il', ad: 'İl' },
  { anahtar: 'gosterim', ad: 'Gösterim', sag: true, yaz: (e) => sayi(e.gosterim) },
  { anahtar: 'tiklama', ad: 'Tıklama', sag: true, yaz: (e) => sayi(e.tiklama) },
];
const GUN_SUTUNLARI = [
  { anahtar: 'gun', ad: 'Gün', yaz: (g) => gunEtiketi(g.gun) },
  { anahtar: 'gosterim', ad: 'Gösterim', sag: true, yaz: (g) => sayi(g.gosterim) },
  { anahtar: 'tiklama', ad: 'Tıklama', sag: true, yaz: (g) => sayi(g.tiklama) },
];

onMounted(yenile);
</script>

<template>
  <SayfaListe baslik="Ürün Kutucuğu Sponsorluk" alt="Eczacının QR detayındaki 5 “Sponsorlu” ürün kutusunu tanımlayın; kaç kez gösterildiğini ve tıklandığını izleyin.">
    <template #eylemler><Dugme tur="ana" @click="yeniAc">Yeni Ürün Sponsorluğu</Dugme></template>
    <template #araclar>
      <Alan v-model="arama" tur="arama" etiket="Ara" gizli-etiket yer="Kampanya / sponsor / ürün ara…" />
      <Secim v-model="filtre" :secenekler="FILTRELER" etiket="Durum filtresi" />
    </template>
    <template #serit><OzetSatiri :ogeler="ozet" /></template>

    <Bolum baslik="Ürün sponsorlukları">
      <Durum v-if="hata && !kayitlar.length" tur="hata" :metin="hata"><Dugme @click="yenile">Tekrar dene</Dugme></Durum>
      <Tablo v-else etiket="Ürün kutucuğu sponsorlukları" :sutunlar="SUTUNLAR" :satirlar="filtrelenmis" :yukleniyor="yukleniyor" :bos="bosMetin">
        <template #hucre-gorsel="{ satir }"><Medya :kaynak="ilkGorsel(satir)" :ad="satir.name" oran="1/1" kucuk /></template>
        <template #hucre-name="{ satir }">
          <Metin kalin>{{ satir.name }}</Metin>
          <Metin ton="soluk" kucuk>{{ satir.sponsor_adi || 'Sponsor girilmedi' }} · {{ aktifUrunSayisi(satir) }} ürün</Metin>
        </template>
        <template #hucre-gosterim="{ satir }">
          <Metin kalin>{{ sayi(satir.sayac?.gosterim) }}</Metin>
          <Metin ton="soluk" kucuk>kutu payı {{ yuzde(satir.sayac?.kutu_payi) }}</Metin>
          <Metin ton="soluk" kucuk>aday olduğu {{ sayi(satir.sayac?.uygun_oturum) }} QR oturumu</Metin>
        </template>
        <template #hucre-tiklama="{ satir }">
          <Metin kalin>{{ sayi(satir.sayac?.tiklama) }}</Metin>
          <Metin ton="soluk" kucuk>{{ yuzde(satir.sayac?.tiklama_orani) }}</Metin>
        </template>
        <template #hucre-durum="{ satir }"><Etiket :ton="durum(satir).ton" :metin="durum(satir).ad" /></template>
        <template #eylem="{ satir }">
          <Dugme tur="bag" @click="raporAc(satir)">Rapor</Dugme>
          <Dugme tur="bag" @click="duzenleAc(satir)">Düzenle</Dugme>
          <Dugme tur="bag" :pasif="degisen === satir.id" @click="aktiflikDegistir(satir)">{{ satir.is_active ? 'Pasife al' : 'Aktifleştir' }}</Dugme>
          <Dugme tur="bag" dikkat @click="silinecek = satir">Sil</Dugme>
        </template>
      </Tablo>
    </Bolum>

    <Cekmece :acik="formAcik" :baslik="duzenlenenId ? 'Ürün Sponsorluğunu Düzenle' : 'Yeni Ürün Sponsorluğu'" :alt="form.name" kilitli @kapat="kapatIstegi">
      <Izgara duzen="yigin">
        <Adimlar :adimlar="ADIMLAR" :aktif="adim - 1" gecilebilir @sec="(i) => adimaGit(i + 1)" />

        <Izgara v-if="adim === 1" duzen="yigin">
          <Alan v-model="form.name" etiket="Kampanya adı *" yer="Örn. Magnezyum Ocak Kampanyası" />
          <Alan v-model="form.sponsor_adi" etiket="Sponsor firma" yer="Eczacıya gösterilmez" />
          <Isaret v-model="form.is_active" etiket="Sponsorluk aktif" />
          <EczaneSponsorTarihAraligi v-model:baslangic="form.start_at" v-model:bitis="form.end_at" sureli />
          <Metin ton="soluk" kucuk>Eczane paneli sponsorluğudur: tarife ve gösterim sözü yoktur, kiosk ve QR fişinde görünmez. Gösterim (kutu eczacı ekranında en az %50 görünür olarak 1 saniye kaldığında) ve tıklama takip edilir.</Metin>
        </Izgara>

        <Izgara v-if="adim === 2" duzen="yigin">
          <Metin ton="soluk" kucuk>Görsel 3:4 dikey, en az 360×480 piksel (önerilen 720×960), PNG/JPG/WebP ve en fazla 500 KB olmalı. Etken madde seçilirse, kioskun önerisiyle eşleşen oturumlarda ürün öne alınır. Bir sponsor aynı oturumda tek kutu alır; birden fazla ürün sırayla döner.</Metin>
          <Bolum v-for="(u, i) in form.urunler" :key="u.key" :baslik="`Ürün ${i + 1}`" :not="u.aktif ? '' : 'Yayında değil'">
            <template #araclar>
              <Dugme tur="bag" :pasif="i === 0" :aria-label="`Ürün ${i + 1} yukarı taşı`" @click="urunTasi(i, -1)">Yukarı</Dugme>
              <Dugme tur="bag" :pasif="i === form.urunler.length - 1" :aria-label="`Ürün ${i + 1} aşağı taşı`" @click="urunTasi(i, 1)">Aşağı</Dugme>
              <Dugme tur="bag" dikkat :aria-label="`Ürün ${i + 1} kaldır`" @click="urunKaldir(i)">Kaldır</Dugme>
            </template>
            <Izgara duzen="yigin">
              <Medya :kaynak="u.gorsel_url" :ad="u.ad || 'Ürün görseli'" oran="3/4" kucuk />
              <DosyaSec etiket="Ürün görseli *" :kabul="KABUL" :pasif="u.yukleniyor" :hata="u.hata" :aciklama="u.yukleniyor ? 'Yükleniyor…' : ''" @update:model-value="(d) => gorselSec(u, d)" />
              <Alan v-model="u.ad" etiket="Ürün adı *" yer="Örn. Magnezyum 30 Tablet" />
              <AramaliSecim v-model="u.etken_maddeler" coklu etiket="Ürün içeriği etken maddeler" yer="Etken madde ara…" :secenekler="etkenMaddeler" :yukleniyor="lookupYukleniyor" />
              <Isaret v-model="u.aktif" etiket="Ürün yayında" />
            </Izgara>
          </Bolum>
          <Dugme :pasif="form.urunler.length >= MAX_URUN" @click="urunEkle">Ürün Ekle ({{ form.urunler.length }}/{{ MAX_URUN }})</Dugme>
        </Izgara>

        <EczaneSponsorHedefleme v-if="adim === 3" v-model:eczaneler="form.target_pharmacies" v-model:iller="form.target_iller" v-model:ilceler="form.target_ilceler" v-model:bolgeler="form.target_bolgeler"
          :ilce-detaylari="ilceDetaylari" bos-aciklama="En az bir hedef seçin." />

        <Izgara v-if="adim === 4" duzen="yigin">
          <Bolum baslik="Eczacının göreceği şerit" not="QR detayında, etken madde seçiminin altında. Kiosk ekranında ve QR fişinde görünmez.">
            <EczaneSponsorUrunSeridi :urun="onizlemeUrunu" :kutu-sayisi="KUTU_SAYISI" />
          </Bolum>
          <Metin ton="soluk" kucuk>Önerilen etken madde ürünle eşleşirse kutu öne alınır; eşleşmezse kutular sponsorlar arasında eşit paylaştırılır.</Metin>
          <BilgiListesi :ogeler="ozetBilgileri" />
        </Izgara>

        <Metin v-if="adimHatasiMetni" ton="hata">{{ adimHatasiMetni }}</Metin>
      </Izgara>
      <template #eylemler>
        <Metin ton="soluk" kucuk>Adım {{ adim }} / {{ ADIMLAR.length }}</Metin>
        <Dugme :pasif="kaydediliyor" @click="kapatIstegi">İptal</Dugme>
        <Dugme v-if="adim > 1" @click="geri">Geri</Dugme>
        <Dugme v-if="adim < ADIMLAR.length" @click="ileri">İleri</Dugme>
        <Dugme tur="ana" :bekliyor="kaydediliyor" @click="kaydet">{{ kaydediliyor ? 'Kaydediliyor…' : 'Kaydet' }}</Dugme>
      </template>
    </Cekmece>

    <Pencere :acik="vazgecAcik" baslik="Kaydedilmemiş değişiklikler" kilitli>
      <Metin>Formda kaydedilmemiş değişiklikler var. Kapatırsanız bu değişiklikler kaybolacak.</Metin>
      <template #eylemler>
        <Dugme @click="vazgecAcik = false">Düzenlemeye dön</Dugme>
        <Dugme tur="ana" @click="formKapat">Değişiklikleri at</Dugme>
      </template>
    </Pencere>

    <Pencere :acik="!!silinecek" baslik="Ürün kutucuğu sponsorluğunu sil" @kapat="silinecek = null">
      <Metin>“{{ silinecek?.name }}” silinecek. Gösterim kaydı olan sponsorluk silinemez; pasife alabilirsiniz.</Metin>
      <template #eylemler>
        <Dugme :pasif="siliniyor" @click="silinecek = null">Vazgeç</Dugme>
        <Dugme tur="ana" :bekliyor="siliniyor" @click="silOnayla">Sil</Dugme>
      </template>
    </Pencere>

    <Pencere :acik="rapor.acik" :baslik="`Gösterim Raporu · ${rapor.kampanya?.name ?? ''}`" genis @kapat="raporKapat">
      <Durum v-if="rapor.yukleniyor" tur="yukleniyor" metin="Yükleniyor…" />
      <template v-else-if="rapor.veri">
        <Izgara duzen="esit4">
          <BuyukSayi :sayi="sayi(rapor.veri.ozet.gosterim)" ad="Gösterim" alt="eczacı ekranında görünür" />
          <BuyukSayi :sayi="sayi(rapor.veri.ozet.tiklama)" ad="Tıklama" :alt="`oran ${yuzde(rapor.veri.ozet.tiklama_orani)}`" />
          <BuyukSayi :sayi="yuzde(rapor.veri.ozet.kutu_payi)" ad="Kutu payı" :alt="`${sayi(rapor.veri.ozet.secilme)} / ${sayi(rapor.veri.ozet.uygun_oturum)} QR oturumu`" />
          <BuyukSayi :sayi="sayi(rapor.veri.kirilim?.ESLESME)" ad="Eşleşmeyle" :alt="`etken madde eşleşmesi · eşit dağıtımla ${sayi(rapor.veri.kirilim?.DAGITIM)}`" />
        </Izgara>
        <Bolum baslik="Günlük gösterim">
          <SutunGrafik v-if="grafik.length" :seriler="SERILER" :sutunlar="grafik" />
          <Durum v-else metin="Henüz gösterim yok." />
        </Bolum>
        <Bolum baslik="Ürünler">
          <Tablo etiket="Ürünler" anahtar="urun_id" :sutunlar="URUN_SUTUNLARI" :satirlar="rapor.veri.urunler || []" bos="Henüz kayıt yok." />
        </Bolum>
        <Bolum baslik="En çok gösterim alan 10 eczane">
          <Tablo etiket="En çok gösterim alan 10 eczane" anahtar="eczane_id" :sutunlar="ECZANE_SUTUNLARI" :satirlar="rapor.veri.eczaneler || []" bos="Henüz gösterim yok." />
        </Bolum>
        <Bolum v-if="rapor.veri.gunluk?.length" baslik="Günlük tablo">
          <template #araclar><Dugme tur="bag" :aria-expanded="rapor.gunlukTablo" @click="rapor.gunlukTablo = !rapor.gunlukTablo">{{ rapor.gunlukTablo ? 'Gizle' : 'Göster' }}</Dugme></template>
          <Tablo v-if="rapor.gunlukTablo" etiket="Günlük tablo" anahtar="gun" :sutunlar="GUN_SUTUNLARI" :satirlar="rapor.veri.gunluk" />
        </Bolum>
      </template>
      <template #eylemler>
        <Dugme :pasif="!rapor.veri" @click="raporExcel">Excel</Dugme>
        <Dugme @click="raporKapat">Kapat</Dugme>
      </template>
    </Pencere>
  </SayfaListe>
</template>
