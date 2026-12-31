/** Sponsorluk ekranlarındaki onay pencereleri: sor() bir söz döner, sayfa Pencere ile gösterir ve karar(true|false) çağırır. */
import { reactive } from 'vue';

export function useOnay() {
  const onay = reactive({ acik: false, baslik: '', mesaj: '', etiket: 'Onayla', tehlike: false });
  let coz = null;
  function sor({ baslik, mesaj, etiket = 'Onayla', tehlike = false }) {
    coz?.(false);
    Object.assign(onay, { acik: true, baslik, mesaj, etiket, tehlike });
    return new Promise((r) => { coz = r; });
  }
  function karar(evet) { onay.acik = false; const r = coz; coz = null; r?.(evet); }
  return { onay, sor, karar };
}

export const dizi = (data) => (Array.isArray(data) ? data : (data?.results ?? []));
export const hataMetni = (e, yedek) => e?.response?.data?.detail || e?.response?.data?.error || yedek;
