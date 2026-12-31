/**
 * Yardım konuları — Yönetim › Abonelik ve Ödeme.
 * Şema ve yazım kuralları: docs/ai/09-yardim-sistemi.md
 */
export const YONETICI_ABONELIK_KONULARI = [
  {
    key: 'abonelik-odeme',
    baslik: 'Abonelik ve Ödeme',
    ikon: 'fa-file-invoice-dollar',
    grup: 'Yönetim',
    roller: ['superadmin'],
    rota: '/admin/abonelik',
    ozet: 'Yönetim › Abonelik ve Ödeme ekranında eczanelerin sözleşmelerini, faturalarını, eczacılardan gelen talepleri ve tahsilatları yönetirsiniz. Bu konu ekranın genel yapısını ve "Sözleşmeler" sekmesindeki işlemleri anlatır.',
    nasil: [
      {
        soru: 'Yeni sözleşme nasıl oluşturulur?',
        adimlar: [
          '"Sözleşmeler" sekmesinde "Yeni Sözleşme" düğmesine basın.',
          '"Eczane" alanında eczaneyi seçin. Ek-1 için unvan, adres, eczacı adı ve SMS numarası eczane kartından alınır.',
          'Bilgiler eksikse eczane kartını düzenleyin. Tahsilat hesabı e-isa’nın şirket tanımından gelir. Varsa depozitoyu "Sözleşme Bilgileri" bölümüne girin.',
          '"Sözleşme Bilgileri" bölümünde "Tür", "Süre" ve "Aktivasyon Tarihi" alanlarını doldurun. Geçmiş tarih seçebilir ve "Kullanım Bedeli Öteleme (ay)" girebilirsiniz.',
          '"Kullanım faturası" bölümünde otomatik gelen son ödeme tarihini ve varsa geçmiş dönemlerin toplamını kontrol edin.',
          '"Abonelik & Ödeme" bölümünde "Aylık Kullanım Bedeli" ve "KDV Oranı" değerlerini kontrol edin.',
          '"Cihazlar" bölümünde "Cihaz Ekle" düğmesine basıp cihazın tipini, adedini, modelini ve seri numaralarını seçin.',
          '"Kaydet" düğmesine basın.',
        ],
      },
      {
        soru: 'İlk kullanım faturası ne zaman kesilir?',
        adimlar: [
          'Öteleme için "Yok" seçerseniz aktivasyon ayı ücretsizdir. İlk fatura sonraki ayın 15’inde kesilir. Son ödeme ayın 25’idir.',
          'Öteleme 3–6 ay olabilir. Aktivasyon ayı ilk ay sayılır. Aktivasyon günü sonucu değiştirmez.',
          '1 Ocak veya 31 Ocak aktivasyonunda 4 ay öteleme seçerseniz ilk kesim 15 Nisan, son ödeme 25 Nisan olur. İlk Fatura Tarihi otomatik hesaplanır ve elle değiştirilemez.',
          'Kesim ve son ödeme tarihlerini "Kullanım faturası" bölümünde görebilirsiniz. Tarihler otomatik belirlenir.',
        ],
      },
      {
        soru: 'Cihaz satışında taksit nasıl seçilir?',
        adimlar: [
          'Cihazlar bölümünde Satılık seçin. Ödeme şekli alanından peşin veya 2–6 taksit seçin.',
          'Fiyat Tanımları bölümünde her ekran boyutu ve taksit seçeneği için KDV hariç toplam satış fiyatını girin. İlgili fiyat tanımlı olmadan satış kaydedilemez.',
        ],
      },
      {
        soru: 'Sözleşme metni ve ekleri nasıl görüntülenir?',
        adimlar: [
          'Sözleşme satırındaki sözleşme ikonuna ("Sözleşmeyi Görüntüle") basın.',
          '"Sözleşme Belgesi" penceresinde "Ana Sözleşme ve Ek-1" veya "Ek-2 Teslim Tutanağı" düğmesiyle belgeyi seçin.',
          'Çıktı için "Yazdır / PDF" düğmesine basın; "Word İndir" ve "Tümünü yazdır / PDF" düğmeleri eski tip sözleşmelerde görünmeyebilir.',
          'PDF görünümünden metne dönmek için "Metne dön", pencereden çıkmak için "Kapat" düğmesine basın.',
        ],
      },
      {
        soru: 'Sözleşme nasıl uzatılır?',
        adimlar: [
          'Sözleşme satırındaki takvim ikonuna ("Uzat") basın.',
          'Standart sözleşmede "Ek Ay", demo sözleşmede "Ek Gün" değerini girin.',
          'İsterseniz "Neden" alanına açıklama yazın.',
          '"Uzat" düğmesine basın.',
        ],
      },
      {
        soru: 'Sözleşme geçmişi nasıl görülür?',
        adimlar: [
          'Sözleşme satırındaki saat ikonuna ("Geçmiş") basın.',
          '"Uzatmalar" tablosunda yapılan uzatmaları ve iptal kaydını, "Eczane Sözleşmeleri" tablosunda eczanenin tüm sözleşmelerini inceleyin.',
          '"Kapat" düğmesine basın.',
        ],
      },
      {
        soru: 'Sözleşme nasıl silinir ve geri alınır?',
        adimlar: [
          'Silmek için satırdaki çöp kutusu ikonuna ("Sözleşmeyi sil") basın ve "Sil" düğmesiyle onaylayın.',
          'Silinen kayıtları görmek için listenin üstündeki "Silinenler" anahtarını açın.',
          'Geri almak istediğiniz satırda geri al oku ikonuna ("Sözleşmeyi geri al") basın.',
          'Onay penceresinde "Geri al" düğmesine basın.',
        ],
      },
    ],
    maddeler: [
      { baslik: 'Sekmeler', metin: '"Sözleşmeler" sözleşme listesini, "Faturalar" kesilen faturaları, "Talepler" eczacılardan gelen istekleri, "Ödemeler" tahsilat geçmişini gösterir. "Yeni Sözleşme" düğmesi yalnızca "Sözleşmeler" sekmesindeyken görünür.' },
      { baslik: '"Sözleşmeler" kartları', metin: '"Aktif" iptal edilmemiş sözleşmelerin sayısıdır; süresi dolmuş ama iptal edilmemiş sözleşmeler de buna dahildir. "Toplam" iptal edilenleri de sayar; silinen sözleşmeler kartlara girmez.' },
      { baslik: '"Seçili Dönem" kartları', metin: '"Toplam Tahsilat", "Ödemeler" sekmesinde listelenen geçerli ödemelerin toplamıdır; "Ödenmeyen Fatura", "Faturalar" sekmesinde listelenen "Bekliyor" ve "Gecikti" durumundaki faturaların sayısıdır. İki liste de ilk açılışta içinde bulunulan ayı ve önceki iki ayı kapsar; karta basınca ilgili sekme açılır.' },
      { baslik: '"İptaller dahil" ve "Silinenler"', metin: 'Liste ilk açılışta iptal edilen sözleşmeleri göstermez; görmek için "İptaller dahil" anahtarını açın. "Silinenler" anahtarı yalnızca silinmiş sözleşmeleri listeler; yanındaki sayı silinmiş kayıt sayısıdır.' },
      { baslik: '"Kalan" ve "Durum"', metin: '"Kalan" bitiş tarihine kaç gün kaldığını, tarih geçtiyse kaç gün geçtiğini gösterir. "Durum" sütununda "Aktif", "Süresi Doldu" veya "İptal" yazar; silinen kayıtlarda "Silindi" ve silinme tarihi görünür.' },
      { baslik: '"Onay": dijital onay', metin: '"Onay bekliyor", eczacının sözleşmeyi henüz dijital olarak onaylamadığını gösterir. Eczacı onayladığında değer "Onaylandı" olur.' },
      { baslik: '"Onay": ıslak imza', metin: '"Islak imzalı" sözleşmelerde eczacıdan dijital onay istenmez. "İmza bekliyor", ıslak imzayla yürüyen eski bir sözleşmenin imzalı belgesinin henüz yüklenmediğini gösterir.' },
      { baslik: '"İptal Et"', metin: 'Yasak ikonu ("İptal Et") sözleşmeyi iptal eder; neden yazmak isteğe bağlıdır ve iptal, "Geçmiş" penceresine ayrı bir satır olarak eklenir. İptal edilen sözleşme düzenlenemez ve uzatılamaz.' },
    ],
    ipuclari: [
      'Yeni sözleşme formundaki aylık bedel ve KDV oranları geçerli fiyat tanımından gelir. Formun altındaki "Kullanım faturası" bölümü ilk faturanın kesim ve son ödeme tarihini kaydetmeden önce gösterir.',
      'Eczane kartı değiştiğinde imzasız aktif taslaklar yenilenir. Eski SMS kodu geçersiz olur. İmzalı belgeler korunur.',
      'Ek-2 için kayıttan sonra "Teslim formu oluştur" işlemini kullanın.',
      'SMS ile onaylanan sözleşmenin bilgileri onaydan sonra değiştirilemez. Demo sözleşmenin toplam süresi uzatmalar dahil 30 günü aşamaz.',
      'Silinen sözleşme için yeni fatura kesilmez; belgeler, mevcut borçlar ve ödemeler korunur. Tarihleri eczanenin başka bir aktif sözleşmesiyle çakışan aktif sözleşme geri alınamaz.',
    ],
  },
  {
    key: 'abonelik-talepler',
    baslik: 'Sözleşme talepleri ve fiyat tanımları',
    ikon: 'fa-inbox',
    grup: 'Yönetim',
    roller: ['superadmin'],
    rota: '/admin/abonelik',
    ozet: 'Eczacıların gönderdiği yeni sözleşme, uzatma ve iptal talepleri "Talepler" sekmesinde sonuçlandırılır. Yeni sözleşmelerde önerilen aylık bedel ve KDV oranları "Fiyat Tanımları" penceresinden yönetilir.',
    nasil: [
      {
        soru: 'Yeni sözleşme talebi nasıl onaylanır?',
        adimlar: [
          '"Talepler" sekmesini açın.',
          'Durumu "Bekliyor" olan satırdaki onay işaretine ("Talebi onayla") basın.',
          '"Talebi Onayla — Sözleşme Oluştur" penceresindeki sözleşme formunu doldurun; tür ve demo süresi talepten, aylık bedel ve KDV oranları geçerli fiyat tanımından gelir.',
          '"Aktivasyon / Ek-2 İmza Tarihi" alanını mutlaka doldurun.',
          '"Onayla" düğmesine basın; sözleşme oluşturulur ve "Sözleşmeler" sekmesinde listelenir.',
        ],
      },
      {
        soru: 'Uzatma veya iptal talebi nasıl onaylanır?',
        adimlar: [
          'Bekleyen talebin satırındaki onay işaretine ("Talebi onayla") basın.',
          'Uzatma talebinde "Ek Ay" ve "Ek Gün" değerlerini kontrol edin; standart sözleşme ay, demo sözleşme gün olarak uzar.',
          'İptal talebinde uyarıyı okuyun: onayladığınızda ilgili sözleşme iptal edilir ve hizmet erişimi kapanır.',
          'Gerekirse "Açıklama / Not" yazıp "Onayla" düğmesine basın.',
        ],
      },
      {
        soru: 'Talep nasıl reddedilir?',
        adimlar: [
          'Bekleyen talebin satırındaki çarpı ikonuna ("Talebi reddet") basın.',
          '"Red Nedeni" alanına gerekçeyi yazın.',
          '"Reddet" düğmesine basın.',
        ],
      },
      {
        soru: 'Yeni fiyat tanımı nasıl eklenir?',
        adimlar: [
          'Sayfa başlığındaki etiket ikonuna ("Fiyat tanımlarını yönet") basın.',
          '"Aylık Abonelik Bedeli (TL)" ve "Aylık Cihaz Kira Bedeli (TL)" alanlarını doldurun.',
          '"Abonelik KDV Oranı" ve "Cihaz KDV Oranı" listelerinden oranları seçin.',
          '"Açma/Kapama Oranı (Aboneliğe göre %)" değerini girin; "Açma/Kapama Bedeli (Hesaplanan TL)" kendiliğinden hesaplanır.',
          '"Geçerlilik Başlangıcı" tarihini seçin, isterseniz "Açıklama" yazın.',
          '"Yeni Fiyat Tanımı Ekle" düğmesine basın.',
        ],
      },
      {
        soru: 'Fiyat tanımı nasıl silinir?',
        adimlar: [
          '"Fiyat Tanımları" penceresindeki "Tarihçe" tablosunda ilgili satırın çöp kutusu ikonuna ("Sil") basın.',
          'Onay penceresinde "Evet, Sil" düğmesine basın.',
        ],
      },
    ],
    maddeler: [
      { baslik: 'Menüdeki sayı', metin: 'Menüde Yönetim › Abonelik ve Ödeme satırının yanındaki sayı, karar bekleyen ("Bekliyor" durumundaki) talep sayısıdır. Aynı sayı, "Talepler" sekmesi açıldıktan sonra sekme adının yanında ve "Bekleyen Talep" kartında da görünür.' },
      { baslik: '"Tip"', metin: '"Yeni Sözleşme", "Uzatma" veya "İptal" yazar; onay penceresi talebin tipine göre değişir.' },
      { baslik: '"İstenen"', metin: 'Eczacının istediği süreyi gösterir: yeni sözleşmede ay ya da demo günü, uzatmada eklenecek ay veya gün.' },
      { baslik: '"Durum"', metin: '"Bekliyor", "Onaylandı" veya "Reddedildi" yazar. Onay ve red düğmeleri yalnızca "Bekliyor" durumundaki taleplerde görünür.' },
      { baslik: 'Geçerli fiyat tanımı', metin: 'Geçerlilik başlangıcı bugün veya daha önce olan en yeni kayıt geçerlidir. İleri tarihli bir kayıt, o tarih geldiğinde devreye girer.' },
      { baslik: 'Yeni sözleşmelere etkisi', metin: '"Yeni Sözleşme" formu ve yeni sözleşme talebinin onay formu, geçerli tanımdaki aylık bedel ve KDV oranlarıyla dolu gelir; formda değiştirebilirsiniz. Daha önce oluşturulmuş sözleşmelerin aylık bedeli ve KDV oranları değişmez.' },
      { baslik: '"Tarihçe"', metin: 'Eklenen tüm fiyat tanımlarını geçerlilik tarihi, bedeller ve KDV oranlarıyla listeler.' },
      { baslik: 'Erken fesih', metin: 'Erken fesih cezası fiyat tanımından alınmaz; sözleşmedeki 2–12 aylık kural uygulanır.' },
    ],
    ipuclari: [
      'Onaylanan veya reddedilen talepte karar sonradan değiştirilemez.',
      'Fiyat tanımları düzenlenemez; değişiklik için yeni bir tanım ekleyin. Silme işlemi kalıcıdır.',
      '"Geçerlilik Başlangıcı" boş bırakılamaz, bedeller sıfırdan küçük olamaz.',
    ],
  },
  {
    key: 'abonelik-faturalar',
    baslik: 'Faturalar ve tahsilatlar',
    ikon: 'fa-receipt',
    grup: 'Yönetim',
    roller: ['superadmin'],
    rota: '/admin/abonelik',
    ozet: '"Faturalar" sekmesinde kesilen faturaları bulur, tahsilat kaydeder, orijinal fatura PDF\'sini yükler ve hatalı faturaları düzeltirsiniz. "Ödemeler" sekmesi tahsilat kayıtlarını, geri alınanlarla birlikte gösterir.',
    nasil: [
      {
        soru: 'Fatura nasıl bulunur ve detayı nasıl görüntülenir?',
        adimlar: [
          '"Faturalar" sekmesinde "Eczane", "Başlangıç" ve "Bitiş" alanlarını doldurun; yalnızca açık borçlar için "Ödenmemişler" kutusunu işaretleyin.',
          'Büyüteç ikonuna ("Fatura filtrelerini uygula") basın.',
          'Satırdaki belge ikonuna ("Faturayı görüntüle") basın.',
          '"Fatura detayı" penceresinde kalemleri, toplamı ve "İşlem Geçmişi" bölümünü inceleyip "Kapat" düğmesine basın.',
        ],
      },
      {
        soru: 'Tahsilat nasıl kaydedilir ve geri alınır?',
        adimlar: [
          'Durumu "Bekliyor" veya "Gecikti" olan faturada onay işaretine ("Manuel tahsilat kaydet") basın.',
          '"Açıklama / Referans" alanına dekont numarası gibi bir bilgi yazıp "Ödendi Olarak İşaretle" düğmesine basın.',
          'Hatalı kaydı geri almak için aynı satırdaki geri al oku ikonuna ("Tahsilat kaydını geri al") basın.',
          '"İşlem nedeni" alanını doldurup "Tahsilat Kaydını Geri Al" düğmesine basın.',
        ],
      },
      {
        soru: 'Orijinal fatura PDF\'si nasıl eklenir veya değiştirilir?',
        adimlar: [
          'Fatura satırında eczane adının altındaki "PDF ekle" bağlantısına basın; PDF yüklüyse bağlantıda "PDF yüklendi" yazar.',
          '"Fatura detayı" penceresinde "PDF seç" (yüklü dosyayı değiştirmek için "Yeni PDF seç") düğmesine basıp dosyayı seçin.',
          'Dosya adını ve eczaneyi kontrol edip "PDF’yi kaydet" veya "PDF’yi değiştir" düğmesine basın.',
          'Yüklü dosyayı bilgisayarınıza almak için aynı pencerede "PDF indir" düğmesine basın.',
        ],
      },
      {
        soru: 'Manuel fatura nasıl oluşturulur?',
        adimlar: [
          '"Faturalar" sekmesinde "Manuel Fatura Ekle" düğmesine basın.',
          '"Sözleşme" alanında eczaneyi veya sözleşme numarasını arayıp seçin; "Fatura tipi" listesinden "Abonelik", "Cihaz" veya "Birleşik (abonelik + cihaz)" seçin.',
          '"Dönem" ve "Kesim ayı (ayın 15’i)" alanlarını seçin; "Son ödeme tarihi" aynı ayın 25\'i olarak kendiliğinden gelir.',
          'KDV hariç bedeli yazın, "KDV" ve "Tevkifat" oranlarını seçin; cihaz içeren faturada "Cihaz planı" da seçin.',
          'Alttaki "Ödenecek tutar" değerini kontrol edip "Faturayı Oluştur" düğmesine basın.',
        ],
      },
      {
        soru: 'Fatura nasıl iptal edilir?',
        adimlar: [
          'Fatura satırındaki yasak ikonuna ("Faturayı iptal et") basın.',
          '"İptal nedeni" alanını doldurup "Faturayı İptal Et" düğmesine basın.',
        ],
      },
      {
        soru: 'Fatura nasıl yeniden oluşturulur?',
        adimlar: [
          'Fatura satırındaki döngü oku ikonuna ("Faturayı yeniden oluştur") basın.',
          '"Eski tutar", "Yeni tutar" ve "Mevcut tahsilat" değerlerini karşılaştırın.',
          '"İşlem nedeni" alanını doldurup "Faturayı Yeniden Oluştur" düğmesine basın.',
        ],
      },
    ],
    maddeler: [
      { baslik: '"Durum"', metin: '"Bekliyor" ödenmemiş, "Gecikti" son ödeme tarihi geçmiş, "Ödendi" tahsil edilmiş, "İptal" iptal edilmiş faturadır. "Manuel" etiketi faturanın elle oluşturulduğunu gösterir.' },
      { baslik: 'Tarih filtresi', metin: '"Faturalar" sekmesinde "Başlangıç" ve "Bitiş" son ödeme tarihine, "Ödemeler" sekmesinde ödeme tarihine göre süzer. Çarpı ikonu filtreleri temizler.' },
      { baslik: 'Yeniden oluşturma', metin: 'Mevcut kalemler güncel sözleşme ve cihaz bedelleriyle yeniden hesaplanır; fatura numarası, dönem, son ödeme tarihi ve taksit sırası korunur. Manuel faturalarda bu işlem yoktur; iptal edilmiş bir fatura yeniden oluşturulursa tekrar geçerli olur.' },
      { baslik: 'Tahsilatı olan fatura', metin: 'Yeni tutar mevcut tahsilattan farklıysa yeniden oluşturma düğmesi çalışmaz. Önce tahsilat kaydını geri alın, faturayı yeniden oluşturun, ardından doğru tahsilatı kaydedin.' },
      { baslik: 'İptal ve silme', metin: 'İptal edilen fatura borçtan çıkar ve eczacıya gösterilmez. İptalden sonra satırda çöp kutusu ikonu ("Faturayı sil") belirir; silinen fatura listeden kalkar ama arşivde saklanır.' },
      { baslik: '"Ödemeler" sekmesi', metin: '"Tahsilat Geçmişi" her ödemeyi tarihi, eczanesi, faturası, tutarı, yöntemi ve "Geçerli" ya da "Geri alındı" durumuyla listeler. Üstteki özet, listelenen kayıtlar için "Geçerli tahsilat" toplamını, "Geçerli ödeme" ve "Geri alınan" kayıt sayılarını verir.' },
      { baslik: 'Excel', metin: '"Ödemeler" sekmesindeki Excel ikonu ("Ödemeleri Excel\'e aktar") o an listelenen ödemeleri dosya olarak indirir. Bu ekranda Excel\'e aktarma yalnızca ödemeler için vardır.' },
      { baslik: '"Bu dönemin faturalarını oluştur"', metin: 'Sayfa başlığındaki fatura ikonu, kesim zamanı gelmiş faturaları oluşturur ve kaç yeni fatura kesildiğini bildirir.' },
    ],
    ipuclari: [
      'İptal, silme, yeniden oluşturma ve tahsilatı geri alma işlemlerinde neden yazmak zorunludur. Neden, işlemi yapan kişi ve önceki/sonraki tutar "Fatura detayı" penceresindeki "İşlem Geçmişi" bölümünde saklanır.',
      'Tahsilat kaydı faturanın tamamı için oluşturulur. Faturayı iptal etmek veya tahsilatı geri almak bankadan para iadesi yapmaz.',
      'Orijinal fatura olarak yalnızca PDF yüklenebilir; dosya en fazla 10 MB olabilir. Kaydedilen PDF\'yi eczane indirebilir; fatura yeniden oluşturulursa eski PDF arşivlenir ve yenisini yüklemeniz gerekir.',
      'Manuel fatura yalnızca aktif standart sözleşmeler için oluşturulur. İptal penceresindeki "Ardından bu dönem için manuel fatura formunu aç" kutusu, formu iptal edilen faturanın bilgileriyle açar.',
    ],
  },
];
