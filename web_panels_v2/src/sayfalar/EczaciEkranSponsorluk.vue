<script setup>
import { onMounted } from 'vue';
import {
  Alan, Bolum, BuyukSayi, Cekmece, DosyaSec, Dugme, Durum, EczaneSponsorHedefleme, EczaneSponsorTarihAraligi, Etiket,
  Isaret, Izgara, Medya, Metin, Pencere, SayfaListe, SutunGrafik, Tablo,
} from '@/ui';
import { SURE_SECENEKLERI, hedefOzeti, useEczaciEkranSponsorluk } from '../composables/useEczaciEkranSponsorluk';
import { gunEtiketi, sayi, tarihSaatYaz } from '../composables/eczaneSponsor';

const {
  kampanyalar, yukleniyor, hata, yukle,
  form, cekmece, duzenlenenId, ilceDetaylari, kaydediliyor, gorselYukleniyor, formHatasi, yeniAc, duzenleAc, gorselSec, gorselKaldir, kaydet,
  silinecek, siliniyor, silOnayla,
  rapor, raporAc, raporKapat, grafik, raporExcel,
} = useEczaciEkranSponsorluk();
const { acik: formAcik, vazgecAcik, kapat: formKapat, kapatIstegi } = cekmece;

const SUTUNLAR = [
  { anahtar: 'gorsel', ad: 'Görsel' },
  { anahtar: 'name', ad: 'Kampanya Adı', vurgu: true },
  { anahtar: 'start_at', ad: 'Başlangıç', yaz: (c) => tarihSaatYaz(c.start_at) },
  { anahtar: 'end_at', ad: 'Bitiş', yaz: (c) => tarihSaatYaz(c.end_at) },
  { anahtar: 'duration_seconds', ad: 'Süre', yaz: (c) => `${c.duration_seconds} sn` },
  { anahtar: 'hedef', ad: 'Hedef', yaz: hedefOzeti },
  { anahtar: 'gosterim', ad: 'Gösterim', sag: true },
  { anahtar: 'durum', ad: 'Durum' },
];
const SERILER = [{ anahtar: 'serit', ad: 'Üst şerit', renk: 'vurgu' }, { anahtar: 'bekleme', ad: 'Bekleme ekranı', renk: 'soluk' }];
const ECZANE_SUTUNLARI = [
  { anahtar: 'ad', ad: 'Eczane', vurgu: true }, { anahtar: 'il', ad: 'İl' },
  { anahtar: 'serit', ad: 'Üst şerit', sag: true, yaz: (e) => sayi(e.serit) },
  { anahtar: 'bekleme', ad: 'Bekleme', sag: true, yaz: (e) => sayi(e.bekleme) },
  { anahtar: 'toplam', ad: 'Toplam', sag: true, vurgu: true, yaz: (e) => sayi(e.toplam) },
];
const GUN_SUTUNLARI = [
  { anahtar: 'gun', ad: 'Gün', yaz: (g) => gunEtiketi(g.gun) },
  { anahtar: 'serit', ad: 'Üst şerit', sag: true, yaz: (g) => sayi(g.serit) },
  { anahtar: 'bekleme', ad: 'Bekleme', sag: true, yaz: (g) => sayi(g.bekleme) },
  { anahtar: 'toplam', ad: 'Toplam', sag: true, yaz: (g) => sayi(g.toplam) },
];

onMounted(yukle);
</script>

<template>
  <SayfaListe baslik="Eczacı Paneli Kampanyaları" alt="Eczacı panelinde gösterilen kampanyalar. Kiosk playlist sisteminden bağımsızdır; gösterim sözü verilmez, kaç kez gösterildiği takip edilir.">
    <template #eylemler><Dugme tur="ana" @click="yeniAc">Yeni Kampanya</Dugme></template>

    <Bolum baslik="Kampanyalar">
      <Durum v-if="hata && !kampanyalar.length" tur="hata" :metin="hata"><Dugme @click="yukle">Tekrar dene</Dugme></Durum>
      <Tablo v-else etiket="Eczacı paneli kampanyaları" :sutunlar="SUTUNLAR" :satirlar="kampanyalar" :yukleniyor="yukleniyor" bos="Henüz kampanya yok.">
        <template #hucre-gorsel="{ satir }"><Medya :kaynak="satir.media_url" :ad="satir.name" kucuk /></template>
        <template #hucre-gosterim="{ satir }">
          <Metin kalin>{{ sayi(satir.gosterim?.toplam) }}</Metin>
          <Metin ton="soluk" kucuk>son 7 gün {{ sayi(satir.gosterim?.son_7_gun) }}</Metin>
          <Metin ton="soluk" kucuk>Üst şerit {{ sayi(satir.gosterim?.serit) }} · Bekleme ekranı {{ sayi(satir.gosterim?.bekleme) }}</Metin>
        </template>
        <template #hucre-durum="{ satir }"><Etiket :ton="satir.is_active ? 'olumlu' : 'notr'" :metin="satir.is_active ? 'Aktif' : 'Pasif'" /></template>
        <template #eylem="{ satir }">
          <Dugme tur="bag" @click="raporAc(satir)">Gösterim raporu</Dugme>
          <Dugme tur="bag" @click="duzenleAc(satir)">Düzenle</Dugme>
          <Dugme tur="bag" dikkat @click="silinecek = satir">Sil</Dugme>
        </template>
      </Tablo>
    </Bolum>

    <Cekmece :acik="formAcik" :baslik="duzenlenenId ? 'Kampanya Düzenle' : 'Yeni Kampanya'" kilitli @kapat="kapatIstegi">
      <Izgara duzen="yigin">
        <Alan v-model="form.name" etiket="Kampanya Adı *" yer="Kampanya adı" />
        <Izgara v-if="form.media_url" duzen="yigin">
          <Medya :kaynak="form.media_url" ad="Önizleme" />
          <Dugme dikkat @click="gorselKaldir">Kaldır</Dugme>
        </Izgara>
        <DosyaSec v-else etiket="Yatay Görsel *" kabul="image/*" :pasif="gorselYukleniyor || kaydediliyor" :aciklama="gorselYukleniyor ? 'Görsel yükleniyor…' : 'Görsel seçin; seçince hemen yüklenir.'" @update:model-value="gorselSec" />
        <EczaneSponsorTarihAraligi v-model:baslangic="form.start_at" v-model:bitis="form.end_at" />
        <Alan v-model="form.duration_seconds" tur="secim" etiket="Gösterim Süresi" :secenekler="SURE_SECENEKLERI" />
        <Isaret v-model="form.is_active" etiket="Aktif" />
        <EczaneSponsorHedefleme v-model:eczaneler="form.target_pharmacies" v-model:iller="form.target_iller" v-model:ilceler="form.target_ilceler" v-model:bolgeler="form.target_bolgeler"
          :ilce-detaylari="ilceDetaylari" bos-aciklama="En az bir hedef seçin." />
        <Metin v-if="formHatasi" ton="hata">{{ formHatasi }}</Metin>
      </Izgara>
      <template #eylemler>
        <Dugme :pasif="kaydediliyor" @click="kapatIstegi">İptal</Dugme>
        <Dugme tur="ana" :bekliyor="kaydediliyor" :pasif="gorselYukleniyor" @click="kaydet">{{ kaydediliyor ? 'Kaydediliyor…' : 'Kaydet' }}</Dugme>
      </template>
    </Cekmece>

    <Pencere :acik="vazgecAcik" baslik="Kaydedilmemiş değişiklikler" kilitli>
      <Metin>Formda kaydedilmemiş değişiklikler var. Kapatırsanız bu değişiklikler kaybolacak.</Metin>
      <template #eylemler>
        <Dugme @click="vazgecAcik = false">Düzenlemeye dön</Dugme>
        <Dugme tur="ana" @click="formKapat">Değişiklikleri at</Dugme>
      </template>
    </Pencere>

    <Pencere :acik="!!silinecek" baslik="Kampanya Sil" @kapat="silinecek = null">
      <Metin>"{{ silinecek?.name }}" kampanyası kalıcı olarak silinecek.</Metin>
      <template #eylemler>
        <Dugme :pasif="siliniyor" @click="silinecek = null">Vazgeç</Dugme>
        <Dugme tur="ana" :bekliyor="siliniyor" @click="silOnayla">Evet, Sil</Dugme>
      </template>
    </Pencere>

    <Pencere :acik="rapor.acik" :baslik="`Gösterim Raporu · ${rapor.kampanya?.name ?? ''}`" genis @kapat="raporKapat">
      <Durum v-if="rapor.yukleniyor" tur="yukleniyor" metin="Yükleniyor…" />
      <template v-else-if="rapor.veri">
        <Izgara duzen="esit4">
          <BuyukSayi :sayi="sayi(rapor.veri.ozet.toplam)" ad="Toplam gösterim" :alt="`${sayi(rapor.veri.ozet.eczane_sayisi)} eczanede`" />
          <BuyukSayi :sayi="sayi(rapor.veri.ozet.serit)" ad="Üst şerit" alt="sayfa üstündeki şerit" />
          <BuyukSayi :sayi="sayi(rapor.veri.ozet.bekleme)" ad="Bekleme ekranı" alt="90 sn işlem yapılmayınca" />
          <BuyukSayi :sayi="sayi(rapor.veri.ozet.son_7_gun)" ad="Son 7 gün" alt="toplam gösterim" />
        </Izgara>
        <Bolum baslik="Günlük gösterim">
          <SutunGrafik v-if="grafik.length" :seriler="SERILER" :sutunlar="grafik" yigin />
          <Durum v-else metin="Henüz gösterim yok." />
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
