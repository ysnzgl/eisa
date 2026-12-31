<script setup>
import { Alan, AramaliSecim, Bolum, Cekmece, Dugme, Etiket, Izgara, Isaret, Metin, OzetSatiri, Pencere, SayfaListe, Tablo, YonetimOnayIstegi } from '@/ui';
import { DURUM_FILTRESI, ROL_FILTRESI, ROL_SECENEKLERI, ROLLER, tarihYaz, useKullaniciYonetimi } from '../composables/useKullaniciYonetimi';

const {
  loading, hata, search, filterRole, filterStatus, formAcik, editing, kaydediliyor, resetAcik, resetTarget, newPassword, sifirlaniyor,
  filtered, stats, eczaneSecenekleri, load, openCreate, openEdit, kapat, save, toggleActive, openReset, doReset,
} = useKullaniciYonetimi();

const SUTUNLAR = [
  { anahtar: 'kullanici', ad: 'Kullanıcı' }, { anahtar: 'email', ad: 'E-posta' }, { anahtar: 'rol', ad: 'Rol' },
  { anahtar: 'eczane', ad: 'Eczane', yaz: (u) => u.eczane_detail?.ad }, { anahtar: 'is_active', ad: 'Durum' }, { anahtar: 'last_login', ad: 'Son Giriş', yaz: (u) => tarihYaz(u.last_login) },
];
</script>

<template>
  <SayfaListe baslik="Kullanıcı Yönetimi" alt="Eczaneye bağlı kullanıcıları oluştur, düzenle, parolayı sıfırla.">
    <template #eylemler>
      <Dugme :bekliyor="loading" @click="load">Yenile</Dugme>
      <Dugme tur="ana" @click="openCreate">Yeni Kullanıcı</Dugme>
    </template>
    <template #araclar>
      <Alan v-model="search" tur="arama" etiket="Ara" gizli-etiket yer="Kullanıcı adı, e-posta, eczane ara..." />
      <Alan v-model="filterRole" tur="secim" etiket="Rol" gizli-etiket :secenekler="ROL_FILTRESI" />
      <Alan v-model="filterStatus" tur="secim" etiket="Durum" gizli-etiket :secenekler="DURUM_FILTRESI" />
    </template>
    <OzetSatiri :ogeler="stats" />
    <Bolum :baslik="`Kullanıcılar (${filtered.length})`">
      <Tablo :sutunlar="SUTUNLAR" :satirlar="filtered" :yukleniyor="loading" :hata="hata" bos="Kayıt bulunamadı" etiket="Kullanıcılar">
        <template #hucre-kullanici="{ satir }"><Metin kalin>{{ satir.full_name || satir.username }}</Metin><Metin kucuk ton="soluk">@{{ satir.username }}</Metin></template>
        <template #hucre-rol="{ satir }"><Etiket :ton="ROLLER[satir.rol]?.ton || 'notr'" :metin="ROLLER[satir.rol]?.ad || satir.rol" /></template>
        <template #hucre-is_active="{ satir }"><Etiket :ton="satir.is_active ? 'olumlu' : 'tehlike'" :metin="satir.is_active ? 'Aktif' : 'Pasif'" /></template>
        <template #eylem="{ satir }">
          <Dugme @click="openEdit(satir)">Düzenle</Dugme>
          <Dugme @click="openReset(satir)">Parola Sıfırla</Dugme>
          <Dugme :dikkat="satir.is_active" @click="toggleActive(satir)">{{ satir.is_active ? 'Pasifleştir' : 'Aktifleştir' }}</Dugme>
        </template>
      </Tablo>
      <Dugme v-if="hata" @click="load">Tekrar dene</Dugme>
    </Bolum>

    <Cekmece :acik="formAcik" :baslik="editing.id ? 'Kullanıcıyı Düzenle' : 'Yeni Kullanıcı'" :kilitli="kaydediliyor" @kapat="kapat">
      <Izgara duzen="yigin">
        <Alan v-model="editing.username" etiket="Kullanıcı Adı *" otomatik="username" :pasif="!!editing.id" />
        <Alan v-model="editing.email" tur="eposta" etiket="E-posta" />
        <Izgara>
          <Alan v-model="editing.first_name" etiket="Ad" />
          <Alan v-model="editing.last_name" etiket="Soyad" />
        </Izgara>
        <Alan v-model="editing.rol" tur="secim" etiket="Rol *" :secenekler="ROL_SECENEKLERI" />
        <AramaliSecim v-model="editing.eczane" etiket="Eczane" yer="Seçilmedi" :secenekler="eczaneSecenekleri" :pasif="editing.rol !== 'pharmacist'" />
        <Alan v-if="!editing.id" v-model="editing.password" tur="sifre" etiket="Parola *" yer="En az 10 karakter" otomatik="new-password" />
        <Isaret v-model="editing.is_active" etiket="Hesap aktif" anahtar />
      </Izgara>
      <template #eylemler>
        <Dugme :pasif="kaydediliyor" @click="kapat">Vazgeç</Dugme>
        <Dugme tur="ana" :bekliyor="kaydediliyor" @click="save">{{ editing.id ? 'Güncelle' : 'Oluştur' }}</Dugme>
      </template>
    </Cekmece>

    <Pencere :acik="resetAcik" baslik="Parola Sıfırla" :kilitli="sifirlaniyor" @kapat="resetAcik = false">
      <Metin>{{ resetTarget?.username }} kullanıcısı için yeni parola belirleyin.</Metin>
      <Alan v-model="newPassword" tur="sifre" etiket="Yeni Parola" yer="En az 10 karakter" otomatik="new-password" odaklan @keydown.enter="doReset" />
      <template #eylemler>
        <Dugme :pasif="sifirlaniyor" @click="resetAcik = false">Vazgeç</Dugme>
        <Dugme tur="ana" :bekliyor="sifirlaniyor" @click="doReset">Sıfırla</Dugme>
      </template>
    </Pencere>
    <YonetimOnayIstegi />
  </SayfaListe>
</template>
