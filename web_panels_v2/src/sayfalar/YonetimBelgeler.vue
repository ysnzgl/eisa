<script setup>
import { ref } from 'vue';
import { Alan, Bolum, DosyaSec, Dugme, Durum, Etiket, Isaret, Izgara, Metin, OzetSatiri, Pencere, SatirListesi, SayfaListe, Secim, SecimKutulari, Tablo, UyariSeridi,
  YonetimBelgeCercevesi, YonetimBelgeEditoru, YonetimBelgeSozlesmeGorunumu, YonetimOnayIstegi, YonetimSurumFarki } from '@/ui';
import { IMZA_ADLARI, IMZA_YONTEMLERI, KAPSAM_ADLARI, SEKMELER, onayli, useBelgeMerkezi } from '../composables/useBelgeMerkezi';

const {
  db, tab, search, busy, failed, form, history, part, viewing, dialog, reason, preview, missing, changes, error, saving,
  includeOld, targets, confirmRevision, method, signed, phone, code, reference,
  selectedContract, revisionMode, sponsorMode, isPharmacy, isOffer, candidates, list, contracts, showContracts, istatistik,
  action, actionLabel, sectionLabels, fieldError, outline, standard, hasUpdate, kapsamSecenekleri, durumYazisi, kaydedilemez, teslimGecmisi, arsivSatirlari,
  load, closeDialog, leave, touch, open, openEk2, create, chooseCampaign, restartRecord, derive, editContract, fork, save, confirmAction, output,
  importWord, adoptStandard, compare, restore, convert, delivery, signedArchive, previous, selectEligible, goruntule, alanYaz, secimYaz,
} = useBelgeMerkezi();

const editor = ref(null);
const SEKME_SECENEKLERI = SEKMELER.map((s) => ({ deger: s, ad: s }));
const BELGE_SUTUNLARI = [{ anahtar: 'title', ad: 'Belge', vurgu: true }, { anahtar: 'kapsam', ad: 'Kapsam' }, { anahtar: 'status', ad: 'Durum' }];
const sozlesmeSutunlari = () => [
  { anahtar: 'eczane__ad', ad: 'Eczane', vurgu: true }, { anahtar: 'kimlik', ad: 'Sözleşme' }, { anahtar: 'durum', ad: 'Durum' }, { anahtar: 'ek2', ad: 'Ek-2' },
  ...(tab.value === SEKMELER[4] ? [{ anahtar: 'teslim', ad: 'Teslim' }] : []),
];
const SURUM_SUTUNLARI = [
  { anahtar: 'no', ad: 'Sürüm', vurgu: true, yaz: (h) => `v${h.no}` }, { anahtar: 'islem', ad: 'İşlem', yaz: (h) => `${h.islem} · ${h.gerekce}` },
  { anahtar: 'yazar', ad: 'Yazan', yaz: (h) => `${h.yazar} · ${new Date(h.tarih).toLocaleString('tr')}` },
];
const ARSIV_SUTUNLARI = [{ anahtar: 'etiket', ad: 'Belge', vurgu: true }, { anahtar: 'tarihYazi', ad: 'Tarih' }];
const ESKI_SECENEKLERI = [{ deger: 'hayir', ad: 'Hayır, yalnızca yeni sözleşmelerde kullan' }, { deger: 'evet', ad: 'Evet, seçeceğim sözleşmelere de uygula' }];
const kimlikliListe = (liste, ad) => liste.map((x) => ({ deger: String(x.id), ad: ad(x) }));
</script>

<template>
  <SayfaListe :baslik="form ? form.title || 'Belge' : 'Sözleşme ve Belgeler'" :alt="form ? durumYazisi : 'Şablonları düzenleyin, sözleşmelerin onay ve teslim durumunu takip edin.'">
    <template v-if="!form" #eylemler><Dugme tur="ana" @click="create">Yeni şablon</Dugme></template>
    <template v-else #eylemler>
      <Dugme :pasif="saving" @click="leave">Listeye dön</Dugme>
      <Dugme v-if="form.id" @click="dialog = 'history'">Sürümler</Dugme>
      <Etiket v-if="form.locked && form.approval" ton="olumlu" :metin="IMZA_ADLARI[form.approval.method]" />
      <Dugme v-if="form.locked && form.approval?.file_sha256" @click="output('signed')">İmzalı PDF</Dugme>
      <Dugme :pasif="!!fieldError" @click="output('docx')">Word</Dugme>
      <Dugme :pasif="!!fieldError" @click="output('pdf')">PDF / Yazdır</Dugme>
      <template v-if="!form.locked">
        <Dugme :pasif="saving || !!fieldError" :bekliyor="saving" @click="save()">Taslağı kaydet</Dugme>
        <Dugme tur="ana" :pasif="saving || !!fieldError" @click="confirmAction">{{ actionLabel }}</Dugme>
      </template>
    </template>
    <template v-if="!form" #araclar>
      <Secim v-model="tab" etiket="Belge kategorileri" :secenekler="SEKME_SECENEKLERI" />
      <Alan v-model="search" tur="arama" etiket="Belge ara" gizli-etiket yer="Başlık, eczane veya durum ara…" />
    </template>
    <template v-if="form && hasUpdate && !form.locked" #serit>
      <UyariSeridi metin="Farklı bir standart sürüm yayında.">
        <Dugme @click="compare(standard.id, standard.published)">Farkları göster</Dugme>
        <Dugme @click="adoptStandard">Seçili bölümü güncelle</Dugme>
      </UyariSeridi>
    </template>

    <template v-if="!form">
      <Durum v-if="failed" tur="hata" :metin="error || 'Kayıtlar yüklenemedi.'"><Dugme @click="load">Yeniden dene</Dugme></Durum>
      <OzetSatiri :ogeler="istatistik" @sec="tab = SEKMELER[$event.id]" />
      <Bolum :baslik="tab">
        <Durum v-if="busy" tur="yukleniyor" metin="Kayıtlar yükleniyor…" />
        <Durum v-else-if="!list.length && (!showContracts || !contracts.length)" metin="Gösterilecek kayıt yok." />
        <template v-else>
          <Tablo v-if="list.length" :sutunlar="BELGE_SUTUNLARI" :satirlar="list" anahtar="anahtar" etiket="Belgeler">
            <template #hucre-status="{ satir }"><Etiket :ton="satir.published || satir.locked ? 'olumlu' : 'notr'" :metin="satir.status || 'Taslak'" /></template>
            <template #eylem="{ satir }">
              <Dugme v-if="satir.status === 'Kabul edildi'" @click="convert(satir)">Sözleşmeye dönüştür</Dugme>
              <Dugme v-if="!satir.locked && satir.scope === 'standart' && satir.family !== 'eczane' && db.catalog[satir.family]" @click="derive(satir.family, 'record')">+ Belge</Dugme>
              <Dugme v-if="satir.family === 'eczane' && satir.scope === 'standart'" @click="openEk2(satir)">Ek-2</Dugme>
              <Dugme @click="open(satir)">{{ satir.locked ? 'Görüntüle' : 'Düzenle' }}</Dugme>
            </template>
          </Tablo>
          <Tablo v-if="showContracts && contracts.length" :sutunlar="sozlesmeSutunlari()" :satirlar="contracts" etiket="Eczane sözleşmeleri">
            <template #hucre-durum="{ satir }"><Etiket :ton="satir.eligible && onayli(satir) ? 'olumlu' : satir.eligible ? 'dikkat' : 'notr'" :metin="satir.durum || 'Yok'" /></template>
            <template #hucre-teslim="{ satir }">
              <Alan :model-value="satir.sozlesmebelgesi__teslim || ''" tur="secim" etiket="Teslim durumu" gizli-etiket yer="Durum seç"
                :secenekler="(db.delivery ?? []).map((s) => ({ deger: s, ad: s }))" @update:model-value="delivery(satir, $event)" />
            </template>
            <template #eylem="{ satir }">
              <Dugme v-if="satir.eligible && satir.staged" tur="ana" @click="editContract(satir)">Revizyonu incele</Dugme>
              <Dugme v-else-if="satir.editable" @click="editContract(satir)">Metni düzenle</Dugme>
              <Dugme v-if="satir.arsiv.length || satir.sozlesmebelgesi__gecmis?.length" @click="goruntule(satir, 'gecmis')">Geçmiş</Dugme>
              <Dugme @click="goruntule(satir)">Görüntüle</Dugme>
            </template>
          </Tablo>
        </template>
      </Bolum>
    </template>

    <template v-else>
      <Durum v-if="fieldError" tur="hata" :metin="`${fieldError.message} · Düzeltmeden kayıt yapılamaz.`">
        <Dugme v-if="fieldError.index != null && fieldError.index !== part" @click="part = fieldError.index">Bölüme git</Dugme>
      </Durum>
      <Durum v-if="error && !dialog" tur="hata" :metin="error" />
      <template v-if="!form.locked">
        <Bolum baslik="Belge ayarları">
          <Izgara duzen="satir">
            <Alan :model-value="form.title" etiket="Belge adı" :pasif="saving" @update:model-value="alanYaz('title', $event, 180)" />
            <Alan :model-value="form.scope" tur="secim" etiket="Kayıt kapsamı" :secenekler="kapsamSecenekleri" :pasif="saving" @update:model-value="fork($event)" />
            <Alan v-if="form.scope === 'pharmacy'" :model-value="form.pharmacy == null ? '' : String(form.pharmacy)" tur="secim" etiket="Eczane" yer="Eczane seçin"
              :secenekler="kimlikliListe(db.pharmacies, (p) => p.ad)" :pasif="!!form.id || saving" @update:model-value="secimYaz('pharmacy', db.pharmacies, $event); touch()" />
            <Alan v-if="form.family === 'teklif_kiosk' && form.scope === 'record'" :model-value="form.contract == null ? '' : String(form.contract)" tur="secim"
              etiket="Teklifin bağlı olduğu sözleşme" yer="Teklif için sözleşme seçin" :pasif="saving"
              :secenekler="kimlikliListe(db.contracts.filter((x) => x.editable), (c) => `SZ-${c.id} · ${c.eczane__ad}`)" @update:model-value="secimYaz('contract', db.contracts, $event); touch()" />
            <Metin v-else-if="isPharmacy && form.scope === 'contract'" kalin>SZ-{{ form.contract }} · {{ selectedContract?.eczane__ad }}</Metin>
            <Metin v-else-if="isPharmacy" ton="soluk">Önizlemede örnek eczane bilgileri kullanılır</Metin>
            <Alan v-else :model-value="form.campaign == null ? '' : String(form.campaign)" tur="secim" etiket="Sponsor ve kampanya" yer="Sponsor ve kampanya seçin"
              :secenekler="kimlikliListe(db.campaigns, (c) => `${c.advertiser_name} · ${c.name}`)" :pasif="(!!form.id && form.scope === 'sponsor') || saving"
              @update:model-value="secimYaz('campaign', db.campaigns, $event); chooseCampaign()" />
            <Dugme v-if="form.scope === 'record' && form.campaign && db.catalog[form.family]" :pasif="saving" @click="restartRecord">Yayınlanan şablondan başlat</Dugme>
          </Izgara>
          <Alan v-if="isOffer" :model-value="form.terms || ''" tur="uzun" :satir="2" etiket="Ticari koşullar" yer="Sözleşmeye aktarılacak ticari koşullar" :pasif="saving"
            @update:model-value="alanYaz('terms', $event, 3000)" />
        </Bolum>
        <YonetimBelgeEditoru :key="part" ref="editor" :model-value="form.parts[part]" :pharmacy="isPharmacy" :header="form.header" :footer="form.footer" :fields="db.fields"
          :contract="form.contract" :campaign="form.campaign" :pasif="saving" @update:model-value="form.parts[part] = $event; touch()" @import="importWord">
          <template #yan>
            <Metin kucuk ton="soluk">BELGE SETİ</Metin>
            <Dugme v-for="(etiket, i) in sectionLabels" :key="etiket" :tur="part === i ? 'ana' : 'normal'" :aria-pressed="part === i" genis @click="part = i">{{ etiket }}</Dugme>
            <Dugme v-if="!db.catalog[form.family] && form.parts.length < 12" genis @click="form.parts.push('<h2>Yeni ek</h2>'); touch()">+ Ek oluştur</Dugme>
            <Dugme genis @click="output('pdf', true)">Bölümü yazdır</Dugme>
            <Metin kucuk ton="soluk">SAYFA DÜZENİ</Metin>
            <Alan :model-value="form.header" etiket="Üst bilgi" @update:model-value="alanYaz('header', $event, 48)" />
            <Alan :model-value="form.footer" etiket="Alt bilgi" @update:model-value="alanYaz('footer', $event, 82)" />
            <Metin kucuk ton="soluk">İÇİNDEKİLER</Metin>
            <Dugme v-for="(ad, i) in outline" :key="i" tur="bag" @click="editor?.jump(i)">{{ ad }}</Dugme>
          </template>
        </YonetimBelgeEditoru>
      </template>
      <Bolum v-else><Durum metin="Arşiv kopyası kilitli. PDF ve Word dosyalarını üst menüden açabilirsiniz." /></Bolum>
    </template>

    <Pencere :acik="dialog === 'pdf'" baslik="PDF önizleme" genis @kapat="closeDialog">
      <Durum v-if="error" tur="hata" :metin="error" />
      <YonetimBelgeCercevesi v-if="preview" :kaynak="preview" baslik="A4 PDF" />
      <template #eylemler><Dugme v-if="preview" :href="preview" yeni-sekme>Yeni sekmede aç</Dugme></template>
    </Pencere>
    <Pencere :acik="dialog === 'view'" :baslik="viewing?.eczane__ad || 'Sözleşme'" genis @kapat="closeDialog">
      <YonetimBelgeSozlesmeGorunumu v-if="viewing" :sozlesme="viewing" />
    </Pencere>
    <Pencere :acik="dialog === 'gecmis'" :baslik="`${viewing?.eczane__ad || 'Sözleşme'} · geçmiş`" genis @kapat="closeDialog">
      <Bolum v-if="teslimGecmisi.length" baslik="Teslim geçmişi"><SatirListesi :ogeler="teslimGecmisi" /></Bolum>
      <Bolum v-if="arsivSatirlari.length" baslik="Önceki belgeler">
        <Tablo :sutunlar="ARSIV_SUTUNLARI" :satirlar="arsivSatirlari" etiket="Önceki belgeler">
          <template #eylem="{ satir }"><Dugme @click="previous(satir)">PDF</Dugme><Dugme @click="signedArchive(satir)">İmzalı kopyalar</Dugme><Dugme @click="previous(satir, true)">Arşiv ZIP</Dugme></template>
        </Tablo>
      </Bolum>
    </Pencere>
    <Pencere :acik="dialog === 'history'" baslik="Sürüm geçmişi" genis @kapat="closeDialog">
      <Durum v-if="error" tur="hata" :metin="error" />
      <Tablo :sutunlar="SURUM_SUTUNLARI" :satirlar="history" etiket="Sürüm geçmişi" bos="Kayıtlı sürüm yok.">
        <template #eylem="{ satir }">
          <Dugme @click="compare(form.id, satir.id)">Karşılaştır</Dugme>
          <Dugme v-if="!form.locked && form.parts.length > 1" @click="restore(satir.id, true)">Sadece {{ sectionLabels[part] }}</Dugme>
          <Dugme v-if="!form.locked" @click="restore(satir.id)">Taslağa al</Dugme>
        </template>
      </Tablo>
    </Pencere>
    <Pencere :acik="dialog === 'diff'" baslik="Sürüm farkları" genis @kapat="closeDialog">
      <Durum v-if="error" tur="hata" :metin="error" />
      <YonetimSurumFarki :degisiklikler="changes" :etiketler="sectionLabels" />
    </Pencere>
    <Pencere :acik="dialog === 'confirm' && !!form" :baslik="actionLabel || 'Onay'" :kilitli="saving" @kapat="closeDialog">
      <Durum v-if="error" tur="hata" :metin="error" />
      <Metin kalin>{{ form.title }} · {{ KAPSAM_ADLARI[form.scope] }}</Metin>
      <Metin v-if="isPharmacy" ton="dikkat">26 Aralık metninde Ek-1 için 7 iş günü, mevcut faturalamada ayın 15’i ve 25’i esas alınıyor. Metni ve ticari koşulları kontrol edin. Bu işlem fatura takvimini değiştirmez.</Metin>
      <template v-if="revisionMode">
        <Metin kalin>SZ-{{ form.contract }} · {{ selectedContract.eczane__ad }}</Metin>
        <Metin>Mevcut belge ve onay kanıtları arşive alınır. Yeni sürüm {{ selectedContract.imza_tipi !== 'DIJITAL' ? 'yeni imzalı dosya' : 'yeni SMS onayı' }} bekler. Önceki imza yeni metne taşınmaz.</Metin>
        <Metin v-if="selectedContract.imza_tipi !== 'DIJITAL'" kalin>Metindeki elektronik onay ifadelerini ve imza alanlarını kontrol edin.</Metin>
        <Isaret v-model="confirmRevision" etiket="Önceki sürümü arşivle ve yeni sürümü onaya aç" />
      </template>
      <Metin v-else-if="action === 'apply'">Mevcut taslak ve ekleri bu içerikle yenilenecek. Önceki SMS kodu geçerliliğini kaybeder.</Metin>
      <template v-else-if="action === 'publish' && sponsorMode">
        <Alan :model-value="includeOld ? 'evet' : 'hayir'" tur="secim" etiket="Eski sözleşmelere de uygulansın mı?" :secenekler="ESKI_SECENEKLERI" @update:model-value="includeOld = $event === 'evet'" />
        <template v-if="includeOld">
          <Izgara duzen="satir"><Metin>{{ targets.length }} seçildi</Metin><Dugme @click="selectEligible">Tüm belgeler</Dugme><Dugme @click="targets = []">Temizle</Dugme></Izgara>
          <SecimKutulari v-if="candidates.length" v-model="targets" etiket="Revizyon taslağı hazırlanacak belgeler" :ogeler="candidates" />
          <Metin v-else ton="soluk">Bu kapsamda kayıt yok.</Metin>
          <Metin ton="soluk">Seçilen her belge için aynı kampanyaya bağlı yeni bir revizyon taslağı hazırlanır. Eski belge korunur.</Metin>
        </template>
      </template>
      <Metin v-else-if="action === 'publish' && isPharmacy">Yeni sürüm sonraki sözleşmelerde kullanılır. Mevcut kayıtlara uygulamak için Sözleşmeler ekranını açın.</Metin>
      <Metin v-else-if="action === 'publish'">Yeni sürüm sonraki belgelerde kullanılacak.</Metin>
      <Metin v-else>Bu işlem belgeyi kilitler. Kabul kaydı için dayanağı belirtin. Bu kayıt elektronik imza yerine geçmez.</Metin>
      <Metin v-if="missing.length && !(isPharmacy && action === 'publish' && !form.contract)" ton="dikkat">Önizlemede eksik alanlar · {{ missing.join(', ') }}</Metin>
      <Metin v-if="action === 'accept' && !form.terms?.trim()" ton="dikkat">Önce aktarılacak ticari koşulları girin.</Metin>
      <template v-if="['accept', 'final'].includes(action)">
        <Alan v-model="method" tur="secim" etiket="Onay yöntemi" :secenekler="IMZA_YONTEMLERI" />
        <template v-if="method === 'DIJITAL'">
          <Metin v-if="!form.id" ton="dikkat">SMS göndermek için önce taslağı kaydedin.</Metin>
          <Alan :model-value="phone" etiket="Onay verecek yetkilinin cep telefonu" otomatik="tel" @update:model-value="phone = $event.trim()" />
          <Dugme :pasif="saving || !form.id || !phone || !reason.trim() || missing.length > 0" @click="save(action, false, true)">SMS kodu gönder</Dugme>
          <Alan v-if="reference" :model-value="code" :etiket="`Belge ${reference} için onay kodu`" otomatik="one-time-code" @update:model-value="code = $event.trim().slice(0, 6)" />
        </template>
        <DosyaSec v-else v-model="signed" etiket="Islak imzalı belgenin taraması (PDF, en fazla 10 MB)" kabul=".pdf" />
      </template>
      <Alan :model-value="reason" tur="uzun" etiket="İşlem gerekçesi" yer="İşlem gerekçesi" @update:model-value="reason = $event.slice(0, 500)" />
      <template #eylemler>
        <Dugme :pasif="saving" @click="closeDialog">Vazgeç</Dugme>
        <Dugme tur="ana" :pasif="kaydedilemez" :bekliyor="saving" @click="save(action)">{{ includeOld ? `Yayınla ve seçime uygula (${targets.length})` : actionLabel }}</Dugme>
      </template>
    </Pencere>
    <YonetimOnayIstegi />
  </SayfaListe>
</template>
