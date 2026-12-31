<script setup>
import { computed } from 'vue';
import { Alan, AramaliSecim, BilgiListesi, Dugme, Durum, Etiket, KioskFizikselCihazSecimi, Metin, Pencere, SayfaListe, Tablo } from '@/ui';
import { TALEP_ADI, TALEP_SUZGECI, TALEP_TONLARI, useProvizyonTalepleri } from '../composables/useProvizyonTalepleri';
import { baglanti } from '../yardimci/gecis';

const p = useProvizyonTalepleri();
const tarih = (v) => (v ? new Date(v).toLocaleString('tr-TR') : '—');
const SUTUNLAR = [{ anahtar: 'mac', ad: 'MAC / Cihaz adı' }, { anahtar: 'firstSeenAt', ad: 'İlk bağlantı', yaz: (t) => tarih(t.firstSeenAt) }, { anahtar: 'lastSeenAt', ad: 'Son bağlantı', yaz: (t) => tarih(t.lastSeenAt) }, { anahtar: 'status', ad: 'Durum' }];
const cihaz = (d) => `${d.seri_no} · ${d.marka || ''} ${d.model || ''} · ${d.eczane_ad || ''}`;
const BASLIK = { approve: 'Cihazı Eşleştir ve Onayla', reject: 'Provizyon Talebini Reddet', detail: 'Provizyon Ayrıntısı' };
const KAYDET = { approve: 'Eşleştir ve Onayla', reject: 'Reddet', detail: 'Kapat' };
const ayrinti = computed(() => {
  const t = p.hedef; if (!t) return [];
  return [
    ...(t.physicalDevice ? [{ ad: 'Fiziksel cihaz', deger: cihaz(t.physicalDevice) }] : t.reportedSerial ? [{ ad: 'Bildirilen seri numarası', deger: t.reportedSerial }] : []),
    { ad: 'Makine adı', deger: t.hostname || '—' }, { ad: 'Durum', deger: TALEP_ADI[t.status] || t.status }, { ad: 'İstek sayısı', deger: String(t.requestCount) },
    ...(t.rejectionReason ? [{ ad: 'Red nedeni', deger: t.rejectionReason }] : []), ...(t.kioskAd ? [{ ad: 'Eşleşen kiosk', deger: t.kioskAd }] : []),
  ];
});
</script>

<template>
  <SayfaListe baslik="Provizyon Talepleri" alt="Bağlantı isteyen kiosku kayıtlı fiziksel cihaz ve eczane ile eşleştirin.">
    <template #eylemler><Dugme :bekliyor="p.yukleniyor" @click="p.yukle">Yenile</Dugme></template>
    <template #araclar>
      <Alan v-model="p.arama" tur="arama" etiket="Kayıtlarda ara" gizli-etiket yer="Kayıtlarda ara…" />
      <Alan v-model="p.durum" tur="secim" etiket="Talep durumu" gizli-etiket :secenekler="TALEP_SUZGECI" />
      <Dugme v-bind="baglanti('/admin/device-inventory')">Cihaz Tanımları</Dugme>
    </template>
    <template #araclarSag><Etiket :metin="`${p.suzulen.length} kayıt`" /></template>

    <Durum v-if="p.hata" tur="hata" :metin="p.hata"><Dugme @click="p.yukle">Tekrar dene</Dugme></Durum>
    <Durum v-else-if="p.yukleniyor" tur="yukleniyor" metin="Kayıtlar yükleniyor…" />
    <Durum v-else-if="!p.suzulen.length" metin="Bu durumda provizyon talebi yok. Yeni kiosk bağlantı istediğinde bu listede görünecek." />
    <Tablo v-else etiket="Provizyon talepleri" :sutunlar="SUTUNLAR" :satirlar="p.suzulen">
      <template #hucre-mac="{ satir }">
        <Metin kalin>{{ satir.mac }}</Metin>
        <Metin kucuk ton="soluk">{{ satir.hostname || 'Makine adı bildirilmedi' }}</Metin>
        <Metin v-if="satir.physicalDevice" kucuk ton="soluk">{{ cihaz(satir.physicalDevice) }}</Metin>
        <Metin v-else kucuk ton="soluk">{{ satir.reportedSerial || 'Seri numarası bildirilmedi' }}{{ satir.status === 'APPROVED' ? ' · Eşleşmemiş' : '' }}</Metin>
      </template>
      <template #hucre-status="{ satir }"><Etiket :metin="TALEP_ADI[satir.status] || satir.status" :ton="TALEP_TONLARI[satir.status] || 'notr'" /></template>
      <template #eylem="{ satir }">
        <Dugme v-if="satir.status === 'PENDING'" tur="ana" @click="p.ac(satir, 'approve')">Eşleştir ve Onayla</Dugme>
        <Dugme v-if="satir.status === 'PENDING'" tur="bag" @click="p.ac(satir, 'reject')">Talebi reddet</Dugme>
        <Dugme tur="bag" @click="p.ac(satir, 'detail')">Talep ayrıntısı</Dugme>
      </template>
    </Tablo>

    <Pencere :acik="Boolean(p.hedef)" :baslik="BASLIK[p.islem] ?? ''" :kilitli="p.kaydediliyor" @kapat="p.kapat">
      <Metin>MAC adresi: {{ p.hedef?.mac }}</Metin>
      <Metin v-if="p.formHata" ton="hata">{{ p.formHata }}</Metin>
      <template v-if="p.islem === 'approve'">
        <AramaliSecim v-model="p.form.eczane" etiket="Eczane *" yer="Eczane seçin…" :secenekler="p.secenekler" />
        <KioskFizikselCihazSecimi v-model="p.form.cihaz" :eczane-id="p.form.eczane" :bildirilen-seri="p.hedef?.reportedSerial ?? ''" />
        <Alan v-model.trim="p.form.ad" etiket="Kiosk adı *" />
        <Metin kucuk ton="soluk">Seri numarası listede yoksa önce Cihaz Tanımları ekranından fiziksel cihazı kaydedin.</Metin>
      </template>
      <Alan v-else-if="p.islem === 'reject'" v-model="p.form.neden" tur="uzun" etiket="Red nedeni" />
      <BilgiListesi v-else :ogeler="ayrinti" />
      <template #eylemler>
        <Dugme v-if="p.islem !== 'detail'" :pasif="p.kaydediliyor" @click="p.kapat">Vazgeç</Dugme>
        <Dugme tur="ana" :bekliyor="p.kaydediliyor" @click="p.kaydet">{{ p.kaydediliyor ? 'Kaydediliyor…' : KAYDET[p.islem] }}</Dugme>
      </template>
    </Pencere>
  </SayfaListe>
</template>
