<script setup>
import { onMounted } from 'vue';
import { Alan, Bolum, Cekmece, DosyaSec, Dugme, IcerikKioskOnizleme, Isaret, Izgara, Metin, Pencere, SayfaListe, Sayfalama, Tablo } from '@/ui';
import { BASLIK_EN_COK, METIN_EN_COK, SAYFA_BOYUTU, tarihYaz, useIcerikYonetimi } from '../composables/useIcerikYonetimi';

const {
  yukleniyor, hata, arama, kategori, durum, sayfa, secili, suzulmus, sayfadakiler, bosMetni, sayac, kategoriSecenekleri, kategoriAdi, kategoriIkonu,
  sayfaTumu, seciliMi, secimDegistir, suzgecTemizle, baslat, form, kirli, yeni, duzenle, formKapat, kaydet, durumDegistir,
  silinecek, siliniyor, silAc, silKapat, sil, topluAcik, topluSiliniyor, topluAc, topluKapat, topluSil, aktarim, aktarimAc, aktarimKapat, iceAktar, sablonIndir,
} = useIcerikYonetimi();
const DURUMLAR = [{ deger: 'aktif', ad: 'Aktif' }, { deger: 'pasif', ad: 'Pasif' }];
const SUTUNLAR = [
  { anahtar: 'sec', ad: 'Seç' },
  { anahtar: 'baslik', ad: 'Başlık', vurgu: true },
  { anahtar: 'kategori', ad: 'Kategori', yaz: (s) => (s.kategori ? kategoriAdi(s.kategori) : '—') },
  { anahtar: 'metin', ad: 'Metin' },
  { anahtar: 'aktif', ad: 'Durum' },
  { anahtar: 'updated_at', ad: 'Güncelleme', yaz: (s) => tarihYaz(s.updated_at) },
];
const uzunluk = (s) => (s || '').length;
onMounted(baslat);
</script>

<template>
  <SayfaListe baslik="İçerik Yönetimi" alt="Kiosk bekleme ekranında başlık ve metin olarak gösterilecek içerikler. Aktif içerikler rastgele sırayla görüntülenir.">
    <template #eylemler>
      <Dugme @click="aktarimAc">İçe Aktar</Dugme>
      <Dugme v-if="secili.length" dikkat :bekliyor="topluSiliniyor" @click="topluAc">{{ secili.length }} Öğe Sil</Dugme>
      <Dugme tur="ana" @click="yeni">Yeni İçerik</Dugme>
    </template>
    <template #araclar>
      <Alan v-model="arama" tur="arama" etiket="Ara" gizli-etiket yer="Başlık veya metinde ara..." />
      <Alan v-model="kategori" tur="secim" etiket="Kategori" gizli-etiket yer="Tüm Kategoriler" :secenekler="kategoriSecenekleri" />
      <Alan v-model="durum" tur="secim" etiket="Durum" gizli-etiket yer="Tümü" :secenekler="DURUMLAR" />
      <Dugme @click="suzgecTemizle">Temizle</Dugme>
    </template>

    <Bolum :baslik="sayac">
      <template #araclar><Isaret v-model="sayfaTumu" etiket="Bu sayfadakilerin tümünü seç" :pasif="!sayfadakiler.length" /></template>
      <Tablo etiket="Bekleme ekranı içerikleri" :sutunlar="SUTUNLAR" :satirlar="sayfadakiler" :yukleniyor="yukleniyor" :hata="hata" :bos="bosMetni">
        <template #hucre-sec="{ satir }"><Isaret :model-value="seciliMi(satir.id)" :etiket="`Seç: ${satir.baslik}`" @update:model-value="secimDegistir(satir.id, $event)" /></template>
        <template #hucre-aktif="{ satir }"><Dugme :title="satir.aktif ? 'Pasife Al' : 'Aktife Al'" @click="durumDegistir(satir)">{{ satir.aktif ? 'Aktif' : 'Pasif' }}</Dugme></template>
        <template #eylem="{ satir }"><Dugme tur="bag" @click="duzenle(satir)">Düzenle</Dugme><Dugme tur="bag" dikkat @click="silAc(satir)">Sil</Dugme></template>
      </Tablo>
      <Sayfalama v-model:sayfa="sayfa" :toplam="suzulmus.length" :boyut="SAYFA_BOYUTU" birim="içerik" />
    </Bolum>

    <Cekmece :acik="form.acik" :baslik="form.id ? 'İçerik Düzenle' : 'Yeni İçerik'" :kilitli="kirli || form.kaydediliyor" @kapat="formKapat">
      <Izgara duzen="yigin">
        <Alan v-model="form.veri.baslik" :etiket="`Başlık * (${uzunluk(form.veri.baslik)}/${BASLIK_EN_COK})`" yer="Örn. Güne Dengeli Bir Kahvaltıyla Başlayın" :hata="uzunluk(form.veri.baslik) > BASLIK_EN_COK ? `En fazla ${BASLIK_EN_COK} karakter.` : ''" />
        <Alan v-model="form.veri.baslik_en" etiket="Başlık (İngilizce)" yer="e.g. Start Your Day With a Balanced Breakfast (optional)" :hata="uzunluk(form.veri.baslik_en) > BASLIK_EN_COK ? `En fazla ${BASLIK_EN_COK} karakter.` : ''" />
        <Alan v-model="form.veri.kategori" tur="secim" etiket="Kategori" yer="Kategori seçilmedi" :secenekler="kategoriSecenekleri" />
        <Alan v-model="form.veri.metin" tur="uzun" :satir="4" :etiket="`Metin * (${uzunluk(form.veri.metin)}/${METIN_EN_COK})`" yer="Kısa, bilgilendirici bir metin girin." :hata="uzunluk(form.veri.metin) > METIN_EN_COK ? `En fazla ${METIN_EN_COK} karakter.` : ''" />
        <Alan v-model="form.veri.metin_en" tur="uzun" etiket="Metin (İngilizce)" yer="English idle text (optional)." :hata="uzunluk(form.veri.metin_en) > METIN_EN_COK ? `En fazla ${METIN_EN_COK} karakter.` : ''" />
        <Metin ton="soluk" kucuk>Boş bırakılırsa kioskta İngilizce dilde Türkçe metin gösterilir.</Metin>
        <Isaret v-model="form.veri.aktif" etiket="Aktif — kiosk bekleme ekranında gösterilsin" />
        <Metin ton="dikkat" kucuk>Tanı, tedavi veya kesin sağlık sonucu ifade eden içerikler kullanmayın.</Metin>
        <IcerikKioskOnizleme :baslik="form.veri.baslik" :metin="form.veri.metin" :kategori-var="!!form.veri.kategori" :ikon="form.veri.kategori ? kategoriIkonu(Number(form.veri.kategori)) : ''" />
      </Izgara>
      <template #eylemler>
        <Dugme :pasif="form.kaydediliyor" @click="form.acik = false">İptal</Dugme>
        <Dugme tur="ana" :bekliyor="form.kaydediliyor" @click="kaydet">{{ form.kaydediliyor ? 'Kaydediliyor…' : 'Kaydet' }}</Dugme>
      </template>
    </Cekmece>

    <Pencere :acik="aktarim.acik" baslik="Excel İçe Aktar" :kilitli="aktarim.yukleniyor" @kapat="aktarimKapat">
      <Metin kalin>Excel dosyanız şu sütunları içermelidir:</Metin>
      <Metin satirlar>baslik — İçerik başlığı (max {{ BASLIK_EN_COK }} karakter)
metin — İçerik metni (max {{ METIN_EN_COK }} karakter)</Metin>
      <Metin ton="soluk" kucuk>Tüm içerikler aktif olarak oluşturulacaktır.</Metin>
      <Izgara duzen="satir"><Dugme @click="sablonIndir">Şablon İndir</Dugme></Izgara>
      <DosyaSec v-model="aktarim.dosya" etiket="Excel dosyası" kabul=".xlsx,.xls" :pasif="aktarim.yukleniyor" />
      <template #eylemler>
        <Dugme :pasif="aktarim.yukleniyor" @click="aktarimKapat">İptal</Dugme>
        <Dugme tur="ana" :pasif="!aktarim.dosya" :bekliyor="aktarim.yukleniyor" @click="iceAktar">{{ aktarim.yukleniyor ? 'İçe Aktarılıyor…' : 'İçe Aktar' }}</Dugme>
      </template>
    </Pencere>

    <Pencere :acik="!!silinecek" baslik="İçeriği Sil" :kilitli="siliniyor" @kapat="silKapat">
      <Metin>"{{ silinecek?.baslik }}" başlıklı içeriği silmek istediğinize emin misiniz? Bu işlem geri alınamaz.</Metin>
      <template #eylemler>
        <Dugme :pasif="siliniyor" @click="silKapat">Vazgeç</Dugme>
        <Dugme tur="ana" :bekliyor="siliniyor" @click="sil">{{ siliniyor ? 'Siliniyor…' : 'Sil' }}</Dugme>
      </template>
    </Pencere>

    <Pencere :acik="topluAcik" baslik="Toplu İçerik Sil" :kilitli="topluSiliniyor" @kapat="topluKapat">
      <Metin>Seçili {{ secili.length }} içerik kalıcı olarak silinecek.</Metin>
      <template #eylemler>
        <Dugme :pasif="topluSiliniyor" @click="topluKapat">Vazgeç</Dugme>
        <Dugme tur="ana" :bekliyor="topluSiliniyor" @click="topluSil">{{ topluSiliniyor ? 'Siliniyor…' : 'Evet, Sil' }}</Dugme>
      </template>
    </Pencere>
  </SayfaListe>
</template>
