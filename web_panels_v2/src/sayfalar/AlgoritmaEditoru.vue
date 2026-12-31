<script setup>
import { onMounted, reactive, ref } from 'vue';
import {
  Alan, AramaliSecim, Bolum, Cekmece, Dugme, Durum, Etiket, IcerikIkiliDuzen, IcerikIkonSecici, IcerikKategoriAgaci, IcerikSoruKarti,
  Isaret, Izgara, Metin, Pencere, SayfaListe, Secim, SecimKutulari, Tablo,
} from '@/ui';
import { ALGORITMA_IKONU, useAlgoritmaEditoru, useEtkenMaddeYonetimi } from '../composables/useAlgoritmaEditoru';

const {
  hata, yukleniyor, aktifId, aktif, bagli, ustAdi, baglantiSayisi, agac, cinsiyetSecim, yasSecim, rozetler, sorular, sorularYukleniyor, soruHata, acikSoru,
  yukle, sorulariGetir, kategoriSec, soruAc, kat, katKirli, ustSecenekleri, kategoriEkle, kategoriDuzenle, kategoriKapat, kategoriKaydet,
  soru, soruKirli, soruEkle, soruDuzenle, soruKapat, soruKaydet, silinecek, siliniyor, silKapat, soruSil,
  bag, etkenSecenekleri, kaldiriliyor, etkenEkle, bagKapat, etkenBagla, baglantiSil, etkenleriYenile,
} = useAlgoritmaEditoru();
const em = reactive(useEtkenMaddeYonetimi(etkenleriYenile)), etkenAcik = ref(false);
function etkenYonetimiAc() { em.sifirla(); em.yukle(); etkenAcik.value = true; }
const silAc = (s) => { silinecek.value = s; };

const ROLLER = [{ deger: 'ana', ad: 'Ana' }, { deger: 'destekleyici', ad: 'Destekleyici' }];
const BAG_SUTUN = [{ anahtar: 'role', ad: 'Rol' }, { anahtar: 'ingredient_name', ad: 'Etken madde', vurgu: true }];
const ETKEN_SUTUN = [{ anahtar: 'name', ad: 'Ad', vurgu: true }, { anahtar: 'description', ad: 'Açıklama' }, { anahtar: 'is_active', ad: 'Durum' }];
onMounted(yukle);
</script>

<template>
  <SayfaListe baslik="Algoritma Editörü" alt="Şikayet ağacındaki kategoriler, sorular ve sorulara bağlı etken maddeler.">
    <Durum v-if="hata" tur="hata" :metin="hata"><Dugme @click="yukle">Tekrar dene</Dugme></Durum>
    <IcerikIkiliDuzen v-else yan-etiket="Şikayet Ağacı">
      <template #yan>
        <Bolum baslik="Kategoriler">
          <template #araclar><Dugme @click="kategoriEkle()">Yeni Kategori</Dugme></template>
          <Durum v-if="yukleniyor" tur="yukleniyor" metin="Kategoriler yükleniyor." />
          <IcerikKategoriAgaci v-else etiket="Şikayet ağacı" :ogeler="agac" :secili="aktifId" duzenlenir @sec="kategoriSec" @duzenle="kategoriDuzenle" />
        </Bolum>
      </template>

      <Bolum :baslik="aktif?.name ?? 'Kategori seçin'">
        <template v-if="aktif" #araclar>
          <template v-if="bagli"><Dugme @click="etkenYonetimiAc">Etken Maddeler</Dugme><Dugme tur="ana" @click="soruEkle">Soru Ekle</Dugme></template>
          <Dugme v-else tur="ana" @click="kategoriEkle(aktifId)">Bağlı Kategori Ekle</Dugme>
        </template>
        <Izgara duzen="yigin">
          <Metin v-if="aktif" ton="soluk" kucuk>{{ sorular.length }} soru — {{ baglantiSayisi }} etken madde bağlantısı</Metin>
          <Durum v-if="sorularYukleniyor" tur="yukleniyor" metin="Sorular yükleniyor." />
          <Durum v-else-if="soruHata" tur="hata" :metin="soruHata"><Dugme @click="sorulariGetir">Tekrar dene</Dugme></Durum>
          <template v-else-if="aktif?.danisma">
            <Metin kalin>Danışma Kategorisi</Metin>
            <Metin ton="soluk">Bu kategoride soru veya etken madde tanımlanmaz. Kioskta "Eczacınıza Danışın" akışında gösterilir.</Metin>
            <Metin v-if="ustAdi" ton="soluk">Bağlı kategori: {{ ustAdi }}</Metin>
          </template>
          <Durum v-else-if="!aktif" :tur="yukleniyor ? 'yukleniyor' : 'bos'" :metin="yukleniyor ? 'Yükleniyor' : 'Soldan bir kategori seçin.'" />
          <Durum v-else-if="!sorular.length && !bagli" metin="Ana kategorilere soru eklenemez."><Dugme tur="bag" @click="kategoriEkle(aktifId)">Bağlı Kategori Ekle →</Dugme></Durum>
          <Durum v-else-if="!sorular.length" metin="Bu kategoride henüz soru yok."><Dugme tur="bag" @click="soruEkle">İlk soruyu ekle →</Dugme></Durum>
          <template v-else>
            <IcerikSoruKarti v-for="s in sorular" :key="s.id" :baslik="s.text" :sira="s.order" :acik="acikSoru === s.id" @ac="soruAc(s.id)">
              <template #rozetler><Etiket v-for="r in rozetler(s)" :key="r.metin" :metin="r.metin" :ton="r.ton" /></template>
              <template #eylemler><Dugme tur="bag" @click="soruDuzenle(s)">Düzenle</Dugme><Dugme tur="bag" dikkat @click="silAc(s)">Sil</Dugme></template>
              <Bolum baslik="Etken Maddeler">
                <template #araclar><Dugme @click="etkenEkle(s)">Etken Madde Ekle</Dugme></template>
                <Tablo :etiket="`${s.text} etken maddeleri`" :sutunlar="BAG_SUTUN" :satirlar="s.hedef_etken_maddeler" bos="Bu soruya henüz etken madde eklenmemiş.">
                  <template #hucre-role="{ satir }"><Etiket :metin="satir.role === 'ana' ? 'Ana' : 'Destekleyici'" :ton="satir.role === 'ana' ? 'olumlu' : 'notr'" /></template>
                  <template #eylem="{ satir }"><Dugme tur="bag" dikkat :bekliyor="kaldiriliyor === satir.id" @click="baglantiSil(s, satir.id)">Bağlantıyı Sil</Dugme></template>
                </Tablo>
              </Bolum>
            </IcerikSoruKarti>
          </template>
        </Izgara>
      </Bolum>
    </IcerikIkiliDuzen>

    <Cekmece :acik="kat.acik" :baslik="kat.mod === 'ekle' ? 'Yeni Kategori' : 'Kategori Düzenle'" :kilitli="katKirli || kat.kaydediliyor" @kapat="kategoriKapat">
      <Izgara duzen="yigin">
        <Metin v-if="kat.hata" ton="hata">{{ kat.hata }}</Metin>
        <Alan v-model="kat.form.name" etiket="Kategori Adı *" yer="Örn: Enerji & Yorgunluk" />
        <Alan v-model="kat.form.name_en" etiket="Kategori Adı (İngilizce)" yer="e.g. Energy & Fatigue (optional)" />
        <Metin ton="soluk" kucuk>Boş bırakılırsa kioskta İngilizce dilde Türkçe ad gösterilir.</Metin>
        <IcerikIkonSecici v-model="kat.form.icon" :varsayilan="ALGORITMA_IKONU" />
        <Isaret v-model="kat.form.ana" etiket="Ana Kategori" aciklama="Başka bir kategoriye bağlı değil" />
        <template v-if="!kat.form.ana">
          <Alan v-model="kat.form.bagli" tur="secim" etiket="Bağlı Kategori *" yer="— Seçin —" :secenekler="ustSecenekleri" />
          <Metin ton="soluk" kucuk>Yalnızca ana kategoriler seçilebilir (tek seviye derinlik).</Metin>
        </template>
        <Alan v-model="kat.form.sira" tur="sayi" etiket="Sıra *" en-az="1" yer="1" />
        <Metin ton="soluk" kucuk>En az 1 olmalı. Aynı bağlı kategori içinde benzersiz olmalıdır.</Metin>
        <Metin kucuk ton="soluk">Hedef Cinsiyet</Metin>
        <Secim v-model="kat.form.cinsiyet" etiket="Hedef Cinsiyet" :secenekler="cinsiyetSecim" />
        <Metin ton="soluk" kucuk>Boş bırakırsanız tüm cinsiyetler hedeflenir.</Metin>
        <Metin kucuk ton="soluk">Hedef Yaş Aralıkları</Metin>
        <SecimKutulari v-model="kat.form.yaslar" etiket="Hedef Yaş Aralıkları" :ogeler="yasSecim" />
        <Metin ton="soluk" kucuk>Boş bırakırsanız tüm yaş grupları hedeflenir.</Metin>
      </Izgara>
      <template #eylemler>
        <Dugme :pasif="kat.kaydediliyor" @click="kat.acik = false">İptal</Dugme>
        <Dugme tur="ana" :bekliyor="kat.kaydediliyor" @click="kategoriKaydet">{{ kat.kaydediliyor ? 'Kaydediliyor…' : kat.mod === 'ekle' ? 'Oluştur' : 'Güncelle' }}</Dugme>
      </template>
    </Cekmece>

    <Cekmece :acik="soru.acik" :baslik="soru.mod === 'ekle' ? 'Yeni Soru' : 'Soruyu Düzenle'" :alt="aktif?.name ?? ''" :kilitli="soruKirli || soru.kaydediliyor" @kapat="soruKapat">
      <Izgara duzen="yigin">
        <Metin v-if="soru.hata" ton="hata">{{ soru.hata }}</Metin>
        <Alan v-model="soru.form.text" tur="uzun" etiket="Soru Metni *" yer="Hastaya sorulacak soru metnini girin…" />
        <Alan v-model="soru.form.order" tur="sayi" etiket="Sıra" en-az="0" yer="0" />
        <Metin ton="soluk" kucuk>1'den başlar. Kategori içinde benzersiz olmalı.</Metin>
        <Alan v-model="soru.form.text_en" tur="uzun" :satir="2" etiket="Soru Metni (İngilizce)" yer="English question text (optional)…" />
        <Metin ton="soluk" kucuk>Boş bırakılırsa kioskta İngilizce dilde Türkçe metin gösterilir.</Metin>
        <Metin kucuk ton="soluk">Hedef Cinsiyet</Metin>
        <Secim v-model="soru.form.cinsiyet" etiket="Hedef Cinsiyet" :secenekler="cinsiyetSecim" />
        <Metin ton="soluk" kucuk>Boş = tüm cinsiyetlere göster.</Metin>
        <Metin kucuk ton="soluk">Hedef Yaş Aralıkları</Metin>
        <SecimKutulari v-model="soru.form.yaslar" etiket="Hedef Yaş Aralıkları" :ogeler="yasSecim" />
        <Metin ton="soluk" kucuk>Boş = herkese göster.</Metin>
      </Izgara>
      <template #eylemler>
        <Dugme :pasif="soru.kaydediliyor" @click="soru.acik = false">İptal</Dugme>
        <Dugme tur="ana" :bekliyor="soru.kaydediliyor" @click="soruKaydet">{{ soru.kaydediliyor ? 'Kaydediliyor…' : soru.mod === 'ekle' ? 'Ekle' : 'Güncelle' }}</Dugme>
      </template>
    </Cekmece>

    <Pencere :acik="!!silinecek" baslik="Soruyu Sil" :kilitli="siliniyor" @kapat="silKapat">
      <Metin>Bu soru ve bağlı {{ silinecek?.hedef_etken_maddeler?.length ?? 0 }} etken madde bağlantısı kalıcı olarak silinecek.</Metin>
      <template #eylemler>
        <Dugme :pasif="siliniyor" @click="silKapat">Vazgeç</Dugme>
        <Dugme tur="ana" :bekliyor="siliniyor" @click="soruSil">{{ siliniyor ? 'Siliniyor…' : 'Sil' }}</Dugme>
      </template>
    </Pencere>

    <Pencere :acik="bag.acik" baslik="Etken Madde Ekle" :kilitli="bag.kaydediliyor" @kapat="bagKapat">
      <Metin ton="soluk" kucuk>{{ bag.soru?.text }}</Metin>
      <Metin v-if="bag.hata" ton="hata">{{ bag.hata }}</Metin>
      <AramaliSecim v-model="bag.etken" etiket="Etken Madde *" yer="— Seçin —" :secenekler="etkenSecenekleri" />
      <Metin kucuk ton="soluk">Rol</Metin>
      <Secim v-model="bag.rol" etiket="Rol" :secenekler="ROLLER" />
      <template #eylemler>
        <Dugme :pasif="bag.kaydediliyor" @click="bagKapat">İptal</Dugme>
        <Dugme tur="ana" :bekliyor="bag.kaydediliyor" @click="etkenBagla">{{ bag.kaydediliyor ? 'Ekleniyor…' : 'Ekle' }}</Dugme>
      </template>
    </Pencere>

    <Cekmece :acik="etkenAcik" baslik="Etken Madde Yönetimi" alt="Aktif ve pasif bütün etken maddeler" :kilitli="em.kaydediliyor" @kapat="etkenAcik = false">
      <Izgara duzen="yigin">
        <Durum v-if="em.hata" tur="hata" :metin="em.hata" />
        <Alan v-model="em.form.name" etiket="Ad *" yer="Örn: Magnezyum" />
        <Metin v-if="em.ayni" ton="dikkat" kucuk>Zaten mevcut{{ em.ayni.is_active ? '' : ' (pasif)' }}</Metin>
        <Alan v-model="em.form.description" etiket="Açıklama" yer="Kısa açıklama (opsiyonel)" />
        <Izgara duzen="satir">
          <Dugme tur="ana" :pasif="!!em.ayni" :bekliyor="em.kaydediliyor" @click="em.kaydet">{{ em.duzenlenen ? 'Güncelle' : 'Ekle' }}</Dugme>
          <Dugme v-if="em.duzenlenen" @click="em.sifirla">İptal</Dugme>
        </Izgara>
        <Metin v-if="em.formHata" ton="hata">{{ em.formHata }}</Metin>
        <Izgara duzen="satir">
          <Metin ton="soluk" kucuk>{{ em.liste.length }} kayıt{{ em.yalnizAktif ? '' : ` (${em.pasifSayisi} pasif)` }}</Metin>
          <Isaret v-model="em.yalnizAktif" anahtar etiket="Yalnız aktifleri göster" />
        </Izgara>
        <Tablo etiket="Etken maddeler" :sutunlar="ETKEN_SUTUN" :satirlar="em.liste" :yukleniyor="em.yukleniyor" :bos="em.bos">
          <template #hucre-is_active="{ satir }"><Etiket v-if="em.duzenlenen === satir.id" metin="Düzenleniyor" ton="dikkat" /><Etiket v-else :metin="satir.is_active ? 'Aktif' : 'Pasif'" :ton="satir.is_active ? 'olumlu' : 'notr'" /></template>
          <template #eylem="{ satir }">
            <template v-if="satir.is_active">
              <Dugme tur="bag" @click="em.duzenle(satir)">Düzenle</Dugme>
              <Dugme tur="bag" dikkat :bekliyor="em.bekleyen === satir.id" @click="em.pasiflestir(satir)">Pasifleştir</Dugme>
            </template>
            <Dugme v-else tur="bag" :bekliyor="em.bekleyen === satir.id" @click="em.aktiflestir(satir)">Aktifleştir</Dugme>
          </template>
        </Tablo>
      </Izgara>
    </Cekmece>
  </SayfaListe>
</template>
