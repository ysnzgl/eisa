/** Haftalık ve aylık günlük seriler. filtre: ref({ il_id, eczane_id }). Dönem değişince yeniden yüklenir. */
import { computed, ref, watch } from 'vue';
import { getDashboardSeries } from '../services/analytics';
import { ayEkle, ayYaz, bugun, gunEkle, haftaBasi, haftaYaz } from '../yardimci/zaman';

export function useGunlukSeri(filtre = ref({})) {
  const sure = ref('hafta'), kay = ref(0), veri = ref(null), yukleniyor = ref(false), hata = ref('');
  const hafta = computed(() => gunEkle(haftaBasi(bugun()), sure.value === 'hafta' ? 7 * kay.value : 0));
  const ay = computed(() => ayEkle(bugun().slice(0, 7), sure.value === 'ay' ? kay.value : 0));
  const ad = computed(() => (sure.value === 'ay' ? ayYaz(ay.value) : haftaYaz(hafta.value)));
  const satirlar = (tur) => computed(() => veri.value?.[`${sure.value === 'ay' ? 'monthly' : 'weekly'}_${tur}`] ?? []);

  let sira = 0;
  async function yukle() {
    const benim = ++sira; yukleniyor.value = true;
    try {
      const { data } = await getDashboardSeries({ ...filtre.value, week: hafta.value, month: ay.value });
      if (benim === sira) { veri.value = data; hata.value = ''; }
    } catch { if (benim === sira) hata.value = 'Günlük veriler alınamadı.'; } finally { if (benim === sira) yukleniyor.value = false; }
  }
  // Hafta ve ay aynı yanıtta gelir; görünüm değiştirmek yeni istek gerektirmez.
  watch(() => JSON.stringify([hafta.value, ay.value, filtre.value]), yukle, { immediate: true });
  const secSure = (s) => { sure.value = s; kay.value = 0; };
  return { sure, kay, ad, danisma: satirlar('interactions'), madde: satirlar('sales'), yukleniyor, hata, yukle, secSure };
}
