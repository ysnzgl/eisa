# e-isa Admin Panel — Kullanım Rehberi

## Panel İçi Yardım

Ekranların güncel kullanım adımları panelin içindedir; bu rehber yalnızca seçili konuların ayrıntılı anlatımını içerir.

- **Bulunduğunuz ekranın yardımı:** sol menünün altındaki **Yardım** düğmesine basın (telefonda veya dar ekranda üst çubuğun sağındaki soru işareti). Sağdan açılan pencerede ekranın ne işe yaradığını ve "Nasıl yapılır?" sorularını görürsünüz; bir soruya tıklayınca adımları açılır.
- **Başka bir konu:** aynı penceredeki arama kutusuna en az 2 harf yazın ("fatura", "dosya", "nöbet"); seçtiğiniz konu aynı pencerede açılır.
- **Tüm konular:** sol menüden **Yardım Merkezi**'ni açın. Konular menü gruplarına göre listelenir; her konunun altındaki "Ekrana git" bağlantısı ilgili ekranı açar.
- **Yenilikler:** panele eklenen özellikler Yardım Merkezi'nin açılış sayfasında ve yardım penceresinin üstünde duyurulur. Görmediğiniz bir yenilik varken Yardım düğmesinde kırmızı nokta belirir.

Yardım, yönetici, editör ve eczacı panellerinde aynı şekilde çalışır; herkes yalnızca kendi ekranlarının konularını görür. Yardım içeriğinin nasıl yazılıp güncellendiği: [ai/09-yardim-sistemi.md](ai/09-yardim-sistemi.md).

## Kiosk bakım bilgileri

Kiosk bekleme ekranındaki e-ISA logosuna yaklaşık 10 saniye basılı tutun. Açılan **Cihaz Bakımı** penceresinin üstünde **Uygulamayı yenile** butonu bulunur; altında **Cihaz Bilgileri** kartı otomatik açılır.

- En üstteki **Seri Numarası** cihaz envanterinde kayıtlı seri numarasıdır.
- Kart ayrıca cihaz adı, eczane, marka, model, ekran boyutu, garanti süresi, MAC adresi, disk doluluk yüzdesi ve boş/ toplam disk alanı, bellek, çalışma süresi, işletim sistemi, uygulama sürümü ve Device ID gösterir.
- Bilgiler merkezi envanterden veya cihazın kendisinden alınır. Seri numarası cihazın kendisinden DMI/dmidecode/disk seri yöntemiyle alınır ve provision sırasında ilk kayıtta envantere yazılır. Zaten kayıtlı kiosklarda seri numarası sonraki ping ile boş envanter kayıtlarına tamamlanır; merkezde aynı seri numarasıyla fiziksel cihaz kaydı varsa marka/model/kiosk eşleşmesi güncellenir.

## Kullanılmamış cihazı silme

**Cihaz Tanımları** ekranında satırdaki çöp kutusuna basın. Onay penceresindeki seri numarasını kontrol edip **Sil** düğmesine basın. Bu işlem kalıcıdır.

Yalnızca süper yönetici silebilir. Kiosk ile eşleşmiş, provizyon almış veya sözleşmede kullanılmış cihazlarda çöp kutusu pasiftir. Nedenini görmek için simgenin üzerine gelin. Yalnızca eczane atanmış olması silmeyi engellemez.

## Kiosk ile cihazı eşleştirme

1. **Cihaz Tanımları** ekranında seri numarasını ve eczaneyi kontrol edin. Kayıt yoksa cihazı ekleyin. Stoktaki cihaz ilk eşleştirmede seçtiğiniz eczaneye atanır.
2. **Eczane ve Kiosk** ekranında mevcut kiosk kartından **Cihaz eşleştir** düğmesini kullanın. Yeni kayıt için eczanenin **Kiosk Ekle** düğmesine basın. Her iki işlemde de listeden seri numarasını seçin.
3. Provizyon bekleyen cihazlarda eczaneyi ve kayıtlı cihazı seçip kiosk adını girin. Kiosk seri numarası bildirmişse yalnızca aynı numara seçilebilir. Listede görünmüyorsa cihazın aktif olduğunu, başka kioska bağlanmadığını ve eczane bilgisini kontrol edin.
4. Kiosk kartında seri numarası ve model, **Cihaz Tanımları** ekranında kiosk adı, MAC ve varsa sözleşme numarası görünür. Aktif sözleşmeye bağlı cihazı başka eczaneye taşımadan önce sözleşme bağlantısını kontrol edin.

## İlk fatura tarihi

Yeni eczane, yeni sözleşme veya talep onayı ekranında **Aktivasyon Tarihi** ve **Kullanım Bedeli Öteleme (ay)** alanlarını seçin. **İlk Fatura Tarihi** kendiliğinden güncellenir. Bu alan salt okunurdur.

**Yok** seçildiğinde aktivasyon ayı ücretsizdir. Öteleme seçtiğinizde aktivasyon ayı ilk ay sayılır. Örneğin 1 Ocak ile 31 Ocak arasında başlayan tüm standart sözleşmeler için aynı takvim geçerlidir.

| Kullanım ötelemesi | İlk kesim | Son ödeme |
|---|---|---|
| Yok | 15 Şubat | 25 Şubat |
| 3 ay | 15 Mart | 25 Mart |
| 4 ay | 15 Nisan | 25 Nisan |
| 5 ay | 15 Mayıs | 25 Mayıs |
| 6 ay | 15 Haziran | 25 Haziran |

Gün farkı faturası kesilmez. Geçmiş tarihli sözleşme kaydederken **Kullanım faturası** bölümündeki fatura sayısını ve toplamı kontrol edin. Geçmiş ayların vadeleri korunduğu için vadesi geçmiş borç oluşabilir.

## Sözleşmeye cihaz ekleme

Yeni cihazları önce **Cihaz Tanımları** ekranında kaydedin. Sözleşmede her cihaz planına **Fiziksel cihazlar / seri numaraları** listesinden en az bir seri numarası ekleyin. Model, adet ve donanım değeri envanterden gelir. Seri numarası bağlanmamış eski planları güncellerken de kayıtlı cihaz seçin. Başka bir aktif sözleşmeye bağlı cihazlar pasif görünür. Alt satırda eczane adı ve sözleşme numarası yer alır. Aynı sözleşmede farklı bir plana eklenmiş cihazlar da ikinci kez seçilemez.

**Satılık** seçtiğinizde **Ödeme şekli** alanından 1 taksit (peşin) veya 2–6 taksit seçin. Cihaz taksitleri kullanım bedeli ötelemesinden bağımsızdır. Örneğin 2 taksitle cihaz satabilirsiniz. Kullanım bedeli için en kısa öteleme 3 aydır.

Fiyat uyarısı görürseniz **Abonelik ve Ödeme → Fiyat tanımlarını yönet** ekranını açın. Ekran boyutuna ve taksit sayısına göre **tek cihazın KDV hariç toplam satış fiyatını** girin. 3, 5 ve 6 taksit fiyatları ayrı tanımlanır. Yeni sözleşme, aktivasyon tarihinde geçerli fiyatları kaydeder. Sonradan yapılan fiyat değişikliği mevcut sözleşmeye yansımaz.

## Cihaz teslim formu oluşturma

1. **Abonelik ve Ödeme → Sözleşmeler** ekranında eczane adının altındaki **Teslim formu oluştur** düğmesine basın.
2. Cihaz seri numaralarını kontrol edin. Teslim eden personelin adını, görevini ve 10 rakamlı telefonunu girin (ör. `5551112233`). Teslim alan kişiyi ve tarihi doğrulayın.
3. Aksesuar ve kurulum listesinden tamamlanan maddeleri işaretleyin. Kusur, hasar veya eksik varsa açıklayın.
4. **Tutanağı oluştur** ile kaydedin. **PDF / Yazdır** veya **Word** ile çıktıyı alın. İmzadan önceki değişiklikler ayrı sürüm olarak saklanır.
5. İmzalı dosyayı seçip **Yükle ve kilitle** ile tamamlayın. Satırdaki **İmzalı tutanak** bağlantısından dosyayı tekrar açabilirsiniz.

Teslim formunu kaydetmek ana sözleşmenin SMS onayını, aktivasyon ve fatura tarihlerini değiştirmez. [Sürüm ve arşiv ayrıntıları](belge-merkezi.md).

## Sözleşme ve Belgeler

Süper yönetici hesabıyla **Yönetim → Sözleşme ve Belgeler** ekranını açın.

1. **Şablonlar** sekmesinde standart metni veya ilgili eczaneye özel şablonu açın. Ana metni ve ekleri ayrı ayrı düzenleyin. Şirket unvanı için `{{sirket.ticari_unvan}}`, cihaz listesi için ayrı bir paragrafta `{{tablo.cihazlar}}` kullanabilirsiniz.
2. **Bölümde ara** kutusuyla açık metinde arama yapın. Enter sonraki, Shift+Enter önceki sonuca gider. Şablon önizlemesinde ve alan ipuçlarında örnek eczane bilgileri kullanılır. Taslağı kaydedin ve PDF önizlemesini kontrol edin.
3. **Yayınla** adımında gerekçe girin. Varsayılan seçim yalnızca yeni sözleşmeleri etkiler. Yeni kayıtta eczaneye özel yayın varsa o kullanılır. Yoksa standart yayın, o da yoksa Word şablonu kullanılır.
4. **Abonelik ve Ödeme → Sözleşmeler** ekranında içeriği güncel yayından farklı olan kayıtta **Yeni sözleşmeyi uygula** düğmesine basın. Onaysız standart kayıt hemen yenilenir. İmzalı veya özel metinli kayıtta **Revizyonu incele → Sözleşmeye uygula** adımlarını tamamlayın. Eski kopya **Önceki belgeler** altında saklanır. Yeni metin için yeniden onay veya imza gerekir.

**Tablo** ile boyut seçin. Çizgisiz bir imza alanı için **Kenarlıksız** seçeneğini işaretleyin. **Word** düğmesi düzenlenebilir dosyada `{{…}}` alanlarını korur. **Word al** ile geri yüklerken hangi bölümlerin değişeceğini kontrol edin. Kırmızı dalgalı çizgili alanları düzeltmeden belge kaydedilemez.

**Sözleşmeyi Görüntüle** ekranında ana sözleşme ve Ek-1 birlikte, Ek-2 cihaz teslim tutanağı ayrı sekmede açılır. Eski kayıtta tutanak yoksa sekmede açıklama görünür. **Tümünü yazdır / PDF** ile mevcut belgeleri tek PDF olarak açıp PDF görüntüleyicisinden yazdırın. İmzalı taramalar ayrıca indirilir.

Genel ve bölgesel sponsorluk şablonlarını da ekleriyle yönetebilirsiniz. Seçtiğiniz eski sponsorluk belgeleri için kampanyaya bağlı yeni taslaklar açılır. Ayrıntılar için [Belge Merkezi rehberine](belge-merkezi.md) bakın.

## İş Takibine Dosya Ekleme

İş Takibi → Yeni İş veya mevcut işi açın → Dosyalar alanından birden fazla PDF, Word (.doc/.docx) veya Excel (.xls/.xlsx) seçin → Kaydet. Dosya başına sınır 25 MB'dir. Kaydedilen dosyalar işin içinde listelenir; İndir ile özgün dosya alınır. Dosyalar RustFS'te tutulur ve uygulama tarafından zaman aşımıyla silinmez; erişim yalnız SuperAdmin içindir.

Önizle ile PDF tarayıcıda, Excel sayfa seçilerek ilk 200 satır/50 sütun olarak, DOCX ise ilk 2000 paragraf metni olarak açılır. Word görselleri ve sayfa düzeni için dosyayı indirin; eski .doc dosyalarında yalnız indirme desteklenir. Yükleme hatası olursa iş kaydı korunur; açık pencerede Kaydet ile kalan dosyalar tekrar yüklenir.

> **Hedef Kitle:** SuperAdmin rolüne sahip sistem yöneticileri  
> **Erişim URL:** `/admin` (ör. `https://panel.eisa.com.tr/admin`)  
> **Versiyon:** Faz 7 (DOOH v2 Canonical)

---

## İçindekiler

- [İlk fatura tarihi](#ilk-fatura-tarihi)
- [Sözleşmeye cihaz ekleme](#sözleşmeye-cihaz-ekleme)
- [Fatura Düzeltme ve İptal](#fatura-düzeltme-ve-iptal)

1. [Giriş ve Roller](#1-giriş-ve-roller)
2. [Dashboard](#2-dashboard)
3. [Sponsorluk Tanımı (Kampanya + Medya) Oluşturma](#3-sponsorluk-tanımı-kampanya--medya-oluşturma)
4. [Kiosk Sponsorluklarını Yönetme](#4-kiosk-sponsorluklarını-yönetme)
5. [Sponsorluk/Kampanya Yönetimi ve Kontrol Merkezi](#5-sponsorlukkampanya-yönetimi-ve-kontrol-merkezi)
6. [Örnek Senaryo](#6-örnek-senaryo)
7. [Sık Karşılaşılan Hatalar](#7-sık-karşılaşılan-hatalar)

---

## Fatura Düzeltme ve İptal

**Yeni sözleşme varsayılanları:** Abonelik ekranındaki fiyat etiketi ikonundan Fiyat Tanımları'nı açın. Aylık abonelik bedeli, abonelik KDV oranı ve cihaz KDV oranını geçerlilik tarihiyle kaydedin. Yeni Sözleşme ve Yeni Eczane formları bugünkü aktif bedel/KDV ile doldurulur; yeni cihaz planları tanımlı cihaz KDV'sini kullanır. İsterseniz sözleşmede bu değerleri değiştirebilirsiniz. Fiyat değişiklikleri mevcut sözleşmeleri değiştirmez.

Abonelik ekranındaki **Faturalar** sekmesinde:

- **İptal Et:** İptal nedenini zorunlu olarak girin ve işlemi onaylayın. Fatura borçtan düşer; fatura ve ödeme geçmişi saklanır. Ödenmiş faturanın iptali para iadesi yapmaz.
- **Yeniden Oluştur** ile eski ve yeni tutarı, varsa tahsilatı karşılaştırın. Gerekçe girip onaylayın. Mevcut kalemler güncel sözleşme ve cihaz bedelleriyle hesaplanır. Fatura numarası, dönem, vade ve taksit sırası korunur. Yeni cihaz kalemi eklenmez. İptal edilmiş tam aylık kullanım faturası yeniden etkinleştirilebilir. İptal edilmiş gün farkı faturası tekrar kesilemez.
- **Tahsilatı Geri Al:** Yanlış kaydedilmiş ödemeyi gerekçe girerek geri alın. Kayıt silinmez, ödeme geçmişinde “Geri alındı” olarak gösterilir. İptal edilmemiş fatura yeniden borca açılır. Bu işlem banka üzerinden iade yapmaz.

Ödenmiş faturada yeni tutar tahsilattan farklıysa önce tahsilat kaydını geri alın; ardından yeniden oluşturun ve doğru tahsilatı kaydedin. Tutar aynıysa mevcut ödeme korunur. **Görüntüle** ile iptal nedeni, işlemi yapan yönetici, tarih ve önceki/sonraki bilgiler görülebilir. Bu işlemler yalnız SuperAdmin'e açıktır.

## 1. Giriş ve Roller

| Rol | Erişim |
|-----|--------|
| **SuperAdmin** | Tüm panel: Kampanyalar (sponsorluk tanımları), Kiosk Sponsorlukları, Kontrol Merkezi, Dashboard |
| **Pharmacist** | Yalnızca kendi kiosk(lar)ının görünümü (`/pharmacist`) |

SuperAdmin girişi:
1. `https://panel.eisa.com.tr/admin` adresine git
2. Kullanıcı adı ve şifre gir
3. JWT token cookie olarak set edilir; oturum otomatik yenilenir

---

## 2. Dashboard

Dashboard'da görebilecekleriniz:

| Kart | Açıklama |
|------|----------|
| Toplam Eczane | Sistemdeki kayıtlı eczane sayısı |
| Toplam Kampanya | Tüm kampanyalar (ACTIVE + PAUSED + COMPLETED) |
| Aktif Kiosk | Şu an bağlı/aktif kiosk sayısı |
| Aktif Kampanya | Durumu ACTIVE olan kampanya sayısı |

---

## 3. Sponsorluk Tanımı (Kampanya + Medya) Oluşturma

> **2026-10-16 yeni model:** Sponsorluklar artık **kiosk (cihaz) bazlıdır**. İl/ilçe/eczane hedefleme, frekans tipleri (PER_LOOP/PER_HOUR/PER_DAY), hedef gösterim, simülasyon→aktive wizard'ı ve fiyatlandırma matrisi **kaldırıldı**. Akış iki parçadır: önce **sponsorluk tanımı + medya** (bu bölüm), sonra **kiosk ataması + zaman penceresi** (bölüm 4).

Sol menüden **Kampanyalar** (`/admin/campaigns`) → **+ Yeni Kampanya**. Form 3 sekmeden oluşur: **Bilgiler / Medya / Kiosklar**.

---

### Sekme 1 — Bilgiler

| Alan | Zorunlu | Açıklama |
|------|---------|----------|
| Kampanya Adı | ✅ | Dahili takip için isim (ör. `Magnezyum Yaz 2026`) |
| Sponsor | ❌ | Sponsor firma adı (serbest metin — `advertiser_name`) |
| Başlangıç Tarihi | ✅ | Sponsorluğun yayına gireceği tarih |
| Bitiş Tarihi | ✅ | Sona ereceği tarih (başlangıçtan sonra olmalı) |
| Durum | ✅ | `ACTIVE` / `PAUSED` / `COMPLETED` |

> Başlangıcı gelecekte olan `ACTIVE` kampanya panelde **SCHEDULED** (`effective_state`) olarak görünür.

---

### Sekme 2 — Medya (Creative)

1. **Dosya Seç** ile video/görsel yükle (S3'e yüklenir, URL otomatik set edilir).
2. **Süre** alanını ayarla: yalnızca **15 / 30 / 45 / 60** saniye kabul edilir.
3. Birden fazla creative eklenebilir; sponsorluk penceresinde **sırayla (round-robin)** oynatılır.

---

### Sekme 3 — Kiosklar (atama)

Bu sekmede sponsorluğun yayınlanacağı kiosklar seçilir. Atama ayrıntısı (zaman penceresi + N) bölüm 4'te ayarlanır; burada hızlı toplu atama yapılır:

- Kiosk listesinden tek tek seçebilir ya da **ara** kutusuyla filtreleyebilirsin.
- **Ata** dediğinde seçili kiosklar için sponsorluk kaydı oluşur. Zaten atanmış kiosklar atlanır.
- Kaydet → sponsorluk tanımı oluşturulur.

---

## 4. Kiosk Sponsorluklarını Yönetme

Sol menüden **Kiosk Sponsorlukları** (`/admin/kiosk-sponsorships`). Sayfada 4 sekme vardır: **Sponsorluklar · Takvim · Simülasyon · Kopyala**.

### 4.1 Sponsorluklar (zaman penceresi + N)

Bir kiosk seç → o kioska atanmış tüm kampanya sponsorlukları satır satır listelenir. Her satırda:

| Alan | Açıklama |
|------|----------|
| Kampanya | Atanan sponsorluk kampanyası |
| Başlangıç / Bitiş saati | Gün içi yayın penceresi `[başlangıç, bitiş)` (ör. `08:00`–`19:00`) |
| Adet (N) | Bu pencerede **gün içinde toplam** kaç kez oynatılacağı (`count`) |
| Haftanın günleri | Seçili günler (boş = her gün; ISO Pzt=1 … Paz=7) |
| Başlangıç / Bitiş tarihi | İsteğe bağlı; sponsorluğun geçerli olduğu tarih aralığı |
| Aktif | Kaydın yayında olup olmadığı |

- Pencere ve N girildikçe satırda **max öneri (maxCountHint)** gösterilir: pencereye fiziksel olarak sığan en çok gösterim.
- **PUT** ile kioskun tüm sponsorluk satırları tek seferde kaydedilir.

> **Dağıtım mantığı:** Motor (`sponsorship_engine`) N gösterimi pencereye **homojen ve deterministik** dağıtır: ideal zamanlar eşit aralıklı hesaplanır, en yakın boş slota yerleştirilir, bir gösterim **saat sınırını aşamaz**.

### 4.2 Kapasite bloğu

Pencereye sığandan fazla N istenirse ya da birden çok kampanya aynı slotlarda çakışırsa kayıt **reddedilir**:

```
400 {
  "code": "capacity_exceeded",
  "detail": "...",
  "conflicts": [{ "date", "campaign_id", "campaign_name", "requested", "placed" }]
}
```

Panel bu hatayı satırda gösterir. **Çözüm:** N'i düşür, pencereyi genişlet veya çakışan sponsorluğu azalt.

### 4.3 Takvim — program önizleme

**Takvim** sekmesi seçili kiosk/gün için üretilecek programı **salt okunur** önizler (ısı haritası + saat şeridi). Hiçbir tabloya yazmaz; aynı girdi için deterministik sonuç verir. Hangi saatte hangi kampanyanın kaç kez düşeceğini görmek için kullanılır.

### 4.4 Simülasyon

**Simülasyon** sekmesi iki şey sağlar (DB'ye yazmaz):

- **Pencere probe:** Verilen pencere + creative süresi için **maksimum kapasiteyi** söyler.
- **Senaryo:** Önerilen N/pencere ile programın nasıl görüneceğini, çakışma olup olmayacağını önizler.

Böylece kaydetmeden önce kapasiteyi doğrulayabilirsin.

### 4.5 Kopyala (= ÜZERİNE YAZ)

**Kopyala** sekmesi bir kaynak kioskun tüm sponsorluk ayarlarını bir veya birden çok hedef kioska aktarır.

> ⚠️ **Kopyalama OVERWRITE'tır:** Hedef kioskun mevcut sponsorlukları **tamamen silinip** kaynaktakiyle değiştirilir. Panel, değişecek kampanya adlarını (`diffCampaignNames`) kopyadan önce gösterir. Kapasite aşılırsa yine `capacity_exceeded` döner ve kopya uygulanmaz.

---

## 5. Sponsorluk/Kampanya Yönetimi ve Kontrol Merkezi

### Kampanya listesi (`/admin/campaigns`)

| İşlem | Nasıl |
|-------|-------|
| Arama | Sağ üstteki arama kutusuna kampanya adı / sponsor yaz |
| Durum filtresi | "Tüm Durumlar" dropdown'u |
| Düzenle | Satırdaki kalem ikonu → Bilgiler/Medya/Kiosklar |
| Sil | Çöp kutusu → onay |
| Toplu işlem | Checkbox ile seç → **Duraklat / Devam Et / Sil** |

### Durum geçişleri

```
ACTIVE ⇄ PAUSED
   ↘
    COMPLETED
```

- `ACTIVE`: Atanan kiosklara yayınlanır (başlangıç gelecekteyse panelde SCHEDULED).
- `PAUSED`: Geçici durduruldu; tekrar devam ettirilebilir.
- `COMPLETED`: Bitti; salt okunur.

### Kontrol Merkezi (DoohControlCenter)

| Bölüm | Açıklama |
|-------|----------|
| Aktif Kampanya | Şu an yayındaki kampanya sayısı |
| Bekleyen İş | Playlist üretim kuyruğundaki iş sayısı |
| Son İşler | Son playlist generation job'larının durumu |
| Toplu Yenile | Seçili kampanyaların playlist'lerini zorla yeniden üret |

> Playlist'ler **otomatik** üretilir (`DOOH_HORIZON_DAYS`, varsayılan 3 gün ufuk). Sponsorluk kaydı değişince ilgili kiosk-gün programı yeniden üretilir; kiosklar sync sırasında yeni playlist'i çeker.

---

## 6. Örnek Senaryo

### Senaryo: Bir kioskta 08:00–19:00 arası günde 100 gösterim, 15 sn creative

**1) Sponsorluk tanımı (Kampanyalar → + Yeni):**
```
Bilgiler → Ad: Magnezyum Yaz 2026 | Sponsor: ABC İlaç
          Başlangıç: 2026-08-01 | Bitiş: 2026-08-11 | Durum: ACTIVE
Medya    → magnezyum_15sn.mp4 | Süre: 15 sn
Kiosklar → Hedef kiosku ata
```

**2) Kiosk Sponsorlukları → Sponsorluklar sekmesi:** kiosku seç, satırı doldur:
```
Kampanya : Magnezyum Yaz 2026
Pencere  : 08:00 – 19:00        (11 saat)
Adet (N) : 100
Günler   : (boş = her gün)
```
- Satırdaki **max öneri** ile 100'ün pencereye sığdığını gör (11 saat × saat başına kapasite ≫ 100).
- **Simülasyon** sekmesinde probe/senaryo ile doğrula.
- **Takvim** sekmesinde 100 gösterimin güne homojen dağıldığını önizle.
- **Kaydet (PUT).** Kapasite aşılırsa `capacity_exceeded` döner → N'i düşür.

**3) Aynı programı başka kiosklara uygula:** **Kopyala** sekmesi → kaynak = bu kiosk, hedef = diğer kiosklar (OVERWRITE — mevcut ayarları silip yeniler).

---

## 7. Sık Karşılaşılan Hatalar

| Hata | Nedeni | Çözüm |
|------|--------|-------|
| `duration_seconds 15sn grid ile uyumsuz` | 15/30/45/60 dışında süre girildi | Süreyi 15/30/45/60 yap |
| `capacity_exceeded` (`conflicts: [...]`) | Pencereye sığandan fazla N ya da kampanyalar çakışıyor | N'i düşür, pencereyi genişlet veya çakışan sponsorluğu azalt |
| `window_end, window_start'tan büyük olmalı` | Bitiş ≤ başlangıç | Pencereyi düzelt (`[başlangıç, bitiş)`, bitiş hariç) |
| `count ≥ 1 olmalı` | N boş/0 girildi | En az 1 gösterim gir |
| `end_date, start_date'ten sonra olmalıdır` | Kampanya tarihleri hatalı | Bitiş tarihini kontrol et |
| Kopyalama sonrası ayarlar kayboldu | Kopyalama **OVERWRITE**'tır | Kopyalamadan önce hedef kiosk ayarlarını not al |

---

*Son güncelleme: 2026-10-16 — DOOH cihaz (kiosk) bazlı KioskSponsorship*
