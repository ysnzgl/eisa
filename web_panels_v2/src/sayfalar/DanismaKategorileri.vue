<script setup>
import { onMounted } from 'vue';
import { Alan, Bolum, Cekmece, Dugme, Durum, Etiket, IcerikIkiliDuzen, IcerikIkonSecici, IcerikKategoriAgaci, Isaret, Izgara, Metin, Pencere, SayfaListe, Tablo } from '@/ui';
import { DANISMA_IKONU, useDanismaKategorileri } from '../composables/useDanismaKategorileri';

const { yukleniyor, hata, seciliId, secili, seciliAltlar, ustAdi, agac, yukle, sec, kat, kirli, ustSecenekleri, ekle, duzenle, kapat, kaydet, silinecek, siliniyor, silAc, silKapat, sil } = useDanismaKategorileri();
const SUTUNLAR = [{ anahtar: 'ad', ad: 'Alt kategori', vurgu: true }, { anahtar: 'slug', ad: 'Kısa ad' }, { anahtar: 'sira', ad: 'Sıra', sag: true }, { anahtar: 'aktif', ad: 'Durum' }];
onMounted(yukle);
</script>

<template>
  <SayfaListe baslik="Danışma Kategorileri" alt="Kioskun &quot;Eczacınıza Danışın&quot; akışında gösterilen ana ve alt kategoriler.">
    <Durum v-if="hata" tur="hata" :metin="hata"><Dugme @click="yukle">Tekrar dene</Dugme></Durum>
    <IcerikIkiliDuzen v-else yan-etiket="Danışma Akışı">
      <template #yan>
        <Bolum baslik="Danışma Kategorileri">
          <template #araclar><Dugme @click="ekle()">Yeni Kategori</Dugme></template>
          <Durum v-if="yukleniyor && !agac.length" tur="yukleniyor" metin="Kategoriler yükleniyor." />
          <IcerikKategoriAgaci v-else etiket="Danışma kategorileri" :ogeler="agac" :secili="seciliId" duzenlenir bos="Henüz danışma kategorisi yok." @sec="sec" @duzenle="duzenle" />
        </Bolum>
      </template>

      <Bolum :baslik="secili?.ad ?? 'Kategori seçin'">
        <template v-if="secili" #araclar>
          <Dugme v-if="secili.ust_kategori === null" tur="ana" @click="ekle(secili.id)">Alt Kategori Ekle</Dugme>
          <Dugme @click="duzenle(secili.id)">Düzenle</Dugme>
          <Dugme dikkat @click="silAc(secili)">Sil</Dugme>
        </template>
        <Izgara duzen="yigin">
          <Metin v-if="secili && secili.ust_kategori === null" ton="soluk" kucuk>{{ seciliAltlar.length }} alt kategori</Metin>
          <Durum v-if="!secili" :tur="yukleniyor ? 'yukleniyor' : 'bos'" :metin="yukleniyor ? 'Yükleniyor' : 'Soldan bir kategori seçin.'" />
          <template v-else-if="secili.ust_kategori === null">
            <Durum v-if="!seciliAltlar.length" metin="Bu ana kategoriye henüz alt kategori eklenmedi."><Dugme tur="bag" @click="ekle(secili.id)">Alt Kategori Ekle →</Dugme></Durum>
            <Tablo v-else :etiket="`${secili.ad} alt kategorileri`" :sutunlar="SUTUNLAR" :satirlar="seciliAltlar">
              <template #hucre-aktif="{ satir }"><Etiket :metin="satir.aktif ? 'Aktif' : 'pasif'" :ton="satir.aktif ? 'olumlu' : 'notr'" /></template>
              <template #eylem="{ satir }">
                <Dugme tur="bag" @click="sec(satir.id)">Aç</Dugme>
                <Dugme tur="bag" @click="duzenle(satir.id)">Düzenle</Dugme>
                <Dugme tur="bag" dikkat @click="silAc(satir)">Sil</Dugme>
              </template>
            </Tablo>
          </template>
          <template v-else>
            <Metin kalin>Danışma Alt Kategorisi</Metin>
            <Metin ton="soluk">Kioskta "Eczacınıza Danışın" akışında gösterilir.</Metin>
            <Metin ton="soluk">Üst: {{ ustAdi || '—' }}</Metin>
            <Etiket v-if="!secili.aktif" metin="pasif" />
          </template>
        </Izgara>
      </Bolum>
    </IcerikIkiliDuzen>

    <Cekmece :acik="kat.acik" :baslik="kat.mod === 'ekle' ? 'Yeni Danışma Kategorisi' : 'Kategori Düzenle'" :kilitli="kirli || kat.kaydediliyor" @kapat="kapat">
      <Izgara duzen="yigin">
        <Metin v-if="kat.hata" ton="hata">{{ kat.hata }}</Metin>
        <Alan v-model="kat.form.ad" etiket="Kategori Adı *" yer="Örn: Kadın Sağlığı" />
        <Alan v-model="kat.form.ad_en" etiket="Kategori Adı (İngilizce)" yer="e.g. Women's Health (optional)" />
        <Metin ton="soluk" kucuk>Boş bırakılırsa kioskta İngilizce dilde Türkçe ad gösterilir.</Metin>
        <IcerikIkonSecici v-model="kat.form.ikon" :varsayilan="DANISMA_IKONU" />
        <Isaret v-model="kat.form.ana" etiket="Ana Kategori" aciklama="Başka bir kategoriye bağlı değil" />
        <template v-if="!kat.form.ana">
          <Alan v-model="kat.form.ust" tur="secim" etiket="Üst Kategori *" yer="— Seçin —" :secenekler="ustSecenekleri" />
          <Metin ton="soluk" kucuk>Yalnızca ana kategoriler seçilebilir (tek seviye derinlik).</Metin>
        </template>
        <Alan v-model="kat.form.sira" tur="sayi" etiket="Sıra (küçük değer önce)" en-az="1" en-cok="999" />
        <Isaret v-model="kat.form.aktif" etiket="Aktif — kioskta göster" />
      </Izgara>
      <template #eylemler>
        <Dugme :pasif="kat.kaydediliyor" @click="kat.acik = false">İptal</Dugme>
        <Dugme tur="ana" :bekliyor="kat.kaydediliyor" @click="kaydet">{{ kat.kaydediliyor ? 'Kaydediliyor…' : kat.mod === 'ekle' ? 'Oluştur' : 'Güncelle' }}</Dugme>
      </template>
    </Cekmece>

    <Pencere :acik="!!silinecek" baslik="Silme Onayı" :kilitli="siliniyor" @kapat="silKapat">
      <Metin>"{{ silinecek?.ad }}" kategorisi silinecek. Bu işlem geri alınamaz.</Metin>
      <template #eylemler>
        <Dugme :pasif="siliniyor" @click="silKapat">Vazgeç</Dugme>
        <Dugme tur="ana" :bekliyor="siliniyor" @click="sil">{{ siliniyor ? 'Siliniyor…' : 'Evet, Sil' }}</Dugme>
      </template>
    </Pencere>
  </SayfaListe>
</template>
