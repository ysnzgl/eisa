<script setup>
import { Alan, Cekmece, Dugme, Durum, Etiket, Isaret, Izgara, Metin, Pencere, SayfaListe, Tablo } from '@/ui';
import { ESLESME_SUZGECI, useCihazTanimlari } from '../composables/useCihazTanimlari';
import { baglanti } from '../yardimci/gecis';

const c = useCihazTanimlari();
const SUTUNLAR = [{ anahtar: 'seri_no', ad: 'Seri numarası' }, { anahtar: 'cihaz', ad: 'Cihaz' }, { anahtar: 'eczane', ad: 'Eczane' }, { anahtar: 'kiosk', ad: 'Kiosk eşleşmesi' }];
</script>

<template>
  <SayfaListe baslik="Cihaz Tanımları" alt="Fiziksel cihazları seri numarasıyla kaydedin ve provizyondaki kiosk ile eşleştirin.">
    <template #eylemler><Dugme :bekliyor="c.yukleniyor" @click="c.yukle">Yenile</Dugme><Dugme tur="ana" @click="c.duzenle()">Yeni Cihaz</Dugme></template>
    <template #araclar>
      <Alan v-model="c.arama" tur="arama" etiket="Kayıtlarda ara" gizli-etiket yer="Kayıtlarda ara…" />
      <Alan v-model="c.durum" tur="secim" etiket="Eşleştirme durumu" gizli-etiket :secenekler="ESLESME_SUZGECI" />
      <Dugme v-bind="baglanti('/admin/devices/pending')">Provizyon Talepleri</Dugme>
    </template>
    <template #araclarSag><Etiket :metin="`${c.suzulen.length} kayıt`" /></template>

    <Durum v-if="c.hata" tur="hata" :metin="c.hata"><Dugme @click="c.yukle">Tekrar dene</Dugme></Durum>
    <Durum v-else-if="c.yukleniyor" tur="yukleniyor" metin="Kayıtlar yükleniyor…" />
    <Durum v-else-if="!c.suzulen.length" metin="Fiziksel cihaz kaydı bulunamadı. Seri numarasını kiosk açılmadan önce kaydedebilirsiniz." />
    <Tablo v-else etiket="Fiziksel cihazlar" :sutunlar="SUTUNLAR" :satirlar="c.suzulen">
      <template #hucre-seri_no="{ satir }"><Metin kalin>{{ satir.seri_no }}</Metin><Etiket v-if="!satir.aktif" metin="Pasif" /></template>
      <template #hucre-cihaz="{ satir }"><Metin>{{ satir.marka }} {{ satir.model }}</Metin><Metin kucuk ton="soluk">{{ satir.ekran_boyutu || 'Ekran bilgisi girilmedi' }}</Metin></template>
      <template #hucre-eczane="{ satir }"><Metin>{{ satir.eczane_ad || 'Stokta / atanmamış' }}</Metin><Metin v-for="s in satir.sozlesmeler" :key="s.id" kucuk ton="soluk">SZ-{{ s.id }} · {{ s.eczane_ad }}</Metin></template>
      <template #hucre-kiosk="{ satir }"><Etiket :metin="satir.kiosk ? satir.kiosk_ad : 'Provizyon bekliyor'" :ton="satir.kiosk ? 'olumlu' : 'dikkat'" /><Metin v-if="satir.kiosk_mac" kucuk ton="soluk">{{ satir.kiosk_mac }}</Metin></template>
      <template #eylem="{ satir }">
        <Dugme v-if="satir.aktif && !satir.kiosk" tur="bag" @click="c.eslestirAc(satir)">Kiosk ile eşleştir</Dugme>
        <Dugme tur="bag" @click="c.duzenle(satir)">Cihazı düzenle</Dugme>
        <Dugme tur="bag" :title="satir.silme_engeli || 'Cihazı sil'" :aria-description="satir.silme_engeli || undefined" :pasif="c.siliniyor || satir.silme_engeli !== ''" @click="c.silmeyiAc(satir)">Cihazı sil</Dugme>
      </template>
    </Tablo>

    <Cekmece :acik="c.formAcik" :baslik="c.form.id ? 'Cihazı Düzenle' : 'Yeni Fiziksel Cihaz'" :kilitli="c.kaydediliyor" @kapat="c.formuKapat()">
      <Izgara duzen="yigin">
        <Alan v-model="c.form.seri_no" etiket="Üretici seri numarası *" yer="Cihaz üzerindeki gerçek seri numarası" />
        <Alan v-model="c.form.marka" etiket="Marka" />
        <Alan v-model="c.form.model" etiket="Model *" />
        <Alan v-model="c.form.ekran_boyutu" etiket="Ekran / donanım bilgisi" yer="Örn. 21,5 inç FHD" />
        <Alan v-model="c.form.garanti_ay" tur="sayi" etiket="Garanti süresi (ay)" en-az="0" yer="Belirlenmediyse boş bırakın" />
        <Alan v-model="c.form.donanim_degeri" tur="sayi" etiket="Donanım değeri (TL)" en-az="0" />
        <Alan v-model="c.form.eczane" tur="secim" etiket="Ayrıldığı eczane" yer="Stokta / henüz atanmamış" :secenekler="c.eczaneSecenekleri" />
        <Alan v-model="c.form.notlar" tur="uzun" :satir="2" etiket="Notlar" />
        <Isaret v-model="c.form.aktif" etiket="Cihaz aktif" />
        <Metin kucuk ton="soluk">MAC adresi veya cihaz UUID’si üretici seri numarası yerine kullanılmaz.</Metin>
      </Izgara>
      <template #eylemler>
        <Dugme :pasif="c.kaydediliyor" @click="c.formuKapat()">Vazgeç</Dugme>
        <Dugme tur="ana" :bekliyor="c.kaydediliyor" @click="c.kaydet">{{ c.kaydediliyor ? 'Kaydediliyor…' : 'Kaydet' }}</Dugme>
        <Metin v-if="c.formHata" ton="hata">{{ c.formHata }}</Metin>
      </template>
    </Cekmece>

    <Pencere :acik="c.vazgec" baslik="Kaydedilmemiş Değişiklikler" @kapat="c.vazgec = false">
      <Metin>Kaydedilmemiş değişiklikleriniz var. Pencereyi kapatırsanız bu değişiklikler kaybolacak.</Metin>
      <template #eylemler><Dugme tur="ana" @click="c.formuKapat(true)">Değişiklikleri At</Dugme><Dugme @click="c.vazgec = false">Düzenlemeye dön</Dugme></template>
    </Pencere>

    <Pencere :acik="Boolean(c.eslesen)" baslik="Kiosk ile Eşleştir" :kilitli="c.kaydediliyor" @kapat="c.eslesen = null">
      <Metin>Seri numarası: {{ c.eslesen?.seri_no }}</Metin>
      <Metin v-if="c.formHata" ton="hata">{{ c.formHata }}</Metin>
      <Alan v-model="c.seciliKiosk" tur="secim" etiket="Kiosk" yer="Kiosk seçin" :secenekler="c.kioskSecenekleri" />
      <template #eylemler>
        <Dugme :pasif="c.kaydediliyor" @click="c.eslesen = null">Vazgeç</Dugme>
        <Dugme tur="ana" :bekliyor="c.kaydediliyor" @click="c.eslestir">{{ c.kaydediliyor ? 'Kaydediliyor…' : 'Eşleştir' }}</Dugme>
      </template>
    </Pencere>

    <Pencere :acik="Boolean(c.silinecek)" baslik="Cihazı sil" :kilitli="c.siliniyor" @kapat="c.silinecek = null">
      <Metin>{{ c.silinecek?.seri_no }} seri numaralı {{ c.silinecek?.marka }} {{ c.silinecek?.model }} cihazı envanterden kalıcı olarak silinecek. Devam edilsin mi?</Metin>
      <template #eylemler><Dugme tur="ana" :bekliyor="c.siliniyor" @click="c.sil">Sil</Dugme><Dugme :pasif="c.siliniyor" @click="c.silinecek = null">Vazgeç</Dugme></template>
    </Pencere>
  </SayfaListe>
</template>
