<script setup>
import { Alan, AramaliSecim, Bolum, Cekmece, Dugme, Durum, Etiket, Izgara, Metin, SayfaListe, Sayfalama, Tablo, YonetimDestekYazisma } from '@/ui';
import { DURUM_TONU, SAYFA_BOYU, YORUM_EN_COK, useDestekYonetimi } from '../composables/useDestekYonetimi';
import { anYaz } from '../yardimci/zaman';

const {
  talepTurleri, alanlar, durumlar, altKonuSecenekleri, eczaneSecenekleri, filters, clearFilters,
  talepler, listLoading, listTotal, listPage, listeHatasi, loadTalepler,
  detailOpen, detailLoading, detail, yeniYorum, yorumSaving, durumSecilen, durumSaving, ozet, openDetail, closeDetail, sendYorum, changeDurum,
} = useDestekYonetimi();

const SUTUNLAR = [
  { anahtar: 'talep_no', ad: 'No', vurgu: true }, { anahtar: 'eczane_adi', ad: 'Eczane' }, { anahtar: 'olusturan_adi', ad: 'Açan' }, { anahtar: 'talep_turu_ad', ad: 'Tür' },
  { anahtar: 'alan_ad', ad: 'Alan' }, { anahtar: 'alt_konu_ad', ad: 'Alt Konu' }, { anahtar: 'kiosk_ad', ad: 'Kiosk' }, { anahtar: 'durum_ad', ad: 'Durum' },
  { anahtar: 'olusturulma_tarihi', ad: 'Tarih', yaz: (t) => (t.olusturulma_tarihi ? anYaz(t.olusturulma_tarihi) : '') },
  { anahtar: 'son_hareket_tarihi', ad: 'Son Hareket', yaz: (t) => (t.son_hareket_tarihi ? anYaz(t.son_hareket_tarihi) : '') },
];
</script>

<template>
  <SayfaListe baslik="Görüş ve Destek Yönetimi" :alt="`Toplam ${listTotal.toLocaleString('tr-TR')} talep`">
    <template #araclar>
      <Alan v-model="filters.talep_no" tur="arama" etiket="Ticket no" yer="Ticket no..." />
      <AramaliSecim v-model="filters.eczane_id" etiket="Eczane" yer="Eczane filtrele..." :secenekler="eczaneSecenekleri" />
      <Alan v-model="filters.talep_turu_kod" tur="secim" etiket="Tür" yer="Tüm Türler" :secenekler="talepTurleri" />
      <Alan v-model="filters.alan_kod" tur="secim" etiket="Alan" yer="Tüm Alanlar" :secenekler="alanlar" />
      <Alan v-model="filters.alt_konu_kod" tur="secim" etiket="Alt konu" yer="Tüm Alt Konular" :secenekler="altKonuSecenekleri" />
      <Alan v-model="filters.durum_kod" tur="secim" etiket="Durum" yer="Tüm Durumlar" :secenekler="durumlar" />
      <Alan v-model="filters.baslangic_tarihi" tur="tarih" etiket="Başlangıç" :en-cok="filters.bitis_tarihi || undefined" />
      <Alan v-model="filters.bitis_tarihi" tur="tarih" etiket="Bitiş" :en-az="filters.baslangic_tarihi || undefined" />
      <Dugme @click="clearFilters">Temizle</Dugme>
    </template>
    <Bolum baslik="Talepler">
      <Tablo :sutunlar="SUTUNLAR" :satirlar="talepler" :yukleniyor="listLoading" :hata="listeHatasi" bos="Filtrelere uygun talep bulunamadı." etiket="Destek talepleri">
        <template #hucre-durum_ad="{ satir }"><Etiket :ton="DURUM_TONU[satir.durum_kod] || 'notr'" :metin="satir.durum_ad || satir.durum_kod" /></template>
        <template #eylem="{ satir }"><Dugme @click="openDetail(satir)">Aç</Dugme></template>
      </Tablo>
      <Dugme v-if="listeHatasi" @click="loadTalepler">Tekrar dene</Dugme>
      <Sayfalama v-model:sayfa="listPage" :toplam="listTotal" :boyut="SAYFA_BOYU" birim="talep" :pasif="listLoading" />
    </Bolum>

    <Cekmece :acik="detailOpen" :baslik="detail?.talep_no ?? 'Talep'" :alt="ozet" :kilitli="yorumSaving || durumSaving" @kapat="closeDetail">
      <Durum v-if="detailLoading" tur="yukleniyor" metin="Talep yükleniyor." />
      <Izgara v-else-if="detail" duzen="yigin">
        <Izgara duzen="satir"><Etiket :ton="DURUM_TONU[detail.durum_kod] || 'notr'" :metin="detail.durum_ad || detail.durum_kod" /></Izgara>
        <YonetimDestekYazisma :talep="detail" />
        <template v-if="detail.durum_kod !== 'KAPATILDI'">
          <Alan v-model="yeniYorum" tur="uzun" :satir="3" :etiket="`Yorum Ekle (${yeniYorum.length}/${YORUM_EN_COK})`" yer="Yanıtınızı yazın..." :pasif="yorumSaving" />
          <Izgara duzen="satir"><Dugme tur="ana" :pasif="!yeniYorum.trim()" :bekliyor="yorumSaving" @click="sendYorum">{{ yorumSaving ? 'Gönderiliyor...' : 'Yorum Gönder' }}</Dugme></Izgara>
        </template>
        <Metin v-else ton="soluk">Kapatılan talebe yorum eklenemez.</Metin>
        <Izgara duzen="satir">
          <Alan v-model="durumSecilen" tur="secim" etiket="Durum Değiştir" :secenekler="durumlar" :pasif="durumSaving" />
          <Dugme tur="ana" :pasif="durumSecilen === detail.durum_kod" :bekliyor="durumSaving" @click="changeDurum">Kaydet</Dugme>
        </Izgara>
      </Izgara>
    </Cekmece>
  </SayfaListe>
</template>
