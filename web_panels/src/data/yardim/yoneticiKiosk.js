/**
 * Yardım konuları — Genel (Dashboard), Eczane & Kiosk ve Kiosk İçeriği.
 * Şema ve yazım kuralları: docs/ai/09-yardim-sistemi.md
 */
export const YONETICI_KIOSK_KONULARI = [
  {
    key: 'dashboard',
    baslik: 'Dashboard',
    ikon: 'fa-chart-line',
    grup: 'Genel',
    roller: ['superadmin'],
    rota: '/admin',
    ozet: 'Eczane, kiosk ve ilan sayılarını, QR etkileşimlerini ve satışları tek ekranda özetler. Grafikleri il veya eczaneye göre daraltabilir, PDF rapor ve Excel çıktısı alabilirsiniz.',
    nasil: [
      {
        soru: 'Grafikler bir il veya eczaneye göre nasıl daraltılır?',
        adimlar: [
          '"Analitik Filtresi" satırındaki "İl seçin…" kutusundan ili seçin.',
          'Tek bir eczane için yanındaki "İl / İlçe / Eczane ara…" kutusuna eczane adını yazıp listeden seçin.',
          'Kartlar ve grafikler seçime göre kendiliğinden yenilenir; geri almak için kutudaki çarpıya ("Temizle") basın.',
        ],
      },
      {
        soru: 'PDF rapor nasıl alınır?',
        adimlar: [
          'Sağ üstteki "PDF Rapor" düğmesine basın.',
          '"Kapsam" bölümünde "Tüm Eczaneler" veya "Belirli Eczane" seçin; ikincisinde "Eczane Seç" alanından eczaneyi bulun.',
          'İsterseniz "Dönem Başlangıcı" ve "Dönem Bitişi" tarihlerini girin.',
          '"Raporu Oluştur & Aç" düğmesine basın. Önizlemeden raporu yazdırabilir veya indirebilirsiniz.',
        ],
      },
      {
        soru: 'Excel çıktısı nasıl alınır?',
        adimlar: [
          'Gerekiyorsa önce "Analitik Filtresi" ile il veya eczane seçin.',
          'Sağ üstteki "Excel İndir" düğmesinin üzerine gelin.',
          'Açılan listeden "Oturumlar", "Satışlar" veya "Gösterimler" seçeneğine tıklayın.',
        ],
      },
    ],
    maddeler: [
      { baslik: 'Üst kartlar', metin: '"Toplam Eczane", "Aktif Kiosk", "Yayındaki İlan" ve "Bugünkü Etkileşim" sayılarını gösterir. Son üç karta tıklayınca ilgili kayıtların listelendiği ekran açılır.' },
      { baslik: 'Onay bekleyen cihaz uyarısı', metin: 'Onay bekleyen kiosk varsa "… cihaz yönetici onayı bekliyor" şeridi çıkar. "Görüntüle →" bağlantısı Eczane & Kiosk › Eczane & Cihaz ekranını açar.' },
      { baslik: 'Dağılım grafikleri', metin: 'Kategori, satış yapan eczane, satılan ve önerilen etken madde dağılımlarını en fazla 10 kalemle gösterir. Bir dilime veya satıra tıklayınca Kiosk Hareketleri ekranı açılır.' },
      { baslik: 'Aylık ve haftalık grafikler', metin: 'Her gün için QR etkileşimlerini ("Bekleyen", "Satış Yapılan", "Satış Yapılmayan") ve satışları ("Önerilen", "Satılan") gösterir. Ok düğmeleriyle önceki dönemlere geçilir; bir günün çubuğuna tıklayınca o günün kayıtları açılır.' },
      { baslik: 'İlanlar', metin: 'Son eklenen ilanları "Yayında", "Planlandı" veya "Bitti" durumuyla listeler. "Tümünü Gör →" Sponsorluk Tanımları ekranını açar.' },
      { baslik: 'Kiosk Özeti', metin: 'Toplam eczane, çevrimiçi kiosk ve bugünkü oturum sayısını verir; çevrimdışı kiosk sayısı başlığın yanındaki etikette yazar.' },
    ],
    ipuclari: [
      '"Yenile" üst kartları, "İlanlar" ve "Kiosk Özeti" bölümlerini günceller; ekranda 5 dakika işlem yapılmazsa bu bölümler kendiliğinden yenilenir.',
      'PDF raporunda dönem seçilmezse tüm zamanların verisi kullanılır.',
      'İçinde bulunulan aydan veya haftadan ileriye geçilemez; takvim ikonlu düğme güncel döneme döndürür.',
    ],
  },
  {
    key: 'eczane-cihaz',
    baslik: 'Eczane & Cihaz',
    ikon: 'fa-display',
    grup: 'Eczane & Kiosk',
    roller: ['superadmin'],
    rota: '/admin/devices',
    ozet: 'Eczaneleri ve eczanelere bağlı kioskları yönettiğiniz ekran. Üstteki "Eczane Listesi"nde eczane kayıtları, alttaki "Kiosk İzleme" bölümünde kioskların anlık durumu yer alır.',
    nasil: [
      {
        soru: 'Yeni eczane nasıl eklenir?',
        adimlar: [
          '"Yeni Eczane" düğmesine basın.',
          'Yıldızlı alanları doldurun: eczane adı, il, ilçe, adres, eczacı adı soyadı, T.C. kimlik no, vergi dairesi, vergi no, telefon ve e-posta.',
          'Cep telefonu yazdıysanız "SMS onayı için bu numarayı kullan" seçili gelir. Farklı bir numara için seçimi kaldırın. Sabit hat kullanıyorsanız "Eczacının cep telefonu (SMS onayı)" alanını doldurun.',
          'Eczane bilgileri Ek-1’e otomatik aktarılır. SMS numarasını daha sonra eczane kartında düzenleyebilirsiniz. Karttaki IBAN eczanenin kendi hesabıdır.',
          '"Sözleşme Bilgileri" bölümünde "Tür" ile "Aktivasyon Tarihi" alanlarını doldurun. Geçmiş bir tarih seçebilirsiniz.',
          'Standart sözleşmede öteleme için "Yok" veya 3–6 ay seçin. İlk Fatura Tarihi otomatik hesaplanır. "Kullanım faturası" bölümünde son ödeme tarihini ve varsa geçmiş dönemlerin toplamını kontrol edin.',
          'Standart sözleşmede "Abonelik & Ödeme" bölümündeki "Aylık Kullanım Bedeli" ve "KDV Oranı" değerlerini kontrol edin.',
          'Kiosk verilecekse "Cihazlar" bölümünde "Cihaz Ekle" düğmesiyle cihaz planı ekleyin.',
          '"Ekle" düğmesine basın.',
        ],
      },
      {
        soru: 'Eczane nasıl düzenlenir, pasife alınır veya silinir?',
        adimlar: [
          'Eczaneyi listede bulun; görünmüyorsa durum listesinden "Tüm eczaneler" seçeneğini seçin.',
          'Satırdaki kalem ikonuna ("Düzenle") basın, bilgileri değiştirin ve "Güncelle" düğmesine basın.',
          'Pasife almak için aynı pencerede "Aktif" kutusunun işaretini kaldırıp "Güncelle" düğmesine basın.',
          'Silmek için çöp kutusu ikonuna ("Sil") basın ve "Evet, Sil" düğmesiyle onaylayın.',
        ],
      },
      {
        soru: 'Eczaneye kiosk nasıl eklenir?',
        adimlar: [
          'Eczane satırındaki ekran ikonuna ("Kiosk Ekle") basın.',
          '"MAC Adresi" alanına cihazın adresini AA:BB:CC:DD:EE:FF biçiminde yazın.',
          '"Kiosk Adı" alanına kioska vereceğiniz adı yazın.',
          '"Kiosk Ekle" düğmesine basın.',
        ],
      },
      {
        soru: 'Onay bekleyen kiosk nasıl onaylanır veya reddedilir?',
        adimlar: [
          '"Kiosk İzleme" bölümünde "Onay Bekleyen" sekmesine geçin.',
          'Onaylamak için karttaki onay işaretine ("Onayla") basın.',
          '"Eczane" alanından eczaneyi seçin, "Kiosk Adı" yazın ve "Onayla" düğmesine basın.',
          'Reddetmek için karttaki çarpıya ("Reddet") basın, isterseniz neden yazıp "Reddet" düğmesine basın.',
        ],
      },
      {
        soru: 'Kiosk başka bir eczaneye nasıl taşınır?',
        adimlar: [
          'Kiosk kartındaki bilgi ikonuna ("Detay") basın.',
          'Pencerenin altındaki "Eczaneye Taşı" düğmesine basın.',
          '"Hedef Eczane" alanında yeni eczaneyi arayıp seçin.',
          'İsterseniz "Taşıma Nedeni (Opsiyonel)" alanına kısa bir açıklama yazın.',
          '"Taşı" düğmesine basın.',
        ],
      },
    ],
    maddeler: [
      { baslik: 'Durum listesi', metin: 'Liste "Aktif ve sözleşmeli" eczanelerle açılır. "Pasif", "Sözleşmesiz", "Sözleşmesi bitenler" veya "Tüm eczaneler" seçeneğiyle diğerlerini görürsünüz.' },
      { baslik: 'Sözleşme ve Ödeme sütunları', metin: '"Sözleşme" sütunu türü ve kalan gün sayısını gösterir; süresi geçtiyse "… geçti", sözleşme yoksa "Sözleşme yok" yazar. "Ödeme" sütunu "Güncel", "Demo", "Bekleyen" veya "Gecikmiş" olabilir.' },
      { baslik: 'Sözleşmeler ikonu', metin: 'Eczane satırındaki belge ikonu ("Sözleşmeler"), o eczanenin sözleşmelerini Yönetim › Abonelik ve Ödeme ekranında açar.' },
      { baslik: 'Kiosk sekmeleri', metin: '"Tümü", "Online", "Offline" ve "Onay Bekleyen" sekmeleri kioskları duruma göre süzer. Son sinyali ("Son Ping") 10 dakikadan eski olan kiosk "Offline" görünür.' },
      { baslik: 'Kiosk Detayı', metin: 'Cihaz bilgilerini, bağlantı onay geçmişini ve "Eczane Atama Geçmişi"ni gösterir; taşımalar nedeni ve taşıyan kişiyle birlikte burada listelenir.' },
      { baslik: 'Device ID Sıfırla', metin: 'Bağlantı sorunu yaşayan kiosk için kartındaki parmak izi ikonuna basıp "Sıfırla" ile onaylayın; kiosk bir sonraki bağlantıda kendiliğinden yeniden bağlanır.' },
      { baslik: 'Kiosk\'u Kaldır', metin: 'Kiosk kartındaki çöp kutusu ikonu kioskun kaydını siler; "Evet, Kaldır" düğmesiyle onaylanır.' },
    ],
    ipuclari: [
      'Yeni eczane sözleşmesiz kaydedilemez; sözleşme başlangıç tarihi zorunludur.',
      'T.C. kimlik no 11, vergi no 10 haneli olmalıdır.',
      'Eczane silme kalıcıdır; yalnızca kullanımı durdurmak istiyorsanız eczaneyi pasife alın.',
      'Menüde "Eczane & Cihaz" yanındaki sayı onay bekleyen kiosk sayısıdır. Kiosk süreleri ve sesleri için "Kiosk Ayarları ve Sesler" konusuna bakın.',
    ],
  },
  {
    key: 'kiosk-ayarlari',
    baslik: 'Kiosk Ayarları ve Sesler',
    ikon: 'fa-sliders',
    grup: 'Eczane & Kiosk',
    roller: ['superadmin'],
    rota: '/admin/devices',
    ozet: 'Bir kioskun adı, ekran süreleri ve boştayken çalacağı sesler "Kiosk Düzenle" penceresinden ayarlanır. Pencere, Eczane & Kiosk › Eczane & Cihaz ekranındaki kiosk kartında bulunan kalem ikonuyla ("Düzenle") açılır.',
    nasil: [
      {
        soru: 'Kioskun adı ve ekran süreleri nasıl değiştirilir?',
        adimlar: [
          '"Kiosk İzleme" bölümünde kiosk kartındaki kalem ikonuna ("Düzenle") basın.',
          'Gerekiyorsa "Kiosk Adı" ve "MAC Adresi" alanlarını düzeltin.',
          '"Cihaz Zamanlamaları" bölümünde süreleri yazın ve yanındaki listeden "Sn" veya "Dk" birimini seçin.',
          '"Güncelle" düğmesine basın.',
        ],
      },
      {
        soru: 'Ses kütüphanesine yeni ses nasıl eklenir?',
        adimlar: [
          '"Kiosk Düzenle" penceresinde "Ses Kütüphanesi" bölümüne inin.',
          '"Yeni ses dosyası seç" alanına tıklayıp bir veya birkaç dosya seçin.',
          '"Kütüphaneye Ekle" düğmesine basın.',
          'Listeye eklenen sesi "Dinle" düğmesiyle kontrol edin.',
        ],
      },
      {
        soru: 'Kioska boşta çalacak sesler nasıl atanır?',
        adimlar: [
          '"Ses Kütüphanesi" listesinde sesleri, çalmasını istediğiniz sırayla işaretleyin.',
          '"İlk Ses İçin Idle Bekleme" ve "Sonraki Sesler Arası Bekleme" sürelerini girin.',
          '"Ses Çalma Zamanı" listesinden "Mesai içi (08:00–19:00)" veya "Mesai dışı / 24 saat" seçin.',
          'Nöbet günlerinde de çalması için "Nöbet günlerinde çal (nöbet günü 24 saat)" kutusunu işaretleyin.',
          '"Ses Aktif" kutusunu işaretleyin.',
          '"Güncelle" düğmesine basın.',
        ],
      },
      {
        soru: 'Kütüphaneden ses nasıl silinir?',
        adimlar: [
          'Ses satırındaki çöp kutusu ikonuna ("Kütüphaneden sil") basın.',
          '"Evet, Sil" düğmesiyle onaylayın.',
        ],
      },
    ],
    maddeler: [
      { baslik: 'İşlemden Ana Ekrana Dönüş', metin: 'Kullanıcı işlem yapmayı bıraktığında kioskun ana ekrana dönmesi için beklenen süre. 5 saniye ile 60 dakika arasında olabilir.' },
      { baslik: 'Idle İçerik Yenileme', metin: 'Bekleme ekranı içeriğinin yenilenme süresi. 30 saniye ile 60 dakika arasında olabilir.' },
      { baslik: 'Idle İçerik Min. / Maks. Gösterim', metin: 'Bekleme ekranındaki bir içeriğin ekranda kalacağı en kısa ve en uzun süre. İkisi de 5 saniye ile 5 dakika arasında olmalı; maksimum, minimumdan küçük olamaz.' },
      { baslik: 'Ses bekleme süreleri', metin: '"İlk Ses İçin Idle Bekleme" kiosk boşta kaldıktan sonra ilk sesin, "Sonraki Sesler Arası Bekleme" sonraki seslerin ne kadar sonra çalacağını belirler. İkisi de 1 dakika ile 24 saat arasında olabilir.' },
      { baslik: 'Ses Süresi Görünür', metin: 'İşaretlenirse kiosk ekranında kalan süre gösterilir.' },
      { baslik: 'Uygulama Anahtarı (Salt Okunur)', metin: 'Sistem tarafından otomatik üretilir ve değiştirilemez; yanındaki ikonla ("Kopyala") kopyalanır.' },
    ],
    ipuclari: [
      'Ses dosyaları MP3, WAV veya OGG olmalı ve dosya başına 20 MB\'ı geçmemelidir.',
      'Sesler işaretlediğiniz sırayla çalar; kullanıcının kioskla her etkileşimi bekleme sayacını sıfırlar.',
      'Zamanlama ayarları yalnızca düzenlediğiniz kiosk için geçerlidir. Ses kütüphanesi ortaktır: silinen ses, atandığı tüm kiosklardan kaldırılır.',
      'Hiç ses seçilmemişse "Ses Aktif" kutusu işaretlenemez.',
      'Eczanelerin kendi sesleri buradan değil "Eczane Sesleri" ekranından yönetilir. Bu sesler "Ses Aktif" kapalıyken de çalar; saat aralığı seçilmiş olanlar "Ses Çalma Zamanı" sınırına bağlı değildir.',
    ],
  },
  {
    key: 'eczane-sesleri',
    baslik: 'Eczane Sesleri',
    ikon: 'fa-volume-high',
    grup: 'Eczane & Kiosk',
    roller: ['superadmin'],
    rota: '/admin/eczane-sesleri',
    ozet: 'Eczanelerin kendi kiosklarında çaldırdığı sesleri dinleyip yönettiğiniz ekran. Uygun olmayan sesi engelleyebilir veya silebilir, eczane adına ses ekleyebilir, bir eczanenin seslerini tümden kapatabilirsiniz.',
    nasil: [
      {
        soru: 'Uygun olmayan bir ses nasıl engellenir?',
        adimlar: [
          'Ses kartındaki "Dinle" düğmesiyle sesi kontrol edin.',
          '"Engelle" düğmesine basın.',
          '"Gerekçe" alanını doldurun; eczacı bu metni kendi ekranında görür.',
          'Penceredeki "Engelle" düğmesine basın. Geri almak için karttaki "Engeli Kaldır" düğmesini kullanın.',
        ],
      },
      {
        soru: 'Bir eczanenin sesleri tümden nasıl kapatılır?',
        adimlar: [
          'Eczanenin başlığındaki "Sesleri Kapat" düğmesine basın.',
          '"Gerekçe" alanını doldurup penceredeki "Sesleri Kapat" düğmesine basın.',
          'Yeniden açmak için "Sesleri Aç" düğmesine basın; sesler kaldıkları ayarlarla çalmaya devam eder.',
        ],
      },
      {
        soru: 'Eczane adına ses nasıl eklenir?',
        adimlar: [
          'Eczane listede yoksa üstteki "Eczane seçin…" alanından eczaneyi bulun.',
          'Eczanenin başlığındaki "Ses Ekle" düğmesine basın.',
          'Dosyayı, adı ve çalma planını girip "Kaydet" düğmesine basın.',
        ],
      },
      {
        soru: 'Bir ses nasıl silinir?',
        adimlar: [
          'Ses kartındaki çöp kutusu ikonuna ("Sil") basın.',
          'Açılan pencerede "Evet, Sil" düğmesine basın.',
        ],
      },
    ],
    maddeler: [
      { baslik: 'Aktif / Duraklatıldı', metin: 'Eczacının kendi tercihidir; duraklatılan sesi eczacı yeniden başlatabilir.' },
      { baslik: 'Engellendi', metin: 'Yönetici kararıdır; eczacı kaldıramaz.' },
      { baslik: 'Yönetici ekledi', metin: 'Ses bu ekrandan eklenmiştir. Eczacı bu sesi de düzenleyebilir ve silebilir.' },
    ],
    ipuclari: [
      'Engelleme, kapatma ve silme kiosklara bir sonraki güncellemede ulaşır; bu genellikle 15 dakika kadar sürer.',
      'Eczacı engellenen sesi silip aynı dosyayı yeniden yükleyebilir. Tekrarlanırsa "Sesleri Kapat" seçeneğini kullanın.',
      'Eczane adına eklenen ses de eczanenin 5 seslik hakkından düşer.',
      'Seslerin çalma planını bu ekrandan değiştiremezsiniz; planı eczacı kendi panelinden düzenler.',
      'Silinen ses geri alınamaz.',
    ],
  },
  {
    key: 'onay-bekleyen-cihazlar',
    baslik: 'Onay Bekleyen Cihazlar',
    ikon: 'fa-hourglass-half',
    grup: 'Eczane & Kiosk',
    roller: ['superadmin'],
    rota: '/admin/devices/pending',
    ozet: 'Yeni kurulan kioskların bağlantı isteklerini listeler; ekranın başlığı "Provizyon Talepleri"dir. Her isteği kayıtlı bir fiziksel cihaz ve eczane ile eşleştirerek onaylar veya reddedersiniz.',
    nasil: [
      {
        soru: 'Bu ekrana nasıl ulaşılır?',
        adimlar: [
          'Menüden Eczane & Kiosk › Cihaz Tanımları ekranını açın.',
          'Arama satırındaki "Provizyon Talepleri" düğmesine basın.',
          'Geri dönmek için bu ekrandaki "Cihaz Tanımları" düğmesini kullanın.',
        ],
      },
      {
        soru: 'Bağlantı isteyen kiosk nasıl eşleştirilip onaylanır?',
        adimlar: [
          'Durum listesinde "Onay bekleyenler" seçiliyken ilgili satırdaki "Eşleştir ve Onayla" düğmesine basın.',
          '"Eczane" alanından kioskun kurulduğu eczaneyi seçin.',
          '"Kayıtlı fiziksel cihaz / seri numarası" listesinden cihazın seri numarasını seçin.',
          '"Kiosk adı" alanını kontrol edin; gerekiyorsa değiştirin.',
          '"Eşleştir ve Onayla" düğmesine basın.',
        ],
      },
      {
        soru: 'Bir istek nasıl reddedilir?',
        adimlar: [
          'Satırdaki çarpı ikonuna ("Talebi reddet") basın.',
          'İsterseniz "Red nedeni" alanına açıklama yazın.',
          '"Reddet" düğmesine basın.',
        ],
      },
    ],
    maddeler: [
      { baslik: 'Durum listesi', metin: 'Ekran "Onay bekleyenler" ile açılır. "Onaylananlar", "Reddedilenler" veya "Tüm talepler" seçeneğiyle eski istekleri görürsünüz.' },
      { baslik: 'MAC / Cihaz adı', metin: 'Kioskun MAC adresi ve bildirdiği makine adı. Arama kutusu bu iki bilgide arar.' },
      { baslik: 'İlk bağlantı / Son bağlantı', metin: 'Kioskun bağlantı isteğini ilk ve en son gönderdiği zaman.' },
      { baslik: 'Talep ayrıntısı', metin: 'Satırdaki bilgi ikonu makine adını, durumu, istek sayısını, varsa red nedenini ve eşleşen kiosku gösterir.' },
    ],
    ipuclari: [
      'Seri numarası listesi eczane seçilmeden açılmaz; listede yalnızca aktif, henüz eşleşmemiş ve stokta ya da o eczaneye ayrılmış cihazlar çıkar.',
      'Seri numarası listede yoksa önce Cihaz Tanımları ekranından fiziksel cihazı kaydedin.',
      'Bekleyen istekler Eczane & Kiosk › Eczane & Cihaz ekranındaki "Onay Bekleyen" sekmesinde de görünür; oradaki onayda seri numarası sorulmaz. Dashboard\'daki uyarı da o ekranı açar.',
    ],
  },
  {
    key: 'bolge-tanimlari',
    baslik: 'Bölge Tanımları',
    ikon: 'fa-map-location-dot',
    grup: 'Eczane & Kiosk',
    roller: ['superadmin'],
    rota: '/admin/regions',
    ozet: 'İl ve ilçeleri bir bölge adı altında toplarsınız. Bölgeler, sponsorlukların hangi eczanelerde gösterileceği belirlenirken kullanılır.',
    nasil: [
      {
        soru: 'Yeni bölge nasıl oluşturulur?',
        adimlar: [
          '"Yeni Bölge" düğmesine basın.',
          '"Bölge adı" alanına bir ad yazın.',
          '"Bölgenin kapsadığı yerler" bölümünde "İl" listesinden ili seçin.',
          'Yalnızca bir ilçeyi eklemek için "İlçe" listesinden seçin; ilin tamamı için "Tüm ilçeler" olarak bırakın.',
          '"Ekle" düğmesine basın; başka yerler için aynı adımları tekrarlayın.',
          '"Kaydet" düğmesine basın.',
        ],
      },
      {
        soru: 'Bölgenin adı veya kapsamı nasıl değiştirilir?',
        adimlar: [
          'Bölge satırındaki kalem ikonuna ("Bölgeyi düzenle") basın.',
          'Adı düzeltin veya yeni il / ilçe ekleyin.',
          'Bir yeri çıkarmak için etiketinin yanındaki çarpıya basın.',
          '"Kaydet" düğmesine basın.',
        ],
      },
      {
        soru: 'Bölge nasıl pasife alınır?',
        adimlar: [
          'Bölge satırındaki kalem ikonuna ("Bölgeyi düzenle") basın.',
          '"Bölge aktif" kutusunun işaretini kaldırın.',
          '"Kaydet" düğmesine basın.',
        ],
      },
    ],
    maddeler: [
      { baslik: 'İl / İlçe kapsamı', metin: 'Bölgeye dahil olan yerler. "Tüm ilçeler" ifadesi o ilin tamamının bölgede olduğunu gösterir.' },
      { baslik: 'Durum', metin: 'Bölge "Aktif" veya "Pasif" olabilir.' },
      { baslik: 'Arama', metin: '"Kayıtlarda ara…" kutusu bölge adında ve kapsamdaki il / ilçe adlarında arar.' },
    ],
    ipuclari: [
      'Bölge adı ve en az bir il / ilçe girilmeden kayıt yapılamaz.',
      'Bir ilin tamamı ekliyken o ilin ilçesi, bir ilçesi ekliyken de ilin tamamı eklenemez; önce mevcut etiketi kaldırın.',
      'Bölgeye sonradan eklenen eczaneler, o bölgeye verilen sponsorlukları kendiliğinden alır.',
      'Bu ekranda bölge silinmez; kullanılmayacak bölgeyi pasife alın.',
    ],
  },
  {
    key: 'cihaz-tanimlari',
    baslik: 'Cihaz Tanımları',
    ikon: 'fa-boxes-stacked',
    grup: 'Eczane & Kiosk',
    roller: ['superadmin'],
    rota: '/admin/device-inventory',
    ozet: 'Kiosk donanımlarını üretici seri numarasıyla kaydettiğiniz envanter ekranı. Kayıtlı cihazlar bağlantı isteyen kiosklarla eşleştirilir ve sözleşmelerde seçilir.',
    nasil: [
      {
        soru: 'Yeni cihaz nasıl kaydedilir?',
        adimlar: [
          '"Yeni Cihaz" düğmesine basın.',
          '"Üretici seri numarası" alanına cihazın üzerindeki seri numarasını yazın.',
          '"Model" alanını doldurun; isterseniz marka, ekran bilgisi, garanti süresi ve donanım değerini girin.',
          'Cihaz bir eczane için ayrıldıysa "Ayrıldığı eczane" listesinden seçin.',
          '"Kaydet" düğmesine basın.',
        ],
      },
      {
        soru: 'Cihaz bir kioskla nasıl eşleştirilir?',
        adimlar: [
          'Henüz eşleşmemiş cihazın satırındaki zincir ikonuna ("Kiosk ile eşleştir") basın.',
          '"Kiosk" listesinden kiosku seçin.',
          '"Eşleştir" düğmesine basın.',
        ],
      },
      {
        soru: 'Cihaz nasıl düzenlenir veya pasife alınır?',
        adimlar: [
          'Satırdaki kalem ikonuna ("Cihazı düzenle") basın.',
          'Bilgileri değiştirin; cihazı pasife almak için "Cihaz aktif" kutusunun işaretini kaldırın.',
          '"Kaydet" düğmesine basın.',
        ],
      },
    ],
    maddeler: [
      { baslik: 'Arama ve durum listesi', metin: '"Kayıtlarda ara…" kutusu seri numarası, marka, model ve eczane adında arar. Durum listesi "Eşleşme bekleyen" veya "Kiosk ile eşleşen" cihazları süzer.' },
      { baslik: 'Eczane', metin: 'Cihazın ayrıldığı eczane. Ayrılmamışsa "Stokta / atanmamış" yazar.' },
      { baslik: 'Kiosk eşleşmesi', metin: 'Eşleşen kioskun adı ve MAC adresi görünür. Eşleşme yoksa "Provizyon bekliyor" yazar.' },
      { baslik: 'Provizyon Talepleri', metin: 'Bu düğme, bağlantı isteyen kioskların onaylandığı ekranı açar.' },
    ],
    ipuclari: [
      'Seri numarası alanına MAC adresi yazmayın; cihazın üzerindeki üretici seri numarasını kullanın.',
      'Cihaz bir eczaneye ayrılmışsa eşleştirme listesinde yalnızca o eczanenin kioskları çıkar.',
      'Seri numarasını kiosk açılmadan önce kaydedebilirsiniz.',
      'Bu ekranda cihaz silinmez ve kurulmuş bir eşleşme kaldırılmaz; kullanılmayan cihazı pasife alın.',
    ],
  },
  {
    key: 'kiosk-hareketleri',
    baslik: 'Kiosk Hareketleri',
    ikon: 'fa-wave-square',
    grup: 'Eczane & Kiosk',
    roller: ['superadmin'],
    rota: '/admin/kiosk-activities',
    ozet: 'Kiosklardaki QR oturumlarını, satışları, kampanya gösterimlerini, cihaz olaylarını ve günlük yayın akışını listeler. Kayıtları eczane, kiosk ve tarihe göre süzebilir, Excel\'e aktarabilirsiniz.',
    nasil: [
      {
        soru: 'Kayıtlar nasıl filtrelenir?',
        adimlar: [
          'Üstteki sekmelerden bakmak istediğiniz listeyi seçin.',
          '"Filtreler" bölümünde "Eczane" ve "Kiosk" alanlarından seçim yapın.',
          '"Başlangıç" ve "Bitiş" tarihlerini girin.',
          '"QR / Oturum İşlemleri" sekmesinde isterseniz "Durum" ve "İşlem Türü" de seçin.',
          '"Filtrele" düğmesine basın; tüm seçimleri kaldırmak için "Temizle" düğmesine basın.',
        ],
      },
      {
        soru: 'Bir oturumun ayrıntısı nasıl görülür?',
        adimlar: [
          '"QR / Oturum İşlemleri" veya "Satışlar" sekmesinde ilgili satırı bulun.',
          'Satırın sonundaki "Detay" düğmesine basın.',
          '"QR Oturum Detayı" penceresini incelemeyi bitirince "Kapat" düğmesine basın.',
        ],
      },
      {
        soru: 'Liste Excel\'e nasıl aktarılır?',
        adimlar: [
          '"QR / Oturum İşlemleri", "Satışlar" veya "Kampanya Gösterimleri" sekmesini açın.',
          'Aktarmak istediğiniz kayıtlar için filtreleri seçin.',
          'Sağ üstteki "Excel İndir" düğmesine basın.',
        ],
      },
      {
        soru: 'Bir kioskun yayın akışı nasıl izlenir?',
        adimlar: [
          '"Yayın Akışı" sekmesine geçin.',
          '"Kiosk" alanından kiosku, "Tarih" alanından günü seçin.',
          '"Şu An Yayında" bölümünde o an gösterilen içeriği, altındaki listede günün saat saat akışını inceleyin.',
          'Bilgileri güncellemek için "Yenile" düğmesine basın.',
        ],
      },
    ],
    maddeler: [
      { baslik: 'QR / Oturum İşlemleri', metin: 'Kioskta başlatılan oturumları QR kodu, eczane, tür ("Şikayet" veya "Danışmanlık") ve durumuyla ("Tamamlandı", "Terk Edildi", "Süresi Doldu") listeler.' },
      { baslik: 'Danışma sütunu', metin: 'Danışma tamamlandıysa yeşil işaret satış yapıldığını, kırmızı işaret yapılmadığını gösterir. Tamamlanmadıysa "Okutuldu" veya "Bekliyor" yazar.' },
      { baslik: 'Satışlar', metin: 'Satış yapılan oturumları gösterir. "Önerilen / Satılan" sütunu önerilen ve satılan etken madde sayısını verir; satılan maddeler onay işaretiyle belirtilir.' },
      { baslik: 'Kampanya Gösterimleri', metin: 'Hangi kampanyanın hangi kioskta, ne zaman ve kaç saniye gösterildiğini listeler.' },
      { baslik: 'Kiosk Olayları', metin: 'Kiosklardan gelen olay kayıtlarını tür, önem derecesi ve mesajıyla gösterir.' },
      { baslik: 'Yayın Akışı', metin: 'Seçilen kioskun o gün için planlanan içeriklerini saat saat gösterir. Üstteki satır kioskun çevrimiçi olup olmadığını ve yayının güncel olup olmadığını belirtir.' },
    ],
    ipuclari: [
      'Excel çıktısı yalnızca ilk üç sekmede alınır ve en fazla 1.000 kayıt içerir; daha fazlası için tarih aralığını daraltın.',
      'Eczane seçildiğinde "Kiosk" listesi o eczanenin kiosklarıyla sınırlanır.',
      '"Yayın Akışı" sekmesi yarının tarihiyle açılır. Kiosk çevrimdışıysa veya güncel değilse gösterilen akış planlanan yayındır.',
      'Dashboard\'daki bir grafikten gelindiğinde ekran ilgili sekme ve filtreyle açılır.',
    ],
  },
  {
    key: 'algoritma-editoru',
    baslik: 'Algoritma Editörü',
    ikon: 'fa-dna',
    grup: 'Kiosk İçeriği',
    roller: ['superadmin'],
    rota: '/admin/medical-logic',
    ozet: 'Kioskta sorulan şikayet sorularını ve her soruya bağlı etken maddeleri yönettiğiniz ekran. Solda kategori ağacı, sağda seçili kategorinin soruları yer alır.',
    nasil: [
      {
        soru: 'Yeni kategori nasıl eklenir?',
        adimlar: [
          'Soldaki "Yeni Kategori" düğmesine basın.',
          '"Kategori Adı" alanını doldurun ve "İkon Seç" düğmesiyle bir ikon seçin.',
          'Ana kategori için "Ana Kategori" kutusunu işaretleyin; alt kategori için işareti kaldırıp "Bağlı Kategori" listesinden ana kategoriyi seçin.',
          '"Sıra" alanına 1 veya daha büyük bir sayı yazın.',
          '"Oluştur" düğmesine basın.',
        ],
      },
      {
        soru: 'Kategoriye soru nasıl eklenir?',
        adimlar: [
          'Soldaki ağaçtan bir bağlı (alt) kategori seçin.',
          'Sağ üstteki "Soru Ekle" düğmesine basın.',
          '"Soru Metni" ve "Sıra" alanlarını doldurun.',
          'Soru yalnızca belirli kişilere sorulacaksa "Hedef Cinsiyet" ve "Hedef Yaş Aralıkları" seçin.',
          '"Ekle" düğmesine basın.',
        ],
      },
      {
        soru: 'Soruya etken madde nasıl bağlanır?',
        adimlar: [
          'Soruya tıklayarak açın ve "Etken Madde Ekle" düğmesine basın.',
          '"Etken Madde" listesinden maddeyi seçin.',
          '"Rol" olarak "Ana" veya "Destekleyici" seçin.',
          '"Ekle" düğmesine basın.',
        ],
      },
      {
        soru: 'Etken madde listesi nasıl yönetilir?',
        adimlar: [
          'Bir bağlı kategori seçiliyken sağ üstteki "Etken Maddeler" düğmesine basın.',
          'Yeni madde için "Ad" alanını doldurup artı ikonuna ("Ekle") basın.',
          'Bir maddeyi değiştirmek için satırındaki kalem ikonuna ("Düzenle"), ardından onay ikonuna ("Güncelle") basın.',
          'Kullanılmayacak maddeyi çöp kutusu ikonuyla ("Pasifleştir") pasife alın; geri almak için "Aktifleştir" ikonuna basın.',
          'Pencereyi sağ üstteki çarpıyla ("Kapat") kapatın.',
        ],
      },
    ],
    maddeler: [
      { baslik: 'Ana ve bağlı kategori', metin: 'Sorular yalnızca bağlı (alt) kategorilere eklenir. Ana kategori seçiliyken "Bağlı Kategori Ekle" düğmesi, seçili kategorinin altına yeni kategori açar.' },
      { baslik: 'Düzenleme ve silme', metin: 'Kategorinin veya sorunun üzerine gelince kalem ikonu ("Düzenle") belirir; sorularda ayrıca çöp kutusu ikonu ("Sil") vardır. Bu ekranda kategori silinmez.' },
      { baslik: 'Soru rozetleri', metin: 'Her soruda bağlı etken madde sayısı, hedef yaş aralığı sayısı ("∞" tümü demektir) ve hedef cinsiyet küçük rozetlerle gösterilir.' },
      { baslik: 'Hedef Cinsiyet / Hedef Yaş Aralıkları', metin: 'Sorunun kimlere gösterileceğini belirler. Boş bırakılırsa soru herkese gösterilir.' },
      { baslik: 'İngilizce alanlar', metin: 'Boş bırakılırsa kioskta İngilizce dilde Türkçe metin gösterilir.' },
    ],
    ipuclari: [
      'Sıra numarası aynı kategori içinde benzersiz olmalıdır.',
      'Bir soru silindiğinde ona bağlı etken madde bağlantıları da kalıcı olarak silinir.',
      'Sorudaki etken madde bağlantısı çöp kutusu ikonuna ("Bağlantıyı Sil") basıldığı anda, onay sorulmadan kaldırılır.',
      'Pasife alınan etken madde, soruya eklenirken listede çıkmaz; aynı adla ikinci bir etken madde eklenemez.',
    ],
  },
  {
    key: 'danisma-kategorileri',
    baslik: 'Danışma Kategorileri',
    ikon: 'fa-comments',
    grup: 'Kiosk İçeriği',
    roller: ['superadmin'],
    rota: '/admin/danisma',
    ozet: 'Kioskun "Eczacınıza Danışın" akışında gösterilen danışma konularını yönetirsiniz. Konular ana kategori ve alt kategori olarak iki seviyede düzenlenir.',
    nasil: [
      {
        soru: 'Yeni ana kategori nasıl eklenir?',
        adimlar: [
          'Soldaki "Yeni Kategori" düğmesine basın.',
          '"Kategori Adı" alanını doldurun ve "İkon Seç" düğmesiyle bir ikon seçin.',
          '"Ana Kategori" kutusunun işaretli olduğunu kontrol edin.',
          '"Sıra" değerini girin; küçük değer önce gösterilir.',
          '"Oluştur" düğmesine basın.',
        ],
      },
      {
        soru: 'Alt kategori nasıl eklenir?',
        adimlar: [
          'Soldaki listeden ana kategoriyi seçin.',
          'Sağ üstteki "Alt Kategori Ekle" düğmesine basın.',
          'Adı, ikonu ve sırayı girin; "Üst Kategori" alanı seçtiğiniz kategoriyle dolu gelir.',
          '"Oluştur" düğmesine basın.',
        ],
      },
      {
        soru: 'Kategori nasıl düzenlenir veya kioskta gizlenir?',
        adimlar: [
          'Kategoriyi soldan seçip sağ üstteki "Düzenle" düğmesine basın.',
          'Adı, ikonu, sırayı veya üst kategoriyi değiştirin.',
          'Kioskta gösterilmemesi için "Aktif — kioskta göster" kutusunun işaretini kaldırın.',
          '"Güncelle" düğmesine basın.',
        ],
      },
    ],
    maddeler: [
      { baslik: 'Ana Kategori', metin: 'Başka bir kategoriye bağlı olmayan üst başlık. Seçildiğinde alt kategorileri kart olarak listelenir.' },
      { baslik: 'Alt kategori', metin: 'Bir ana kategoriye bağlı konu. Seçildiğinde hangi üst kategoriye bağlı olduğu gösterilir.' },
      { baslik: 'pasif etiketi', metin: 'Kioskta gösterilmeyen kategorilerin yanında "pasif" yazar.' },
    ],
    ipuclari: [
      'Yalnızca iki seviye vardır: üst kategori olarak yalnızca ana kategoriler seçilebilir.',
      '"Kategori Adı (İngilizce)" boş bırakılırsa kioskta İngilizce dilde Türkçe ad gösterilir.',
      'Bu kategorilerde soru veya etken madde tanımlanmaz; onlar için Kiosk İçeriği › Algoritma Editörü ekranını kullanın.',
    ],
  },
  {
    key: 'icerik-yonetimi',
    baslik: 'İçerik Yönetimi',
    ikon: 'fa-images',
    grup: 'Kiosk İçeriği',
    roller: ['superadmin'],
    rota: '/admin/content-management',
    ozet: 'Kiosk bekleme ekranında gösterilen başlık ve metinleri yönetirsiniz. Aktif içerikler kioskta rastgele sırayla görüntülenir.',
    nasil: [
      {
        soru: 'Yeni içerik nasıl eklenir?',
        adimlar: [
          '"Yeni İçerik" düğmesine basın.',
          '"Başlık" ve "Metin" alanlarını doldurun; sağdaki önizlemede kiosk görünümünü izleyin.',
          'İsterseniz "Kategori" seçin ve İngilizce başlık ile metni yazın.',
          'Hemen gösterilmesini istemiyorsanız "Aktif — kiosk bekleme ekranında gösterilsin" kutusunun işaretini kaldırın.',
          '"Kaydet" düğmesine basın.',
        ],
      },
      {
        soru: 'İçerik nasıl silinir?',
        adimlar: [
          'Tek içerik için satırdaki çöp kutusu ikonuna ("Sil") basın ve "Sil" düğmesiyle onaylayın.',
          'Birden fazla içerik için satır başındaki kutuları işaretleyin.',
          'Üstte beliren "… Öğe Sil" düğmesine basın.',
          '"Evet, Sil" düğmesiyle onaylayın.',
        ],
      },
      {
        soru: 'Excel\'den toplu içerik nasıl yüklenir?',
        adimlar: [
          '"İçe Aktar" düğmesine basın.',
          '"Şablon İndir" düğmesiyle örnek dosyayı indirin.',
          'Dosyadaki "baslik" ve "metin" sütunlarını doldurup kaydedin.',
          '"Dosya Seç" düğmesiyle dosyanızı seçin.',
          '"İçe Aktar" düğmesine basın.',
        ],
      },
    ],
    maddeler: [
      { baslik: 'Düzenle', metin: 'Satırdaki kalem ikonu içeriği düzenleme penceresinde açar; değişiklikten sonra "Kaydet" düğmesine basılır.' },
      { baslik: 'Durum', metin: '"Aktif" içerikler kioskta gösterilir, "Pasif" olanlar gösterilmez. Etikete tıklayınca durum hemen değişir.' },
      { baslik: 'Arama ve filtreler', metin: 'Arama kutusu başlıkta ve metinde arar; yanındaki listeler kategoriye ve duruma göre süzer. "Temizle" tüm süzmeleri kaldırır.' },
      { baslik: 'Önizleme (1080×1920)', metin: 'Yazdığınız başlık ve metnin kiosk ekranında nasıl duracağını gösterir. Kategori seçilirse kategorinin ikonu da görünür.' },
    ],
    ipuclari: [
      'Başlık en fazla 100, metin en fazla 300 karakter olabilir.',
      'Excel dosyasında tek bir satır bile hatalıysa hiçbir içerik yüklenmez. Yüklenen içerikler aktif ve kategorisiz oluşturulur.',
      'Silinen içerik geri getirilemez. Tablo başlığındaki kutu yalnızca o sayfadaki içerikleri işaretler.',
      'Tanı, tedavi veya kesin sağlık sonucu ifade eden içerikler kullanmayın.',
    ],
  },
];
