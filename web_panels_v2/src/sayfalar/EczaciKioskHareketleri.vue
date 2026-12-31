<script setup>
import { Alan, AramaliSecim, DanismaAyrintisi, Dugme, Etiket, Isaret, OzetSatiri, SayfaListe, Sayfalama, Secim, Tablo } from '@/ui';
import { DURUM_LABEL, fmtDT } from '../composables/useActivityFormatters';
import { SEKMELER, danismaSonucu, useEczaciKioskHareketleri } from '../composables/eczaciKioskHareketleri';

const { sekme, filtre, sadeceBekleyen, listeler, ozet, kioskSecenekleri, kioskYukleniyor, acikQr, excelHazirlaniyor, filtrele, temizle, sekmeSec, sayfaSec, ac, kapat, kaydedildi, excelIndir } = useEczaciKioskHareketleri();

const TUMU = [{ deger: '', ad: 'Tümü' }];
const DURUMLAR = [...TUMU, { deger: 'COMPLETED', ad: 'Tamamlandı' }, { deger: 'ABANDONED', ad: 'Terk Edildi' }, { deger: 'EXPIRED', ad: 'Süresi Doldu' }];
const TURLER = [...TUMU, { deger: 'SIKAYET', ad: 'Şikayet' }, { deger: 'OZEL_DANISMANLIK', ad: 'Özel Danışmanlık' }];
const HASSAS = [...TUMU, { deger: 'true', ad: 'Evet' }, { deger: 'false', ad: 'Hayır' }];
const DURUM_TONU = { COMPLETED: 'olumlu', ABANDONED: 'dikkat', EXPIRED: 'tehlike' };
const SONUC = { satildi: ['Satış yapıldı', 'olumlu'], satilmadi: ['Satış yapılmadı', 'tehlike'], okutuldu: ['Okutuldu', 'vurgu'], bekliyor: ['Bekliyor', 'notr'] };
const ONEM_TONU = { ERROR: 'tehlike', CRITICAL: 'tehlike', WARNING: 'dikkat' };
const turAdi = (s) => (s.oturum_tipi === 'OZEL_DANISMANLIK' ? 'Danışmanlık' : 'Şikayet');
const satilan = (s) => (s.etken_madde_detaylari ?? []).filter((m) => m.satildi).length;

const OTURUM = [
  { anahtar: 'qr_kodu', ad: 'QR', vurgu: true }, { anahtar: 'kiosk_ad', ad: 'Kiosk' }, { anahtar: 'tur', ad: 'Tür' }, { anahtar: 'durum', ad: 'Durum' },
  { anahtar: 'hassas', ad: 'Hassas' }, { anahtar: 'danisma', ad: 'Danışma' }, { anahtar: 'tarih', ad: 'Tarih', yaz: (s) => fmtDT(s.olusturulma_tarihi) },
];
const SATIS = [
  { anahtar: 'tarih', ad: 'Tarih / Saat', yaz: (s) => fmtDT(s.olusturulma_tarihi) }, { anahtar: 'kiosk_ad', ad: 'Kiosk', vurgu: true }, { anahtar: 'tur', ad: 'Tür' },
  { anahtar: 'sayi', ad: 'Önerilen / Satılan', yaz: (s) => `${s.etken_madde_detaylari?.length || 0} / ${satilan(s)}`, vurgu: true },
  { anahtar: 'maddeler', ad: 'Etken Maddeler (✓ satılan)', yaz: (s) => (s.etken_madde_detaylari ?? []).map((m) => (m.satildi ? `✓ ${m.ad}` : m.ad)).join(', ') }, { anahtar: 'danisma_notu', ad: 'Danışma Notu' },
];
const GOSTERIM = [
  { anahtar: 'campaign_adi', ad: 'Kampanya', vurgu: true }, { anahtar: 'kiosk_ad', ad: 'Kiosk' },
  { anahtar: 'sure', ad: 'Süre', yaz: (s) => `${s.duration_played}sn`, sag: true }, { anahtar: 'tarih', ad: 'Tarih', yaz: (s) => fmtDT(s.played_at) },
];
const OLAY = [
  { anahtar: 'kiosk_ad', ad: 'Kiosk', vurgu: true }, { anahtar: 'event_type', ad: 'Olay Türü' }, { anahtar: 'severity', ad: 'Önem' },
  { anahtar: 'message', ad: 'Mesaj' }, { anahtar: 'tarih', ad: 'Tarih', yaz: (s) => fmtDT(s.olusturulma_tarihi) },
];
</script>

<template>
  <SayfaListe baslik="Kiosk Hareketleri" alt="Eczanenizin kiosklarındaki danışmalar, satışlar, kampanya gösterimleri ve kiosk olayları.">
    <template #eylemler>
      <Dugme v-if="sekme !== 'events'" :bekliyor="excelHazirlaniyor" @click="excelIndir">{{ excelHazirlaniyor ? 'Hazırlanıyor…' : 'Excel İndir' }}</Dugme>
      <Dugme @click="filtrele">Yenile</Dugme>
    </template>
    <template #araclar>
      <Secim :model-value="sekme" :secenekler="SEKMELER" etiket="Kiosk hareketi türü" @update:model-value="sekmeSec" />
    </template>
    <template #araclarSag>
      <AramaliSecim v-model="filtre.kiosk_id" :secenekler="kioskSecenekleri" :yukleniyor="kioskYukleniyor" etiket="Kiosk" yer="Kiosk ara" />
      <template v-if="sekme === 'sessions'">
        <Alan v-model="filtre.durum" tur="secim" etiket="Durum" :secenekler="DURUMLAR" />
        <Alan v-model="filtre.oturum_tipi" tur="secim" etiket="İşlem Türü" :secenekler="TURLER" />
        <Alan v-model="filtre.hassas_akis" tur="secim" etiket="Hassas Konu" :secenekler="HASSAS" />
      </template>
      <Alan v-model="filtre.start_date" tur="tarih" etiket="Başlangıç" />
      <Alan v-model="filtre.end_date" tur="tarih" etiket="Bitiş" />
      <Isaret v-if="sekme === 'sessions'" v-model="sadeceBekleyen" etiket="Sadece bekleyenler" @update:model-value="filtrele" />
      <Dugme tur="ana" @click="filtrele">Filtrele</Dugme>
      <Dugme tur="bag" @click="temizle">Temizle</Dugme>
    </template>
    <template v-if="sekme === 'sales'" #serit>
      <OzetSatiri :ogeler="[{ id: 'onerilen', ad: 'Toplam önerilen etken madde', sayi: ozet.recommended }, { id: 'satilan', ad: 'Toplam satılan etken madde', sayi: ozet.sold }]" />
    </template>

    <template v-if="sekme === 'sessions'">
      <Tablo etiket="Oturumlar" :sutunlar="OTURUM" :satirlar="listeler.sessions.satirlar" :yukleniyor="listeler.sessions.yukleniyor" :hata="listeler.sessions.hata" bos="Bu filtreye ait kayıt bulunamadı.">
        <template #hucre-tur="{ satir }"><Etiket :metin="turAdi(satir)" /></template>
        <template #hucre-durum="{ satir }"><Etiket :metin="DURUM_LABEL[satir.durum]?.text || satir.durum || 'Yok'" :ton="DURUM_TONU[satir.durum] || 'notr'" /></template>
        <template #hucre-hassas="{ satir }"><Etiket v-if="satir.hassas_akis" metin="Hassas konu" ton="dikkat" /><template v-else>—</template></template>
        <template #hucre-danisma="{ satir }"><Etiket :metin="SONUC[danismaSonucu(satir)][0]" :ton="SONUC[danismaSonucu(satir)][1]" /></template>
        <template #eylem="{ satir }"><Dugme @click="ac(satir)">Detay</Dugme></template>
      </Tablo>
      <Sayfalama :sayfa="listeler.sessions.sayfa" :toplam="listeler.sessions.toplam" :pasif="listeler.sessions.yukleniyor" @update:sayfa="sayfaSec('sessions', $event)" />
    </template>

    <template v-else-if="sekme === 'sales'">
      <Tablo etiket="Satışlar" :sutunlar="SATIS" :satirlar="listeler.sales.satirlar" :yukleniyor="listeler.sales.yukleniyor" :hata="listeler.sales.hata" bos="Bu filtreye ait satış kaydı bulunamadı.">
        <template #hucre-tur="{ satir }"><Etiket :metin="turAdi(satir)" :ton="satir.oturum_tipi === 'OZEL_DANISMANLIK' ? 'vurgu' : 'notr'" /></template>
        <template #eylem="{ satir }"><Dugme @click="ac(satir)">Detay</Dugme></template>
      </Tablo>
      <Sayfalama :sayfa="listeler.sales.sayfa" :toplam="listeler.sales.toplam" birim="satış" :pasif="listeler.sales.yukleniyor" @update:sayfa="sayfaSec('sales', $event)" />
    </template>

    <template v-else-if="sekme === 'impressions'">
      <Tablo etiket="Kampanya gösterimleri" :sutunlar="GOSTERIM" :satirlar="listeler.impressions.satirlar" :yukleniyor="listeler.impressions.yukleniyor" :hata="listeler.impressions.hata" bos="Bu filtreye ait gösterim bulunamadı." />
      <Sayfalama :sayfa="listeler.impressions.sayfa" :toplam="listeler.impressions.toplam" birim="gösterim" :pasif="listeler.impressions.yukleniyor" @update:sayfa="sayfaSec('impressions', $event)" />
    </template>

    <template v-else>
      <Tablo etiket="Kiosk olayları" :sutunlar="OLAY" :satirlar="listeler.events.satirlar" :yukleniyor="listeler.events.yukleniyor" :hata="listeler.events.hata" bos="Bu filtreye ait kiosk olayı bulunamadı.">
        <template #hucre-event_type="{ satir }"><Etiket :metin="satir.event_type || 'Yok'" /></template>
        <template #hucre-severity="{ satir }"><Etiket :metin="satir.severity || 'Yok'" :ton="ONEM_TONU[satir.severity] || 'notr'" /></template>
      </Tablo>
      <Sayfalama :sayfa="listeler.events.sayfa" :toplam="listeler.events.toplam" birim="olay" :pasif="listeler.events.yukleniyor" @update:sayfa="sayfaSec('events', $event)" />
    </template>

    <DanismaAyrintisi :qr="acikQr" @kapat="kapat" @kaydedildi="kaydedildi" />
  </SayfaListe>
</template>
