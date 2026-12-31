<script setup>
/** CONTRACT §2 ikon listesinden aranabilir seçim. v-model: ikon adı ya da ''. */
import { computed, nextTick, onBeforeUnmount, ref, useId } from 'vue';
import WebSitesiIkon from './WebSitesiIkon.vue';

const ETIKETLER = {
  Sparkle: 'parıltı yıldız yapay zeka', Brain: 'beyin zeka akıl', ShieldCheck: 'kalkan güvenlik onay', Package: 'paket kutu ürün',
  ClockCounterClockwise: 'saat geçmiş geri', Timer: 'zamanlayıcı süre kronometre', CheckCircle: 'onay tamam tik',
  UserCircle: 'kullanıcı kişi profil', Users: 'kullanıcılar ekip grup', Storefront: 'mağaza eczane dükkan', QrCode: 'qr kod karekod',
  Receipt: 'fiş reçete fatura', ChartLineUp: 'grafik artış analiz', TrendUp: 'trend yükseliş artış', Coins: 'para bozuk kazanç',
  CurrencyCircleDollar: 'para döviz gelir', Devices: 'cihazlar ekran', DeviceMobile: 'telefon mobil cep', Monitor: 'ekran monitör kiosk',
  Cloud: 'bulut', CloudArrowUp: 'bulut yükleme senkron', WifiSlash: 'çevrimdışı internet yok offline', Lightning: 'şimşek hızlı enerji',
  Heart: 'kalp sevgi sağlık', Heartbeat: 'nabız kalp atışı sağlık', FirstAidKit: 'ilk yardım çanta sağlık', Pill: 'hap ilaç takviye',
  Flask: 'şişe laboratuvar deney', Leaf: 'yaprak doğal bitkisel', Moon: 'ay uyku gece', Lock: 'kilit gizlilik kvkk',
  Handshake: 'el sıkışma iş birliği ortaklık', Target: 'hedef', Megaphone: 'megafon duyuru kampanya', Lightbulb: 'ampul fikir',
  Rocket: 'roket başlangıç hızlı', Gear: 'dişli ayar', Cpu: 'işlemci teknoloji', Eye: 'göz görünürlük', ChatCircleText: 'sohbet mesaj konuşma',
  Envelope: 'zarf e-posta mail', Phone: 'telefon arama', MapPin: 'konum harita adres', Star: 'yıldız favori', Medal: 'madalya ödül',
  ArrowsClockwise: 'yenile döngü tekrar', Plant: 'bitki büyüme', Smiley: 'gülen yüz memnun',
};
const IKONLAR = Object.entries(ETIKETLER).map(([ad, etiketler]) => ({ ad, etiketler }));

const props = defineProps({ modelValue: { type: String, default: '' }, zorunlu: Boolean, hatali: Boolean, kimlik: { type: String, default: '' } });
const emit = defineEmits(['update:modelValue']);
const yedek = useId(), acik = ref(false), arama = ref(''), kok = ref(null), girdi = ref(null);
const liste = computed(() => {
  const q = arama.value.trim().toLocaleLowerCase('tr-TR');
  return q ? IKONLAR.filter((i) => i.ad.toLocaleLowerCase('tr-TR').includes(q) || i.etiketler.includes(q)) : IKONLAR;
});
function disari(e) { if (kok.value && !kok.value.contains(e.target)) kapat(); }
async function ac() {
  acik.value = true; arama.value = '';
  document.addEventListener('mousedown', disari);
  await nextTick(); girdi.value?.focus();
}
function kapat() { acik.value = false; document.removeEventListener('mousedown', disari); }
function sec(ad) { emit('update:modelValue', ad); kapat(); }
onBeforeUnmount(() => document.removeEventListener('mousedown', disari));
</script>

<template>
  <div ref="kok" class="ws-ikon-secici">
    <button :id="kimlik || yedek" type="button" class="tetik" :class="{ hatali }" :aria-expanded="acik" @click="acik ? kapat() : ac()">
      <WebSitesiIkon v-if="modelValue" :ad="modelValue" />
      <span>{{ modelValue || 'İkon seçin' }}</span>
      <svg class="ok" viewBox="0 0 10 6" aria-hidden="true"><path d="m1 1 4 4 4-4" /></svg>
    </button>
    <div v-if="acik" class="kutu" @keydown.esc.prevent.stop="kapat">
      <input ref="girdi" v-model="arama" class="ara" type="search" aria-label="İkon ara" placeholder="İkon ara (ör. kalkan, para, bulut)…" />
      <div class="izgara" role="listbox" aria-label="İkonlar">
        <button v-for="i in liste" :key="i.ad" type="button" role="option" :aria-selected="i.ad === modelValue" :title="i.ad" @click="sec(i.ad)">
          <WebSitesiIkon :ad="i.ad" :boyut="22" /><span>{{ i.ad }}</span>
        </button>
        <p v-if="!liste.length" class="bos">Eşleşen ikon yok.</p>
      </div>
      <button v-if="!zorunlu && modelValue" type="button" class="kaldir" @click="sec('')">İkonu kaldır</button>
    </div>
  </div>
</template>

<style scoped>
.ws-ikon-secici { position: relative; }
.tetik { display: flex; align-items: center; gap: var(--b2); width: 100%; min-height: 42px; padding: 9px 11px; border: 1.5px solid var(--alan-cizgi); border-radius: var(--kose-s); background: var(--alan-zemin); text-align: left; }
.tetik span { flex: 1; }
.tetik.hatali { border-color: var(--renk-vurgu); }
.ok { width: 10px; height: 6px; fill: none; stroke: currentColor; stroke-width: 1.6; }
.kutu { position: absolute; z-index: 20; left: 0; right: 0; top: calc(100% + 4px); display: grid; gap: var(--b2); padding: var(--b2); border-radius: var(--kose-m); background: var(--renk-yuzey); box-shadow: var(--golge-acilir); }
.ara { width: 100%; min-height: 40px; padding: 8px 11px; border: 1.5px solid var(--alan-cizgi); border-radius: var(--kose-s); background: var(--alan-zemin); }
.izgara { display: grid; grid-template-columns: repeat(auto-fill, minmax(92px, 1fr)); gap: var(--b1); max-height: 260px; overflow: auto; }
.izgara button { display: grid; justify-items: center; gap: var(--b1); padding: var(--b2) var(--b1); border-radius: var(--kose-s); font-size: var(--yazi-xs); overflow-wrap: anywhere; }
.izgara button[aria-selected='true'] { background: var(--renk-dolgu); color: var(--renk-vurgu); font-weight: 650; }
.bos { padding: var(--b2); color: var(--renk-yazi-2); }
.kaldir { justify-self: start; color: var(--bag); font-weight: 650; text-decoration: underline; text-underline-offset: 4px; }
@media (hover: hover) { .izgara button:hover { background: var(--renk-dolgu); } }
</style>
