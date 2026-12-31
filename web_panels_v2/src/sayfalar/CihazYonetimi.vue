<script setup>
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import {
  AbonelikSozlesmeFormu, Alan, AramaliSecim, BilgiListesi, Bolum, Cekmece, DosyaSec, Dugme, Durum, Etiket, Isaret, Izgara,
  KioskFizikselCihazSecimi, KioskSesCalar, Metin, Pencere, SayfaListe, Secim, Tablo,
} from '@/ui';
import { TALEP_DURUMU, cevrimici, cihazBilgileri, ipAdresleri, pingYaz, tarihYaz } from '../composables/kioskCihaz';
import { ECZANE_DURUMLARI, IMZA_TIPLERI, SES_ZAMANLARI, SURE_BIRIMLERI, odemeEtiketi, sozlesmeEtiketi, useCihazYonetimi } from '../composables/useCihazYonetimi';
import { baglanti } from '../yardimci/gecis';

const route = useRoute(), y = useCihazYonetimi(), kioskBolumu = ref(null);

const ZAMANLAMALAR = [['İşlemden Ana Ekrana Dönüş', 'interactionTimeoutSeconds', 'interactionTimeoutUnit'], ['Idle İçerik Yenileme', 'idleContentRefreshSeconds', 'idleContentRefreshUnit'], ['Idle İçerik Min. Gösterim', 'idleContentMinSeconds', 'idleContentMinUnit'], ['Idle İçerik Maks. Gösterim', 'idleContentMaxSeconds', 'idleContentMaxUnit']];
const SES_SURELERI = [['İlk Ses İçin Idle Bekleme', 'idleAudioDelayMinutes', 'idleAudioDelayUnit'], ['Sonraki Sesler Arası Bekleme', 'idleAudioRepeatMinutes', 'idleAudioRepeatUnit']];
const ECZANE_SUTUNLARI = [{ anahtar: 'name', ad: 'Eczane Adı', vurgu: true }, { anahtar: 'ilAdi', ad: 'İl' }, { anahtar: 'ilceAdi', ad: 'İlçe' }, { anahtar: 'owner', ad: 'Eczacı' }, { anahtar: 'sozlesme', ad: 'Sözleşme' }, { anahtar: 'odeme', ad: 'Ödeme' }, { anahtar: 'kioskCount', ad: 'Kiosk', sag: true }];
const KIOSK_SUTUNLARI = [
  { anahtar: 'ad', ad: 'Kiosk', vurgu: true }, { anahtar: 'durum', ad: 'Durum' }, { anahtar: 'eczane', ad: 'Eczane / cihaz' }, { anahtar: 'makine', ad: 'Hostname', yaz: (k) => y.makineAdi(k) },
  { anahtar: 'mac', ad: 'MAC Adresi', yaz: (k) => k.mac || '—' }, { anahtar: 'lastIp', ad: 'IP Adresi', yaz: (k) => k.lastIp || '—' }, { anahtar: 'buildNumber', ad: 'Build Numarası', yaz: (k) => k.buildNumber || '—' },
  { anahtar: 'ping', ad: 'Son Ping', yaz: (k) => pingYaz(k.lastPing), dikkat: (k) => !cevrimici(k) },
];
const TALEP_SUTUNLARI = [
  { anahtar: 'hostname', ad: 'Cihaz', vurgu: true, yaz: (t) => t.hostname || 'Bilinmeyen Cihaz' }, { anahtar: 'durum', ad: 'Durum' }, { anahtar: 'firstSeenAt', ad: 'İlk Görülme', yaz: (t) => tarihYaz(t.firstSeenAt) },
  { anahtar: 'mac', ad: 'MAC Adresi' }, { anahtar: 'requestCount', ad: 'Başvuru Sayısı', sag: true },
];
const SES_SUTUNLARI = [{ anahtar: 'sec', ad: 'Ses' }, { anahtar: 'sira', ad: 'Sıra', yaz: (s) => (y.seciliSesler.includes(s.id) ? `${y.seciliSesler.indexOf(s.id) + 1}.` : '—') }];

const ilSecenekleri = computed(() => y.iller.map((i) => ({ deger: i.id, ad: i.ad })));
const ilceSecenekleri = computed(() => y.ilceler.map((i) => ({ deger: i.id, ad: i.ad })));
const yukleniyor = computed(() => y.kioskYukleniyor || y.talepYukleniyor);
const cihazMetni = (d) => `${d.seri_no} · ${d.marka || ''} ${d.model || ''}${d.aktif ? '' : ' (Pasif)'}`;
const ilceYaz = (v) => { y.form.ilce = v === '' ? '' : Number(v); };

const detayBilgileri = computed(() => {
  const k = y.detay; if (!k) return [];
  return [{ ad: 'Kiosk Adı', deger: k.ad || '—' }, { ad: 'Durum', deger: cevrimici(k) ? 'Online' : 'Offline' }, { ad: 'MAC Adresi', deger: k.mac || '—' }, { ad: 'IP Adresi', deger: k.lastIp || '—' },
    { ad: 'Son Ping', deger: pingYaz(k.lastPing) }, { ad: 'Build Numarası', deger: k.buildNumber || '—' }, { ad: 'Uygulama Anahtarı', deger: k.appKey || '—' }];
});
const detayGecmisi = computed(() => (y.detay ? y.kioskGecmisi(y.detay.id) : []));
const metadataListesi = (m) => [...cihazBilgileri(m), ...(m?.ip_addresses?.length ? [{ ad: 'IP Adresleri', deger: ipAdresleri(m) }] : [])];
const talepBilgisi = (t) => [{ ad: 'Hostname', deger: t.hostname || '—' }, { ad: 'MAC', deger: t.mac }, { ad: 'Başvuru Sayısı', deger: String(t.requestCount) },
  ...(t.approvedAt ? [{ ad: 'Onay Tarihi', deger: tarihYaz(t.approvedAt) }] : []), ...(t.rejectedAt ? [{ ad: 'Red Tarihi', deger: tarihYaz(t.rejectedAt) }] : []), ...(t.rejectionReason ? [{ ad: 'Red Nedeni', deger: t.rejectionReason }] : [])];
const atamaBilgisi = (a) => [{ ad: 'Durum', deger: a.endedAt ? 'Sona erdi' : 'Aktif' }, { ad: 'Başlangıç', deger: tarihYaz(a.startedAt) }, { ad: 'Bitiş', deger: a.endedAt ? tarihYaz(a.endedAt) : '—' },
  ...(a.reason ? [{ ad: 'Neden', deger: a.reason }] : []), ...(a.movedBy ? [{ ad: 'Taşıyan', deger: a.movedBy }] : [])];
const bekleyenBilgileri = computed(() => {
  const t = y.talepDetay; if (!t) return [];
  return [{ ad: 'Hostname', deger: t.hostname || '—' }, { ad: 'Durum', deger: 'Onay Bekliyor' }, { ad: 'MAC Adresi', deger: t.mac }, { ad: 'Başvuru Sayısı', deger: String(t.requestCount) },
    { ad: 'İlk Görülme', deger: tarihYaz(t.firstSeenAt) }, { ad: 'Son Görülme', deger: tarihYaz(t.lastSeenAt) }];
});
const bekleyenMetadataVar = computed(() => Object.keys(y.talepDetay?.deviceMetadata ?? {}).length > 0);

// Ana sayfadan ?kiosk_tab= ile gelindiyse veriler gelince Kiosk İzleme bölümüne inilir.
onMounted(() => {
  if (!route.query.kiosk_tab) return;
  const dur = watch(yukleniyor, async (v) => {
    if (v) return;
    dur?.(); await nextTick();
    kioskBolumu.value?.$el?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
  }, { immediate: true });
});
</script>

<template>
  <SayfaListe baslik="Eczane & Kiosk Yönetimi" alt="Eczaneleri yönetin ve kioskların anlık durumunu izleyin.">
    <template #eylemler><Dugme :bekliyor="y.eczaneYukleniyor || yukleniyor" @click="y.hepsiniYenile">Yenile</Dugme></template>

    <Bolum baslik="Eczane Listesi" :not="y.eczaneYukleniyor || !y.suzulenEczaneler.length ? '' : `${y.suzulenEczaneler.length} / ${y.eczaneler.length} eczane gösteriliyor${y.arama ? ` · Filtre: “${y.arama}”` : ''}`">
      <template #araclar>
        <Alan v-model="y.durum" tur="secim" etiket="Eczane durumu" gizli-etiket :secenekler="ECZANE_DURUMLARI" />
        <Alan v-model="y.arama" tur="arama" etiket="Eczane ara" gizli-etiket yer="Eczane ara…" />
        <Dugme tur="ana" :bekliyor="y.eczaneFormu.varsayilanYukleniyor" @click="y.eczaneEkle">Yeni Eczane</Dugme>
      </template>
      <Metin kucuk ton="soluk">{{ y.eczaneYukleniyor ? 'Eczaneler yükleniyor…' : `${y.eczaneler.length} eczane kayıtlı` }}</Metin>
      <Durum v-if="y.eczaneHata" tur="hata" :metin="y.eczaneHata"><Dugme @click="y.eczaneleriYukle">Tekrar dene</Dugme></Durum>
      <Tablo v-else etiket="Eczane listesi" :sutunlar="ECZANE_SUTUNLARI" :satirlar="y.eczaneYukleniyor ? [] : y.suzulenEczaneler" :yukleniyor="y.eczaneYukleniyor" bos="Sonuç bulunamadı.">
        <template #hucre-name="{ satir }"><Metin kalin>{{ satir.name }}</Metin><Etiket v-if="!satir.isActive" metin="Pasif" /></template>
        <template #hucre-sozlesme="{ satir }"><Etiket v-bind="sozlesmeEtiketi(satir)" /></template>
        <template #hucre-odeme="{ satir }"><Etiket v-bind="odemeEtiketi(satir.odemeDurumu)" /></template>
        <template #eylem="{ satir }">
          <Dugme tur="bag" v-bind="baglanti(y.sozlesmeler(satir))">Sözleşmeler</Dugme>
          <Dugme tur="bag" @click="y.kioskEkleAc(satir)">Kiosk Ekle</Dugme>
          <Dugme tur="bag" @click="y.eczaneDuzenle(satir)">Düzenle</Dugme>
          <Dugme tur="bag" @click="y.eczaneSil.hedef = satir">Sil</Dugme>
        </template>
      </Tablo>
    </Bolum>

    <Bolum ref="kioskBolumu" baslik="Kiosk İzleme" :not="yukleniyor ? '' : 'Son güncelleme: az önce · 10 dakikadan eski ping → Offline'">
      <template #araclar><Secim v-if="!y.kioskYukleniyor" v-model="y.sekme" etiket="Kiosk durumu" :secenekler="y.sekmeler" /></template>
      <Metin kucuk ton="soluk">{{ y.kioskYukleniyor ? 'Kiosk durumları alınıyor…' : `${y.kiosklar.length} cihaz` }}</Metin>
      <Durum v-if="yukleniyor" tur="yukleniyor" :metin="y.kioskYukleniyor ? 'Kiosk durumları alınıyor…' : 'Provisioning verileri yükleniyor…'" />
      <Durum v-else-if="y.kioskHata" tur="hata" :metin="y.kioskHata"><Dugme @click="y.cihazlariYenile">Tekrar dene</Dugme></Durum>
      <Izgara v-else duzen="yigin">
        <Tablo v-if="y.sekme !== 'pending'" etiket="Kiosklar" :sutunlar="KIOSK_SUTUNLARI" :satirlar="y.sekmeKiosklari" bos="Bu durumda kiosk yok.">
          <template #hucre-durum="{ satir }"><Etiket :metin="cevrimici(satir) ? 'Online' : 'Offline'" :ton="cevrimici(satir) ? 'olumlu' : 'tehlike'" /></template>
          <template #hucre-eczane="{ satir }">
            <Metin>{{ satir.pharmacyName }}</Metin>
            <Metin v-if="satir.physicalDevice" kucuk ton="soluk">{{ cihazMetni(satir.physicalDevice) }}</Metin>
            <Dugme v-else tur="bag" @click="y.kioskEkleAc({ id: satir.pharmacyId, name: satir.pharmacyName }, satir)">Cihaz eşleştir</Dugme>
          </template>
          <template #eylem="{ satir }">
            <Dugme tur="bag" @click="y.detay = satir">Detay</Dugme>
            <Dugme tur="bag" @click="y.kioskDuzenleAc(satir)">Düzenle</Dugme>
            <Dugme tur="bag" @click="y.sifirla.hedef = satir">Device ID Sıfırla</Dugme>
            <Dugme v-if="!satir.physicalDevice" tur="bag" @click="y.kioskSil.hedef = satir">Kiosk'u Kaldır</Dugme>
          </template>
        </Tablo>
        <Bolum v-if="y.sekme === 'pending' || (y.sekme === 'all' && y.bekleyenTalepler.length)" :baslik="y.sekme === 'all' ? 'Onay bekleyen cihazlar' : ''">
          <Tablo etiket="Onay bekleyen cihazlar" :sutunlar="TALEP_SUTUNLARI" :satirlar="y.bekleyenTalepler" bos="Onay bekleyen cihaz bulunmuyor.">
            <template #hucre-durum><Etiket metin="Onay Bekliyor" ton="dikkat" /></template>
            <template #hucre-mac="{ satir }"><Metin>{{ satir.mac }}</Metin><Metin v-if="satir.reportedSerial" kucuk ton="soluk">{{ satir.reportedSerial }}</Metin></template>
            <template #eylem="{ satir }">
              <Dugme tur="bag" @click="y.talepDetay = satir">Detay</Dugme>
              <Dugme tur="bag" @click="y.onayAc(satir)">Onayla</Dugme>
              <Dugme tur="bag" @click="y.redAc(satir)">Reddet</Dugme>
            </template>
          </Tablo>
        </Bolum>
      </Izgara>
    </Bolum>

    <!-- Eczane ekle / düzenle -->
    <Cekmece :acik="y.eczaneFormu.acik" :baslik="y.eczaneFormu.mod === 'add' ? 'Yeni Eczane Ekle' : 'Eczane Düzenle'" :kilitli="y.eczaneFormu.kaydediliyor" @kapat="y.eczaneFormunuKapat">
      <Izgara duzen="yigin">
        <Alan v-model="y.form.name" etiket="Eczane Adı / Unvanı *" yer="Örn: Merkez Eczanesi" />
        <Alan :model-value="y.form.il" tur="secim" etiket="İl *" yer="Seçiniz…" :secenekler="ilSecenekleri" @update:model-value="y.ilSec" />
        <Alan :model-value="y.form.ilce" tur="secim" etiket="İlçe *" :yer="y.ilcelerYukleniyor ? 'Yükleniyor…' : 'Seçiniz…'" :secenekler="ilceSecenekleri" :pasif="!y.form.il || y.ilcelerYukleniyor" @update:model-value="ilceYaz" />
        <Alan v-model="y.form.adres" tur="uzun" :satir="2" etiket="Adres *" yer="Sokak, mahalle, bina no…" />
        <Alan v-model="y.form.owner" etiket="Eczacı Adı Soyadı *" yer="Ad Soyad" />
        <Alan v-model.trim="y.form.tcNo" etiket="T.C. Kimlik No *" yer="11 haneli" />
        <AramaliSecim v-model="y.form.vergiDairesi" etiket="Vergi Dairesi *" :secenekler="y.vergiDaireleri" :yukleniyor="y.vergiDaireleriYukleniyor" :pasif="!y.form.il" :yer="y.form.il ? 'Vergi dairesi ara…' : 'Önce il seçin'" />
        <Alan v-model.trim="y.form.vergiNo" etiket="Vergi No *" yer="10 haneli" />
        <Alan v-model="y.form.telefon" etiket="Telefon *" yer="05xx xxx xx xx" />
        <Isaret v-if="y.cep" v-model="y.eczaneFormu.smsIcinBuNumara" etiket="SMS onayı için bu numarayı kullan" />
        <Alan v-if="y.sabitHat || !y.eczaneFormu.smsIcinBuNumara" :model-value="y.form.smsTelefon" etiket="Eczacının cep telefonu (SMS onayı)" yer="05xx xxx xx xx" @update:model-value="y.smsTelefonuYaz" />
        <Alan v-model.trim="y.form.bankaAdi" etiket="Banka adı (isteğe bağlı)" />
        <Alan v-model.trim="y.form.iban" etiket="IBAN (isteğe bağlı)" yer="TR…" />
        <Alan v-model.trim="y.form.kepAdresi" tur="eposta" etiket="KEP adresi (isteğe bağlı)" />
        <Alan v-model.trim="y.form.eposta" tur="eposta" etiket="E-posta *" yer="eczane@ornek.com" />
        <Alan v-model="y.form.eczaneKodu" etiket="Eczane Kodu" yer="ECZ-001" />
        <Isaret v-model="y.form.isActive" etiket="Aktif" />
        <template v-if="y.eczaneFormu.mod === 'add'">
          <Metin ton="soluk">Eczane adı, adresi ve eczacı bilgileri sözleşmeye otomatik aktarılır.</Metin>
          <Alan v-model="y.sozlesme.imza_tipi" tur="secim" etiket="Sözleşme ve Ek-1 onayı" :secenekler="IMZA_TIPLERI" />
          <Metin v-if="y.sozlesme.imza_tipi === 'ISLAK'" kucuk ton="dikkat">İmzalı dosyayı kayıttan sonra Sözleşmeler ekranından yükleyin.</Metin>
          <AbonelikSozlesmeFormu :form="y.sozlesme" />
        </template>
      </Izgara>
      <template #eylemler>
        <Dugme :pasif="y.eczaneFormu.kaydediliyor" @click="y.eczaneFormunuKapat">İptal</Dugme>
        <Dugme tur="ana" :bekliyor="y.eczaneFormu.kaydediliyor" @click="y.eczaneKaydet">{{ y.eczaneFormu.kaydediliyor ? 'Kaydediliyor…' : y.eczaneFormu.mod === 'add' ? 'Ekle' : 'Güncelle' }}</Dugme>
        <Metin v-if="y.eczaneFormu.hata" ton="hata">{{ y.eczaneFormu.hata }}</Metin>
      </template>
    </Cekmece>

    <Pencere :acik="Boolean(y.vazgec)" baslik="Kaydedilmemiş Değişiklikler" @kapat="y.vazgec = ''">
      <Metin>Kaydedilmemiş değişiklikleriniz var. Pencereyi kapatırsanız bu değişiklikler kaybolacak.</Metin>
      <template #eylemler><Dugme tur="ana" @click="y.vazgecOnayla">Değişiklikleri At</Dugme><Dugme @click="y.vazgec = ''">Düzenlemeye dön</Dugme></template>
    </Pencere>

    <Pencere :acik="Boolean(y.eczaneSil.hedef)" baslik="Eczane Sil" :kilitli="y.eczaneSil.siliniyor" @kapat="y.eczaneSil.hedef = null">
      <Metin>{{ y.eczaneSil.hedef?.name }} eczanesini kalıcı olarak silmek istediğinizden emin misiniz?</Metin>
      <template #eylemler><Dugme tur="ana" :bekliyor="y.eczaneSil.siliniyor" @click="y.eczaneSilOnayla">Evet, Sil</Dugme><Dugme :pasif="y.eczaneSil.siliniyor" @click="y.eczaneSil.hedef = null">İptal</Dugme></template>
    </Pencere>

    <!-- Kiosk ekle / cihaz eşleştir -->
    <Pencere :acik="y.kioskEkle.acik" :baslik="y.kioskEkle.eslesen ? 'Cihaz eşleştir' : 'Kiosk Ekle'" :kilitli="y.kioskEkle.kaydediliyor" @kapat="y.kioskEkle.acik = false">
      <Metin ton="soluk">{{ y.kioskEkle.eczane?.name }}</Metin>
      <Metin v-if="y.kioskEkle.hata" ton="hata">{{ y.kioskEkle.hata }}</Metin>
      <KioskFizikselCihazSecimi v-model="y.kioskEkle.cihaz" :eczane-id="y.kioskEkle.eczane?.id ?? null" />
      <Metin v-if="y.kioskEkle.eslesen">{{ y.kioskEkle.eslesen.ad }} · {{ y.kioskEkle.eslesen.mac }}</Metin>
      <template v-else>
        <Alan v-model="y.kioskEkle.mac" etiket="MAC Adresi *" yer="AA:BB:CC:DD:EE:FF" />
        <Metin kucuk ton="soluk">Kiosk cihazının fiziksel MAC adresi</Metin>
        <Alan v-model="y.kioskEkle.ad" etiket="Kiosk Adı *" yer="Eczane Önü Kiosk" />
      </template>
      <template #eylemler>
        <Dugme :pasif="y.kioskEkle.kaydediliyor" @click="y.kioskEkle.acik = false">İptal</Dugme>
        <Dugme tur="ana" :bekliyor="y.kioskEkle.kaydediliyor" @click="y.kioskEkleKaydet">{{ y.kioskEkle.kaydediliyor ? 'Kaydediliyor…' : y.kioskEkle.eslesen ? 'Eşleştir' : 'Kiosk Ekle' }}</Dugme>
      </template>
    </Pencere>

    <!-- Kiosk düzenle -->
    <Cekmece :acik="y.kd.acik" baslik="Kiosk Düzenle" :alt="y.kd.hedef?.pharmacyName ?? ''" :kilitli="y.kioskMesgul" @kapat="y.kioskDuzenleKapat()">
      <Izgara duzen="yigin">
        <Alan v-model="y.ayar.ad" etiket="Kiosk Adı *" yer="Kiosk 1" />
        <Alan v-model="y.ayar.mac" etiket="MAC Adresi *" yer="AA:BB:CC:DD:EE:FF" />
        <Izgara duzen="satir">
          <Alan :model-value="y.kd.hedef?.appKey || '—'" etiket="Uygulama Anahtarı (Salt Okunur)" pasif />
          <Dugme :pasif="!y.kd.hedef?.appKey || y.kd.hedef?.appKey === '—'" @click="y.anahtariKopyala">Kopyala</Dugme>
        </Izgara>
        <Metin kucuk ton="soluk">Backend tarafından otomatik üretilir, değiştirilemez</Metin>
        <Isaret v-model="y.ayar.isActive" etiket="Aktif" />

        <Bolum baslik="Cihaz Zamanlamaları">
          <Izgara duzen="yigin">
            <Metin ton="soluk">Ayarlar yalnızca bu kiosk için uygulanır.</Metin>
            <Izgara v-for="[ad, deger, birim] in ZAMANLAMALAR" :key="deger" duzen="satir">
              <Alan v-model="y.ayar[deger]" tur="sayi" :etiket="ad" en-az="1" />
              <Alan v-model="y.ayar[birim]" tur="secim" :etiket="`${ad} birimi`" gizli-etiket :secenekler="SURE_BIRIMLERI" />
            </Izgara>
          </Izgara>
        </Bolum>

        <Bolum baslik="Idle Ses">
          <Izgara duzen="yigin">
            <Metin ton="soluk">Seçilen sesler sırayla çalar; her etkileşim bu sayacı sıfırlar.</Metin>
            <Bolum baslik="Ses Kütüphanesi">
              <template #araclar>
                <Etiket :metin="`${y.seciliSesler.length} seçili`" />
                <Dugme :pasif="!y.kutuphane.length || y.kd.yukleniyor" @click="y.tumSesleriSec">{{ y.tumSeslerSecili ? 'Seçimi Temizle' : 'Tümünü Seç' }}</Dugme>
              </template>
              <Izgara duzen="yigin">
                <Metin ton="soluk">Dinle, seç ve cihazına ekle.</Metin>
                <Tablo etiket="Ses kütüphanesi" :sutunlar="SES_SUTUNLARI" :satirlar="y.kutuphane" :yukleniyor="y.kutuphaneYukleniyor" bos="İlk sesinizi ekleyin. Yüklediğiniz sesler burada listelenecek.">
                  <template #hucre-sec="{ satir }"><Isaret :model-value="y.seciliSesler.includes(satir.id)" :etiket="satir.originalName" @update:model-value="y.sesSec(satir.id)" /></template>
                  <template #eylem="{ satir }">
                    <Dugme tur="bag" :pasif="y.onizleme.yukleniyor" @click="y.sesiDinle(satir)">Dinle</Dugme>
                    <Dugme tur="bag" :pasif="y.sesSiliniyor || y.kd.kaydediliyor" @click="y.silinecekSes = satir">Kütüphaneden sil</Dugme>
                  </template>
                </Tablo>
                <KioskSesCalar v-if="y.onizleme.kaynak" :kaynak="y.onizleme.kaynak" :ad="y.onizleme.ad" @hata="y.onizlemeHatasi" />
                <DosyaSec :model-value="y.sesDosyalari" coklu etiket="Yeni ses dosyası seç" kabul="audio/mpeg,audio/wav,audio/ogg,.mp3,.wav,.ogg" aciklama="MP3, WAV veya OGG · Dosya başına en fazla 20 MB" :pasif="y.sesYukleniyor" @update:model-value="y.sesDosyalariniSec" />
                <Metin v-for="d in y.sesDosyalari" :key="`${d.name}-${d.size}`" kucuk ton="olumlu">{{ d.name }} kütüphaneye yüklenecek.</Metin>
                <Dugme :pasif="!y.sesDosyalari.length || y.kd.kaydediliyor" :bekliyor="y.sesYukleniyor" @click="y.kutuphaneyeEkle">{{ y.sesYukleniyor ? 'Yükleniyor…' : 'Kütüphaneye Ekle' }}</Dugme>
                <Metin kucuk ton="soluk">Sesleri seçtikten sonra Güncelle ile cihazınıza atayın. Seçim sırası, çalma sırasıdır.</Metin>
              </Izgara>
            </Bolum>
            <Izgara v-for="[ad, deger, birim] in SES_SURELERI" :key="deger" duzen="satir">
              <Alan v-model="y.ayar[deger]" tur="sayi" :etiket="ad" en-az="1" />
              <Alan v-model="y.ayar[birim]" tur="secim" :etiket="`${ad} birimi`" gizli-etiket :secenekler="SURE_BIRIMLERI" />
            </Izgara>
            <Alan v-model="y.ayar.idleAudioScheduleMode" tur="secim" etiket="Ses Çalma Zamanı" :secenekler="SES_ZAMANLARI" />
            <Isaret v-model="y.ayar.idleAudioPlayOnDuty" etiket="Nöbet günlerinde çal (nöbet günü 24 saat)" />
            <Isaret v-model="y.ayar.idleAudioEnabled" anahtar etiket="Ses Aktif" aciklama="Seçili sesleri zamanlamaya göre oynatır." :pasif="!y.seciliSesler.length && !y.sesDosyalari.length" />
            <Isaret v-model="y.ayar.idleAudioCountdownVisible" anahtar etiket="Ses Süresi Görünür" aciklama="Kiosk ekranında kalan süreyi gösterir." />
          </Izgara>
        </Bolum>
      </Izgara>
      <template #eylemler>
        <Dugme :pasif="y.kd.kaydediliyor" @click="y.kioskDuzenleKapat()">İptal</Dugme>
        <Dugme tur="ana" :pasif="y.sesYukleniyor || !y.kd.yuklendi || y.sesSiliniyor" :bekliyor="y.kd.kaydediliyor" @click="y.kioskKaydet">{{ y.kd.kaydediliyor ? 'Kaydediliyor…' : 'Güncelle' }}</Dugme>
        <Metin v-if="y.kd.hata" ton="hata">{{ y.kd.hata }}</Metin>
        <Metin v-else-if="y.kd.yukleniyor">Kayıtlı ayarlar yükleniyor…</Metin>
      </template>
    </Cekmece>

    <Pencere :acik="Boolean(y.silinecekSes)" baslik="Sesi kütüphaneden sil" :kilitli="y.sesSiliniyor" @kapat="y.silinecekSes = null">
      <Metin>“{{ y.silinecekSes?.originalName || '' }}” kütüphaneden ve bağlı olduğu tüm kiosklardan kaldırılacak. Cihazlara sonraki senkronizasyonda uygulanır. Devam edilsin mi?</Metin>
      <template #eylemler><Dugme tur="ana" :bekliyor="y.sesSiliniyor" @click="y.sesiSil">Evet, Sil</Dugme><Dugme :pasif="y.sesSiliniyor" @click="y.silinecekSes = null">İptal</Dugme></template>
    </Pencere>

    <!-- Kiosk detayı -->
    <Cekmece :acik="Boolean(y.detay)" baslik="Kiosk Detayı" :alt="y.detay?.pharmacyName ?? ''" @kapat="y.detay = null">
      <Izgara v-if="y.detay" duzen="yigin">
        <BilgiListesi :ogeler="detayBilgileri" />
        <Bolum baslik="Cihaz Bilgileri">
          <template v-if="detayGecmisi[0]?.deviceMetadata">
            <BilgiListesi v-if="metadataListesi(detayGecmisi[0].deviceMetadata).length" :ogeler="metadataListesi(detayGecmisi[0].deviceMetadata)" />
            <Metin v-else ton="soluk">Cihaz metadata bilgisi bulunmuyor.</Metin>
          </template>
          <Metin v-else ton="soluk">Bu kiosk için cihaz bilgisi bulunamadı.</Metin>
        </Bolum>
        <Bolum baslik="Provisioning Geçmişi">
          <Izgara v-if="detayGecmisi.length" duzen="yigin">
            <Bolum v-for="t in detayGecmisi" :key="t.id" :baslik="`${TALEP_DURUMU[t.status] ?? t.status} · ${tarihYaz(t.firstSeenAt)}`"><BilgiListesi :ogeler="talepBilgisi(t)" /></Bolum>
          </Izgara>
          <Metin v-else ton="soluk">Bu kioska bağlı provisioning kaydı bulunamadı.</Metin>
        </Bolum>
        <Bolum baslik="Eczane Atama Geçmişi">
          <Izgara v-if="y.detay.assignments?.length" duzen="yigin">
            <Bolum v-for="a in y.detay.assignments" :key="a.id" :baslik="a.pharmacyName"><BilgiListesi :ogeler="atamaBilgisi(a)" /></Bolum>
          </Izgara>
          <Metin v-else ton="soluk">Atama geçmişi yok.</Metin>
        </Bolum>
      </Izgara>
      <template #eylemler><Dugme tur="ana" @click="y.tasimaAc(y.detay)">Eczaneye Taşı</Dugme><Dugme @click="y.detay = null">Kapat</Dugme></template>
    </Cekmece>

    <Pencere :acik="Boolean(y.tasima.hedef)" baslik="Cihazı Başka Eczaneye Taşı" :kilitli="y.tasima.kaydediliyor" @kapat="y.tasimaKapat">
      <BilgiListesi :ogeler="[{ ad: 'Mevcut Eczane', deger: y.tasima.hedef?.pharmacyName || '—' }]" />
      <AramaliSecim v-model="y.tasima.eczane" etiket="Hedef Eczane *" yer="Eczane adıyla ara…" :secenekler="y.tasimaSecenekleri" />
      <Alan v-model="y.tasima.neden" tur="uzun" etiket="Taşıma Nedeni (Opsiyonel)" yer="Atama geçmişinde görünecek kısa açıklama" />
      <Metin v-if="y.tasimaHedefAdi" kalin>{{ y.tasima.hedef?.ad }}: {{ y.tasima.hedef?.pharmacyName }} → {{ y.tasimaHedefAdi }}</Metin>
      <Metin v-if="y.tasima.hata" ton="hata">{{ y.tasima.hata }}</Metin>
      <template #eylemler>
        <Dugme :pasif="y.tasima.kaydediliyor" @click="y.tasimaKapat">İptal</Dugme>
        <Dugme tur="ana" :pasif="!y.tasima.eczane" :bekliyor="y.tasima.kaydediliyor" @click="y.tasimaOnayla">{{ y.tasima.kaydediliyor ? 'Taşınıyor…' : 'Taşı' }}</Dugme>
      </template>
    </Pencere>

    <!-- Bağlantı talebi -->
    <Cekmece :acik="Boolean(y.talepDetay)" baslik="Onay Bekleyen Cihaz Detayı" :alt="y.talepDetay?.hostname || 'Bilinmeyen Cihaz'" @kapat="y.talepDetay = null">
      <Izgara v-if="y.talepDetay" duzen="yigin">
        <BilgiListesi :ogeler="bekleyenBilgileri" />
        <Bolum baslik="Cihaz Bilgileri">
          <template v-if="bekleyenMetadataVar">
            <BilgiListesi v-if="metadataListesi(y.talepDetay.deviceMetadata).length" :ogeler="metadataListesi(y.talepDetay.deviceMetadata)" />
            <Metin v-else ton="soluk">Cihaz metadata bilgisi bulunmuyor.</Metin>
          </template>
          <Metin v-else ton="soluk">Bu cihaz için metadata bilgisi bulunamadı.</Metin>
        </Bolum>
      </Izgara>
      <template #eylemler>
        <Dugme @click="y.talepDetay = null">Kapat</Dugme>
        <Dugme tur="ana" @click="y.onayAc(y.talepDetay)">Onayla</Dugme>
        <Dugme dikkat @click="y.redAc(y.talepDetay)">Reddet</Dugme>
      </template>
    </Cekmece>

    <Pencere :acik="Boolean(y.onay.hedef)" baslik="Cihazı Onayla" :kilitli="y.onay.kaydediliyor" @kapat="y.onay.hedef = null">
      <Metin>{{ y.onay.hedef?.mac }} MAC adresli cihazı onaylıyorsunuz. Eczaneyi ve kayıtlı cihazı seçin, ardından kiosk adını belirleyin.</Metin>
      <Metin v-if="y.onay.hata" ton="hata">{{ y.onay.hata }}</Metin>
      <AramaliSecim v-model="y.onay.eczane" etiket="Eczane *" yer="Eczane adı, il veya ilçe ile ara…" :secenekler="y.secenekler" />
      <KioskFizikselCihazSecimi v-model="y.onay.cihaz" :eczane-id="y.onay.eczane" :bildirilen-seri="y.onay.hedef?.reportedSerial ?? ''" />
      <Alan v-model="y.onay.ad" etiket="Kiosk Adı *" yer="Örn: Kiosk 1" />
      <template #eylemler>
        <Dugme :pasif="y.onay.kaydediliyor" @click="y.onay.hedef = null">İptal</Dugme>
        <Dugme tur="ana" :bekliyor="y.onay.kaydediliyor" @click="y.onayla">{{ y.onay.kaydediliyor ? 'Onaylanıyor…' : 'Onayla' }}</Dugme>
      </template>
    </Pencere>

    <Pencere :acik="Boolean(y.red.hedef)" baslik="Cihazı Reddet" :kilitli="y.red.kaydediliyor" @kapat="y.red.hedef = null">
      <Metin>{{ y.red.hedef?.mac }} MAC adresli cihazı reddediyorsunuz.</Metin>
      <Metin v-if="y.red.hata" ton="hata">{{ y.red.hata }}</Metin>
      <Alan v-model="y.red.neden" tur="uzun" etiket="Red Nedeni (opsiyonel)" yer="Red nedeni (opsiyonel)…" />
      <template #eylemler>
        <Dugme :pasif="y.red.kaydediliyor" @click="y.red.hedef = null">İptal</Dugme>
        <Dugme tur="ana" :bekliyor="y.red.kaydediliyor" @click="y.reddet">{{ y.red.kaydediliyor ? 'Reddediliyor…' : 'Reddet' }}</Dugme>
      </template>
    </Pencere>

    <Pencere :acik="Boolean(y.kioskSil.hedef)" baslik="Kiosk'u Kaldır" :kilitli="y.kioskSil.siliniyor" @kapat="y.kioskSil.hedef = null">
      <Metin>{{ y.kioskSil.hedef?.mac }} MAC adresli kiosku kaldırmak istediğinizden emin misiniz?</Metin>
      <template #eylemler><Dugme tur="ana" :bekliyor="y.kioskSil.siliniyor" @click="y.kioskSilOnayla">Evet, Kaldır</Dugme><Dugme :pasif="y.kioskSil.siliniyor" @click="y.kioskSil.hedef = null">İptal</Dugme></template>
    </Pencere>

    <Pencere :acik="Boolean(y.sifirla.hedef)" baslik="Device ID Sıfırla" :kilitli="y.sifirla.calisiyor" @kapat="y.sifirla.hedef = null">
      <Metin>"{{ y.sifirla.hedef?.ad }}" kiosk'unun Device ID'si sıfırlanacak. Kiosk bir sonraki bağlantıda yeniden bağlanır.</Metin>
      <template #eylemler><Dugme tur="ana" :bekliyor="y.sifirla.calisiyor" @click="y.sifirlaOnayla">Sıfırla</Dugme><Dugme :pasif="y.sifirla.calisiyor" @click="y.sifirla.hedef = null">İptal</Dugme></template>
    </Pencere>
  </SayfaListe>
</template>
