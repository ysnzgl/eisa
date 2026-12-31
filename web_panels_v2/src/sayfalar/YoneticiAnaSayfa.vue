<script setup>
import { computed, onMounted, ref, watch } from 'vue';
import {
  Alan, Anahtar, Bolum, Dagilim, DonemGezgini, Dugme, Durum, EczaneSec, Izgara, KisaBilgi, NoktaAlani, OzetSatiri, SatirListesi, SayfaPano, Secim, SutunGrafik, UyariSeridi, VeriEylemleri,
} from '@/ui';
import { useGunlukSeri } from '../composables/useGunlukSeri';
import { useIdleRefresh } from '../composables/useIdleRefresh';
import { onayBekleyenler, sayaclar } from '../composables/useKabuk';
import { calcKioskRolloutStatus } from '../composables/useKioskRolloutStatus';
import { getAdminDashboard } from '../services/analytics';
import { http } from '../services/api';
import { getPharmacies } from '../services/devices';
import { baglanti, git } from '../yardimci/gecis';
import { bugun, gunYaz, oncesi } from '../yardimci/zaman';

const HAREKET = '/admin/kiosk-activities';
const eczaneler = ref([]), il = ref(''), eczane = ref(null), kiosklar = ref([]), veri = ref(null), yukleniyor = ref(false), kioskHata = ref('');
const filtre = computed(() => ({ ...(il.value && { il_id: Number(il.value) }), ...(eczane.value && { eczane_id: eczane.value }) }));
const iller = computed(() => [...new Map(eczaneler.value.filter((e) => e.il && e.ilAdi).map((e) => [e.il, { deger: e.il, ad: e.ilAdi }])).values()].sort((a, b) => a.ad.localeCompare(b.ad, 'tr')));
watch(il, () => { eczane.value = null; });

let sira = 0;
async function ozetGetir() {
  const benim = ++sira; yukleniyor.value = true;
  try { const { data } = await getAdminDashboard(filtre.value); if (benim === sira) veri.value = data; } catch { /* hata bildirimi api.js içinde gösterilir */ } finally { if (benim === sira) yukleniyor.value = false; }
}
async function kioskGetir() {
  try { const { data } = await http.get('/api/pharmacies/kiosks/', { __silent: true }); kiosklar.value = Array.isArray(data) ? data : data?.results ?? []; kioskHata.value = ''; } catch { kioskHata.value = 'Kiosk durumları alınamadı.'; }
}
watch(filtre, ozetGetir, { immediate: true });
const seri = useGunlukSeri(filtre), { sure, kay, ad: donemAdi, danisma, madde } = seri;
seri.secSure('ay');
const yenile = () => { ozetGetir(); kioskGetir(); seri.yukle(); window.dispatchEvent(new Event('eisa-nav-badges-refresh')); };
onMounted(() => { kioskGetir(); getPharmacies().then((l) => { eczaneler.value = l; }).catch(() => {}); });
useIdleRefresh(yenile);

/* ── Saha: her kiosk bir nokta ── */
const gorunum = ref('durum');
const YAYIN = { up_to_date: 'Güncel', behind: 'Geride kaldı', ack_pending: 'Kiosk onayı bekleniyor', horizon_stale: 'Planı eksik', no_publish: 'Yayını yok', offline: 'Çevrimdışı' };
const secilen = computed(() => kiosklar.value.filter((k) => (!il.value || String(k.il_id) === String(il.value)) && (!eczane.value || k.eczane === eczane.value)).map((k) => ({ ...k, yayin: calcKioskRolloutStatus(k).status, durum: !k.aktif ? 'pasif' : k.is_online ? 'acik' : 'kapali' })));
const say = computed(() => { const t = { acik: 0, kapali: 0, pasif: 0, guncel: 0 }; secilen.value.forEach((k) => { t[k.durum]++; if (k.yayin === 'up_to_date') t.guncel++; }); return t; });
const yer = (k) => (eczane.value ? k.eczane_adi : il.value ? k.ilce_adi : k.il_adi) || 'Yeri belirtilmedi';
const DURUM = { acik: ['dolu', 'çevrimiçi'], kapali: ['dikkat', 'çevrimdışı'], pasif: ['sonuk', 'pasif'] }, ONCE = ['kapali', 'acik', 'pasif'];
const noktalar = computed(() => {
  if (gorunum.value === 'yayin') return secilen.value.map((k) => ({ id: k.id, kiosk: k, grup: YAYIN[k.yayin], renk: k.yayin === 'up_to_date' ? 'dolu' : k.yayin === 'no_publish' ? 'halka' : 'dikkat', etiket: `${k.eczane_adi}, ${k.ad}, yayın: ${YAYIN[k.yayin]}` }));
  const l = [...secilen.value].sort((a, b) => yer(a).localeCompare(yer(b), 'tr') || ONCE.indexOf(a.durum) - ONCE.indexOf(b.durum)).map((k) => ({ id: k.id, kiosk: k, grup: yer(k), renk: DURUM[k.durum][0], etiket: `${k.eczane_adi}, ${k.ad}, ${DURUM[k.durum][1]}` }));
  return il.value || eczane.value ? l : [...l, ...onayBekleyenler.liste.map((c) => ({ id: `onay-${c.id}`, cihaz: c, grup: 'Onay bekleyen cihazlar', renk: 'dikkat-halka', etiket: `${c.hostname || c.mac}, onay bekliyor` }))];
});
const anahtar = computed(() => (gorunum.value === 'yayin'
  ? [{ renk: 'dolu', ad: 'Güncel' }, { renk: 'dikkat', ad: 'İlgi istiyor' }, { renk: 'halka', ad: 'Yayını yok' }]
  : [{ renk: 'dolu', ad: 'Çevrimiçi' }, { renk: 'dikkat', ad: 'Çevrimdışı' }, ...(say.value.pasif ? [{ renk: 'sonuk', ad: 'Pasif' }] : []), ...(noktalar.value.some((n) => n.cihaz) ? [{ renk: 'dikkat-halka', ad: 'Onay bekliyor' }] : [])]));
const n = (x) => (x ?? 0).toLocaleString('tr-TR');
const secimAdi = computed(() => (eczane.value ? eczaneler.value.find((e) => e.id === eczane.value)?.name : iller.value.find((i) => String(i.deger) === String(il.value))?.ad) ?? '');
const baslik = computed(() => {
  if (!kiosklar.value.length) return 'Kiosklar';
  const on = secimAdi.value ? `${secimAdi.value}: ` : '', s = say.value;
  return gorunum.value === 'yayin' ? `${on}${n(s.guncel)} kioskta yayın güncel` : `${on}${n(s.acik)} kiosk çalışıyor${s.kapali ? `, ${n(s.kapali)} kiosk kapalı` : ''}`;
});
const alt = computed(() => { if (!secilen.value.length) return ''; const kalan = secilen.value.length - say.value.guncel; return gorunum.value === 'yayin' ? (kalan ? `${n(kalan)} kiosk son yayını almadı ya da yayını yok.` : 'Bütün kiosklar son yayını aldı.') : `${n(new Set(secilen.value.map((k) => k.eczane)).size)} eczane. Kapalı kiosklar her grubun başındadır.`; });
const kioskBilgi = (k) => [`${k.ad}, ${k.is_online ? 'çevrimiçi' : `son bağlantı ${oncesi(k.son_goruldu).toLocaleLowerCase('tr-TR')}`}`, [k.ilce_adi, k.il_adi].filter(Boolean).join(', '), k.yayin === 'offline' ? (k.applied_playlist_version ? `Son aldığı yayın: sürüm ${k.applied_playlist_version}` : '') : `Yayın: ${YAYIN[k.yayin]}${k.applied_playlist_version ? `, sürüm ${k.applied_playlist_version}` : ''}`].filter(Boolean);

/* ── Bekleyen işler ve özet ── */
const isler = computed(() => [['cihaz', 'cihaz onayı', '/admin/devices/pending'], ['talep', 'abonelik talebi', '/admin/abonelik'], ['destek', 'destek talebi', '/admin/destek'], ['basvuru', 'site başvurusu', '/admin/web-sitesi/basvurular']].map(([a, ad, yol]) => ({ ad: `${sayaclar[a]} ${ad}`, sayi: sayaclar[a], yol })).filter((i) => i.sayi));
const toplamIs = computed(() => isler.value.reduce((t, i) => t + i.sayi, 0));
const ozet = computed(() => [
  { id: 'eczane', ad: 'Toplam eczane', sayi: veri.value?.toplam_eczane ?? 0 },
  { id: 'kiosk', ad: 'Çalışan kiosk', sayi: veri.value?.aktif_kiosk ?? 0, alt: veri.value ? (veri.value.cevrimdisi_kiosk ? `${n(veri.value.cevrimdisi_kiosk)} kiosk çevrimdışı` : 'Hepsi çevrimiçi') : '', dikkat: Boolean(veri.value?.cevrimdisi_kiosk), tiklanir: true, hedef: { path: '/admin/devices', query: { kiosk_tab: 'online' } } },
  { id: 'yayin', ad: 'Yayındaki sponsorluk', sayi: veri.value?.aktif_reklam ?? 0, tiklanir: true, hedef: { path: HAREKET, query: { tab: 'impressions' } } },
  { id: 'bugun', ad: 'Bugünkü danışma', sayi: veri.value?.bugunki_oturum ?? 0, tiklanir: true, hedef: { path: HAREKET, query: { tab: 'sessions', start_date: bugun() } } },
]);
const dagilimlar = computed(() => [
  { baslik: 'Danışılan kategoriler', satirlar: (veri.value?.kategori_dagilim ?? []).map((s) => ({ ...s, id: s.slug || s.ad })), sorgu: (s) => ({ tab: 'sessions', ...(s.slug && { kategori_slug: s.slug }) }) },
  { baslik: 'En çok satan eczaneler', satirlar: veri.value?.satis_yapan_eczaneler ?? [], sorgu: (s) => ({ tab: 'sales', eczane_id: s.id }) },
  { baslik: 'Satılan etken maddeler', satirlar: veri.value?.satilan_etken_madde_dagilimi ?? [], sorgu: () => ({ tab: 'sales' }) },
  { baslik: 'Önerilen etken maddeler', satirlar: veri.value?.onerilen_etken_madde_dagilimi ?? [], sorgu: () => ({ tab: 'sessions' }) },
]);

/* ── Günlere göre ── */
const tur = ref('danisma');
const SERI = { danisma: [{ anahtar: 'sold', ad: 'Satış yapıldı', renk: 'vurgu' }, { anahtar: 'not_sold', ad: 'Satış yapılmadı', renk: 'soluk' }, { anahtar: 'pending', ad: 'Sonuç girilmedi', renk: 'dikkat-2' }], madde: [{ anahtar: 'recommended', ad: 'Önerilen', renk: 'soluk' }, { anahtar: 'sold', ad: 'Satılan', renk: 'vurgu' }] };
const sutunlar = computed(() => (tur.value === 'danisma' ? danisma.value : madde.value).map((g) => ({ gun: g.date, etiket: gunYaz(g.date, sure.value === 'ay' ? { day: 'numeric' } : { weekday: 'short', day: 'numeric' }), baslik: gunYaz(g.date), degerler: g })));
const gunAc = (s) => git({ path: HAREKET, query: { tab: tur.value === 'danisma' ? 'sessions' : 'sales', start_date: s.gun, end_date: s.gun, ...filtre.value } });
const sponsorluklar = computed(() => (veri.value?.son_reklamlar ?? []).map((r) => { const an = Date.now(); return { id: r.id, baslik: r.ad, alt: r.musteri, son: an < new Date(r.baslangic_tarihi) ? 'Planlandı' : an > new Date(r.bitis_tarihi) ? 'Bitti' : 'Yayında' }; }));
</script>

<template>
  <SayfaPano :baslik="baslik" :alt="alt">
    <template #eylemler><VeriEylemleri onek="admin" :filtre="filtre" :eczaneler="eczaneler" :yenileniyor="yukleniyor" @yenile="yenile" /></template>
    <template #araclar><Secim v-model="gorunum" etiket="Görünüm" :secenekler="[{ deger: 'durum', ad: 'Durum' }, { deger: 'yayin', ad: 'Yayın' }]" /><Anahtar :ogeler="anahtar" /></template>
    <template #araclarSag><Alan v-model="il" tur="secim" etiket="İl" gizli-etiket yer="Tüm iller" :secenekler="iller" /><EczaneSec v-model="eczane" :eczaneler="eczaneler" :il="il" gizli-etiket /></template>
    <template #sahne>
      <Durum v-if="kioskHata" tur="hata" :metin="kioskHata"><Dugme @click="kioskGetir">Tekrar dene</Dugme></Durum>
      <NoktaAlani v-else-if="noktalar.length" :noktalar="noktalar" duzen="grup" :grup-sirasi="gorunum === 'yayin' ? Object.values(YAYIN) : []" etiket="Kiosklar">
        <template #balon="{ nokta }">
          <template v-if="nokta.cihaz"><KisaBilgi :baslik="nokta.cihaz.hostname || 'Yeni cihaz'" :satirlar="[nokta.cihaz.mac, 'Yönetici onayı bekliyor']" /><Dugme genis tur="ana" v-bind="baglanti('/admin/devices/pending')">Onay ekranını aç</Dugme></template>
          <template v-else><KisaBilgi :baslik="nokta.kiosk.eczane_adi" :satirlar="kioskBilgi(nokta.kiosk)" /><Dugme genis v-bind="baglanti('/admin/devices')">Eczane ve cihazları aç</Dugme></template>
        </template>
      </NoktaAlani>
      <Durum v-else metin="Bu seçimde kiosk yok." />
    </template>
    <template #serit>
      <UyariSeridi v-if="toplamIs" :metin="`${toplamIs} iş sizi bekliyor`"><Dugme v-for="i in isler" :key="i.yol" tur="bag" v-bind="baglanti(i.yol)">{{ i.ad }}</Dugme></UyariSeridi>
      <OzetSatiri :ogeler="ozet" @sec="(o) => git(o.hedef)" />
    </template>

    <Izgara duzen="esit4"><Dagilim v-for="d in dagilimlar" :key="d.baslik" :baslik="d.baslik" :satirlar="d.satirlar" :yukleniyor="!veri" @sec="(s) => git({ path: HAREKET, query: d.sorgu(s) })" /></Izgara>
    <Izgara duzen="genisDar">
      <Bolum baslik="Günlere göre">
        <template #araclar>
          <Secim v-model="tur" etiket="Veri" :secenekler="[{ deger: 'danisma', ad: 'Danışma' }, { deger: 'madde', ad: 'Etken madde' }]" />
          <Secim :model-value="sure" etiket="Süre" :secenekler="[{ deger: 'hafta', ad: 'Hafta' }, { deger: 'ay', ad: 'Ay' }]" @update:model-value="seri.secSure" />
          <DonemGezgini :ad="donemAdi" :ileri-var="kay < 0" @geri="kay--" @ileri="kay++" />
        </template>
        <SutunGrafik :seriler="SERI[tur]" :sutunlar="sutunlar" :yigin="tur === 'danisma'" :yukleniyor="seri.yukleniyor.value" :hata="seri.hata.value" @sec="gunAc" />
      </Bolum>
      <Bolum baslik="Son sponsorluklar">
        <template #araclar><Dugme tur="bag" v-bind="baglanti('/admin/campaigns')">Tümünü gör</Dugme></template>
        <SatirListesi v-if="sponsorluklar.length" :ogeler="sponsorluklar" /><Durum v-else metin="Yayında sponsorluk yok." />
      </Bolum>
    </Izgara>
  </SayfaPano>
</template>
