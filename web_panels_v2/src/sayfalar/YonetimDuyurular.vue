<script setup>
import { Alan, AramaliSecim, Bolum, Cekmece, Dugme, Durum, Etiket, Isaret, Izgara, Metin, SayfaListe, SecimKutulari, Tablo, YonetimOnayIstegi } from '@/ui';
import { AYLIK, GUNLER, HEDEF, SEVIYE, TEKRAR, TEKRAR_ADI, useDuyuruYonetimi } from '../composables/useDuyuruYonetimi';

const {
  formOpen, districtProvince, loading, saving, hata, formHatasi, form, isSystem, systemItems, generalItems, baslik,
  ilSecenekleri, ilceSecenekleri, eczaneSecenekleri, load, newGeneral, closeForm, edit, gunleriYaz, save, remove,
} = useDuyuruYonetimi();

const SISTEM_SUTUNLARI = [{ anahtar: 'title', ad: 'Başlık', vurgu: true }, { anahtar: 'tur', ad: 'Tür', yaz: () => 'Sistem Duyurusu' }, { anahtar: 'active', ad: 'Durum' }];
const GENEL_SUTUNLARI = [
  { anahtar: 'title', ad: 'Başlık', vurgu: true }, { anahtar: 'recurrence', ad: 'Tekrar', yaz: (i) => TEKRAR_ADI[i.recurrence] }, { anahtar: 'target_label', ad: 'Hedef' },
  { anahtar: 'tarih', ad: 'Tarih', yaz: (i) => (i.end_date ? `${i.start_date} – ${i.end_date}` : i.start_date) }, { anahtar: 'active', ad: 'Durum' },
];
</script>

<template>
  <SayfaListe baslik="Duyuru Yönetimi" alt="Genel duyuruları zamanlayın; sabit nöbet uyarılarının yalnızca içeriğini yönetin.">
    <template #eylemler><Dugme tur="ana" @click="newGeneral">Yeni Duyuru</Dugme></template>
    <Durum v-if="loading && !systemItems.length && !generalItems.length" tur="yukleniyor" metin="Duyurular yükleniyor." />
    <Durum v-else-if="hata" tur="hata" :metin="hata"><Dugme @click="load">Tekrar dene</Dugme></Durum>
    <template v-else>
      <Bolum baslik="Sistem Nöbet Uyarıları">
        <template #araclar><Etiket ton="vurgu" metin="Korumalı" /></template>
        <Metin ton="soluk" kucuk>Koşul, tarih, hedef ay ve aksiyon sunucu tarafında sabit yönetilir.</Metin>
        <Tablo :sutunlar="SISTEM_SUTUNLARI" :satirlar="systemItems" bos="Sistem duyurusu yok." etiket="Sistem nöbet uyarıları">
          <template #hucre-active="{ satir }"><Etiket :ton="satir.active ? 'olumlu' : 'notr'" :metin="satir.active ? 'Aktif' : 'Pasif'" /></template>
          <template #eylem="{ satir }"><Dugme @click="edit(satir)">Düzenle</Dugme></template>
        </Tablo>
      </Bolum>
      <Bolum baslik="Genel Duyurular">
        <template #araclar><Metin ton="soluk">{{ generalItems.length }} kayıt</Metin></template>
        <Metin ton="soluk" kucuk>Herhangi bir sistem koşulundan bağımsızdır.</Metin>
        <Tablo :sutunlar="GENEL_SUTUNLARI" :satirlar="generalItems" bos="Henüz genel duyuru yok." etiket="Genel duyurular">
          <template #hucre-active="{ satir }"><Etiket :ton="satir.active ? 'olumlu' : 'notr'" :metin="satir.active ? 'Aktif' : 'Pasif'" /></template>
          <template #eylem="{ satir }"><Dugme @click="edit(satir)">Düzenle</Dugme><Dugme dikkat @click="remove(satir)">Sil</Dugme></template>
        </Tablo>
      </Bolum>
    </template>

    <Cekmece :acik="formOpen" :baslik="baslik" :alt="isSystem ? 'Yalnızca kullanıcıya gösterilen alanlar değiştirilebilir.' : ''" :kilitli="saving" @kapat="closeForm()">
      <Izgara duzen="yigin">
        <template v-if="isSystem">
          <Metin kalin>Sistem Duyurusu</Metin>
          <Metin ton="soluk">Çalışma tarihleri, hedef ay, koşul ve açılacak ekran sistem tarafından yönetilir.</Metin>
        </template>
        <Alan v-model="form.title" etiket="Başlık" />
        <Alan v-model="form.message" tur="uzun" :satir="4" etiket="Mesaj" />
        <Izgara duzen="satir">
          <Alan v-model="form.severity" tur="secim" etiket="Görsel tür / seviye" :secenekler="SEVIYE" />
          <Isaret v-model="form.active" etiket="Aktif" />
        </Izgara>
        <Alan v-if="isSystem" v-model="form.action_label" etiket="Aksiyon butonu yazısı" />
        <template v-else>
          <Metin kalin>Zamanlama</Metin>
          <Izgara duzen="satir">
            <Alan v-model="form.recurrence" tur="secim" etiket="Tekrar" :secenekler="TEKRAR" />
            <Alan v-model="form.start_date" tur="tarih" etiket="Başlangıç" />
            <Alan :model-value="form.end_date || ''" tur="tarih" etiket="Bitiş (opsiyonel)" :en-az="form.start_date || undefined" @update:model-value="form.end_date = $event || null" />
          </Izgara>
          <SecimKutulari v-if="form.recurrence === 'WEEKLY'" :model-value="form.weekdays" etiket="Haftanın günleri" :ogeler="GUNLER" @update:model-value="gunleriYaz" />
          <Izgara v-if="form.recurrence === 'MONTHLY'" duzen="satir">
            <Alan v-model="form.monthly_mode" tur="secim" etiket="Aylık seçenek" :secenekler="AYLIK" />
            <Alan v-if="['SPECIFIC_DAY', 'DAY_RANGE'].includes(form.monthly_mode)" :model-value="form.monthly_day_start ?? ''" tur="sayi" en-az="1" en-cok="31"
              :etiket="form.monthly_mode === 'DAY_RANGE' ? 'Başlangıç günü' : 'Ayın günü'" @update:model-value="form.monthly_day_start = $event" />
            <Alan v-if="form.monthly_mode === 'DAY_RANGE'" :model-value="form.monthly_day_end ?? ''" tur="sayi" en-az="1" en-cok="31" etiket="Bitiş günü" @update:model-value="form.monthly_day_end = $event" />
            <Alan v-if="['FIRST_N_DAYS', 'LAST_N_DAYS'].includes(form.monthly_mode)" :model-value="form.monthly_day_count ?? ''" tur="sayi" en-az="1" en-cok="31" etiket="Gün sayısı"
              @update:model-value="form.monthly_day_count = $event" />
          </Izgara>
          <Metin kalin>Hedefleme</Metin>
          <Alan v-model="form.target_scope" tur="secim" etiket="Hedef kapsamı" :secenekler="HEDEF" />
          <AramaliSecim v-if="form.target_scope === 'PROVINCE'" v-model="form.target_province" etiket="İl" yer="Seçin" :secenekler="ilSecenekleri" />
          <template v-if="form.target_scope === 'DISTRICT'">
            <AramaliSecim :model-value="districtProvince ? Number(districtProvince) : null" etiket="İl (ilçeleri filtreler)" yer="Seçin" :secenekler="ilSecenekleri"
              @update:model-value="districtProvince = $event ? String($event) : ''" />
            <AramaliSecim v-model="form.target_district" etiket="İlçe" yer="Seçin" :secenekler="ilceSecenekleri" :pasif="!districtProvince" />
          </template>
          <AramaliSecim v-if="form.target_scope === 'PHARMACY'" v-model="form.target_pharmacy" etiket="Eczane" yer="Seçin" :secenekler="eczaneSecenekleri" />
        </template>
        <Metin v-if="formHatasi" ton="hata">{{ formHatasi }}</Metin>
      </Izgara>
      <template #eylemler>
        <Dugme :pasif="saving" @click="closeForm()">İptal</Dugme>
        <Dugme tur="ana" :bekliyor="saving" @click="save">{{ saving ? 'Kaydediliyor…' : 'Kaydet' }}</Dugme>
      </template>
    </Cekmece>
    <YonetimOnayIstegi />
  </SayfaListe>
</template>
