/**
 * Yardım Merkezi: rolün görebildiği konular, arama ve yenilikler.
 * Seçili konu adres çubuğundaki hash ile tutulur (#is-takibi gibi); bağlantı paylaşılabilir.
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { YARDIM, grupla, rolKonulari, yardimAra } from '../data/yardim';
import { listBlokTipleri } from '../services/website';
import { useAuthStore } from '../stores/auth';
import { useYardimYenilikleri } from './useYardimYenilikleri';

export const YENILIK_SINIRI = 5;

export function useYardimMerkezi() {
  const route = useRoute(), router = useRouter(), auth = useAuthStore();
  const rol = computed(() => auth.role);
  const { liste: yenilikler, gorulduIsaretle } = useYardimYenilikleri(rol);
  const konular = computed(() => rolKonulari(rol.value));
  const gruplar = computed(() => grupla(konular.value));
  const konuSecenekleri = computed(() => konular.value.map((k) => ({ deger: k.key, ad: k.baslik, alt: k.grup })));
  const sorgu = ref(''), acikSorular = ref([]), bloklar = ref([]);

  const seciliKonu = computed(() => { const k = YARDIM[route.hash.slice(1)]; return k?.roller.includes(rol.value) ? k : null; });
  const aramaAktif = computed(() => sorgu.value.trim().length >= 2);
  const sonuclar = computed(() => yardimAra(sorgu.value, konular.value));

  function sec(key, sorular = []) {
    sorgu.value = '';
    acikSorular.value = sorular.map((n) => n.soru);
    router.replace({ hash: key ? `#${key}` : '' }).catch(() => {});
  }
  watch(() => route.hash, () => { window.scrollTo?.({ top: 0 }); });

  onMounted(async () => {
    gorulduIsaretle();
    if (!konular.value.some((k) => k.blokListesi)) return;
    try { bloklar.value = await listBlokTipleri(); } catch { /* blok kataloğu isteğe bağlıdır */ }
  });

  return { yenilikler, konular, gruplar, konuSecenekleri, sorgu, acikSorular, bloklar, seciliKonu, aramaAktif, sonuclar, sec };
}
