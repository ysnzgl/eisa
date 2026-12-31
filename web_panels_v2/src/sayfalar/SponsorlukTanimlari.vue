<script setup>
import { computed, onMounted } from 'vue';
import {
  Adimlar, Alan, AramaliSecim, Bolum, Cekmece, DosyaSec, Dugme, Durum, Etiket, Izgara, Medya, Metin, OzetSatiri, Pencere, SayfaListe, Secim, SecimKutulari,
  SponsorlukHedefleme, SponsorlukZamanAlani, Tablo,
} from '@/ui';
import { sponsorshipMoney } from '../composables/sponsorshipPricing';
import { ADIMLAR, DURUM_SUZGECI, durumu, kapakMedyasi, tarihYaz, tutarAlti, tutarYaz, useSponsorlukTanimlari } from '../composables/sponsorlukTanimlari';
import { WEEKDAYS, weekdaysText } from '../composables/useSponsorship';

const s = useSponsorlukTanimlari();
const {
  onay, karar, kampanyalar, tarifeler, bolgeler, yukleniyor, arama, durumSuzgeci, suzulmus, ozet,
  acik, duzenlenen, adim, kaydediliyor, medyaYukleniyor, adimHatasi, form, ilceDetaylari, sure, hesapTarifesi, tarifeBolgesiHedefte, hedefVar,
  yeni, duzenle, kapat, ileri, geri, adimaGit, baslangicDegisti, sureDegisti, medyaYukle, islemMedyasiYukle, islemMedyasiniKaldir, medyaKaldir, kaydet,
  silinecek, siliniyor, sil, atanmisKiosklar, atanmisYukleniyor, otomatikSorunlar, atanmisCihazSayisi, kampanyaToplami,
  atamaAcik, atama, atamaOnizleme, atamaYukleniyor, atamaCihazSayisi, atamaToplami, atamaSecenekleri, atamaAc, atamaOnizle, ata, kioskAdi,
} = s;

const GUNLER = WEEKDAYS.map((w) => ({ id: w.value, ad: w.label }));
const DURUM_SECENEKLERI = [{ deger: 'ACTIVE', ad: 'Aktif' }, { deger: 'PAUSED', ad: 'Duraklatıldı' }, { deger: 'COMPLETED', ad: 'Tamamlandı' }];
const BIRIMLER = [{ deger: 'days', ad: 'Gün' }, { deger: 'months', ad: 'Ay' }, { deger: 'years', ad: 'Yıl' }];
const SURELER = [5, 10, 15, 30, 60].map((x) => ({ deger: x, ad: `${x} sn` }));
const SUTUNLAR = [
  { anahtar: 'sponsorluk', ad: 'Sponsorluk' }, { anahtar: 'tarih', ad: 'Tarih Aralığı', yaz: (c) => `${tarihYaz(c.start_date)} → ${tarihYaz(c.end_date)}` },
  { anahtar: 'medya', ad: 'Medya', sag: true, yaz: (c) => String((c.creatives || []).length) }, { anahtar: 'kiosk', ad: 'Kiosk', sag: true, yaz: (c) => String(c.assigned_kiosk_count ?? 0) },
  { anahtar: 'tutar', ad: 'Toplam tutar' }, { anahtar: 'durum', ad: 'Durum' },
];
const ATANMIS_SUTUNLARI = [
  { anahtar: 'kiosk', ad: 'Kiosk' }, { anahtar: 'kaynak', ad: 'Kaynak' }, { anahtar: 'pencere', ad: 'Pencere', yaz: (a) => `${a.window_start}–${a.window_end}` },
  { anahtar: 'count', ad: 'Sayı', sag: true }, { anahtar: 'gunler', ad: 'Günler', yaz: (a) => weekdaysText(a.active_weekdays) }, { anahtar: 'aktif', ad: 'Aktif' },
];
const ozetOgeleri = computed(() => [
  { id: 'toplam', ad: 'Toplam', sayi: ozet.value.toplam }, { id: 'aktif', ad: 'Aktif', sayi: ozet.value.aktif },
  { id: 'duraklatildi', ad: 'Duraklatıldı', sayi: ozet.value.duraklatildi }, { id: 'kiosk', ad: 'Kiosk Ataması', sayi: ozet.value.kiosk },
]);
const tarifeSecenekleri = computed(() => tarifeler.value.map((t) => ({ deger: t.id, ad: `${t.ad} · ${sponsorshipMoney(t.brut_bedel)}${t.ucretlendirme === 'CIHAZ_BASI' ? ' / cihaz' : ' (sabit)'}` })));
const bolgeSecenekleri = computed(() => bolgeler.value.map((b) => ({ deger: b.id, ad: b.ad })));
const ilkMedya = computed(() => form.creatives[0] || null);
const ucretliCihaz = computed(() => Math.min(atanmisCihazSayisi.value, hesapTarifesi.value?.tavan_cihaz || atanmisCihazSayisi.value));
const tarifeAsildi = computed(() => hesapTarifesi.value?.tavan_cihaz && hesapTarifesi.value?.max_cihaz && atanmisCihazSayisi.value > hesapTarifesi.value.max_cihaz);
const reddedilenler = computed(() => (atamaOnizleme.value?.rejected || []).map((r) => `${r.kiosk_name || kioskAdi(r.kiosk_id)}${r.conflicts?.length ? ` (${r.conflicts.map((c) => `${c.date}: ${c.placed}/${c.requested}`).join('; ')})` : ''}`));
const sayi = (v) => (v === '' ? '' : Number(v));
onMounted(() => Promise.all([s.yenile(), s.ticariTanimlariYukle()]));
</script>

<template>
  <SayfaListe baslik="Sponsorluk Tanımları" alt="Sponsorluk kampanyalarını ve medyalarını tanımlayın; kiosklara buradan atayın.">
    <template #eylemler><Dugme tur="ana" @click="yeni">Yeni Sponsorluk</Dugme></template>
    <template #araclar>
      <Alan v-model="arama" tur="arama" etiket="Ad / sponsor ara" gizli-etiket yer="Ad / sponsor ara" />
      <Secim v-model="durumSuzgeci" etiket="Durum filtresi" :secenekler="DURUM_SUZGECI" />
    </template>
    <template #serit><OzetSatiri :ogeler="ozetOgeleri" /></template>

    <Bolum>
      <Tablo :sutunlar="SUTUNLAR" :satirlar="suzulmus" :yukleniyor="yukleniyor" etiket="Sponsorluklar" :bos="kampanyalar.length ? 'Filtreye uyan sponsorluk bulunamadı.' : 'Henüz sponsorluk tanımlanmamış.'">
        <template #hucre-sponsorluk="{ satir }">
          <Izgara duzen="satir">
            <Medya :kaynak="kapakMedyasi(satir)" :ad="satir.name" oran="1/1" kucuk />
            <Izgara duzen="yigin"><Metin kalin>{{ satir.name }}</Metin><Metin ton="soluk" kucuk>{{ satir.advertiser_name || 'Sponsor yok' }}</Metin></Izgara>
          </Izgara>
        </template>
        <template #hucre-tutar="{ satir }"><Metin kalin>{{ tutarYaz(satir) }}</Metin><Metin v-if="tutarAlti(satir)" ton="soluk" kucuk>{{ tutarAlti(satir) }}</Metin></template>
        <template #hucre-durum="{ satir }"><Etiket :metin="durumu(satir).ad" :ton="durumu(satir).ton" /></template>
        <template #eylem="{ satir }"><Dugme tur="bag" @click="duzenle(satir)">Düzenle</Dugme><Dugme tur="bag" @click="silinecek = satir">Sil</Dugme></template>
      </Tablo>
    </Bolum>

    <Cekmece :acik="acik" :baslik="duzenlenen ? 'Sponsorluğu Düzenle' : 'Yeni Sponsorluk'" :alt="duzenlenen ? form.name : ''" @kapat="kapat">
      <Izgara duzen="yigin">
        <Adimlar :adimlar="ADIMLAR" :aktif="adim - 1" gecilebilir @sec="adimaGit($event + 1)" />

        <template v-if="adim === 1">
          <Alan v-model="form.name" etiket="Sponsorluk adı *" yer="Örn. Bayer Yaz Kampanyası" />
          <Izgara>
            <Alan v-model="form.advertiser_name" etiket="Sponsor" yer="Örn. Bayer İlaç" />
            <Alan v-model="form.status" tur="secim" etiket="Durum" :secenekler="DURUM_SECENEKLERI" />
            <Alan v-model="form.sponsorluk_tarifesi" tur="secim" etiket="Sponsorluk Tarifesi *" yer="Seçiniz…" :secenekler="tarifeSecenekleri" />
            <Alan v-model="form.bolge" tur="secim" etiket="Bölge" yer="Bölgesiz / eczane bazlı" :secenekler="bolgeSecenekleri" />
          </Izgara>
          <Izgara duzen="satir">
            <SponsorlukZamanAlani :model-value="form.start_date" tur="tarihSaat" etiket="Başlangıç *" @update:model-value="baslangicDegisti" />
            <Alan :model-value="sure.deger" tur="sayi" etiket="Süre *" en-az="0" @update:model-value="sureDegisti('deger', $event)" />
            <Alan :model-value="sure.birim" tur="secim" etiket="Süre birimi" :secenekler="BIRIMLER" @update:model-value="sureDegisti('birim', $event)" />
            <SponsorlukZamanAlani :model-value="form.end_date" tur="tarihSaat" etiket="Bitiş (otomatik)" salt />
          </Izgara>
        </template>

        <template v-else-if="adim === 2">
          <Bolum baslik="Bekleme Ekranı Medyası *">
            <Izgara duzen="yigin">
              <Metin ton="soluk">Dikey (9:16) · görsel veya video. İdeal ölçü (genişlik × yükseklik): 1080 × 1920 px</Metin>
              <DosyaSec v-if="!ilkMedya" :model-value="null" etiket="Dosya seç" kabul="image/*,video/mp4,video/webm" aciklama="JPG, PNG, WEBP, MP4, WEBM · max 100 MB" :pasif="medyaYukleniyor" @update:model-value="medyaYukle" />
              <Izgara v-else>
                <Medya :kaynak="ilkMedya.media_url || ilkMedya.uploaded_url" ad="Bekleme medyası" oran="9/16" />
                <Izgara duzen="yigin">
                  <Metin kalin>{{ ilkMedya.name }}</Metin>
                  <Alan :model-value="ilkMedya.duration_seconds" tur="secim" etiket="Ekran süresi" :secenekler="SURELER" :pasif="!!ilkMedya.id" @update:model-value="ilkMedya.duration_seconds = Number($event)" />
                  <Dugme v-if="!ilkMedya.id" @click="medyaKaldir(0)">Kaldır</Dugme>
                </Izgara>
              </Izgara>
            </Izgara>
          </Bolum>
          <Bolum baslik="İşlem Ekranı Medyası">
            <Izgara duzen="yigin">
              <Metin ton="soluk">Yatay · opsiyonel. İdeal ölçü (genişlik × yükseklik): 1080 × 768 px</Metin>
              <Metin ton="soluk" kucuk>Kiosk kullanılırken alt şeritte gösterilir. Yüklenmezse bekleme görseli kullanılır.</Metin>
              <template v-if="ilkMedya?.active_media_url">
                <Medya :kaynak="ilkMedya.active_media_url" ad="İşlem medyası" oran="1080/768" />
                <Izgara duzen="satir"><Dugme @click="islemMedyasiniKaldir">Kaldır</Dugme></Izgara>
              </template>
              <DosyaSec v-else :model-value="null" etiket="Dosya seç (yatay)" kabul="image/*,video/mp4,video/webm" :aciklama="ilkMedya ? 'Görsel veya video' : 'Önce bekleme medyasını yükleyin'" :pasif="medyaYukleniyor || !ilkMedya" @update:model-value="islemMedyasiYukle" />
            </Izgara>
          </Bolum>
          <Durum v-if="medyaYukleniyor" tur="yukleniyor" metin="Yükleniyor" />
        </template>

        <template v-else>
          <Bolum baslik="Hedefleme">
            <Izgara duzen="yigin">
              <Metin ton="soluk">Hedefteki eczanelerin aktif kiosklarına varsayılan plan otomatik atanır; bölgeye/ile yeni eklenen kiosklar otomatik başlar.</Metin>
              <SponsorlukHedefleme v-model:eczaneler="form.hedef_eczaneler" v-model:iller="form.hedef_iller" v-model:ilceler="form.hedef_ilceler" v-model:bolgeler="form.hedef_bolgeler"
                :ilce-detaylari="ilceDetaylari" :bos-aciklama="tarifeBolgesiHedefte ? '' : 'Hedef seçilmezse kiosklara yalnız elle (Kiosklara Ata) atanır.'" />
              <Metin v-if="tarifeBolgesiHedefte" ton="dikkat">Bölge tarifesinin bölgesi kaydedilince hedef bölgelere otomatik eklenir; eczane katkı payı bu tarife bölgesinden hesaplanır.</Metin>
            </Izgara>
          </Bolum>
          <Bolum v-if="hedefVar" baslik="Varsayılan yayın planı" not="Döngü kapasitesi dolu kiosklara atama yapılmaz; aşağıda listelenir ve kapasite açılınca otomatik yeniden denenir. Tek bir kioskun planı Kiosk Sponsorluk ekranından değiştirilebilir.">
            <Izgara duzen="yigin">
              <Metin ton="soluk" kucuk>Hedefle atanan her kiosk için</Metin>
              <Izgara duzen="satir">
                <SponsorlukZamanAlani v-model="form.plan_baslangic" etiket="Başlangıç" />
                <SponsorlukZamanAlani v-model="form.plan_bitis" etiket="Bitiş (00:00 = gün sonu)" />
                <Alan :model-value="form.plan_adet" tur="sayi" en-az="1" etiket="Günlük gösterim *" @update:model-value="form.plan_adet = sayi($event)" />
              </Izgara>
              <Metin ton="soluk" kucuk>Günler (boş = her gün)</Metin>
              <SecimKutulari v-model="form.plan_gunleri" :ogeler="GUNLER" etiket="Plan günleri" />
            </Izgara>
          </Bolum>
          <Metin v-if="duzenlenen && otomatikSorunlar.length" ton="dikkat">Kapasite dolu olduğu için atanamayan {{ otomatikSorunlar.length }} kiosk: {{ otomatikSorunlar.map((x) => [x.kiosk_name, x.eczane_adi].filter(Boolean).join(' — ')).join(', ') }}</Metin>
          <Bolum baslik="Atanmış Kiosklar">
            <template #araclar><Dugme :pasif="!duzenlenen" @click="atamaAc">Elle Kiosk Ata</Dugme></template>
            <Metin ton="soluk">{{ duzenlenen ? `${atanmisKiosklar.length} kiosk atanmış · ${atanmisKiosklar.filter((a) => a.otomatik).length} hedeflemeyle` : 'Kaydedince hedefteki kiosklara atanır.' }}</Metin>
            <Durum v-if="!duzenlenen" metin="Önce sponsorluğu kaydedin." />
            <Tablo v-else :sutunlar="ATANMIS_SUTUNLARI" :satirlar="atanmisKiosklar" :yukleniyor="atanmisYukleniyor" etiket="Atanmış kiosklar" bos="Bu sponsorluk henüz hiçbir kioska atanmamış.">
              <template #hucre-kiosk="{ satir }"><Metin kalin>{{ satir.kiosk_name }}</Metin><Metin ton="soluk" kucuk>{{ [satir.eczane_adi, satir.il_adi, satir.ilce_adi].filter(Boolean).join(' · ') || '—' }}</Metin></template>
              <template #hucre-kaynak="{ satir }"><Etiket :metin="satir.otomatik ? 'Hedefleme' : 'Elle'" :ton="satir.otomatik ? 'vurgu' : 'notr'" /><Metin v-if="satir.plan_ozel" ton="soluk" kucuk>özel plan</Metin></template>
              <template #hucre-aktif="{ satir }"><Etiket :metin="satir.is_active ? 'Evet' : 'Hayır'" :ton="satir.is_active ? 'olumlu' : 'notr'" /></template>
            </Tablo>
          </Bolum>
        </template>

        <template v-if="hesapTarifesi">
          <Metin kalin>Toplam tutar (KDV dahil): {{ kampanyaToplami === null ? '—' : sponsorshipMoney(kampanyaToplami) }}</Metin>
          <Metin v-if="tarifeAsildi" ton="soluk" kucuk>Tarife aralığı aşıldı. Güncel liste fiyatını seçin.</Metin>
          <Metin v-else-if="hesapTarifesi.ucretlendirme === 'CIHAZ_BASI'" ton="soluk" kucuk>{{ sponsorshipMoney(hesapTarifesi.brut_bedel) }} × {{ ucretliCihaz }} ücretli cihaz ({{ atanmisCihazSayisi }} atanmış). Hedefleme kaydedildiğinde toplam, başarıyla atanan cihazlara göre güncellenir.</Metin>
          <Metin v-else ton="soluk" kucuk>Sabit tarife bedeli.</Metin>
        </template>
        <Metin v-if="adimHatasi" ton="hata">{{ adimHatasi }}</Metin>
      </Izgara>
      <template #eylemler>
        <Metin>Adım {{ adim }} / {{ ADIMLAR.length }}</Metin>
        <Dugme v-if="adim > 1" @click="geri">Geri</Dugme>
        <Dugme v-if="adim < 3" @click="ileri">İleri</Dugme>
        <Dugme tur="ana" :pasif="medyaYukleniyor" :bekliyor="kaydediliyor" @click="kaydet">{{ kaydediliyor ? 'Kaydediliyor' : 'Kaydet' }}</Dugme>
      </template>
    </Cekmece>

    <Pencere :acik="atamaAcik" baslik="Kiosklara Ata" genis @kapat="atamaAcik = false">
      <Metin v-if="form.name" ton="soluk">{{ form.name }}</Metin>
      <AramaliSecim v-model="atama.kiosk_ids" :secenekler="atamaSecenekleri" etiket="Kiosklar *" yer="Kiosk ara / seç" coklu />
      <template v-if="atamaToplami !== null">
        <Metin kalin>Seçim sonrası toplam: {{ sponsorshipMoney(atamaToplami) }} (KDV dahil)</Metin>
        <Metin ton="soluk" kucuk>Mevcut atamalar ve seçilenler: {{ atamaCihazSayisi }} farklı cihaz. Toplam, atama başarıyla kaydedildiğinde kesinleşir.</Metin>
      </template>
      <Izgara duzen="satir">
        <SponsorlukZamanAlani v-model="atama.window_start" etiket="Başlangıç" />
        <SponsorlukZamanAlani v-model="atama.window_end" etiket="Bitiş" />
        <Alan :model-value="atama.count" tur="sayi" en-az="1" etiket="Günlük gösterim" @update:model-value="atama.count = sayi($event)" />
      </Izgara>
      <Metin ton="soluk" kucuk>Günler (boş = her gün)</Metin>
      <SecimKutulari v-model="atama.weekdays" :ogeler="GUNLER" etiket="Atama günleri" />
      <Izgara duzen="satir">
        <Alan v-model="atama.start_date" tur="tarih" etiket="Başlangıç tarihi (opsiyonel)" />
        <Alan v-model="atama.end_date" tur="tarih" etiket="Bitiş tarihi (opsiyonel)" />
      </Izgara>
      <template v-if="atamaOnizleme">
        <Metin v-if="atamaOnizleme.assigned?.length" ton="olumlu">Atanacak ({{ atamaOnizleme.assigned.length }}): {{ atamaOnizleme.assigned.map(kioskAdi).join(', ') }}</Metin>
        <Metin v-if="atamaOnizleme.skipped_already_assigned?.length" ton="soluk">Zaten atanmış, atlanacak: {{ atamaOnizleme.skipped_already_assigned.map(kioskAdi).join(', ') }}</Metin>
        <Metin v-if="reddedilenler.length" ton="hata" satirlar>Reddedilen (kapasite):
{{ reddedilenler.join('\n') }}</Metin>
      </template>
      <template #eylemler>
        <Dugme :pasif="atamaYukleniyor || !atama.kiosk_ids.length" @click="atamaOnizle">Önizle</Dugme>
        <Dugme tur="ana" :pasif="!atama.kiosk_ids.length" :bekliyor="atamaYukleniyor" @click="ata">Ata</Dugme>
      </template>
    </Pencere>

    <Pencere :acik="!!silinecek" baslik="Sponsorluğu Sil" @kapat="silinecek = null">
      <Metin>'{{ silinecek?.name }}' silinecek. Emin misiniz?</Metin>
      <template #eylemler><Dugme @click="silinecek = null">Vazgeç</Dugme><Dugme tur="ana" :bekliyor="siliniyor" @click="sil">Sil</Dugme></template>
    </Pencere>

    <Pencere :acik="onay.acik" :baslik="onay.baslik" @kapat="karar(false)">
      <Metin>{{ onay.mesaj }}</Metin>
      <template #eylemler><Dugme @click="karar(false)">Vazgeç</Dugme><Dugme tur="ana" @click="karar(true)">{{ onay.etiket }}</Dugme></template>
    </Pencere>
  </SayfaListe>
</template>
