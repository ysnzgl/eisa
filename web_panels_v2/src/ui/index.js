/**
 * Bileşen kataloğu. Sayfalar yalnız buradan bileşen alır. Yeni bileşen eklenirse buraya yazılır.
 * Canlı örnekleri: npm run dev, http://localhost:5175/tasarim
 */

// Sayfa şablonları: her sayfanın tek kökü bunlardan biridir.
export { default as SayfaPano } from './yerlesim/SayfaPano.vue';
export { default as SayfaListe } from './yerlesim/SayfaListe.vue';
export { default as SayfaBilgi } from './yerlesim/SayfaBilgi.vue';
export { default as SayfaGiris } from './yerlesim/SayfaGiris.vue';

// Yerleşim
export { default as Bolum } from './yerlesim/Bolum.vue';
export { default as Izgara } from './yerlesim/Izgara.vue';
export { default as UyariSeridi } from './yerlesim/UyariSeridi.vue';
export { default as Sahne } from './yerlesim/Sahne.vue';

// Temel öğeler
export { default as Dugme } from './temel/Dugme.vue';
export { default as Alan } from './temel/Alan.vue';
export { default as Secim } from './temel/Secim.vue';
export { default as SecimKutulari } from './temel/SecimKutulari.vue';
export { default as AcilirMenu } from './temel/AcilirMenu.vue';
export { default as Durum } from './temel/Durum.vue';
export { default as Rozet } from './temel/Rozet.vue';
export { default as Sayi } from './temel/Sayi.vue';
export { default as Anahtar } from './temel/Anahtar.vue';
export { default as DisIsaret } from './temel/DisIsaret.vue';
export { default as Etiket } from './temel/Etiket.vue';
export { default as Metin } from './temel/Metin.vue';
export { default as Isaret } from './temel/Isaret.vue';
export { default as DosyaSec } from './temel/DosyaSec.vue';
export { default as AramaliSecim } from './temel/AramaliSecim.vue';
export { default as Adimlar } from './yerlesim/Adimlar.vue';

// Pencereler
export { default as Cekmece } from './katman/Cekmece.vue';
export { default as Pencere } from './katman/Pencere.vue';

// Veri gösterimi
export { default as NoktaAlani } from './veri/NoktaAlani.vue';
export { default as SutunGrafik } from './veri/SutunGrafik.vue';
export { default as Dagilim } from './veri/Dagilim.vue';
export { default as Tablo } from './veri/Tablo.vue';
export { default as Takvim } from './veri/Takvim.vue';
export { default as Sayfalama } from './veri/Sayfalama.vue';
export { default as Medya } from './veri/Medya.vue';
export { default as SatirListesi } from './veri/SatirListesi.vue';
export { default as OzetSatiri } from './veri/OzetSatiri.vue';
export { default as BuyukSayi } from './veri/BuyukSayi.vue';
export { default as BilgiListesi } from './veri/BilgiListesi.vue';
export { default as KisaBilgi } from './veri/KisaBilgi.vue';
export { default as SiralamaCetveli } from './veri/SiralamaCetveli.vue';
export { default as DonemGezgini } from './veri/DonemGezgini.vue';

// İşe özel bileşenler
export { default as DanismaAyrintisi } from './alan/DanismaAyrintisi.vue';
export { default as SponsorUrunleri } from './alan/SponsorUrunleri.vue';
export { default as EczaneSec } from './alan/EczaneSec.vue';
export { default as RaporPenceresi } from './alan/RaporPenceresi.vue';
export { default as VeriEylemleri } from './alan/VeriEylemleri.vue';
export { default as YardimKonusu } from './alan/YardimKonusu.vue';

// Ekran gruplarına özel bileşenler. Her grup yalnız kendi dosyasına yazar; bileşen dosyası src/ui/alan/<grup>/ altındadır.
export * from './katalog/eczaci.js';
export * from './katalog/kiosk.js';
export * from './katalog/icerik.js';
export * from './katalog/sponsorluk.js';
export * from './katalog/eczanesponsor.js';
export * from './katalog/yonetim.js';
export * from './katalog/websitesi.js';

// Kabuk: yalnız App.vue kullanır.
export { default as PanelKabugu } from './kabuk/PanelKabugu.vue';
export { default as UstMenu } from './kabuk/UstMenu.vue';
export { default as YanMenu } from './kabuk/YanMenu.vue';
export { default as MenuBagi } from './kabuk/MenuBagi.vue';
export { default as SponsorSeridi } from './alan/SponsorSeridi.vue';
export { default as DuyuruPenceresi } from './alan/DuyuruPenceresi.vue';
export { default as YardimCekmecesi } from './alan/YardimCekmecesi.vue';
