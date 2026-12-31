<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { toast } from 'vue-sonner';
import {
  Alan, Anahtar, Bolum, BuyukSayi, DanismaAyrintisi, DonemGezgini, Dugme, Durum, Izgara, KisaBilgi, NoktaAlani, SatirListesi,
  SayfaPano, Secim, SiralamaCetveli, SutunGrafik, Tablo, UyariSeridi, VeriEylemleri,
} from '@/ui';
import { DURUM_ADI, kisiAdi, konuAdi, sonucAdi, sonuclu } from '../composables/useDanisma';
import { useGunlukSeri } from '../composables/useGunlukSeri';
import { useIdleRefresh } from '../composables/useIdleRefresh';
import { getKioskActivities } from '../services/analytics';
import { http } from '../services/api';
import { baglanti, git } from '../yardimci/gecis';
import { bugun, gunu, gunYaz, oncesi, saatDegeri, saatYaz } from '../yardimci/zaman';

const HAREKET = '/pharmacist/kiosk-activities', ANA = '/api/pharmacies/me/dashboard/', SESSIZ = { __silent: true };
const veri = ref(null), siralama = ref(null), bugunku = ref(null), hata = ref(''), simdi = ref(saatDegeri(Date.now())), yenileniyor = ref(false), acikQr = ref('');
const mod = ref('gun'), seri = useGunlukSeri();
const { ad: donemAdi, kay, danisma, madde } = seri;
watch(mod, (m) => seri.secSure(m === 'ay' ? 'ay' : 'hafta'));

async function bugunuGetir() {
  const g = bugun(), l = [];
  for (let sayfa = 1; sayfa <= 5; sayfa++) {
    const { data } = await getKioskActivities({ start_date: g, end_date: g, page_size: 200, page: sayfa });
    l.push(...data.results); if (!data.next) break;
  }
  return l;
}
async function yukle() {
  yenileniyor.value = true;
  const [v, b] = await Promise.allSettled([http.get(ANA, SESSIZ), bugunuGetir()]);
  if (v.value) veri.value = v.value.data;
  if (b.value) bugunku.value = b.value;
  hata.value = v.value && b.value ? '' : 'Son bilgiler alınamadı. Bağlantı gelince kendiliğinden yenilenir.';
  simdi.value = saatDegeri(Date.now()); yenileniyor.value = false;
}
const hepsiniYenile = () => { yukle(); seri.yukle(); ozetGetir(); };

/* Satış özeti kendi tarih aralığını kullanır. */
const bas = ref(''), bit = ref(''), ozet = ref(null);
async function ozetGetir() { try { ozet.value = (await http.get(ANA, { params: { ...(bas.value && { start_date: bas.value }), ...(bit.value && { end_date: bit.value }) }, ...SESSIZ })).data; } catch { /* sayfadaki uyarı bağlantı sorununu zaten söyler */ } }
watch([bas, bit], ozetGetir);

/* ── Noktalar: her danışma bir nokta. Kimlik gün ve sıradan oluşur, bugünün noktaları bu sayede hafta ve aya taşınır. ── */
const SIRA = ['sold', 'not_sold', 'pending'], RENK = { sold: 'dolu', not_sold: 'halka', pending: 'dikkat' }, EN_COK = 1200;
const yarim = (o) => !sonuclu(o) && (!o.tamamlandi || !o.qr_kodu);
const bekliyor = (o) => !sonuclu(o) && !yarim(o);
const gunluk = computed(() => (bugunku.value ?? []).map((o) => ({ ...o, sonuc: sonucAdi(o) })).sort((a, b) => SIRA.indexOf(a.sonuc) - SIRA.indexOf(b.sonuc) || a.id - b.id));
const birim = computed(() => Math.ceil(danisma.value.reduce((t, g) => t + g.value, 0) / EN_COK) || 1);
const noktalar = computed(() => (mod.value === 'gun'
  ? gunluk.value.map((o, i) => ({ id: `${bugun()}-${i}`, renk: yarim(o) ? 'sonuk' : RENK[o.sonuc], etiket: `${saatYaz(o.olusturulma_tarihi)}, ${konuAdi(o)}, ${yarim(o) ? 'yarım kaldı' : DURUM_ADI[o.status]}`, saat: saatDegeri(o.olusturulma_tarihi), serit: o.kiosk, oturum: o }))
  : danisma.value.flatMap((g, sutun) => SIRA.flatMap((s) => Array(Math.round(g[s] / birim.value)).fill(s)).map((s, i) => ({ id: `${g.date}-${i}`, renk: RENK[s], etiket: '', sutun })))));
const kiosklar = computed(() => veri.value?.kiosklar ?? []);
const seritler = computed(() => {
  const l = kiosklar.value.map((k) => {
    const kopuk = k.durum === 'offline', bugunGoruldu = k.son_goruldu && gunu(k.son_goruldu) === bugun();
    return { id: k.id, ad: k.ad, ...(kopuk && { son: bugunGoruldu ? saatDegeri(k.son_goruldu) : aralik.value[1], not: `Bağlantı yok, son görülme ${bugunGoruldu ? saatYaz(k.son_goruldu) : oncesi(k.son_goruldu).toLocaleLowerCase('tr-TR')}` }) };
  });
  // Bugün çalışıp başka eczaneye taşınan kioskun danışmaları da görünsün.
  gunluk.value.forEach((o) => { if (!l.some((k) => k.id === o.kiosk)) l.push({ id: o.kiosk, ad: o.kiosk_ad }); });
  return l;
});
const aralik = computed(() => { const s = gunluk.value.map((o) => saatDegeri(o.olusturulma_tarihi)); return [Math.floor(Math.min(8.5, ...s)), Math.ceil(Math.max(20, ...s))]; });
const sutunlar = computed(() => danisma.value.map((g) => ({ gun: g.date, etiket: gunYaz(g.date, mod.value === 'ay' ? { day: 'numeric' } : { weekday: 'short', day: 'numeric' }), baslik: `${gunYaz(g.date)}: ${g.value} danışma, ${g.sold} satış` })));
const anahtar = computed(() => [{ renk: 'dolu', ad: 'Satış yapıldı' }, { renk: 'halka', ad: 'Satış yapılmadı' }, { renk: 'dikkat', ad: 'Sonuç girilmedi' }, ...(mod.value === 'gun' && gunluk.value.some(yarim) ? [{ renk: 'sonuk', ad: 'Yarım kaldı' }] : [])]);

const say = computed(() => (mod.value === 'gun'
  ? { toplam: gunluk.value.length, satis: gunluk.value.filter((o) => o.sonuc === 'sold').length, acik: gunluk.value.filter(bekliyor).length }
  : danisma.value.reduce((t, g) => ({ toplam: t.toplam + g.value, satis: t.satis + g.sold, acik: t.acik + g.pending }), { toplam: 0, satis: 0, acik: 0 })));
const n = (x) => x.toLocaleString('tr-TR');
const baslik = computed(() => {
  const zaman = mod.value === 'gun' ? 'Bugün' : mod.value === 'ay' ? (kay.value ? `${donemAdi.value} ayında` : 'Bu ay') : kay.value ? 'O hafta' : 'Bu hafta';
  if (mod.value === 'gun' && !bugunku.value) return veri.value?.eczane?.ad ?? 'Günün danışmaları';
  return say.value.toplam ? `${zaman} ${n(say.value.toplam)} kişi kioska danıştı` : `${zaman} henüz danışma yok`;
});
const alt = computed(() => (mod.value === 'gun' && !bugunku.value ? (hata.value ? '' : 'Danışmalar yükleniyor.') : say.value.toplam ? `${n(say.value.satis)} danışma satışla bitti, ${say.value.acik ? `${n(say.value.acik)} danışmanın sonucu girilmedi` : 'bütün sonuçlar girildi'}.${mod.value !== 'gun' && birim.value > 1 ? ` Her nokta ${birim.value} danışmadır.` : ''}` : ''));

/* ── Bekleyen danışmalar ve kayıt ── */
const bekleyenler = computed(() => gunluk.value.filter(bekliyor).sort((a, b) => b.olusturulma_tarihi.localeCompare(a.olusturulma_tarihi)));
const satirlar = computed(() => bekleyenler.value.slice(0, 8).map((o) => ({ id: o.id, qr: o.qr_kodu, on: saatYaz(o.olusturulma_tarihi), baslik: konuAdi(o), alt: kisiAdi(o) })));
function kaydedildi(o) { acikQr.value = ''; toast.success(Number(o.status) === 2 ? 'Satış kaydedildi' : 'Satış yapılmadı olarak kaydedildi'); hepsiniYenile(); }

const maddeSutun = computed(() => madde.value.map((g) => ({ gun: g.date, etiket: gunYaz(g.date, madde.value.length > 7 ? { day: 'numeric' } : { weekday: 'short' }), baslik: gunYaz(g.date), degerler: g })));
const DURUM = { online: 'Çevrimiçi', degraded: 'Bağlantı yavaş', offline: 'Çevrimdışı' };
const KIOSK_SUTUN = [
  { anahtar: 'id', ad: 'No' }, { anahtar: 'ad', ad: 'Kiosk', vurgu: true }, { anahtar: 'mac_adresi', ad: 'MAC adresi' },
  { anahtar: 'durum', ad: 'Durum', yaz: (k) => DURUM[k.durum] ?? k.durum, dikkat: (k) => k.durum !== 'online' },
  { anahtar: 'aktif', ad: 'Kayıt', yaz: (k) => (k.aktif ? 'Aktif' : 'Pasif') }, { anahtar: 'son_goruldu', ad: 'Son bağlantı', yaz: (k) => oncesi(k.son_goruldu) },
];
const satisListesi = computed(() => baglanti({ path: HAREKET, query: { tab: 'sessions', sold: 'true', ...(bas.value && { start_date: bas.value }), ...(bit.value && { end_date: bit.value }) } }));
const gunAc = (tab, gun) => git({ path: HAREKET, query: { tab, start_date: gun, end_date: gun } });

let zaman;
onMounted(() => {
  yukle(); ozetGetir();
  http.get('/api/pharmacies/me/leaderboard/', SESSIZ).then(({ data }) => { siralama.value = data; }).catch(() => {});
  zaman = setInterval(yukle, 30_000);
});
onBeforeUnmount(() => clearInterval(zaman));
useIdleRefresh(hepsiniYenile);
</script>

<template>
  <SayfaPano :baslik="baslik" :alt="alt">
    <template #eylemler><VeriEylemleri onek="eczane" :yenileniyor="yenileniyor" @yenile="hepsiniYenile" /></template>
    <template #araclar>
      <Secim v-model="mod" etiket="Dönem" :secenekler="[{ deger: 'gun', ad: 'Bugün' }, { deger: 'hafta', ad: 'Hafta' }, { deger: 'ay', ad: 'Ay' }]" />
      <DonemGezgini v-if="mod !== 'gun'" :ad="donemAdi" :ileri-var="kay < 0" @geri="kay--" @ileri="kay++" />
    </template>
    <template #araclarSag><Anahtar :ogeler="anahtar" /></template>
    <template #sahne>
      <Durum v-if="!veri && !hata" tur="yukleniyor" metin="Yükleniyor" />
      <Durum v-else-if="mod === 'gun' && !seritler.length" metin="Bu eczaneye kayıtlı kiosk yok." />
      <NoktaAlani v-else :noktalar="noktalar" :duzen="mod === 'gun' ? 'zaman' : 'sutun'" :seritler="seritler" :sutunlar="sutunlar" :aralik="aralik" :simdi="simdi" etiket="Danışmalar" @sutun-sec="(s) => gunAc('sessions', s.gun)">
        <template #balon="{ nokta, kapat }">
          <KisaBilgi :baslik="konuAdi(nokta.oturum)" :satirlar="[`${kisiAdi(nokta.oturum)}, ${saatYaz(nokta.oturum.olusturulma_tarihi)}`, yarim(nokta.oturum) ? 'Hasta soruları yarıda bıraktı' : DURUM_ADI[nokta.oturum.status]]" />
          <Dugme v-if="nokta.oturum.qr_kodu" genis :tur="bekliyor(nokta.oturum) ? 'ana' : 'normal'" @click="kapat(), (acikQr = nokta.oturum.qr_kodu)">{{ bekliyor(nokta.oturum) ? 'Sonucu gir' : 'Ayrıntıyı aç' }}</Dugme>
        </template>
      </NoktaAlani>
    </template>
    <template #serit><UyariSeridi v-if="hata || veri?.uyari" :metin="hata || veri.uyari" /></template>

    <Izgara duzen="genisDar">
      <Bolum :baslik="bekleyenler.length ? `Sonuç bekleyen ${bekleyenler.length} danışma` : 'Bugün bekleyen danışma yok'">
        <template v-if="bekleyenler.length > satirlar.length" #araclar><Dugme tur="bag" v-bind="baglanti({ path: HAREKET, query: { tab: 'sessions', start_date: bugun(), end_date: bugun() } })">Tümünü aç</Dugme></template>
        <SatirListesi v-if="satirlar.length" :ogeler="satirlar"><template #eylem="{ oge }"><Dugme @click="acikQr = oge.qr">Sonucu gir</Dugme></template></SatirListesi>
        <Durum v-else metin="Yeni danışmalar geldikçe burada görünür." />
      </Bolum>
      <Bolum baslik="Eczaneler arasındaki yeriniz" not="Diğer eczanelerin bilgileri gizlidir.">
        <Durum v-if="!siralama" tur="yukleniyor" metin="Yükleniyor" />
        <SiralamaCetveli v-if="siralama?.etkilesim" ad="Danışma sayısında" :sira="siralama.etkilesim.sira" :toplam="siralama.etkilesim.toplam_eczane" />
        <SiralamaCetveli v-if="siralama?.satis" ad="Satışta" :sira="siralama.satis.sira" :toplam="siralama.satis.toplam_eczane" />
      </Bolum>
    </Izgara>
    <Izgara duzen="genisDar">
      <Bolum baslik="Önerilen ve satılan etken maddeler">
        <SutunGrafik :seriler="[{ anahtar: 'recommended', ad: 'Önerilen', renk: 'soluk' }, { anahtar: 'sold', ad: 'Satılan', renk: 'vurgu' }]" :sutunlar="maddeSutun" :yukleniyor="seri.yukleniyor.value" :hata="seri.hata.value" @sec="(s) => gunAc('sales', s.gun)" />
      </Bolum>
      <Bolum baslik="Satış özeti">
        <Izgara duzen="yigin">
          <Izgara duzen="satir"><Alan v-model="bas" tur="tarih" etiket="Başlangıç" :en-cok="bit || undefined" /><Alan v-model="bit" tur="tarih" etiket="Bitiş" :en-az="bas || undefined" /></Izgara>
          <BuyukSayi :sayi="ozet?.satis_sayisi ?? 0" ad="danışma satışla bitti" :alt="ozet?.en_cok_satilan_etken_madde ? `En çok satılan: ${ozet.en_cok_satilan_etken_madde.ad}, ${ozet.en_cok_satilan_etken_madde.sayi} kez` : ''" />
          <Izgara duzen="satir"><Dugme tur="bag" v-bind="satisListesi">Satış listesini aç</Dugme></Izgara>
        </Izgara>
      </Bolum>
    </Izgara>
    <Bolum baslik="Kiosklar" :not="veri ? `${veri.kategori_sayisi} aktif kategori, toplam ${n(veri.oturum_sayisi ?? 0)} danışma, yayında ${veri.reklam_sayisi} kampanya.` : ''">
      <Tablo etiket="Kiosklar" :sutunlar="KIOSK_SUTUN" :satirlar="kiosklar" :yukleniyor="!veri" bos="Bu eczaneye kayıtlı kiosk yok." />
    </Bolum>
    <DanismaAyrintisi :qr="acikQr" @kapat="acikQr = ''" @kaydedildi="kaydedildi" />
  </SayfaPano>
</template>
