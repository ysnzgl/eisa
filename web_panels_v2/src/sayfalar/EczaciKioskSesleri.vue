<script setup>
import { Dugme, Durum, EczaciSesFormu, EczaciSesKarti, Etiket, Izgara, Metin, Pencere, SayfaListe, UyariSeridi } from '@/ui';
import { useEczaciSesleri } from '../composables/eczaciSesleri';

const { sesler, enFazla, gecerlilik, kapali, kapatmaNedeni, yukleniyor, hata, doluMu, form, degisiyor, silinecek, siliniyor, yukle, kaydet, aktifDegistir, sil, dinle } = useEczaciSesleri();
</script>

<template>
  <SayfaListe baslik="Kiosk Sesleri" alt="Kendi seslerinizi yükleyin, kiosklarınızda hangi saatlerde kaç kez çalacağını seçin.">
    <template #eylemler>
      <Etiket v-if="!yukleniyor && !hata" :metin="`${sesler.length} / ${enFazla} ses`" />
      <Dugme tur="ana" :pasif="yukleniyor || hata || kapali || doluMu" @click="form = { ses: null }">Ses Ekle</Dugme>
    </template>
    <template v-if="kapali" #serit><UyariSeridi :metin="`Kiosk sesleriniz yönetici tarafından kapatıldı; sesleriniz şu an çalmıyor. Gerekçe: ${kapatmaNedeni}`" /></template>

    <Metin v-if="!kapali" ton="soluk">
      Zamanı gelen ses, kiosk boştaysa hemen çalar. Kiosk kullanılıyorsa ilk boş kaldığı anda çalar; {{ gecerlilik }} dakika içinde boş kalmazsa o çalma atlanır.<template v-if="doluMu"> Yeni ses eklemek için önce birini silin.</template>
    </Metin>
    <Durum v-if="yukleniyor" tur="yukleniyor" metin="Sesler yükleniyor" />
    <Durum v-else-if="hata" tur="hata" metin="Sesler yüklenemedi."><Dugme @click="yukle">Tekrar Dene</Dugme></Durum>
    <Durum v-else-if="!sesler.length" metin="Henüz ses eklemediniz." />
    <Izgara v-else duzen="esit3">
      <EczaciSesKarti v-for="ses in sesler" :key="ses.id" :ses="ses" :dinle="dinle">
        <Dugme v-if="!ses.engellendi" :bekliyor="degisiyor === ses.id" @click="aktifDegistir(ses)">{{ ses.aktif ? 'Duraklat' : 'Devam Ettir' }}</Dugme>
        <Dugme @click="form = { ses }">Düzenle</Dugme>
        <Dugme tur="bag" @click="silinecek = ses">Sil</Dugme>
      </EczaciSesKarti>
    </Izgara>

    <EczaciSesFormu :acik="Boolean(form)" :ses="form?.ses ?? null" :baslik="form?.ses ? 'Sesi Düzenle' : 'Ses Ekle'" :kaydet="kaydet" @kapat="form = null" />
    <Pencere :acik="Boolean(silinecek)" baslik="Sesi Sil" :kilitli="siliniyor" @kapat="silinecek = null">
      <Metin>“{{ silinecek?.ad ?? '' }}” silinecek ve kiosklarınızda artık çalmayacak. Bu işlem geri alınamaz.</Metin>
      <template #eylemler>
        <Dugme tur="ana" dikkat :bekliyor="siliniyor" @click="sil">{{ siliniyor ? 'Siliniyor…' : 'Evet, Sil' }}</Dugme>
        <Dugme :pasif="siliniyor" @click="silinecek = null">Vazgeç</Dugme>
      </template>
    </Pencere>
  </SayfaListe>
</template>
