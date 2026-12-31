/**
 * Yardım konuları — Kiosk Sponsorluk & Yayın ve Eczane Paneli Sponsorluk.
 * Şema ve yazım kuralları: docs/ai/09-yardim-sistemi.md
 */
export const YONETICI_SPONSORLUK_KONULARI = [
  {
    key: 'sponsorluk-genel',
    baslik: 'Sponsorluk türleri ve hedefleme',
    ikon: 'fa-bullseye',
    grup: 'Kiosk Sponsorluk & Yayın',
    roller: ['superadmin'],
    ozet: 'Panelde dört ayrı sponsorluk türü tanımlanır: ikisi kioskta, ikisi eczacının panelinde gösterilir. Hepsinde sponsorluğun hangi eczanelerde geçerli olacağı aynı hedefleme alanlarıyla (bölge, il, ilçe, eczane) seçilir.',
    nasil: [
      {
        soru: 'Hedef nasıl seçilir?',
        adimlar: [
          'Sponsorluk formunda hedefleme bölümüne gelin.',
          '"Bölgeler", "İller (ilin tamamı)" veya "Eczaneler" kutusuna tıklayın, adını yazarak arayın ve listeden seçin.',
          'İlçe eklemek için "İlçeler" başlığının altındaki listeden önce ili seçin, sonra "İlçe ara…" kutusundan ilçeyi seçin.',
          'Aynı kutudan birden fazla kayıt seçebilirsiniz; bir seçimi kaldırmak için etiketine tıklayın.',
        ],
      },
    ],
    maddeler: [
      { baslik: 'Kiosk Sponsorluk', metin: 'Kiosk ekranında yayınlanır: bekleme ekranında dikey görsel veya video, kiosk kullanılırken alt şerit. Kiosk Sponsorluk & Yayın › Sponsorluk Tanımları ekranında tanımlanır; kiosk bazındaki yayın planı Kiosk Sponsorluk & Yayın › Kiosk Sponsorluk ekranından yönetilir.' },
      { baslik: 'Barkod Logo Sponsorluk', metin: 'Kioskun bastığı fişte yer alan sponsor logosudur. Kiosk Sponsorluk & Yayın › Barkod Logo Sponsorluk ekranından yönetilir.' },
      { baslik: 'Eczacı Ekran Sponsorluk', metin: 'Eczacı panelinde sayfanın üstündeki şeritte ve 90 saniye işlem yapılmayınca açılan bekleme ekranında gösterilir. Eczane Paneli Sponsorluk › Eczacı Ekran Sponsorluk ekranından yönetilir.' },
      { baslik: 'Ürün Kutucuğu Sponsorluk', metin: 'Eczacının QR detayında, etken madde seçiminin altındaki 5 "Sponsorlu" ürün kutusunda gösterilir; kiosk ekranında ve QR fişinde görünmez. Eczane Paneli Sponsorluk › Ürün Kutucuğu Sponsorluk ekranından yönetilir.' },
      { baslik: 'Tarife ve katkı payı', metin: 'Tarife ve eczane katkı payı yalnızca kiosk sponsorluğunda vardır. Eczacı Ekran, Ürün Kutucuğu ve Barkod Logo sponsorluklarında tarife seçilmez.' },
      { baslik: 'Seçimler nasıl birleşir?', metin: 'Bölge, il, ilçe ve eczane seçimleri "veya" mantığıyla birleşir: bir eczane bunlardan herhangi biriyle eşleşiyorsa hedeftedir. Bölgeye veya ile sonradan eklenen eczaneler kendiliğinden dahil olur.' },
      { baslik: 'Bölgeler', metin: 'Bölgeler, Eczane & Kiosk › Bölge Tanımları ekranında il ve ilçeler bir araya getirilerek oluşturulur. Hedefleme listesinde yalnızca aktif bölgeler çıkar.' },
      { baslik: 'Hedef boş bırakılırsa', metin: 'Sponsorluk Tanımları ekranında sponsorluk kiosklara yalnızca elle atanır; Barkod Logo Sponsorluk ekranında logo tüm kiosklara dağıtılır. Eczacı Ekran ve Ürün Kutucuğu sponsorluklarında en az bir hedef zorunludur, hedefsiz kayıt yapılamaz.' },
    ],
    ipuclari: [
      'Açılan listede yalnızca ilk kayıtlar görünür; aradığınızı bulmak için adını yazın. "Eczaneler" kutusunda il veya ilçe adıyla da arayabilirsiniz.',
      'Bölge sponsorluğu tarifesiyle tanımlanan kiosk sponsorluğunda, sponsorluk için seçilen bölge kaydedince hedef bölgelere kendiliğinden eklenir.',
    ],
  },
  {
    key: 'kontrol-merkezi',
    baslik: 'Kontrol Merkezi',
    ikon: 'fa-gauge-high',
    grup: 'Kiosk Sponsorluk & Yayın',
    roller: ['superadmin'],
    rota: '/admin/dooh/control-center',
    ozet: 'Kiosk yayınının genel durumunu tek ekranda izlersiniz: Sponsorluk Tanımları ekranındaki sponsorluklar (burada "Kampanyalar" başlığı altında), yayın listesi (playlist) üretim işleri ve her kioskun son yayını alıp almadığı.',
    nasil: [
      {
        soru: 'Yayın listesi (playlist) üretimi nasıl başlatılır?',
        adimlar: [
          'Sağ üstteki "Playlist Üret" düğmesine basın.',
          'Yeni işi "Playlist Üretim İşleri" tablosunun en üstünde izleyin; iş sürerken başlıkta "İş devam ediyor…" yazar ve tablo kendiliğinden yenilenir.',
          '"Durum" sütununda "Tamamlandı" yazınca üretim bitmiştir; "Başarısız" yazıyorsa "Hata" sütununu okuyun.',
        ],
      },
      {
        soru: 'Bir kampanya nasıl duraklatılır, yeniden başlatılır veya silinir?',
        adimlar: [
          '"Kampanyalar" tablosunda kampanyayı bulun; "Ara…" kutusunu veya durum listesini kullanabilirsiniz.',
          'Aktif kampanyayı durdurmak için duraklat ikonuna ("Duraklat") basın.',
          'Duraklatılmış kampanyayı yeniden başlatmak için oynat ikonuna ("Aktifleştir") basın.',
          'Silmek için çöp kutusu ikonuna ("Sil") basın ve onay penceresinde "Evet, Sil" deyin.',
        ],
      },
      {
        soru: 'Yayını geride kalan kiosklar nasıl bulunur?',
        adimlar: [
          '"Kiosk Dağıtım Durumu" bölümündeki durum listesinden "Geride", "ACK Bekleniyor" veya "Çevrimdışı" seçin.',
          'Belirli bir kiosku bulmak için "Kiosk/eczane ara…" kutusuna kiosk veya eczane adını yazın.',
          '"Son Görülme" sütunundan kioskun en son ne zaman bağlandığını, "Desired" ve "Applied" sütunlarından sürüm farkını kontrol edin.',
        ],
      },
    ],
    maddeler: [
      { baslik: 'Özet kartları', metin: '"Bekleyen İş" bekleyen veya çalışan üretim işlerini, "Başarısız İş" hata alan işleri sayar. "Geride Kiosk"; "Geride", "ACK Bekleniyor" ve "Horizon Eksik" durumundaki kioskların toplamıdır.' },
      { baslik: 'Playlist Üretim İşleri', metin: 'En son 30 iş listelenir. "İlerleme" sütunu, işin tamamlandığı kiosk sayısını toplam kiosk sayısına göre gösterir.' },
      { baslik: 'Desired ve Applied', metin: '"Desired" kioska gönderilmek istenen yayın sürümü, "Applied" kioskun uyguladığını bildirdiği sürümdür. "Horizon" sütunu kioskun uyguladığı yayın planının ilk ve son gününü gösterir.' },
      { baslik: 'Güncel / Geride', metin: '"Güncel", kioskun istenen sürümü uyguladığını gösterir. "Geride" kioskun uyguladığı sürüm istenen sürümden eskidir.' },
      { baslik: 'ACK Bekleniyor', metin: 'Kiosk henüz hiçbir sürümü uyguladığını bildirmemiştir ("Applied" sütununda "null" yazar). Tek başına hata anlamına gelmez.' },
      { baslik: 'Çevrimdışı / Yayın Yok', metin: '"Çevrimdışı" kiosk şu anda bağlı değildir. "Yayın Yok" kiosk için henüz bir yayın sürümü oluşturulmadığını gösterir.' },
    ],
    ipuclari: [
      'Duraklatma ve aktifleştirme onay sorulmadan hemen uygulanır.',
      'Buradan silinen kampanya Sponsorluk Tanımları ekranından da kalkar ve geri getirilemez.',
      'Sağ üstteki "Yenile" ekranın tamamını günceller; üretim işleri ve kiosk bölümlerinin kendi yenile düğmeleri de vardır.',
    ],
  },
  {
    key: 'kiosk-sponsorluk',
    baslik: 'Kiosk Sponsorluk',
    ikon: 'fa-display',
    grup: 'Kiosk Sponsorluk & Yayın',
    roller: ['superadmin'],
    rota: '/admin/kiosk-sponsorships',
    ozet: 'Her kioskta hangi sponsorluğun hangi saatlerde ve günde kaç kez gösterileceğini kiosk bazında yönetirsiniz. Aynı ekranda günlük yayın takvimini inceleyebilir, boş kapasiteyi hesaplayabilir ve bir kioskun takvimini başka kiosklara kopyalayabilirsiniz.',
    nasil: [
      {
        soru: 'Bir kioska sponsorluk nasıl eklenir?',
        adimlar: [
          'Soldaki listeden kiosku seçin; bulmak için "Kiosk / eczane ara…" kutusunu kullanabilirsiniz.',
          '"Sponsorluklar" sekmesinde "Sponsorluk ekle (ara)…" alanından, Sponsorluk Tanımları ekranında oluşturulmuş bir sponsorluğu seçip "Ekle" düğmesine basın.',
          '"Pencere" sütununa gösterimin başlayıp biteceği saatleri, "Sayı" sütununa günlük gösterim sayısını yazın.',
          'Gerekirse "Günler" sütunundan günleri seçin (seçmezseniz "Her gün" gösterilir) ve "Tarih Aralığı" sütununa başlangıç ile bitiş tarihini girin.',
          '"Kapasite" sütunundaki rozetin yeşil olduğunu görün, ardından "Kaydet" düğmesine basın.',
        ],
      },
      {
        soru: 'Bir sponsorluğun planı nasıl değiştirilir, durdurulur veya kaldırılır?',
        adimlar: [
          'Kiosku seçin ve "Sponsorluklar" sekmesinde ilgili satırın saatlerini, sayısını, günlerini veya tarihlerini değiştirin.',
          'Sponsorluğu bu kioskta durdurmak için "Aktif" anahtarını kapatın; tamamen çıkarmak için çöp kutusu ikonuna ("Kaldır") basın.',
          '"Kaydet" düğmesine basın; yaptıklarınızı geri almak isterseniz kaydetmeden önce "Vazgeç" deyin.',
        ],
      },
      {
        soru: 'Bir günün yayın takvimi nasıl incelenir?',
        adimlar: [
          '"Yayın Takvimi" sekmesini açın ve tarihi seçin.',
          'Ekrandaki planı (kaydetmediğiniz değişiklikler dahil) görmek için "Taslak (kaydedilmemiş)", kioskun o günkü yayın akışını görmek için "Yayında" düğmesine basın.',
          'Saat kutularından birine tıklayın; gri kutular boştur, renk yeşilden kırmızıya döndükçe o saat daha doludur.',
          'Altta açılan dakika şeridinde ve listede o saatte gösterilecek sponsorlukları başlangıç ve bitiş saatleriyle görün.',
        ],
      },
      {
        soru: 'Yeni bir sponsorluk için yer olup olmadığı nasıl hesaplanır?',
        adimlar: [
          '"Simülasyon" sekmesinde "Süre (sn)", "Başlangıç", "Bitiş", "Baş. tarih" ve "Bit. tarih" alanlarını doldurun; gerekirse günleri seçin.',
          'Birkaç sponsorluğu birlikte denemek için "Senaryo satırı ekle" ile satır ekleyip etiket, süre, adet ve saat aralığını girin.',
          '"Simüle Et" düğmesine basın.',
          'Sonuçta o saat aralığına en fazla kaç gösterim sığdığını ve senaryonun "Uygulanabilir" mi "Uygulanamaz" mı olduğunu görün.',
        ],
      },
      {
        soru: 'Bir kioskun takvimi başka kiosklara nasıl kopyalanır?',
        adimlar: [
          'Takvimi kopyalanacak kiosku seçin ve "Kopyala" sekmesini açın.',
          'Listeden hedef kioskları işaretleyin; "Hedef kiosk ara…" kutusuyla arayabilirsiniz.',
          '"Önizle" düğmesine basın ve her hedef kiosk için eklenecek (+), silinecek (−) ve aynı kalacak (=) sponsorlukları kontrol edin.',
          '"Kopyala (Üzerine Yaz)" düğmesine basın ve onay penceresinde "Evet, Üzerine Yaz" deyin.',
        ],
      },
    ],
    maddeler: [
      { baslik: 'Kiosk listesi', metin: 'Yeşil nokta kioskun çevrimiçi, gri nokta çevrimdışı olduğunu gösterir. Sağdaki sayı kioska atanmış sponsorluk sayısıdır; "Atanmamış" kutusu yalnızca sponsorluğu olmayan kioskları listeler.' },
      { baslik: 'Pencere ve Sayı', metin: 'Pencere, sponsorluğun gün içinde gösterileceği saat aralığıdır; Sayı bu aralıkta günde kaç kez gösterileceğidir. Sayının altındaki "max ~" değeri o aralığa sığabilecek yaklaşık üst sınırdır.' },
      { baslik: 'Kapasite', metin: 'Bugünün planına göre yerleşen / istenen gösterim sayısıdır. Yeşil rozet tüm gösterimlerin sığdığını, kırmızı rozet bir kısmının sığmadığını gösterir.' },
      { baslik: '"Hedefleme" etiketi', metin: 'Sponsorluk bu kioska Sponsorluk Tanımları ekranındaki hedeflemeyle otomatik atanmıştır. Bu satır kaldırılamaz; pasif yapabilir veya saatlerini ve sayısını bu kiosk için değiştirebilirsiniz.' },
      { baslik: 'Uyarı kutuları', metin: '"Kapasite aşıldı" kutusu, kaydın hangi gün ve hangi sponsorluk için reddedildiğini istenen ve yerleşen sayılarla listeler. "Hedeflemeyle atanamayan sponsorluk" uyarısı, kioskun bir sponsorluğun hedefinde olduğunu ama yer kalmadığını bildirir; yer açılınca atama kendiliğinden yapılır.' },
    ],
    ipuclari: [
      'Bir saat aralığına sığabilecek gösterim sayısı sınırlıdır. İstenen gösterimler sığmazsa kayıt reddedilir ve değişiklikleriniz ekranda kalır; sayıyı azaltın, saat aralığını genişletin veya başka bir sponsorluğun sayısını düşürün, sonra yeniden kaydedin.',
      'Kopyalama geri alınamaz: hedef kioskların mevcut takvimi tamamen silinir. Kopyalanan, kaynağın kaydedilmiş takvimidir; önce değişikliklerinizi kaydedin.',
      '"Kopyala" sekmesinde yalnızca soldaki listede görünen kiosklar çıkar; hedefi bulamıyorsanız soldaki aramayı ve "Atanmamış" kutusunu temizleyin.',
    ],
  },
  {
    key: 'sponsorluk-tanimlari',
    baslik: 'Sponsorluk Tanımları',
    ikon: 'fa-bullhorn',
    grup: 'Kiosk Sponsorluk & Yayın',
    roller: ['superadmin'],
    rota: '/admin/campaigns',
    ozet: 'Kiosk ekranlarında yayınlanacak sponsorlukları tanımlarsınız: adı, tarihleri, tarifesi, medyası ve hangi eczanelerin kiosklarında gösterileceği. Hedeflenen kiosklara atama kaydedince otomatik yapılır; isterseniz kioskları elle de atayabilirsiniz.',
    nasil: [
      {
        soru: 'Yeni sponsorluk nasıl tanımlanır?',
        adimlar: [
          '"Yeni Sponsorluk" düğmesine basın.',
          '"Bilgiler" adımında "Sponsorluk adı" yazın, "Sponsorluk Tarifesi" seçin ve "Başlangıç" ile "Süre" alanlarını girin; bitiş tarihi kendiliğinden hesaplanır.',
          '"İleri" deyin ve "Medya" adımında "Bekleme Ekranı Medyası" kutusundan dosyayı yükleyip "Ekran süresi" seçin.',
          '"İleri" deyin ve "Hedefleme" adımında bölge, il, ilçe veya eczane seçin.',
          '"Varsayılan yayın planı" bölümünde "Başlangıç" ve "Bitiş" saatlerini, "Günlük gösterim" sayısını ve gerekirse günleri girin.',
          '"Kaydet" düğmesine basın.',
          'Pencere açık kalır; "Atanmış Kiosklar" tablosunu kontrol edip X düğmesiyle kapatın.',
        ],
      },
      {
        soru: 'Sponsorluk belirli kiosklara elle nasıl atanır?',
        adimlar: [
          'Kayıtlı sponsorluğun satırındaki kalem ikonuna ("Düzenle") basın ve "İleri" ile "Hedefleme" adımına gelin.',
          '"Elle Kiosk Ata" düğmesine basın.',
          '"Kiosklar" alanından kioskları seçin; "Başlangıç", "Bitiş" ve "Günlük gösterim" alanlarını doldurun.',
          'Gerekirse "Günler" ve "Geçerlilik" bölümlerinden gün ve tarih sınırı belirleyin.',
          '"Önizle" düğmesine basın; "Atanacak", "Zaten atanmış, atlanacak" ve "Reddedilen (kapasite)" listelerini kontrol edin.',
          '"Ata" düğmesine basın.',
        ],
      },
      {
        soru: 'Sponsorluk nasıl düzenlenir, duraklatılır veya silinir?',
        adimlar: [
          'Listede satırdaki kalem ikonuna ("Düzenle") basın.',
          'Bilgileri değiştirin; sponsorluğu duraklatmak için "Durum" alanında "Duraklatıldı" seçin.',
          '"Kaydet" düğmesine basın.',
          'Silmek için listede çöp kutusu ikonuna ("Sil") basın ve onay penceresinde "Evet, Sil" deyin.',
        ],
      },
      {
        soru: 'Listede sponsorluk nasıl bulunur?',
        adimlar: [
          '"Ad / sponsor ara…" kutusuna sponsorluk veya sponsor adını yazın.',
          'Durum düğmelerinden ("Tümü", "Aktif", "Duraklatıldı", "Tamamlandı") birini seçin.',
        ],
      },
    ],
    maddeler: [
      { baslik: 'Liste sütunları', metin: '"Medya" yüklü medya sayısı, "Kiosk" atanmış kiosk sayısıdır. "Toplam tutar" KDV dahildir; altında cihaz başı ücret mi sabit bedel mi olduğu yazar.' },
      { baslik: 'Sponsorluk Tarifesi ve Bölge', metin: 'Tarife zorunludur ve Sponsorluk Tarifeleri ekranındaki aktif tarifelerden seçilir. Bölge sponsorluğu türündeki tarifede "Bölge" seçimi de zorunludur; bu bölge kaydedince hedef bölgelere kendiliğinden eklenir.' },
      { baslik: 'Toplam tutar (KDV dahil)', metin: 'Cihaz başı ücretli tarifede ücret × atanmış cihaz sayısıdır ve atamalar değiştikçe güncellenir. Sabit bedelli tarifede tarifenin bedelidir.' },
      { baslik: 'Bekleme Ekranı Medyası', metin: 'Zorunludur. Dikey (9:16) görsel veya video yüklenir; ideal ölçü 1080 × 1920 px, dosya en fazla 100 MB (JPG, PNG, WEBP, MP4, WEBM).' },
      { baslik: 'İşlem Ekranı Medyası', metin: 'İsteğe bağlı, yatay görsel veya videodur; ideal ölçü 1080 × 768 px. Kiosk kullanılırken alt şeritte gösterilir; yüklenmezse bekleme görseli kullanılır.' },
      { baslik: 'Varsayılan yayın planı', metin: 'Hedeflemeyle atanan her kioskta geçerli olan saat aralığı ve günlük gösterim sayısıdır. "Bitiş" alanına 00:00 yazmak gün sonu demektir; gün seçilmezse her gün yayınlanır.' },
      { baslik: 'Atanmış Kiosklar', metin: '"Kaynak" sütununda "Hedefleme" otomatik, "Elle" elle yapılan atamadır. "özel plan" notu o kioskta kioska özel bir plan kullanıldığını gösterir; tek bir kioskun planı Kiosk Sponsorluk ekranından değiştirilir.' },
    ],
    ipuclari: [
      'Yayın döngüsü dolu olan kiosklara hedeflemeyle atama yapılmaz. Bu kiosklar "Hedefleme" adımındaki kapasite uyarısında listelenir ve yer açılınca atama kendiliğinden yeniden denenir.',
      'Elle atamada seçtiğiniz saat aralığına istenen günlük gösterim sığmazsa kiosk "Reddedilen (kapasite)" listesine düşer ve atama kaydedilmez. Günlük gösterimi azaltın veya saat aralığını genişletin.',
      'Hedef seçmezseniz sponsorluk hiçbir kioska otomatik atanmaz; kioskları "Elle Kiosk Ata" ile seçmeniz gerekir. Bu düğme sponsorluk kaydedildikten sonra açılır.',
      'Kaydedilmiş bekleme medyası kaldırılamaz ve ekran süresi değiştirilemez.',
    ],
  },
  {
    key: 'sponsorluk-tarifeleri',
    baslik: 'Sponsorluk Tarifeleri',
    ikon: 'fa-tags',
    grup: 'Kiosk Sponsorluk & Yayın',
    roller: ['superadmin'],
    rota: '/admin/sponsorship-tariffs',
    ozet: 'Kiosk sponsorluğu paketlerini tanımlarsınız: cihaz aralığı, bedel, KDV ve geçerlilik tarihleri. Bu tarifeler Sponsorluk Tanımları ekranında sponsorluğa bağlanır.',
    nasil: [
      {
        soru: 'Yeni tarife nasıl eklenir?',
        adimlar: [
          '"Yeni Tarife" düğmesine basın.',
          '"Tarife adı" yazın; "Sponsorluk türü" ve "Ücretlendirme" seçin.',
          'KDV dahil bedeli girin.',
          '"En az cihaz" ve "En fazla cihaz" sayılarını yazın; üst sınır yoksa "En fazla cihaz" alanını boş bırakın.',
          '"Başlangıç tarihi" ve gerekiyorsa "Bitiş tarihi" girin, "KDV oranı" seçin.',
          '"Kaydet" düğmesine basın.',
        ],
      },
      {
        soru: 'Tarife nasıl düzenlenir veya kullanımdan kaldırılır?',
        adimlar: [
          'Satırdaki kalem ikonuna ("Tarifeyi düzenle") basın.',
          'Alanları değiştirin; tarifeyi kullanımdan kaldırmak için "Tarife aktif" kutusunun işaretini kaldırın.',
          '"Kaydet" düğmesine basın; vazgeçmek için "Vazgeç" deyin.',
        ],
      },
      {
        soru: 'Listede tarife nasıl bulunur?',
        adimlar: [
          '"Kayıtlarda ara…" kutusuna tarife adını yazın.',
          'Yanındaki listeden "Bölge sponsorluğu" veya "Eczane sponsorluğu" seçin.',
        ],
      },
    ],
    maddeler: [
      { baslik: 'Sponsorluk türü', metin: '"Bölge sponsorluğu" veya "Eczane sponsorluğu" seçilir. Bölge sponsorluğu türündeki tarife kullanıldığında Sponsorluk Tanımları ekranında bölge seçimi zorunlu olur.' },
      { baslik: 'Ücretlendirme', metin: '"Cihaz başı ücret" seçilirse sponsorluk toplamı, sponsorluğa atanan cihaz sayısıyla çarpılarak hesaplanır. "Sabit bedel" seçilirse toplam, cihaz sayısından bağımsızdır.' },
      { baslik: 'Cihaz aralığı ve geçerlilik', metin: '"En fazla cihaz" boş bırakılırsa listede "Sınırsız", bitiş tarihi boş bırakılırsa "Süresiz" yazar.' },
      { baslik: 'Örnek hesaplama', metin: 'Cihaz başı ücrette "Örnek hesaplama için cihaz sayısı" alanına yazdığınız sayıyla toplam bedeli önceden görürsünüz. Bu alan yalnızca bilgi içindir, tarifeyle birlikte kaydedilmez.' },
    ],
    ipuclari: [
      'Tarife silinemez; kullanılmasını istemediğiniz tarifeyi pasif yapın. Pasif tarife yeni sponsorluk tanımlarken listede çıkmaz.',
      'Bedel her zaman KDV dahil girilir.',
      'Eczane katkı payı cihaz aralığına eşit bölünmez; o dönemdeki uygun aktif cihaz-günlere göre hesaplanır.',
    ],
  },
  {
    key: 'sponsor-tahsilatlari',
    baslik: 'Sponsor Tahsilatları',
    ikon: 'fa-building-columns',
    grup: 'Kiosk Sponsorluk & Yayın',
    roller: ['superadmin'],
    rota: '/admin/sponsor-payments',
    ozet: 'Sponsorlardan fiilen alınan ödemeleri kaydeder, bu tahsilatlardan eczanelere düşen katkı paylarını hesaplar ve eczanelere yapılacak ödemeleri takip edersiniz.',
    nasil: [
      {
        soru: 'Tahsilat nasıl kaydedilir?',
        adimlar: [
          '"Tahsilat Kaydet" düğmesine basın.',
          '"Kampanya" listesinden sponsorluğu seçin; "Brüt tahsilat (TL)" ve "Tahsilat tarihi" alanlarını doldurun.',
          '"Dönem başlangıcı" ve "Dönem bitişi" tarihlerini girin.',
          '"Yöntem" seçin; isterseniz "Banka / dekont referansı" yazın.',
          '"Kaydet" düğmesine basın.',
        ],
      },
      {
        soru: 'Eczane katkı payları nasıl hesaplanır?',
        adimlar: [
          'Tahsilat satırındaki "Katkıyı hesapla" düğmesine basın.',
          '"Katkı hesabı" sütununun "Hesaplandı" olduğunu ve payların alttaki "Eczane Katkı Payları" tablosuna eklendiğini görün.',
        ],
      },
      {
        soru: 'Eczanenin faturası ve ödemesi nasıl işlenir?',
        adimlar: [
          '"Eczane Katkı Payları" tablosunda satırdaki fatura ikonuna ("Fatura ve ödeme bilgileri") basın.',
          '"Eczane fatura numarası" ve "Fatura tebliğ tarihi" alanlarını doldurun.',
          'Ödeme yapıldıysa "Fiili ödeme tarihi" girin.',
          '"Kaydet" düğmesine basın.',
        ],
      },
    ],
    maddeler: [
      { baslik: 'Katkı hesabı', metin: '"Hesap bekliyor" tahsilat için henüz katkı payı hesaplanmadığını, "Hesaplandı" payların oluşturulduğunu gösterir. Katkı hesabı, fiilen alınan tahsilatın %15\'i üzerinden oluşur.' },
      { baslik: 'Cihaz-gün', metin: 'Eczanenin o dönemdeki uygun cihaz-gün sayısını ve tüm eczanelerin toplamını gösterir. Katkı payı eczaneler arasında bu orana göre paylaştırılır.' },
      { baslik: 'Ödeme vadesi', metin: 'Fatura tebliğ tarihinden 15 takvim günü sonrasıdır. Fatura bilgisi girilmemişse "Fatura bekleniyor" yazar.' },
      { baslik: 'Arama', metin: '"Kayıtlarda ara…" kutusu üstteki tahsilat tablosunda kampanya adı ve referansa göre arar; katkı payları tablosunu süzmez.' },
    ],
    ipuclari: [
      'Bir tahsilat için katkı yalnızca bir kez hesaplanır; hesaplandıktan sonra "Katkıyı hesapla" düğmesi kapanır.',
      'Kaydedilen tahsilat bu ekrandan düzenlenemez ve silinemez; kaydetmeden önce tutarı ve dönemi kontrol edin.',
      '"Fiili ödeme tarihi" girilip kaydedilen katkı payının fatura ve ödeme bilgileri yeniden açılamaz.',
    ],
  },
  {
    key: 'barkod-logo',
    baslik: 'Barkod Logo Sponsorluk',
    ikon: 'fa-barcode',
    grup: 'Kiosk Sponsorluk & Yayın',
    roller: ['superadmin'],
    rota: '/admin/barkod-logolar',
    ozet: 'Kioskun bastığı fişte kullanılacak sponsor logolarını yönetirsiniz: logonun görseli, yayın tarihleri, günlük baskı sınırı ve hangi kiosklara gideceği.',
    nasil: [
      {
        soru: 'Yeni logo nasıl eklenir?',
        adimlar: [
          '"Yeni Logo" düğmesine basın.',
          '"Ad" alanını doldurun ve "PNG Görsel" alanından logo dosyasını seçin.',
          '"Başlangıç Tarihi" ve "Bitiş Tarihi" alanlarını girin.',
          'Baskı sayısını sınırlamak isterseniz "Günlük Baskı Limiti (kiosk başına)" alanına sayı yazın.',
          '"Hedef" bölümünden bölge, il, ilçe veya eczane seçin; logo tüm kiosklara gidecekse boş bırakın.',
          '"Kaydet" düğmesine basın.',
        ],
      },
      {
        soru: 'Logo nasıl düzenlenir?',
        adimlar: [
          'Satırdaki "Düzenle" düğmesine basın.',
          'Alanları değiştirin; görseli değiştirmek için yeni bir PNG dosyası seçin.',
          '"Kaydet" düğmesine basın; vazgeçmek için "İptal" deyin.',
        ],
      },
      {
        soru: 'Logo nasıl durdurulur veya yeniden açılır?',
        adimlar: [
          'Aktif logonun satırındaki "Pasifleştir" düğmesine basın.',
          'Yeniden kullanmak için aynı satırdaki "Aktifleştir" düğmesine basın.',
        ],
      },
    ],
    maddeler: [
      { baslik: 'Görsel kuralları', metin: 'Yalnızca PNG kabul edilir. Görsel en fazla 336×336 px ve en fazla 1 MB olabilir; kurala uymayan dosya seçildiğinde alanın altında uyarı çıkar.' },
      { baslik: 'Limit', metin: 'Her bir kioskta bir takvim günü içinde yapılabilecek en fazla baskı sayısıdır. Boş bırakılırsa listede "Sınırsız" yazar.' },
      { baslik: 'Hedef', metin: 'Seçilen bölge, il, ilçe ve eczane sayılarını gösterir. Hiç hedef seçilmediyse "Tüm kiosklar" yazar.' },
      { baslik: 'Durum', metin: '"Aktif" veya "Pasif" olabilir; formdaki "Aktif" kutusuyla ya da listedeki düğmeyle değiştirilir.' },
    ],
    ipuclari: [
      'İnce çizgiler, düşük kontrast ve küçük yazılar termal baskıda iyi sonuç vermeyebilir; siyah-beyaz veya yüksek kontrastlı görsel kullanın.',
      'Yeni logoda bitiş tarihi, siz elle değiştirmedikçe başlangıçtan bir ay sonrasına ayarlanır.',
      'Logo silinemez; kullanılmayacak logoyu pasifleştirin. Pasifleştirme ve aktifleştirme onay sorulmadan hemen uygulanır.',
    ],
  },
  {
    key: 'eczaci-ekran-sponsorluk',
    baslik: 'Eczacı Ekran Sponsorluk',
    ikon: 'fa-tv',
    grup: 'Eczane Paneli Sponsorluk',
    roller: ['superadmin'],
    rota: '/admin/pharmacy-campaigns',
    ozet: 'Eczacı panelinde gösterilen yatay kampanya görsellerini tanımlar ve kaç kez gösterildiklerini izlersiniz. Gösterim sözü verilmez; yalnızca gösterim sayısı takip edilir.',
    nasil: [
      {
        soru: 'Yeni kampanya nasıl eklenir?',
        adimlar: [
          '"Yeni Kampanya" düğmesine basın.',
          '"Kampanya Adı" yazın ve "Yatay Görsel" alanındaki "Görsel seç" kutusundan görseli yükleyin.',
          '"Başlangıç" ve "Bitiş" tarihlerini girin.',
          '"Gösterim Süresi" seçin; kampanya yayınlanacaksa "Aktif" kutusunu işaretli bırakın.',
          'Hedefleme alanlarından en az bir bölge, il, ilçe veya eczane seçin.',
          '"Kaydet" düğmesine basın.',
        ],
      },
      {
        soru: 'Kampanya nasıl düzenlenir, durdurulur veya silinir?',
        adimlar: [
          'Satırdaki kalem ikonuna ("Düzenle") basın.',
          'Görseli değiştirmek için önizlemedeki çöp kutusu ikonuna ("Kaldır") basıp yeni görsel seçin; durdurmak için "Aktif" kutusunun işaretini kaldırın.',
          '"Kaydet" düğmesine basın.',
          'Silmek için listede çöp kutusu ikonuna ("Sil") basın ve onay penceresinde "Evet, Sil" deyin.',
        ],
      },
      {
        soru: 'Gösterim raporu nasıl alınır?',
        adimlar: [
          'Satırdaki grafik ikonuna ("Gösterim raporu") basın.',
          'Özet kartlarını, "Günlük gösterim" grafiğini ve "En çok gösterim alan 10 eczane" tablosunu inceleyin.',
          'Dosya olarak indirmek için "Excel" düğmesine basın; pencereyi "Kapat" ile kapatın.',
        ],
      },
    ],
    maddeler: [
      { baslik: 'Gösterim sütunu', metin: 'Kampanyanın toplam gösterim sayısını ve son 7 gündeki gösterimini gösterir. Sayının üzerine gelince üst şerit ve bekleme ekranı ayrımı görünür.' },
      { baslik: 'Üst şerit ve bekleme ekranı', metin: '"Üst şerit" görselin eczacı panelinde sayfanın üstündeki şeritte gösterilme sayısıdır. "Bekleme ekranı" panelde 90 saniye işlem yapılmayınca açılan ekrandaki gösterim sayısıdır.' },
      { baslik: 'Rapor ayrıntıları', metin: 'Grafikte bir çubuğun üzerine gelince o günün sayıları görünür; "Günlük tablo" başlığına tıklayınca gün gün döküm açılır. Excel dosyasında "Özet", "Günlük" ve "Eczaneler" sayfaları bulunur.' },
    ],
    ipuclari: [
      'Ad, görsel, tarih aralığı ve en az bir hedef zorunludur; bitiş tarihi başlangıçtan sonra olmalıdır.',
      'Silinen kampanya kalıcı olarak silinir.',
      'Bu kampanyalar kiosk yayınından bağımsızdır.',
    ],
  },
  {
    key: 'urun-kutucugu-sponsorluk',
    baslik: 'Ürün Kutucuğu Sponsorluk',
    ikon: 'fa-box-open',
    grup: 'Eczane Paneli Sponsorluk',
    roller: ['superadmin'],
    rota: '/admin/urun-sponsorluklari',
    ozet: 'Eczacının QR detayında gösterilen 5 "Sponsorlu" ürün kutusunu tanımlar; ürünlerin kaç kez gösterildiğini ve tıklandığını izlersiniz.',
    nasil: [
      {
        soru: 'Yeni ürün sponsorluğu nasıl tanımlanır?',
        adimlar: [
          '"Yeni Ürün Sponsorluğu" düğmesine basın.',
          '"Bilgiler" adımında "Kampanya adı" yazın, "Başlangıç" ile "Süre" alanlarını girin ve "İleri" deyin.',
          '"Ürünler" adımında görsel kutusuna tıklayıp ürün görselini yükleyin ve "Ürün adı" yazın.',
          'İsterseniz "Ürün içeriği etken maddeler" alanından etken madde seçin; başka ürün için "Ürün Ekle" düğmesine basın.',
          '"İleri" deyin ve "Hedefleme" adımında en az bir bölge, il, ilçe veya eczane seçin.',
          '"İleri" deyin; "Özet" adımında eczacının göreceği şeridi kontrol edip "Kaydet" düğmesine basın.',
        ],
      },
      {
        soru: 'Sponsorluk nasıl durdurulur veya silinir?',
        adimlar: [
          'Durdurmak için satırdaki duraklat ikonuna ("Pasife al") basın; yeniden başlatmak için oynat ikonuna ("Aktifleştir") basın.',
          'Silmek için çöp kutusu ikonuna ("Sil") basın ve onay penceresinde "Sil" deyin.',
        ],
      },
      {
        soru: 'Gösterim ve tıklama raporu nasıl alınır?',
        adimlar: [
          'Satırdaki grafik ikonuna ("Rapor") basın.',
          'Özet kartlarını, "Günlük gösterim" grafiğini, "Ürünler" ve "En çok gösterim alan 10 eczane" tablolarını inceleyin.',
          'Dosya olarak indirmek için "Excel" düğmesine basın; pencereyi "Kapat" ile kapatın.',
        ],
      },
    ],
    maddeler: [
      { baslik: 'Durum', metin: '"Yayında" aktif ve tarih aralığı içinde, "Planlı" başlangıç tarihi henüz gelmemiş, "Süresi doldu" bitiş tarihi geçmiş, "Pasif" ise elle durdurulmuş sponsorluktur.' },
      { baslik: 'Gösterim ve kutu payı', metin: 'Kutu eczacının ekranında en az %50 görünür olarak 1 saniye kaldığında bir gösterim sayılır. "kutu payı", sponsorluğun aday olduğu QR oturumlarının yüzde kaçında kutuya girdiğini gösterir.' },
      { baslik: 'Etken madde eşleşmesi', metin: 'Kioskun önerdiği etken madde ürünle eşleşirse kutu öne alınır; eşleşmezse kutular sponsorlar arasında eşit paylaştırılır. Rapordaki "Eşleşmeyle" değeri eşleşme sayesinde alınan gösterimlerdir.' },
      { baslik: 'Görsel kuralları', metin: 'Görsel 3:4 dikey, en az 360×480 piksel (önerilen 720×960), PNG, JPG veya WebP ve en fazla 500 KB olmalıdır.' },
      { baslik: 'Ürünler', metin: 'Bir sponsorluğa en fazla 10 ürün eklenir. Düzenlerken "Ürünler" adımında ok ikonlarıyla ("Yukarı", "Aşağı") sırayı değiştirebilir, "Ürün yayında" kutusuyla ürünü yayından alabilir, çöp kutusu ikonuyla ("Kaldır") çıkarabilirsiniz.' },
    ],
    ipuclari: [
      'Bir sponsor aynı oturumda tek kutu alır; birden fazla ürünü varsa ürünler sırayla döner.',
      'Gösterim kaydı olan sponsorluk silinemez; bunun yerine pasife alın.',
      '"Sponsor firma" alanı eczacıya gösterilmez. Kutular kiosk ekranında ve QR fişinde görünmez.',
      'Her ürünün adı ve görseli olmalı, en az bir ürün yayında kalmalıdır.',
    ],
  },
];
