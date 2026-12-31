<script setup>
import { AramaliSecim, Alan, BilgiListesi, Bolum, Cekmece, Dugme, Durum, EczaciYazisma, Etiket, Izgara, Metin, SayfaListe, Sayfalama, Secim, Tablo } from '@/ui';
import { ACIKLAMA_SINIRI, DURUM_TONU, useEczaciDestek } from '../composables/eczaciDestek';
import { fmtDT } from '../composables/useActivityFormatters';

const {
  talepTurleri, alanlar, alanAltKonulari, talepler, yukleniyor, filtre, toplam, sayfa, sayfaSec, kioskSecenekleri,
  formAcik, gonderiliyor, form, kioskGoster, kioskZorunlu, formuAc, gonder,
  ayrintiAcik, ayrintiYukleniyor, ayrinti, yorum, yorumGonderiliyor, ayrintiAc, yorumGonder, mesajlar,
} = useEczaciDestek();

const FILTRELER = [{ deger: 'acik', ad: 'Açık' }, { deger: 'kapali', ad: 'Kapalı' }, { deger: '', ad: 'Tümü' }];
const SUTUNLAR = [
  { anahtar: 'talep_no', ad: 'No', vurgu: true }, { anahtar: 'talep_turu_ad', ad: 'Tür' }, { anahtar: 'alan_ad', ad: 'Alan' }, { anahtar: 'alt_konu_ad', ad: 'Alt Konu' },
  { anahtar: 'kiosk_ad', ad: 'Kiosk' }, { anahtar: 'durum', ad: 'Durum' }, { anahtar: 'olusturan_adi', ad: 'Açan' },
  { anahtar: 'tarih', ad: 'Tarih', yaz: (s) => fmtDT(s.olusturulma_tarihi) }, { anahtar: 'son', ad: 'Son Hareket', yaz: (s) => fmtDT(s.son_hareket_tarihi) },
];
</script>

<template>
  <SayfaListe baslik="Görüş ve Destek" alt="Görüşleriniz e-isa'yı her gün daha iyi hâle getiriyor. Paylaştığınız her öneri ve bildirimi dikkatle değerlendiriyor, katkılarınızla birlikte gelişiyoruz.">
    <template #eylemler><Dugme tur="ana" @click="formuAc">Yeni Talep</Dugme></template>
    <template #araclar><Secim v-model="filtre" :secenekler="FILTRELER" etiket="Talep durumu" /></template>

    <Bolum baslik="Taleplerim">
      <Tablo etiket="Taleplerim" :sutunlar="SUTUNLAR" :satirlar="talepler" :yukleniyor="yukleniyor" bos="Henüz bir talebiniz bulunmuyor.">
        <template #hucre-durum="{ satir }"><Etiket :metin="satir.durum_ad || 'Yok'" :ton="DURUM_TONU[satir.durum_kod] || 'notr'" /></template>
        <template #eylem="{ satir }"><Dugme @click="ayrintiAc(satir)">Aç</Dugme></template>
      </Tablo>
    </Bolum>
    <Sayfalama :sayfa="sayfa" :toplam="toplam" :boyut="20" birim="talep" :pasif="yukleniyor" @update:sayfa="sayfaSec" />

    <Cekmece :acik="formAcik" baslik="Yeni Talep Oluştur" alt="Yıldızlı alanlar zorunludur." :kilitli="gonderiliyor" @kapat="formAcik = false">
      <Izgara duzen="yigin">
        <Alan v-model="form.talep_turu_id" tur="secim" etiket="Talep Türü *" yer="Seçin..." :secenekler="talepTurleri" />
        <Alan v-model="form.alan_id" tur="secim" etiket="İlgili Alan *" yer="Seçin..." :secenekler="alanlar" />
        <Alan v-model="form.alt_konu_id" tur="secim" etiket="Alt Konu *" :yer="form.alan_id ? 'Seçin...' : 'Önce alan seçin'" :secenekler="alanAltKonulari" :pasif="!form.alan_id" />
        <AramaliSecim v-if="kioskGoster" v-model="form.kiosk_id" :secenekler="kioskSecenekleri" :etiket="kioskZorunlu ? 'İlgili Kiosk *' : 'İlgili Kiosk (opsiyonel)'" yer="Kiosk ara..." />
        <Alan v-model="form.aciklama" tur="uzun" :satir="4" :etiket="`Açıklama * ${form.aciklama.length}/${ACIKLAMA_SINIRI}`" yer="Talebinizi detaylıca açıklayın..." />
        <Metin v-if="form.aciklama.length >= ACIKLAMA_SINIRI - 50" ton="dikkat" kucuk>{{ ACIKLAMA_SINIRI - form.aciklama.length }} karakter kaldı.</Metin>
              </Izgara>
      <template #eylemler>
        <Dugme tur="ana" :bekliyor="gonderiliyor" @click="gonder">{{ gonderiliyor ? 'Gönderiliyor...' : 'Talebi Gönder' }}</Dugme>
        <Dugme :pasif="gonderiliyor" @click="formAcik = false">İptal</Dugme>
      </template>
    </Cekmece>

    <Cekmece :acik="ayrintiAcik" :baslik="ayrinti?.talep_no ?? '...'" :alt="ayrinti ? [ayrinti.talep_turu_ad, ayrinti.alan_ad, ayrinti.alt_konu_ad].filter(Boolean).join(' · ') : ''" @kapat="ayrintiAcik = false">
      <Durum v-if="ayrintiYukleniyor" tur="yukleniyor" metin="Talep açılıyor" />
      <Izgara v-else-if="ayrinti" duzen="yigin">
        <BilgiListesi :ogeler="[{ ad: 'Durum', deger: ayrinti.durum_ad }, { ad: 'Kiosk', deger: ayrinti.kiosk_ad }]" />
        <EczaciYazisma :mesajlar="mesajlar" />
        <Metin v-if="ayrinti.durum_kod === 'KAPATILDI'" ton="dikkat">Bu talep kapatılmıştır.</Metin>
        <Alan v-else v-model="yorum" tur="uzun" :satir="3" :etiket="`Yanıtınız ${yorum.length}/${ACIKLAMA_SINIRI}`" yer="Yanıtınızı yazın..." :pasif="yorumGonderiliyor" />
      </Izgara>
      <template v-if="ayrinti && ayrinti.durum_kod !== 'KAPATILDI'" #eylemler>
        <Dugme tur="ana" :pasif="!yorum.trim()" :bekliyor="yorumGonderiliyor" @click="yorumGonder">{{ yorumGonderiliyor ? 'Gönderiliyor...' : 'Gönder' }}</Dugme>
      </template>
    </Cekmece>
  </SayfaListe>
</template>
