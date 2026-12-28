/**
 * Yardım yenilikleri — rolün görebildiği yenilikler ve "görüldü" durumu.
 * Son görülen yenilik tarihi tarayıcıda saklanır; çekmece ve Yardım Merkezi aynı durumu paylaşır.
 */
import { computed, ref, unref } from 'vue';
import { rolYenilikleri } from '../data/yardim';

const ANAHTAR = 'eisa-yardim-son-gorulen';

function oku() {
  try { return localStorage.getItem(ANAHTAR) || ''; } catch { return ''; }
}
const sonGorulen = ref(oku());

export function useYardimYenilikleri(rol) {
  const liste = computed(() => rolYenilikleri(unref(rol)));
  const gorulmemis = computed(() => liste.value.filter((y) => y.tarih > sonGorulen.value));

  function gorulduIsaretle() {
    const enYeni = liste.value[0]?.tarih;
    if (!enYeni || enYeni <= sonGorulen.value) return;
    sonGorulen.value = enYeni;
    try { localStorage.setItem(ANAHTAR, enYeni); } catch { /* gizli mod vb. */ }
  }

  return { liste, gorulmemis, gorulduIsaretle };
}
