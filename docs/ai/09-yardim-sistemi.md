# Yardım Sistemi — Standart

**Son güncelleme:** 2026-12-28
**Amaç:** Panelin her ekranında "ne işe yarar, ne nasıl yapılır" bilgisinin bulunmasını ve yeni geliştirmelerle birlikte güncel kalmasını sağlamak.

---

## When To Read This File

- `web_panels` içinde yeni ekran (rota) eklerken
- Kullanıcının gördüğü bir akışı, düğmeyi, alanı veya kuralı değiştirirken
- Yardım metni, Yardım Merkezi veya yardım çekmecesi üzerinde çalışırken

---

## Kural

Kullanıcının gördüğü her değişiklik, aynı işin içinde yardıma işlenir. Kod değişip yardım eski kalırsa iş bitmiş sayılmaz.

| Değişiklik | Yapılacak |
|-----------|-----------|
| Yeni ekran / rota | Yardım konusu + rotada `meta.yardim` + yenilik kaydı |
| Yeni özellik, yeni adım, yeni düğme | İlgili konuya `nasil` / `maddeler` ekle + yenilik kaydı |
| Etiket, adım sırası, sınır, kural değişti | İlgili konudaki metni düzelt |
| Özellik kaldırıldı | Konudan çıkar; ekran kalktıysa konuyu ve `meta.yardim` kaydını sil |
| Yalnız iç değişiklik (refactor, performans) | Yardım değişmez |

Yardım metninde kod doğrudur: etiketleri ve adımları ekranın kaynağından doğrula, varsayımla yazma.

---

## Parçalar

| Parça | Dosya | Görev |
|-------|-------|-------|
| İçerik | `web_panels/src/data/yardim/*.js` | Konular (aşağıdaki dosya haritası) |
| Kayıt | `web_panels/src/data/yardim/index.js` | Konuları birleştirir; rol filtresi, gruplama, arama, rota eşlemesi |
| Yenilikler | `web_panels/src/data/yardim/yenilikler.js` | Kullanıcıya duyurulan değişiklikler |
| Rota eşlemesi | `web_panels/src/router/index.js` | Her ekran rotasında `meta: { yardim: ['konu-anahtari', ...] }` |
| Ekran yardımı | `components/yardim/YardimCekmecesi.vue` | `AdminLayout` içinde tek kez; bulunulan rotanın konularını açar, arama ve yenilik duyurusu içerir |
| Yardım Merkezi | `views/YardimMerkezi.vue` | Rolün tüm konuları, arama, yenilikler. Rotalar: `/admin/yardim`, `/admin/web-sitesi/yardim`, `/pharmacist/yardim` |
| Konu görünümü | `components/yardim/YardimIcerik.vue` | Tek konuyu çizer (çekmece ve merkez ortak) |
| Stiller | `components/yardim/yardim.css` | `main.js` içinde global |
| Görüldü durumu | `composables/useYardimYenilikleri.js` | Son görülen yenilik tarihi (`localStorage: eisa-yardim-son-gorulen`) |

Kullanıcı tarafı: sol menünün altındaki **Yardım** düğmesi (dar ekranda üst çubuktaki soru işareti) bulunulan ekranın yardımını açar. Menüdeki **Yardım Merkezi** tüm konuları listeler. Görülmemiş yenilik varken düğmede kırmızı nokta çıkar.

Ekran dosyalarına yardım için kod eklenmez; eşleme rotadan gelir. Web Sitesi ekranlarının başlığındaki `YardimButonu` isteğe bağlı kısayoldur, yeni ekranlarda gerekmez.

### Dosya haritası

| Dosya | Kapsam |
|-------|--------|
| `genel.js` | Tüm roller: panelin temelleri, yardımın kullanımı |
| `yoneticiKiosk.js` | Dashboard, Eczane & Kiosk, Kiosk İçeriği |
| `yoneticiSponsorluk.js` | Kiosk Sponsorluk & Yayın, Eczane Paneli Sponsorluk |
| `yoneticiYonetim.js` | Destek & İletişim, Yönetim (Abonelik hariç) |
| `yoneticiAbonelik.js` | Yönetim › Abonelik ve Ödeme |
| `webSitesi.js` | Web Sitesi (superadmin + editör) |
| `eczaci.js` | Eczacı Paneli |

Yeni bir menü grubu açılırsa adı `index.js` içindeki `GRUP_SIRASI` listesine eklenir.

---

## Konu Şeması

```js
{
  key: 'is-takibi',                 // benzersiz, küçük harf + tire; adres çubuğunda #is-takibi
  baslik: 'İş Takibi',              // menüdeki adla aynı
  ikon: 'fa-list-check',            // menüdeki ikonla aynı (Font Awesome)
  grup: 'Destek & İletişim',        // menü grubu; GRUP_SIRASI içinde olmalı
  roller: ['superadmin'],           // superadmin | editor | pharmacist
  rota: '/admin/is-takip',          // "Ekrana git" adresi; ekran konularında zorunlu
  ozet: 'Ekran ne işe yarar? 1–2 cümle.',
  nasil: [                          // ekran konularında zorunlu
    { soru: 'Yeni iş nasıl oluşturulur?', adimlar: ['…', '…'] },
  ],
  maddeler: [{ baslik: 'Durum', metin: '…' }],   // sekme, sütun, rozet, durum açıklamaları
  ipuclari: ['Sınır, geri alınamayan işlem, sık yapılan hata.'],
}
```

- `rota` olan konu en az bir `nasil` içerir; her `nasil` en az iki adımdır ve `soru` soru işaretiyle biter.
- `rota`, `meta.yardim` listesinde o konuyu bildiren bir ekrana gitmelidir.
- Bir ekran birden fazla konu bildirebilir (`['abonelik-odeme', 'abonelik-faturalar']`); ilki çekmecenin başlığıdır. Büyük ekranı bu yolla böl.
- Ekrana bağlı olmayan kavram konularında (`sponsorluk-genel` gibi) `rota` ve `nasil` olmayabilir.
- `adimlar` (konu düzeyinde) genel bir akışı anlatmak için, `blokListesi` yalnız Web Sitesi blok kataloğu için kullanılır.

### Yenilik kaydı (`yenilikler.js`)

```js
{ tarih: '2026-12-28', baslik: 'Kısa başlık', metin: 'Ne değişti, ne işe yarar? 1–2 cümle.', konu: 'is-takibi' }
```

En yeni kayıt en üste yazılır. Kayıt, `konu` alanındaki konuyu görebilen rollere gösterilir. Yeni ekran ve kullanıcının fark edeceği her yeni özellik için bir kayıt eklenir; metin düzeltmeleri ve küçük görsel değişiklikler için eklenmez.

---

## Yazım Kuralları

- Okuyan kullanıcıdır, geliştirici değil. Endpoint, bileşen/dosya adı, veritabanı alanı, hata kodu yazma.
- Kibar emir kipi: "açın", "seçin", "kaydedin". Her adım tek ve kısa cümle.
- Düğme, sekme, sütun ve alan adlarını ekranda yazdığı gibi, çift tırnak içinde yaz. Yazım hatalı bile olsa ekrandaki metni kullan; düzeltme önce ekranda yapılır.
- Yalnız ikonlu düğmelerde ikonu ve ipucu metnini birlikte ver: kalem ikonuna ("Düzenle") basın.
- Ekranın yerini menü yoluyla ver: Destek & İletişim › İş Takibi.
- `nasil` için kullanıcının gerçekten yaptığı işleri seç (oluştur, düzenle, sil, filtrele, dışa aktar, onayla). Ekran başına 2–6 soru.
- Sınırları ve geri alınamayan işlemleri `ipuclari` içine yaz.
- Pencereler yalnız çarpı (X) veya Vazgeç/İptal/Kapat ile kapanır; bununla çelişen adım yazma.
- Doğrulayamadığın davranışı yazma.

---

## Yeni Ekran Eklerken

```
1. Ekranı ve rotayı ekle.
2. data/yardim/ altında grubun dosyasına konuyu yaz (şema + yazım kuralları).
3. router/index.js: rotaya meta: { yardim: ['konu-anahtari'] } ekle.
4. AdminLayout menüsüne ekliyorsan baslik ve ikon menüyle aynı olsun.
5. yenilikler.js: en üste kayıt ekle.
6. Testleri çalıştır (aşağıda).
7. 02-web-panels.md ve 99-ai-changelog.md güncelle.
```

## Mevcut Ekranı Değiştirirken

```
1. Rotanın meta.yardim konularını aç (data/yardim/).
2. Değişen etiketi, adımı, sınırı, sekmeyi metinde ara ve düzelt.
3. Yeni iş akışı geldiyse nasil'e soru ekle.
4. Kullanıcı fark edecekse yenilikler.js'e kayıt ekle.
5. Testleri çalıştır.
```

Etiket değişikliklerinde eski metni `data/yardim/` içinde ara; aynı etiket birden fazla konuda geçebilir.

---

## Testler

```powershell
npm --prefix web_panels test -- --run src/data/yardim src/components/yardim src/router
```

| Test | Yakaladığı |
|------|-----------|
| `data/yardim/__tests__/yardim.test.js` | Yardımsız rota, tanımsız konu anahtarı, rolün göremediği konu, kırık "Ekrana git", `nasil` eksikliği, yinelenen anahtar, hatalı yenilik kaydı, arama |
| `components/yardim/__tests__/yardim_arayuzu.test.js` | Çekmecenin rotaya göre açılması, arama, yenilik duyurusu, Yardım Merkezi'nde konu seçimi |
| `router/__tests__/router_guard.test.js` | Menüde Yardım Merkezi öğeleri |
| `tests/visual/yardim.spec.js` (`npx playwright test tests/visual/yardim.spec.js`) | Gerçek tarayıcıda Yardım düğmesi → çekmece → arama, Yardım Merkezi, mobil görünüm |

Testler metnin doğruluğunu ölçemez; etiket ve adımların ekranla uyumu yazanın ve gözden geçirenin sorumluluğundadır.

---

## Kontrol Listesi

```
□ Değişen/eklenen ekranın yardım konusu güncel mi?
□ Etiketler ekrandaki metinle birebir aynı mı?
□ Yeni rota meta.yardim bildiriyor mu?
□ Kullanıcının fark edeceği değişiklik yenilikler.js'te mi?
□ Yardım testleri geçiyor mu?
```

---

## Do Not Change Without Checking

- **Konu anahtarları (`key`):** rotalarda (`meta.yardim`), `yenilikler.js` kayıtlarında, Web Sitesi ekranlarındaki `YardimButonu` kullanımlarında ve paylaşılmış `#anahtar` bağlantılarında geçer. Yeniden adlandırırken hepsini güncelle.
- **`eisa-yardim-son-gorulen`:** değiştirilirse tüm kullanıcılara eski yenilikler yeniden gösterilir.
- **Rol filtresi:** konular yalnız `roller` içindeki rollere gösterilir. Yönetici konusunu eczacıya açmadan önce içeriği gözden geçir.
