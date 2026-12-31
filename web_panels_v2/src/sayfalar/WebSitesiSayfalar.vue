<script setup>
import { Alan, Bolum, Dugme, Etiket, Metin, OzetSatiri, Pencere, SayfaListe, Tablo, WebSitesiOnay } from '@/ui';
import { durumBilgisi, korumaliMi, sayfaYolu, useWebSitesiSayfalar } from '../composables/useWebSitesiSayfalar';
import { AYRILMIS_SLUGLAR, tarihFormat } from '../composables/webSitesiForm';
import { siteyiOnizle } from '../composables/webSitesiOrtak';

const { sayfalar, yukleniyor, arama, onizlenen, filtreli, ozet, formAcik, kaydediliyor, form, hata, yukle, onizle, yeniAc, slugYaz, olustur, sil } = useWebSitesiSayfalar();
const SUTUNLAR = [
  { anahtar: 'baslik', ad: 'Sayfa' }, { anahtar: 'durum', ad: 'Durum' },
  { anahtar: 'yayin_tarihi', ad: 'Son Yayın', yaz: (s) => tarihFormat(s.yayin_tarihi) },
  { anahtar: 'guncellenme_tarihi', ad: 'Son Güncelleme', yaz: (s) => tarihFormat(s.guncellenme_tarihi) },
];
</script>

<template>
  <SayfaListe baslik="Sayfalar" alt="eisa.com.tr sayfalarını blok blok düzenleyin, önizleyin ve yayınlayın.">
    <template #eylemler>
      <Dugme @click="siteyiOnizle()">Önizle</Dugme>
      <Dugme :bekliyor="yukleniyor" @click="yukle">Yenile</Dugme>
      <Dugme tur="ana" @click="yeniAc">Yeni Sayfa</Dugme>
    </template>
    <template #araclar>
      <Alan v-model="arama" tur="arama" etiket="Sayfa ara" gizli-etiket yer="Başlık veya adres ara…" />
    </template>
    <OzetSatiri :ogeler="ozet" />
    <Bolum :baslik="`Sayfalar (${filtreli.length})`">
      <Tablo :sutunlar="SUTUNLAR" :satirlar="filtreli" :yukleniyor="yukleniyor" etiket="Sayfalar" bos="Kayıt bulunamadı">
        <template #hucre-baslik="{ satir }">
          <Metin kalin>{{ satir.baslik }}</Metin>
          <Metin ton="soluk" kucuk>{{ sayfaYolu(satir) }}</Metin>
          <Etiket v-if="korumaliMi(satir)" metin="Sistem sayfası" />
        </template>
        <template #hucre-durum="{ satir }">
          <Etiket :metin="durumBilgisi(satir.durum).etiket" :ton="durumBilgisi(satir.durum).ton" />
          <Etiket v-if="satir.taslak_degisti" metin="Yayınlanmamış değişiklik" ton="dikkat" />
        </template>
        <template #eylem="{ satir }">
          <Dugme tur="bag" :bekliyor="onizlenen === satir.id" :aria-label="`${satir.baslik} önizle`" @click="onizle(satir)">Önizle</Dugme>
          <Dugme tur="bag" :to="`/admin/web-sitesi/sayfalar/${satir.id}`">Düzenle</Dugme>
          <Dugme tur="bag" dikkat :pasif="korumaliMi(satir)" :aria-label="korumaliMi(satir) ? 'Sistem sayfası silinemez' : `${satir.baslik} sil`" @click="sil(satir)">Sil</Dugme>
        </template>
      </Tablo>
    </Bolum>

    <Pencere :acik="formAcik" baslik="Yeni Sayfa" @kapat="formAcik = false">
      <Alan v-model="form.baslik" etiket="Başlık" :hata="hata('baslik')" odaklan @keydown.enter="olustur" />
      <Alan :model-value="form.slug" etiket="Adres (slug)" :hata="hata('slug')" @update:model-value="slugYaz" @keydown.enter="olustur" />
      <Metin ton="soluk" kucuk>eisa.com.tr/{{ form.slug }} · Başlıktan otomatik üretilir. Ayrılmış adresler: {{ AYRILMIS_SLUGLAR.join(', ') }}.</Metin>
      <Metin ton="soluk" kucuk>Sayfa taslak olarak oluşturulur; blokları ekledikten sonra yayınlayabilirsiniz.</Metin>
      <template #eylemler>
        <Dugme @click="formAcik = false">Vazgeç</Dugme>
        <Dugme tur="ana" :bekliyor="kaydediliyor" @click="olustur">Oluştur ve Düzenle</Dugme>
      </template>
    </Pencere>
    <WebSitesiOnay />
  </SayfaListe>
</template>
