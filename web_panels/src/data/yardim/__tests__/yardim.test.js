/**
 * Yardım standardı — içerik, rota eşlemesi ve arama (docs/ai/09-yardim-sistemi.md).
 * Yeni bir ekran yardım konusu olmadan eklenirse bu testler kırılır.
 */
import { describe, expect, it, vi } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

vi.mock('../../../services/api', () => ({
  http: { defaults: { baseURL: '' }, get: vi.fn(), post: vi.fn() },
  login: vi.fn(),
  logout: vi.fn(),
}));

import router from '../../../router';
import {
  GRUP_SIRASI, YARDIM, YARDIM_KONULARI, grupla, rolKonulari, rolYenilikleri, rotaKonulari, yardimAra, yardimMerkeziYolu,
} from '../index';
import { YENILIKLER } from '../yenilikler';

const ROLLER = ['superadmin', 'editor', 'pharmacist'];
const WEB_VIEWS = join(__dirname, '../../../views/admin/web-sitesi');

/** Ekran rotaları: bileşeni olan, alt rotası ve yönlendirmesi olmayan kayıtlar (giriş ekranı hariç). */
const ekranRotalari = router.getRoutes()
  .filter((r) => !r.redirect && r.children.length === 0 && r.path !== '/login')
  .map((r) => ({ kayit: r, cozulen: router.resolve(r.path.replace(/:\w+/g, '1')) }));

describe('Yardım konuları', () => {
  it('anahtarlar benzersiz, zorunlu alanlar dolu', () => {
    const anahtarlar = YARDIM_KONULARI.map((k) => k.key);
    expect(new Set(anahtarlar).size).toBe(anahtarlar.length);
    for (const k of YARDIM_KONULARI) {
      expect(k.key, k.key).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      expect(k.baslik, k.key).toBeTruthy();
      expect(k.ikon, k.key).toMatch(/^fa-/);
      expect(GRUP_SIRASI, k.key).toContain(k.grup);
      expect(k.roller.length, k.key).toBeGreaterThan(0);
      expect(ROLLER, k.key).toEqual(expect.arrayContaining(k.roller));
      expect(k.ozet || k.maddeler?.length, k.key).toBeTruthy();
    }
  });

  it('ekran konuları "Nasıl yapılır?" adımları içerir', () => {
    for (const k of YARDIM_KONULARI) {
      if (k.rota) expect(k.nasil?.length, `${k.key}: nasil`).toBeGreaterThan(0);
      for (const n of k.nasil ?? []) {
        expect(n.soru, k.key).toMatch(/\?$/);
        expect(n.adimlar.length, `${k.key}: ${n.soru}`).toBeGreaterThanOrEqual(2);
      }
    }
  });
});

describe('Rota ↔ yardım eşlemesi', () => {
  it('her ekran rotası, rollerinin görebildiği yardım konusu bildirir', () => {
    expect(ekranRotalari.length).toBeGreaterThan(35);
    for (const { kayit, cozulen } of ekranRotalari) {
      const anahtarlar = kayit.meta.yardim;
      expect(anahtarlar?.length, `${kayit.path}: meta.yardim`).toBeGreaterThan(0);
      for (const a of anahtarlar) expect(YARDIM[a], `${kayit.path}: '${a}'`).toBeDefined();
      for (const rol of cozulen.meta.roles) {
        expect(rotaKonulari(cozulen, rol).length, `${kayit.path} (${rol})`).toBeGreaterThan(0);
      }
    }
  });

  it('konunun "Ekrana git" adresi, o konuyu gösteren bir ekrana gider', () => {
    for (const k of YARDIM_KONULARI.filter((x) => x.rota)) {
      const hedef = router.resolve(k.rota);
      expect(hedef.meta.yardim ?? [], `${k.key} → ${k.rota}`).toContain(k.key);
      expect(hedef.meta.roles.some((r) => k.roller.includes(r)), k.key).toBe(true);
    }
  });

  it('Yardım Merkezi her rol için erişilebilir bir rotadır', () => {
    for (const rol of ROLLER) {
      expect(router.resolve(yardimMerkeziYolu(rol)).meta.roles, rol).toContain(rol);
    }
  });

  it('Web Sitesi ekranlarındaki YardimButonu konuları tanımlı', () => {
    let kullanim = 0;
    for (const f of readdirSync(WEB_VIEWS).filter((x) => x.endsWith('.vue'))) {
      const kaynak = readFileSync(join(WEB_VIEWS, f), 'utf8');
      for (const m of kaynak.matchAll(/<YardimButonu :konular="\[([^\]]*)\]"/g)) {
        for (const anahtar of m[1].split(',').map((x) => x.trim().replace(/'/g, ''))) {
          kullanim++;
          expect(YARDIM[anahtar], `${f}: '${anahtar}'`).toBeDefined();
        }
      }
    }
    expect(kullanim).toBeGreaterThanOrEqual(8);
  });
});

describe('Rol görünürlüğü', () => {
  it('eczacı ve editör yalnız kendi konularını görür', () => {
    expect(grupla(rolKonulari('pharmacist')).map((g) => g.grup)).toEqual(['Genel', 'Eczacı Paneli']);
    expect(grupla(rolKonulari('editor')).map((g) => g.grup)).toEqual(['Genel', 'Web Sitesi']);
    expect(rolKonulari('superadmin').some((k) => k.grup === 'Eczacı Paneli')).toBe(false);
  });
});

describe('yardimAra', () => {
  it('Türkçe karakter ve büyük/küçük harf ayırmaz; başlık eşleşmesi en üstte gelir', () => {
    const sonuc = yardimAra('YARDIM NASIL KULLANILIR');
    expect(sonuc[0].konu.key).toBe('yardim-kullanimi');
    expect(yardimAra('yardım nasıl kullanılır')[0].konu.key).toBe('yardim-kullanimi');
  });

  it('eşleşen "Nasıl yapılır?" sorularını döndürür ve verilen konu listesiyle sınırlı kalır', () => {
    const sonuc = yardimAra('oturumu kapat', rolKonulari('pharmacist'));
    expect(sonuc.map((s) => s.konu.key)).toContain('panel-temelleri');
    expect(sonuc.find((s) => s.konu.key === 'panel-temelleri').sorular.map((n) => n.soru))
      .toEqual(['Oturumu nasıl kapatırım?']);
    expect(yardimAra('sponsorluk', rolKonulari('pharmacist')).every((s) => s.konu.roller.includes('pharmacist'))).toBe(true);
  });

  it('iki harften kısa sorguda ve eşleşme yokken boş döner', () => {
    expect(yardimAra('a')).toEqual([]);
    expect(yardimAra('   ')).toEqual([]);
    expect(yardimAra('zzqqxx')).toEqual([]);
  });
});

describe('Yenilikler', () => {
  it('kayıtlar geçerli, tarihe göre yeni → eski sıralı ve var olan bir konuya bağlı', () => {
    expect(YENILIKLER.length).toBeGreaterThan(0);
    for (const y of YENILIKLER) {
      expect(y.tarih, y.baslik).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(y.baslik && y.metin, y.tarih).toBeTruthy();
      expect(YARDIM[y.konu], `${y.baslik}: '${y.konu}'`).toBeDefined();
    }
    const tarihler = YENILIKLER.map((y) => y.tarih);
    expect(tarihler).toEqual([...tarihler].sort().reverse());
  });

  it('rol yalnız görebildiği konuların yeniliklerini alır', () => {
    expect(rolYenilikleri('pharmacist').every((y) => YARDIM[y.konu].roller.includes('pharmacist'))).toBe(true);
    expect(rolYenilikleri('superadmin').length).toBeGreaterThan(rolYenilikleri('pharmacist').length);
  });
});
