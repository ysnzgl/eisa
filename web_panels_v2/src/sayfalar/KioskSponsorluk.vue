<script setup>
import { computed, onMounted } from 'vue';
import {
  Alan, AramaliSecim, Bolum, Dugme, Durum, Etiket, Isaret, Izgara, Metin, Pencere, SatirListesi, SayfaListe, Secim, SecimKutulari,
  SponsorlukYayinAkisi, SponsorlukZamanAlani, Tablo,
} from '@/ui';
import { SEKMELER, satirHatalari, satirIpucu, useKioskSponsorluk } from '../composables/kioskSponsorluk';
import { WEEKDAYS, weekdaysText } from '../composables/useSponsorship';

const k = useKioskSponsorluk();
const {
  onay, karar, kiosklar, kioskYukleniyor, kioskArama, yalnizAtanmamis, seciliId, seciliKiosk, kioskSec, sekme,
  satirlar, sponYukleniyor, kaydediliyor, eklenecek, eklenebilir, kapasiteCakismalari, otomatikSorunlar, kirli, hepsiGecerli,
  satirEkle, satirKaldir, satirOnizlemesi, toplamDoluluk, kaydet, vazgec,
  takvimTarihi, takvimKipi, takvimYukleniyor, takvim, seciliSaat, takvimiYukle, saatSec, simdiKonumu,
  sim, simYukleniyor, simSonuc, senaryo, senaryoEkle, senaryoSil, simuleEt,
  kopyaHedefleri, kopyaOnizleme, kopyaYukleniyor, kopyaArama, kopyaAdaylari, kopyaHedefi, kopyaOnizle, kopyala,
} = k;

const GUNLER = WEEKDAYS.map((w) => ({ id: w.value, ad: w.label }));
const SURELER = [{ deger: '15', ad: '15' }, { deger: '30', ad: '30' }, { deger: '45', ad: '45' }, { deger: '60', ad: '60' }, { deger: 'custom', ad: 'Özel' }];
const KIPLER = [{ deger: 'draft', ad: 'Taslak (kaydedilmemiş)' }, { deger: 'published', ad: 'Yayında' }];
const SUTUNLAR = [
  { anahtar: 'kampanya', ad: 'Sponsorluk' }, { anahtar: 'pencere', ad: 'Pencere' }, { anahtar: 'sayi', ad: 'Sayı' }, { anahtar: 'gunler', ad: 'Günler' },
  { anahtar: 'tarih', ad: 'Tarih Aralığı' }, { anahtar: 'aktif', ad: 'Aktif' }, { anahtar: 'kapasite', ad: 'Kapasite' },
];
const SENARYO_SUTUNLARI = [{ anahtar: 'label', ad: 'Etiket' }, { anahtar: 'sure', ad: 'Süre' }, { anahtar: 'adet', ad: 'Adet' }, { anahtar: 'pencere', ad: 'Pencere' }];
const konum = (x) => [x?.il_adi, x?.ilce_adi].filter(Boolean).join(' / ');
const sayi = (v) => (v === '' ? '' : Number(v));

const kioskSatirlari = computed(() => kiosklar.value.map((x) => ({
  id: x.id, kiosk: x, baslik: x.ad, son: `${x.sponsorship_count ?? 0} sponsorluk`,
  alt: [x.eczane_adi, konum(x), x.is_online ? 'Çevrimiçi' : 'Çevrimdışı'].filter(Boolean).join(' · '),
})));
const satirHataListesi = computed(() => satirlar.value.flatMap((r) => satirHatalari(r).map((h) => `${r.campaign_name}: ${h}`)));
const gunlukSatirlar = computed(() => (simSonuc.value?.probe?.days || []));
const senaryoSonucu = computed(() => (simSonuc.value?.scenario?.lines || []).map((l, i) => ({ ...l, sira: i })));
const kopyaSatirlari = computed(() => (kopyaOnizleme.value?.targets || []).map((t) => ({
  id: t.kiosk_id, ad: t.kiosk_name, ekle: t.added?.length ? `+ ${t.added.join(', ')}` : '', sil: t.removed?.length ? `− ${t.removed.join(', ')}` : '', kalan: t.kept?.length ? `= ${t.kept.join(', ')}` : '',
})));
onMounted(k.kiosklariYukle);
</script>

<template>
  <SayfaListe baslik="Kiosk Sponsorluk" alt="Her kiosk için sponsorluk atamalarını cihaz bazlı yönetin.">
    <template #araclar>
      <Alan v-model="kioskArama" tur="arama" etiket="Kiosk / eczane ara" gizli-etiket yer="Kiosk / eczane ara" />
      <Isaret v-model="yalnizAtanmamis" etiket="Atanmamış" />
    </template>

    <Izgara duzen="genisDar">
      <Bolum v-if="!seciliId" baslik="Kiosk seçin">
        <Durum metin="Yönetmek için listeden bir kiosk seçin." />
      </Bolum>
      <Bolum v-else :baslik="seciliKiosk?.ad || 'Kiosk'">
        <template #araclar><Etiket :metin="seciliKiosk?.is_online ? 'Çevrimiçi' : 'Çevrimdışı'" :ton="seciliKiosk?.is_online ? 'olumlu' : 'notr'" /></template>
        <Izgara duzen="yigin">
          <Metin ton="soluk">{{ [seciliKiosk?.eczane_adi, konum(seciliKiosk)].filter(Boolean).join(' · ') }}</Metin>
          <Secim v-model="sekme" etiket="Kiosk sekmeleri" :secenekler="SEKMELER" />

          <template v-if="sekme === 'sponsorships'">
            <Durum v-if="sponYukleniyor" tur="yukleniyor" metin="Yükleniyor" />
            <template v-else>
              <Izgara duzen="satir">
                <AramaliSecim v-model="eklenecek" :secenekler="eklenebilir" etiket="Sponsorluk ekle" yer="Sponsorluk ekle (ara)" />
                <Dugme tur="ana" :pasif="!eklenecek" @click="satirEkle">Ekle</Dugme>
              </Izgara>
              <Metin v-if="kapasiteCakismalari.length" ton="hata" satirlar>Kapasite aşıldı
{{ kapasiteCakismalari.map((c) => `${c.date} — ${c.campaign_name}: istenen ${c.requested}, yerleşen ${c.placed}`).join('\n') }}</Metin>
              <Metin v-if="otomatikSorunlar.length" ton="dikkat">Hedeflemeyle atanamayan sponsorluk: Bu kiosk {{ otomatikSorunlar.map((s) => s.campaign_name).join(', ') }} hedefinde ama döngü kapasitesi dolu. Kapasite açılınca otomatik atanır.</Metin>
              <Tablo :sutunlar="SUTUNLAR" :satirlar="satirlar" anahtar="campaign_id" etiket="Kiosk sponsorlukları" bos="Bu kioska henüz sponsorluk atanmamış. Yukarıdan ekleyin.">
                <template #hucre-kampanya="{ satir }">
                  <Metin kalin>{{ satir.campaign_name }}</Metin>
                  <Metin v-if="satir.advertiser_name" ton="soluk" kucuk>{{ satir.advertiser_name }}</Metin>
                  <template v-if="satir.otomatik"><Etiket metin="Hedefleme" ton="vurgu" /><Metin v-if="satir.plan_ozel" ton="soluk" kucuk>özel plan</Metin></template>
                </template>
                <template #hucre-pencere="{ satir }">
                  <SponsorlukZamanAlani v-model="satir.window_start" :etiket="`${satir.campaign_name} başlangıç saati`" gizli-etiket />
                  <SponsorlukZamanAlani v-model="satir.window_end" :etiket="`${satir.campaign_name} bitiş saati`" gizli-etiket />
                </template>
                <template #hucre-sayi="{ satir }">
                  <Alan :model-value="satir.count" tur="sayi" en-az="1" :etiket="`${satir.campaign_name} gösterim sayısı`" gizli-etiket @update:model-value="satir.count = sayi($event)" />
                  <Metin v-if="satirIpucu(satir)" ton="soluk" kucuk>max ~{{ satirIpucu(satir) }}</Metin>
                </template>
                <template #hucre-gunler="{ satir }">
                  <SecimKutulari v-model="satir.active_weekdays" :ogeler="GUNLER" :etiket="`${satir.campaign_name} günleri`" />
                  <Metin ton="soluk" kucuk>{{ weekdaysText(satir.active_weekdays) }}</Metin>
                </template>
                <template #hucre-tarih="{ satir }">
                  <Alan v-model="satir.start_date" tur="tarih" :etiket="`${satir.campaign_name} başlangıç tarihi`" gizli-etiket />
                  <Alan v-model="satir.end_date" tur="tarih" :etiket="`${satir.campaign_name} bitiş tarihi`" gizli-etiket />
                </template>
                <template #hucre-aktif="{ satir }"><Isaret v-model="satir.is_active" anahtar :etiket="satir.is_active ? 'Aktif' : 'Pasif'" /></template>
                <template #hucre-kapasite="{ satir }">
                  <Etiket v-if="satirOnizlemesi(satir)" :metin="`${satirOnizlemesi(satir).placed}/${satirOnizlemesi(satir).requested}`" :ton="satirOnizlemesi(satir).unplaced > 0 ? 'tehlike' : 'olumlu'" />
                  <Metin v-else ton="soluk">—</Metin>
                </template>
                <template #eylem="{ satir }">
                  <Dugme :pasif="satir.otomatik" dikkat @click="satirKaldir(satirlar.indexOf(satir))">{{ satir.otomatik ? 'Kaldırılamaz' : 'Kaldır' }}</Dugme>
                </template>
              </Tablo>
              <Metin v-if="satirlar.length" kalin>Toplam doluluk: {{ Math.round(toplamDoluluk * 100) }}%</Metin>
              <Metin v-for="h in satirHataListesi" :key="h" ton="hata" kucuk>{{ h }}</Metin>
              <Izgara duzen="satir">
                <Dugme :pasif="!kirli || kaydediliyor" @click="vazgec">Vazgeç</Dugme>
                <Dugme tur="ana" :pasif="!kirli || !hepsiGecerli" :bekliyor="kaydediliyor" @click="kaydet">{{ kaydediliyor ? 'Kaydediliyor' : 'Kaydet' }}</Dugme>
              </Izgara>
            </template>
          </template>

          <template v-else-if="sekme === 'calendar'">
            <Izgara duzen="satir">
              <Alan v-model="takvimTarihi" tur="tarih" etiket="Tarih" />
              <Secim v-model="takvimKipi" etiket="Takvim türü" :secenekler="KIPLER" />
              <Dugme @click="takvimiYukle">Yenile</Dugme>
            </Izgara>
            <Durum v-if="takvimYukleniyor" tur="yukleniyor" metin="Yükleniyor" />
            <SponsorlukYayinAkisi v-else-if="takvim" :saatler="takvim.hours" :ogeler="takvim.items" :secili-saat="seciliSaat" :simdi="simdiKonumu" @sec="saatSec" />
            <Durum v-else metin="Veri yok." />
          </template>

          <template v-else-if="sekme === 'simulate'">
            <Bolum baslik="Probe: bu kioska kaç gösterim sığar?">
              <Izgara duzen="yigin">
                <Izgara duzen="satir">
                  <Alan v-model="sim.duration" tur="secim" etiket="Süre (sn)" :secenekler="SURELER" />
                  <Alan v-if="sim.duration === 'custom'" :model-value="sim.customDuration" tur="sayi" en-az="1" en-cok="60" etiket="Özel süre" @update:model-value="sim.customDuration = sayi($event)" />
                  <SponsorlukZamanAlani v-model="sim.window_start" etiket="Başlangıç" />
                  <SponsorlukZamanAlani v-model="sim.window_end" etiket="Bitiş" />
                  <Alan v-model="sim.date_from" tur="tarih" etiket="Baş. tarih" />
                  <Alan v-model="sim.date_to" tur="tarih" etiket="Bit. tarih" />
                </Izgara>
                <SecimKutulari v-model="sim.weekdays" :ogeler="GUNLER" etiket="Simülasyon günleri" />
                <Isaret v-model="sim.include_existing" etiket="Mevcut sponsorlukları dahil et" />
              </Izgara>
            </Bolum>
            <Bolum baslik="Senaryo hesaplayıcı">
              <template #araclar><Dugme @click="senaryoEkle">Senaryo satırı ekle</Dugme></template>
              <Tablo :sutunlar="SENARYO_SUTUNLARI" :satirlar="senaryo" anahtar="sira" etiket="Senaryo satırları" bos="Senaryo satırı yok. Probe tek başına hesaplanır.">
                <template #hucre-label="{ satir }"><Alan v-model="satir.label" etiket="Etiket" gizli-etiket /></template>
                <template #hucre-sure="{ satir }"><Alan :model-value="satir.duration_seconds" tur="sayi" en-az="1" en-cok="60" :etiket="`${satir.label} süre`" gizli-etiket @update:model-value="satir.duration_seconds = sayi($event)" /></template>
                <template #hucre-adet="{ satir }"><Alan :model-value="satir.count" tur="sayi" en-az="1" :etiket="`${satir.label} adet`" gizli-etiket @update:model-value="satir.count = sayi($event)" /></template>
                <template #hucre-pencere="{ satir }">
                  <SponsorlukZamanAlani v-model="satir.window_start" :etiket="`${satir.label} başlangıç`" gizli-etiket />
                  <SponsorlukZamanAlani v-model="satir.window_end" :etiket="`${satir.label} bitiş`" gizli-etiket />
                </template>
                <template #eylem="{ satir }"><Dugme dikkat @click="senaryoSil(senaryo.indexOf(satir))">Sil</Dugme></template>
              </Tablo>
            </Bolum>
            <Izgara duzen="satir"><Dugme tur="ana" :bekliyor="simYukleniyor" @click="simuleEt">{{ simYukleniyor ? 'Hesaplanıyor' : 'Simüle Et' }}</Dugme></Izgara>
            <template v-if="simSonuc">
              <Bolum v-if="simSonuc.probe" baslik="Probe sonucu">
                <Metin kalin>En fazla {{ simSonuc.probe.max_shows_min }} gösterim ({{ simSonuc.probe.duration_seconds }} sn · {{ simSonuc.probe.window_start }}–{{ simSonuc.probe.window_end }})</Metin>
                <Tablo :sutunlar="[{ anahtar: 'date', ad: 'Tarih' }, { anahtar: 'max_shows', ad: 'Max gösterim', sag: true }, { anahtar: 'free_seconds', ad: 'Boş saniye', sag: true }]" :satirlar="gunlukSatirlar" anahtar="date" etiket="Günlük probe sonucu" />
              </Bolum>
              <Bolum v-if="simSonuc.scenario" baslik="Senaryo sonucu">
                <template #araclar><Etiket :metin="simSonuc.scenario.feasible ? 'Uygulanabilir' : 'Uygulanamaz'" :ton="simSonuc.scenario.feasible ? 'olumlu' : 'tehlike'" /></template>
                <Tablo :sutunlar="[{ anahtar: 'label', ad: 'Satır' }, { anahtar: 'requested', ad: 'İstenen', sag: true }, { anahtar: 'placed_min', ad: 'Yerleşen (min)', sag: true }, { anahtar: 'unplaced_max', ad: 'Yerleşmeyen (max)', sag: true }]" :satirlar="senaryoSonucu" anahtar="sira" etiket="Senaryo sonucu" />
              </Bolum>
            </template>
          </template>

          <template v-else>
            <Metin ton="dikkat">Hedef kioskların mevcut sponsorluk takvimi tamamen SİLİNİP üzerine yazılır.</Metin>
            <Alan v-model="kopyaArama" tur="arama" etiket="Hedef kiosk ara" gizli-etiket yer="Hedef kiosk ara" />
            <Durum v-if="!kopyaAdaylari.length" metin="Hedef olabilecek kiosk yok." />
            <Izgara v-else duzen="satir">
              <Isaret v-for="h in kopyaAdaylari" :key="h.id" :model-value="kopyaHedefleri.includes(h.id)" :etiket="h.ad" :aciklama="h.eczane_adi || ''" @update:model-value="kopyaHedefi(h.id, $event)" />
            </Izgara>
            <Izgara duzen="satir">
              <Dugme :pasif="!kopyaHedefleri.length || kopyaYukleniyor" @click="kopyaOnizle">Önizle</Dugme>
              <Dugme tur="ana" :pasif="!kopyaOnizleme || kopyaYukleniyor" @click="kopyala">Kopyala (Üzerine Yaz)</Dugme>
            </Izgara>
            <template v-if="kopyaOnizleme">
              <Metin ton="soluk">Kaynakta {{ kopyaOnizleme.item_count }} sponsorluk var.</Metin>
              <Tablo :sutunlar="[{ anahtar: 'ad', ad: 'Kiosk', vurgu: true }, { anahtar: 'ekle', ad: 'Eklenecek' }, { anahtar: 'sil', ad: 'Silinecek' }, { anahtar: 'kalan', ad: 'Korunacak' }]" :satirlar="kopyaSatirlari" etiket="Kopyalama önizlemesi" bos="Hedef kiosk yok." />
            </template>
          </template>
        </Izgara>
      </Bolum>

      <Bolum baslik="Kiosklar">
        <Durum v-if="kioskYukleniyor && !kiosklar.length" tur="yukleniyor" metin="Yükleniyor" />
        <Durum v-else-if="!kiosklar.length" metin="Kiosk bulunamadı." />
        <SatirListesi v-else :ogeler="kioskSatirlari">
          <template #eylem="{ oge }"><Dugme :tur="String(oge.id) === String(seciliId) ? 'ana' : 'normal'" :aria-pressed="String(oge.id) === String(seciliId)" @click="kioskSec(oge.kiosk)">{{ String(oge.id) === String(seciliId) ? 'Seçili' : 'Seç' }}</Dugme></template>
        </SatirListesi>
      </Bolum>
    </Izgara>

    <Pencere :acik="onay.acik" :baslik="onay.baslik" @kapat="karar(false)">
      <Metin>{{ onay.mesaj }}</Metin>
      <template #eylemler><Dugme @click="karar(false)">Vazgeç</Dugme><Dugme tur="ana" @click="karar(true)">{{ onay.etiket }}</Dugme></template>
    </Pencere>
  </SayfaListe>
</template>
