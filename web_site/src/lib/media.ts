/**
 * Medya URL yardımcıları — hem sunucu hem istemci tarafında güvenle kullanılabilir (env okumaz).
 * Sunucuda `mediaUrl()` (lib/api.ts), istemcide `useMediaUrl()` (components/SiteProvider.tsx) kullanın.
 */

import type { MediaRef } from "./types";

/** `taban + yol` birleştirir. `yol` zaten mutlak URL ise olduğu gibi döner. Boşsa `null`. */
export function mediaUrlOlustur(taban: string, yol: string | null | undefined): string | null {
  if (!yol) return null;
  if (/^https?:\/\//i.test(yol)) return yol;
  const t = taban.replace(/\/+$/, "");
  return `${t}${yol.startsWith("/") ? "" : "/"}${yol}`;
}

/** Backend'in temizlediği HTML'deki göreli görselleri medya sunucusuna bağlar.
 * Bu fonksiyon HTML temizleyicisi değildir; yalnızca nh3 çıktısına uygulanır.
 */
export function htmlMedyaUrlOlustur(taban: string, html: string): string {
  const guvenliTaban = taban.replace(/\/+$/, "")
    .replace(/&/g, "&amp;").replace(/"/g, "&quot;")
    .replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return html.replace(
    /(<img\b[^>]*?\ssrc=")(\/api\/media\/website\/[^"]*)(")/gi,
    (_tam, bas: string, yol: string, son: string) => `${bas}${guvenliTaban}${yol}${son}`,
  );
}

/** MediaRef geçerli bir görsel mi? (null / boş yol → false) */
export function medyaVarMi(m: MediaRef | null | undefined): m is MediaRef {
  return Boolean(m && m.yol);
}
