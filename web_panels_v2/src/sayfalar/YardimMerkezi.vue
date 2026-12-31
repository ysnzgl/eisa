<script setup>
import { AramaliSecim, Alan, BilgiListesi, Bolum, Dugme, Durum, Izgara, Metin, SatirListesi, SayfaListe, YardimKonusu } from '@/ui';
import { YENILIK_SINIRI, useYardimMerkezi } from '../composables/yardimMerkezi';
import { baglanti } from '../yardimci/gecis';
import { gunYaz } from '../yardimci/zaman';

const { yenilikler, gruplar, konuSecenekleri, sorgu, acikSorular, bloklar, seciliKonu, aramaAktif, sonuclar, sec } = useYardimMerkezi();
const sonucOgesi = (s) => ({ id: s.konu.key, baslik: s.konu.baslik, alt: s.sorular.length ? s.sorular.slice(0, 4).map((n) => n.soru).join(' · ') : s.konu.ozet, son: s.konu.grup });
</script>

<template>
  <SayfaListe baslik="Yardım Merkezi" alt="Panelde ne, nasıl yapılır? Bir konu seçin veya yapmak istediğiniz işlemi yazın.">
    <template #araclar>
      <Alan v-model="sorgu" tur="arama" etiket="Yardımda ara" gizli-etiket yer="Ne yapmak istiyorsunuz? Örn. fatura, dosya ekleme, nöbet" />
      <AramaliSecim :model-value="seciliKonu?.key ?? null" :secenekler="konuSecenekleri" etiket="Yardım konuları" gizli-etiket yer="Konu seçin" @update:model-value="sec($event ?? '')" />
      <Dugme v-if="seciliKonu || aramaAktif" tur="bag" @click="sec('')">Başlangıç</Dugme>
    </template>

    <Bolum v-if="aramaAktif" :baslik="sonuclar.length ? `${sonuclar.length} konu bulundu.` : 'Arama sonucu'">
      <Durum v-if="!sonuclar.length" metin="Aramanızla eşleşen konu bulunamadı. Farklı bir kelime deneyin." />
      <SatirListesi v-else :ogeler="sonuclar.map(sonucOgesi)">
        <template #eylem="{ oge }"><Dugme @click="sec(oge.id, sonuclar.find((s) => s.konu.key === oge.id)?.sorular ?? [])">Aç</Dugme></template>
      </SatirListesi>
    </Bolum>

    <Bolum v-else-if="seciliKonu" :baslik="seciliKonu.baslik">
      <template #araclar><Dugme tur="bag" @click="sec('')">Tüm konular</Dugme></template>
      <Izgara duzen="yigin">
        <Metin ton="soluk" kucuk>{{ seciliKonu.grup }}</Metin>
        <YardimKonusu :key="seciliKonu.key" :konu="seciliKonu" :acik-sorular="acikSorular" />
        <BilgiListesi v-if="seciliKonu.blokListesi && bloklar.length" :ogeler="bloklar.map((b) => ({ ad: b.ad, deger: b.aciklama }))" />
        <Dugme v-if="seciliKonu.rota" v-bind="baglanti(seciliKonu.rota)">Ekrana git</Dugme>
      </Izgara>
    </Bolum>

    <template v-else>
      <Bolum v-if="yenilikler.length" baslik="Yenilikler">
        <SatirListesi :ogeler="yenilikler.slice(0, YENILIK_SINIRI).map((y) => ({ id: y.tarih + y.baslik, on: gunYaz(y.tarih, { day: 'numeric', month: 'long', year: 'numeric' }), baslik: y.baslik, alt: y.metin, konu: y.konu }))">
          <template #eylem="{ oge }"><Dugme @click="sec(oge.konu)">Konuyu aç</Dugme></template>
        </SatirListesi>
      </Bolum>
      <Bolum v-for="g in gruplar" :key="g.grup" :baslik="g.grup">
        <SatirListesi :ogeler="g.konular.map((k) => ({ id: k.key, baslik: k.baslik, alt: k.ozet }))">
          <template #eylem="{ oge }"><Dugme @click="sec(oge.id)">Aç</Dugme></template>
        </SatirListesi>
      </Bolum>
    </template>
  </SayfaListe>
</template>
