<script setup>
import { onMounted, ref } from 'vue';
import { Alan, Bolum, Dugme, Durum, EczaciSesFormu, EczaciSesKarti, EczaneSec, Etiket, Izgara, Metin, Pencere, SayfaListe } from '@/ui';
import { useYoneticiEczaneSesleri } from '../composables/eczaciSesleri';
import { getPharmacies } from '../services/devices';

const { eczaneler, enFazla, eczaneId, yukleniyor, hata, toplam, eklenecekEczane, karar, neden, nedenHatasi, isleniyor, silinecek, yukle, sesEkle, engelle, eczaneyiKapat, kararUygula, engeliKaldir, eczaneyiAc, sil, dinle } = useYoneticiEczaneSesleri();
const tumEczaneler = ref([]);
onMounted(() => { getPharmacies().then((l) => { tumEczaneler.value = l; }).catch(() => {}); });
</script>

<template>
  <SayfaListe baslik="Eczane Sesleri" alt="Eczanelerin kiosklarında çalan kendi seslerini dinleyin ve yönetin.">
    <template #eylemler><Etiket v-if="!yukleniyor && !hata" :metin="`${eczaneler.length} eczane · ${toplam} ses`" /></template>
    <template #araclar><EczaneSec v-model="eczaneId" :eczaneler="tumEczaneler" etiket="Eczane" /></template>

    <Metin ton="soluk" kucuk>Sesi olmayan bir eczaneye ses eklemek için eczaneyi yukarıdan seçin.</Metin>
    <Durum v-if="yukleniyor" tur="yukleniyor" metin="Sesler yükleniyor" />
    <Durum v-else-if="hata" tur="hata" metin="Sesler yüklenemedi."><Dugme @click="yukle">Tekrar Dene</Dugme></Durum>
    <Durum v-else-if="!eczaneler.length" metin="Henüz hiçbir eczane ses eklemedi." />
    <template v-else>
      <Bolum v-for="eczane in eczaneler" :key="eczane.id" :baslik="eczane.ad">
        <template #araclar>
          <Dugme :pasif="eczane.kapali || eczane.sesler.length >= enFazla" @click="eklenecekEczane = eczane">Ses Ekle</Dugme>
          <Dugme v-if="eczane.kapali" :pasif="isleniyor" @click="eczaneyiAc(eczane)">Sesleri Aç</Dugme>
          <Dugme v-else @click="eczaneyiKapat(eczane)">Sesleri Kapat</Dugme>
        </template>
        <Izgara duzen="yigin">
          <Metin ton="soluk" kucuk>{{ eczane.il_adi }} / {{ eczane.ilce_adi }} · {{ eczane.sesler.length }} / {{ enFazla }} ses</Metin>
          <Metin v-if="eczane.kapali" ton="dikkat">Bu eczanenin sesleri kapalı. Gerekçe: {{ eczane.kapatma_nedeni }}</Metin>
          <Izgara v-if="eczane.sesler.length" duzen="esit3">
            <EczaciSesKarti v-for="ses in eczane.sesler" :key="ses.id" :ses="ses" :dinle="dinle">
              <Dugme v-if="ses.engellendi" :pasif="isleniyor" @click="engeliKaldir(ses)">Engeli Kaldır</Dugme>
              <Dugme v-else @click="engelle(ses)">Engelle</Dugme>
              <Dugme tur="bag" @click="silinecek = ses">Sil</Dugme>
            </EczaciSesKarti>
          </Izgara>
          <Metin v-else ton="soluk">Bu eczanenin sesi yok.</Metin>
        </Izgara>
      </Bolum>
    </template>

    <EczaciSesFormu :acik="Boolean(eklenecekEczane)" :baslik="`Ses Ekle — ${eklenecekEczane?.ad ?? ''}`" :kaydet="sesEkle" @kapat="eklenecekEczane = null" />
    <Pencere :acik="Boolean(karar)" :baslik="karar?.baslik ?? ''" :kilitli="isleniyor" @kapat="karar = null">
      <Metin>{{ karar?.mesaj }}</Metin>
      <Alan v-model="neden" tur="uzun" etiket="Gerekçe" :hata="nedenHatasi" :pasif="isleniyor" />
      <Metin ton="soluk" kucuk>Eczacı bu metni kendi ekranında görür. En fazla 250 karakter.</Metin>
      <template #eylemler>
        <Dugme tur="ana" dikkat :bekliyor="isleniyor" @click="kararUygula">{{ karar?.dugme }}</Dugme>
        <Dugme :pasif="isleniyor" @click="karar = null">Vazgeç</Dugme>
      </template>
    </Pencere>
    <Pencere :acik="Boolean(silinecek)" baslik="Sesi Sil" :kilitli="isleniyor" @kapat="silinecek = null">
      <Metin>“{{ silinecek?.ad ?? '' }}” kalıcı olarak silinecek ve kiosklarda artık çalmayacak. Bu işlem geri alınamaz.</Metin>
      <template #eylemler>
        <Dugme tur="ana" dikkat :bekliyor="isleniyor" @click="sil">{{ isleniyor ? 'Siliniyor…' : 'Evet, Sil' }}</Dugme>
        <Dugme :pasif="isleniyor" @click="silinecek = null">Vazgeç</Dugme>
      </template>
    </Pencere>
  </SayfaListe>
</template>
