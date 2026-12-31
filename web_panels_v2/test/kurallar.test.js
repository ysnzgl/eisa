/** Tek tip tasarım kuralı gerçekten engelliyor mu? */
import fs from 'node:fs';
import path from 'node:path';
import { bilesenDenetle, KOK, projeDenetle, sayfaDenetle } from '../arac/kurallar.mjs';

const sayfa = (sablon, script = "import { Bolum, SayfaListe } from '@/ui';") => sayfaDenetle('src/sayfalar/Deneme.vue', `<script setup>\n${script}\n</script>\n<template>${sablon}</template>`);
const bilesen = (stil) => bilesenDenetle('src/ui/veri/Deneme.vue', `<template><p>x</p></template>\n<style scoped>\n${stil}\n</style>`);

it('projenin kendisi kurala uyar', () => expect(projeDenetle()).toEqual([]));
it('yalnız katalog bileşenleriyle kurulan sayfa geçer', () => expect(sayfa('<SayfaListe baslik="x"><template #araclar><Bolum /></template></SayfaListe>')).toEqual([]));

it.each([
  ['HTML etiketi', '<SayfaListe baslik="x"><div>kendi kartım</div></SayfaListe>', /<div> kullanılamaz/],
  ['class', '<SayfaListe baslik="x"><Bolum class="kart" /></SayfaListe>', /'class' sayfada/],
  ['bağlı style', '<SayfaListe baslik="x"><Bolum :style="{ color: r }" /></SayfaListe>', /'style' sayfada/],
  ['v-html', '<SayfaListe baslik="x"><Bolum v-html="m" /></SayfaListe>', /'html' sayfada/],
  ['şablonsuz kök', '<Bolum />', /tek kökü/],
  ['tanınmayan bileşen', '<SayfaListe baslik="x"><BenimKartim /></SayfaListe>', /<BenimKartim> kullanılamaz/],
])('sayfada %s engellenir', (_, sablon, mesaj) => expect(sayfa(sablon).join('\n')).toMatch(mesaj));

it('sayfada stil bölümü ve katalog dışı bileşen engellenir', () => {
  expect(sayfaDenetle('src/sayfalar/D.vue', "<script setup>import { SayfaListe } from '@/ui';</script><template><SayfaListe baslik=\"x\" /></template><style>p{}</style>").join()).toMatch(/<style> olamaz/);
  expect(sayfa('<SayfaListe baslik="x"><Kart /></SayfaListe>', "import { SayfaListe } from '@/ui';\nimport Kart from '../ui/ozel/Kart.vue';").join('\n')).toMatch(/doğrudan alınamaz/);
});

it.each([
  ['renk', 'p { color: #123456; }'], ['yazı boyutu', 'p { font-size: 17px; }'], ['köşe', 'p { border-radius: 9px; }'],
  ['gölge', 'p { box-shadow: 0 4px 10px var(--renk-yazi); }'], ['yazı ailesi', 'p { font-family: Arial; }'], ['transition: all', 'p { transition: all 1s; }'],
])('bileşende token dışı %s engellenir', (_, stil) => expect(bilesen(stil)).toHaveLength(1));

it('katalog her bileşeni içerir ve kopya listesi vardır', () => {
  expect(fs.existsSync(path.join(KOK, 'arac/kopyalar.json'))).toBe(true);
});
