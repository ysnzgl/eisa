<script setup>
import { computed, onMounted } from 'vue';
import { Alan, Bolum, Cekmece, Dugme, Etiket, Izgara, Metin, SayfaListe, Tablo } from '@/ui';
import { bugunIstanbul } from '../composables/sponsorlukTarifeleri';
import { paraYaz, useSponsorTahsilatlari } from '../composables/sponsorTahsilatlari';

const t = useSponsorTahsilatlari();
const { katkilar, kampanyalar, yukleniyor, hata, arama, suzulmus, acik, kaydediliyor, formHatasi, katki, form, fatura, yukle, yeni, kaydet, hesapla, faturaAc, faturaKaydet, hesaplandi } = t;

const bugun = bugunIstanbul();
const YONTEMLER = [{ deger: 'HAVALE', ad: 'Havale / EFT' }, { deger: 'KART', ad: 'Kart' }, { deger: 'DIGER', ad: 'Diğer' }];
const kampanyaSecenekleri = computed(() => kampanyalar.value.map((c) => ({ deger: c.id, ad: c.name })));
const TAHSILAT_SUTUNLARI = [{ anahtar: 'kampanya', ad: 'Kampanya' }, { anahtar: 'donem', ad: 'Dönem', yaz: (r) => `${r.donem_baslangic} – ${r.donem_bitis}` }, { anahtar: 'tahsilat', ad: 'Tahsilat' }, { anahtar: 'katki', ad: 'Katkı hesabı' }];
const KATKI_SUTUNLARI = [
  { anahtar: 'eczane', ad: 'Eczane / Kampanya' }, { anahtar: 'cihaz', ad: 'Cihaz-gün', yaz: (r) => `${r.uygun_cihaz_gun} / ${r.toplam_uygun_cihaz_gun}` },
  { anahtar: 'pay', ad: 'Katkı payı', yaz: (r) => paraYaz(r.brut_pay) }, { anahtar: 'vade', ad: 'Ödeme vadesi', yaz: (r) => r.odeme_son_tarihi || 'Fatura bekleniyor' },
];
onMounted(yukle);
</script>

<template>
  <SayfaListe baslik="Sponsor Tahsilatları" alt="Fiili tahsilatları ve eczanelere ödenecek katkı paylarını takip edin.">
    <template #eylemler><Dugme :bekliyor="yukleniyor" @click="yukle">Yenile</Dugme><Dugme tur="ana" @click="yeni">Tahsilat Kaydet</Dugme></template>
    <template #araclar><Alan v-model="arama" tur="arama" etiket="Kayıtlarda ara" gizli-etiket yer="Kayıtlarda ara" /></template>

    <Bolum baslik="Tahsilatlar" not="Katkı hesabı, fiilen alınan tahsilatın %15’i üzerinden oluşur.">
      <template #araclar><Etiket :metin="`${suzulmus.length} kayıt`" /><Dugme v-if="hata" @click="yukle">Tekrar dene</Dugme></template>
      <Tablo :sutunlar="TAHSILAT_SUTUNLARI" :satirlar="suzulmus" :yukleniyor="yukleniyor" :hata="hata" etiket="Sponsor tahsilatları" bos="Henüz sponsor tahsilatı yok.">
        <template #hucre-kampanya="{ satir }"><Metin kalin>{{ satir.campaign_ad }}</Metin><Metin ton="soluk" kucuk>{{ satir.referans || 'Referans girilmedi' }}</Metin></template>
        <template #hucre-tahsilat="{ satir }"><Metin kalin>{{ paraYaz(satir.brut_tutar) }}</Metin><Metin ton="soluk" kucuk>{{ satir.tahsilat_tarihi }}</Metin></template>
        <template #hucre-katki="{ satir }"><Etiket :metin="hesaplandi(satir) ? 'Hesaplandı' : 'Hesap bekliyor'" :ton="hesaplandi(satir) ? 'olumlu' : 'notr'" /></template>
        <template #eylem="{ satir }"><Dugme :pasif="kaydediliyor || hesaplandi(satir)" @click="hesapla(satir)">Katkıyı hesapla</Dugme></template>
      </Tablo>
    </Bolum>

    <Bolum v-if="!hata && !yukleniyor" baslik="Eczane Katkı Payları">
      <template #araclar><Etiket :metin="`${katkilar.length} kayıt`" /></template>
      <Tablo :sutunlar="KATKI_SUTUNLARI" :satirlar="katkilar" etiket="Eczane katkı payları" bos="Hesaplanmış katkı payı bulunmuyor.">
        <template #hucre-eczane="{ satir }"><Metin kalin>{{ satir.eczane_ad }}</Metin><Metin ton="soluk" kucuk>{{ satir.campaign_ad }}</Metin></template>
        <template #eylem="{ satir }"><Dugme tur="bag" :pasif="!!satir.odenme_tarihi" @click="faturaAc(satir)">Fatura ve ödeme bilgileri</Dugme></template>
      </Tablo>
    </Bolum>

    <Cekmece :acik="acik" baslik="Sponsor Tahsilatı Kaydet" :kilitli="kaydediliyor" @kapat="acik = false">
      <Izgara duzen="yigin">
        <Alan v-model="form.campaign" tur="secim" etiket="Kampanya *" yer="Kampanya seçin" :secenekler="kampanyaSecenekleri" />
        <Izgara>
          <Alan v-model="form.brut_tutar" tur="sayi" en-az="0.01" etiket="Brüt tahsilat (TL) *" />
          <Alan v-model="form.tahsilat_tarihi" tur="tarih" :en-cok="bugun" etiket="Tahsilat tarihi *" />
          <Alan v-model="form.donem_baslangic" tur="tarih" etiket="Dönem başlangıcı *" />
          <Alan v-model="form.donem_bitis" tur="tarih" etiket="Dönem bitişi *" />
          <Alan v-model="form.yontem" tur="secim" etiket="Yöntem" :secenekler="YONTEMLER" />
          <Alan v-model="form.referans" etiket="Banka / dekont referansı" />
        </Izgara>
        <Metin v-if="formHatasi" ton="hata">{{ formHatasi }}</Metin>
      </Izgara>
      <template #eylemler><Dugme :pasif="kaydediliyor" @click="acik = false">Vazgeç</Dugme><Dugme tur="ana" :bekliyor="kaydediliyor" @click="kaydet">{{ kaydediliyor ? 'Kaydediliyor' : 'Kaydet' }}</Dugme></template>
    </Cekmece>

    <Cekmece :acik="!!katki" :baslik="`${katki?.eczane_ad || ''} — Fatura ve Ödeme`" :kilitli="kaydediliyor" @kapat="katki = null">
      <Izgara duzen="yigin">
        <Alan v-model="fatura.eczane_fatura_no" etiket="Eczane fatura numarası" />
        <Izgara>
          <Alan v-model="fatura.eczane_fatura_teblig_tarihi" tur="tarih" etiket="Fatura tebliğ tarihi" />
          <Alan v-model="fatura.odenme_tarihi" tur="tarih" etiket="Fiili ödeme tarihi" />
        </Izgara>
        <Metin ton="soluk" kucuk>Ödeme vadesi tebliğ tarihinden 15 takvim günü sonrasıdır.</Metin>
        <Metin v-if="formHatasi" ton="hata">{{ formHatasi }}</Metin>
      </Izgara>
      <template #eylemler><Dugme :pasif="kaydediliyor" @click="katki = null">Vazgeç</Dugme><Dugme tur="ana" :bekliyor="kaydediliyor" @click="faturaKaydet">{{ kaydediliyor ? 'Kaydediliyor' : 'Kaydet' }}</Dugme></template>
    </Cekmece>
  </SayfaListe>
</template>
