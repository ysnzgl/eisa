/**
 * Yardım konuları — Eczacı Paneli (eczacı menüsündeki tüm ekranlar).
 * Şema ve yazım kuralları: docs/ai/09-yardim-sistemi.md
 */
export const ECZACI_KONULARI = [
  {
    key: 'eczaci-ana-sayfa',
    baslik: 'Ana Sayfa',
    ikon: 'fa-house',
    grup: 'Eczacı Paneli',
    roller: ['pharmacist'],
    rota: '/pharmacist',
    ozet: 'Eczanenizin özet ekranı. Kiosklarınızın durumunu, günlük işlem ve satış sayılarını ve eczaneler arasındaki sıranızı tek bakışta görürsünüz.',
    nasil: [
      {
        soru: 'Belirli bir günün işlemlerine nasıl bakılır?',
        adimlar: [
          'Aylık ya da haftalık grafiğin üstündeki ok düğmeleriyle ("Önceki ay", "Sonraki ay", "Önceki hafta", "Sonraki hafta") dönemi seçin.',
          'Grafikte bakmak istediğiniz günün çubuğuna tıklayın.',
          '"Kiosk Hareketleri" ekranı o günün kayıtlarıyla açılır.',
          'Etkileşim grafiğinden gittiyseniz liste yalnızca sonucu girilmemiş kayıtları gösterir; hepsini görmek için "Sadece bekleyenler" işaretini kaldırın.',
        ],
      },
      {
        soru: 'Kayıtlar Excel\'e nasıl indirilir?',
        adimlar: [
          'Sayfanın üstündeki "Excel İndir" düğmesinin üzerine gelin.',
          'Açılan listeden "Oturumlar", "Satışlar" veya "Gösterimler" seçeneğine tıklayın; dosya bilgisayarınıza iner.',
        ],
      },
      {
        soru: 'PDF rapor nasıl alınır?',
        adimlar: [
          '"PDF Rapor" düğmesine basın.',
          'İsterseniz "Dönem Başlangıcı" ve "Dönem Bitişi" tarihlerini seçin; boş bırakırsanız tüm zamanların verisi kullanılır.',
          '"Raporu Oluştur & Aç" düğmesine basın.',
          'Önizlemeden raporu yazdırın veya “PDF indir” ile kaydedin.',
        ],
      },
    ],
    maddeler: [
      { baslik: 'Üstteki kartlar', metin: '"Kiosk Sayısı", "Aktif Kategori", "Toplam İşlem", "Bugünkü İşlem" ve "Yayındaki Kampanya" sayılarını gösterir. "Kiosk Sayısı" veya "Toplam İşlem" kartına tıklarsanız "Kiosk Hareketleri" açılır.' },
      { baslik: 'Aylık ve haftalık grafikler', metin: 'Etkileşim grafikleri her günün QR işlemlerini "Bekleyen", "Satış Yapılan" ve "Satış Yapılmayan" olarak ayırır. Satış grafikleri her gün için "Önerilen" ve "Satılan" sayılarını gösterir.' },
      { baslik: 'Eczaneler Arasındaki Yeriniz', metin: 'Etkileşim ve satışta tüm eczaneler içinde kaçıncı sırada olduğunuzu, kendi sayınızı ve liderin sayısını gösterir. Diğer eczanelerin adı ve bilgileri görünmez.' },
      { baslik: 'Satış Özeti', metin: '"Başlangıç" ve "Bitiş" tarihlerini seçtiğinizde "Satış Sayısı" ve "En Çok Satılan Etken Madde" kartları o tarihlere göre kendiliğinden güncellenir.' },
      { baslik: 'Kiosk Durumları', metin: 'Her kioskun durumunu ("Çevrimiçi", "Yavaş", "Çevrimdışı"), aktif olup olmadığını ve "Son Bağlantı" zamanını listeler.' },
      { baslik: 'Sponsor şeridi', metin: 'Panelin en üstünde sırayla değişen sponsor görselleridir ve her ekranda görünür. Yayında sponsor görseli yoksa şerit hiç çıkmaz.' },
      { baslik: 'Bekleme ekranı', metin: 'Panele 90 saniye dokunulmazsa sponsor görseli ekranı kaplar. Fareyi oynatın, bir tuşa basın ya da ekrana dokunun; kaldığınız yerden devam edersiniz. Açık bir pencere varken bekleme ekranı çıkmaz.' },
    ],
    ipuclari: [
      'Sayfa 30 saniyede bir kendiliğinden yenilenir; hemen güncellemek için "Yenile" düğmesine basın.',
      'PDF önizlemesini ayrı bir sekmede görmek için “Yeni sekmede aç” düğmesini kullanın.',
    ],
  },
  {
    key: 'eczaci-kiosk-hareketleri',
    baslik: 'Kiosk Hareketleri',
    ikon: 'fa-display',
    grup: 'Eczacı Paneli',
    roller: ['pharmacist'],
    rota: '/pharmacist/kiosk-activities',
    ozet: 'Kiosklarınızda yapılan işlemlerin kaydı: hasta oturumları, satışlar, kampanya gösterimleri ve cihaz olayları. Geçmişe bakabilir, sonucu girilmemiş oturumları buradan da tamamlayabilirsiniz.',
    nasil: [
      {
        soru: 'Kayıtlar nasıl filtrelenir?',
        adimlar: [
          '"QR / Oturum İşlemleri", "Satışlar" veya "Kampanya Gösterimleri" sekmesini açın.',
          '"Filtreler" bölümünde "Kiosk", "Başlangıç" ve "Bitiş" alanlarını doldurun.',
          '"QR / Oturum İşlemleri" sekmesinde isterseniz "Durum", "İşlem Türü" ve "Hassas Konu" da seçin.',
          '"Filtrele" düğmesine basın.',
          'Tüm seçimleri sıfırlamak için "Temizle" düğmesine basın.',
        ],
      },
      {
        soru: 'Bir oturumun ayrıntısına nasıl bakılır?',
        adimlar: [
          'Satırın sonundaki "Detay" düğmesine basın.',
          '"QR Oturum Detayı" penceresinde hastanın yanıtlarını ve önerilen etken maddeleri inceleyin.',
          'Sonuç daha önce girilmişse pencereyi X düğmesiyle ya da "Kapat" ile kapatın.',
          'Sonuç girilmemişse "EVET - Satış Yaptım" veya "HAYIR -Satış Yapmadım" düğmesiyle sonucu kaydedin; pencere kendiliğinden kapanır.',
        ],
      },
      {
        soru: 'Liste Excel\'e nasıl indirilir?',
        adimlar: [
          'İndirmek istediğiniz sekmeyi açın; gerekiyorsa kiosk ve tarih seçin.',
          'Sayfanın üstündeki "Excel İndir" düğmesine basın.',
        ],
      },
    ],
    maddeler: [
      { baslik: 'QR / Oturum İşlemleri', metin: 'Hastaların kioskta başlattığı oturumlar. Her satırda QR kodu, kiosk, tür, durum ve danışma sonucu yer alır.' },
      { baslik: 'Satışlar', metin: 'Satışla sonuçlanan oturumlar. "Etken Maddeler" sütununda onay işaretli olanlar satılan etken maddelerdir; en üstteki "Toplam" satırı önerilen ve satılan sayılarını verir.' },
      { baslik: 'Kampanya Gösterimleri', metin: 'Kiosk ekranında hangi kampanyanın ne zaman ve kaç saniye gösterildiğini listeler.' },
      { baslik: 'Kiosk Olayları', metin: 'Kiosk cihazından gelen olay ve uyarı kayıtlarıdır; olayın türü, önemi ve mesajı görünür.' },
      { baslik: 'Durum', metin: '"Tamamlandı": hasta kioskta işlemi bitirdi. "Terk Edildi": hasta işlemi yarıda bıraktı. "Süresi Doldu": işlem bitti ama danışma sonucu zamanında girilmedi.' },
      { baslik: 'Danışma', metin: 'Yeşil onay satış yapıldığını, kırmızı onay satış yapılmadığını gösterir. "Okutuldu" kaydın açıldığını ama sonucun girilmediğini, "Bekliyor" kaydın henüz hiç açılmadığını belirtir.' },
      { baslik: 'Hassas', metin: 'Uyarı üçgeni, hastanın konuyu kalabalık içinde söylemek istemediğini gösterir.' },
    ],
    ipuclari: [
      'Ekran ilk açıldığında "Sadece bekleyenler" işaretlidir; yalnızca sonucu girilmemiş oturumlar listelenir. Tüm oturumları görmek için bu işareti kaldırın. "Temizle" düğmesi işareti geri getirir.',
      'Sonucu girilmemiş bir oturumun "Detay" penceresi, sonuç kaydedilmeden kapatılamaz.',
      '"Kiosk Olayları" sekmesinde "Excel İndir" düğmesi yoktur.',
    ],
  },
  {
    key: 'eczaci-qr-okutma',
    baslik: 'QR Okutma',
    ikon: 'fa-qrcode',
    grup: 'Eczacı Paneli',
    roller: ['pharmacist'],
    rota: '/pharmacist/qr',
    ozet: 'Hastanın kioskta aldığı QR kodunu okutup verdiği yanıtları ve önerilen etken maddeleri gördüğünüz, ardından satış sonucunu kaydettiğiniz ekran.',
    nasil: [
      {
        soru: 'Hastanın kodu nasıl okutulur veya yazılır?',
        adimlar: [
          'Soldaki menüden "QR Okutma" ekranını açın; imleç "Hasta QR Kodu" alanında hazır bekler.',
          'Kodu barkod okuyucuyla okutun ya da 8 veya 9 karakterli kodu elle yazın.',
          '9 karakterli geçerli bir kod girilince sorgu kendiliğinden başlar.',
          'Sorgu başlamazsa Enter\'a ya da "Sorgula" düğmesine basın.',
          'Kod bulunursa "QR Oturum Detayı" penceresi açılır.',
        ],
      },
      {
        soru: 'Hastanın yanıtları ve önerilen etken maddeler nasıl okunur?',
        adimlar: [
          'Pencerenin üstünde oturumun tarihini ve QR kodunu kontrol edin.',
          '"Hassas Konu" uyarısı varsa hasta bu konuyu kalabalık içinde söylemek istememiştir; buna göre davranın.',
          '"Yaş Aralığı", "Cinsiyet", "Şikayet Tipi" ve "Kategori" bilgilerine bakın.',
          '"Soru ve Cevaplar" bölümünde hastanın kioskta verdiği yanıtları okuyun.',
          '"Kiosk Tarafından Önerilen Etken Maddeler" bölümünde kioskun önerdiği etken maddeleri görün.',
        ],
      },
      {
        soru: 'Satış yapıldıysa sonuç nasıl kaydedilir?',
        adimlar: [
          'Önerilenler arasından sattığınız etken maddelere tıklayarak işaretleyin; hepsi için "Tümünü Seç" düğmesine basın.',
          'Önerilmeyen bir etken madde sattıysanız "Diğer Etken Madde Ekle" alanına adını yazıp listeden seçin.',
          'İsterseniz "Danışma Notu (Opsiyonel)" alanına hastaya verdiğiniz tavsiyeyi yazın.',
          '"EVET - Satış Yaptım" düğmesine basın.',
          'Pencere kapanır; imleç yeni kod için "Hasta QR Kodu" alanına döner.',
        ],
      },
      {
        soru: 'Satış yapılmadıysa sonuç nasıl kaydedilir?',
        adimlar: [
          'Hiçbir etken madde işaretli olmasın; işaretliyse "Temizle" düğmesine basın.',
          'İsterseniz "Danışma Notu (Opsiyonel)" alanına not yazın.',
          '"HAYIR -Satış Yapmadım" düğmesine basın.',
        ],
      },
      {
        soru: '"Satış yapılmadı" kaydı sonradan satışa nasıl çevrilir?',
        adimlar: [
          '"Son 10 İşlem" bölümündeki "Satış Yapılmadı" sütununda ilgili kayda tıklayın; listede yoksa kodu yeniden okutun.',
          'Açılan pencerede sattığınız etken maddeleri işaretleyin veya danışma notu yazın.',
          '"EVET - Satış Yaptım" düğmesine basın.',
          'Değişiklik yapmayacaksanız pencereyi X düğmesiyle ya da "Kapat" ile kapatın.',
        ],
      },
    ],
    maddeler: [
      { baslik: 'Pencere neden kapanmıyor?', metin: 'Sonucu girilmemiş bir kayıt açıkken pencerede X ve "Kapat" düğmesi görünmez. Her danışmanın sonucu kayda geçsin diye önce "EVET - Satış Yaptım" ya da "HAYIR -Satış Yapmadım" seçilmelidir.' },
      { baslik: 'Yarım kalan danışma', metin: 'Sonuç girilmeden yeni bir kod sorgulanamaz. Sayfayı yenileseniz bile aynı pencere yeniden açılır.' },
      { baslik: 'Son 10 Bekleyen', metin: 'Sonucu henüz girilmemiş son 10 oturumu gösterir; bir satıra tıklayınca kayıt açılır. "Okutuldu" etiketi, kaydın daha önce açıldığını ama sonucunun girilmediğini belirtir.' },
      { baslik: 'Son 10 İşlem', metin: 'Sonucu en son girilen 10 kaydı "Satış Yapıldı" ve "Satış Yapılmadı" sütunlarına ayırır. Bir kayda tıklayınca ayrıntısı açılır.' },
      { baslik: 'Sponsorlu Ürünler', metin: 'Pencerede "Sponsorlu" etiketiyle gösterilen ürün kutularıdır. Üründe kioskun önerdiği bir etken madde varsa kutuda o etken maddenin adı onay işaretiyle yazılır.' },
      { baslik: 'Ürün kutusunu büyütme', metin: 'Kutuya tıklayınca ürün görseli büyür ve "İçerdiği etken maddeler" listelenir; kioskun önerdikleriyle eşleşenler işaretlidir. X düğmesiyle kapatın; bu işlem satış kaydını etkilemez.' },
      { baslik: 'Danışma Tamamlandı', metin: 'Sonucu girilmiş kayıtlarda eczacı notu, sonucu kimin ne zaman girdiği ve satışın yapılıp yapılmadığı görünür. Eczacının eklediği etken maddeler "Eczacı Ekledi" etiketiyle ayrıca listelenir.' },
    ],
    ipuclari: [
      'Satış kaydederken en az bir etken madde seçmeli ya da danışma notu yazmalısınız; "Özel Danışmanlık" oturumlarında bu şart aranmaz.',
      'Etken madde seçiliyken "HAYIR -Satış Yapmadım" kabul edilmez.',
      'Satış yapıldı olarak kaydedilen sonuç sonradan değiştirilemez; yalnızca satış yapılmadı kaydı satışa çevrilebilir.',
      '"QR koduna ait oturum bulunamadı." uyarısı, kodun yanlış yazıldığını ya da eczanenize ait olmadığını gösterir. Kodu küçük harfle de yazabilirsiniz.',
    ],
  },
  {
    key: 'eczaci-hesabim',
    baslik: 'Hesabım ve Ödemeler',
    ikon: 'fa-file-invoice-dollar',
    grup: 'Eczacı Paneli',
    roller: ['pharmacist'],
    rota: '/pharmacist/hesabim',
    ozet: 'Sözleşmenizi, faturalarınızı ve ödemelerinizi takip ettiğiniz ekran. Sözleşmeyi buradan onaylar, ödeme bilgilerini görür ve yeni sözleşme, uzatma ya da iptal talebi gönderirsiniz.',
    nasil: [
      {
        soru: 'Sözleşme nasıl görüntülenir ve onaylanır?',
        adimlar: [
          'Sayfanın üstündeki "Sözleşmeyi Görüntle ve Onayla" düğmesine basın; onay beklemiyorsa düğmenin adı "Sözleşmemi Görüntle" olur.',
          '"Sözleşmem" penceresinde "Ana Sözleşme ve Ek-1" metnini okuyun; teslim tutanağı için "Ek-2 Teslim Tutanağı" düğmesine basın.',
          '"Ana Sözleşme ve Ek-1" görünümünde, metnin altındaki "Önemli hükümleri okudum, anladım ve kabul ediyorum (Ek-1 Bölüm J)." kutusunu işaretleyin.',
          '"SMS Kodu Gönder" düğmesine basın; kod kayıtlı cep telefonunuza gelir.',
          'Gelen 6 haneli kodu yazıp "SMS Koduyla Onayla" düğmesine basın.',
          'Sözleşmenizde SMS adımı çıkmıyorsa bunun yerine "Okudum, Anladım, Onaylıyorum" düğmesine basın.',
        ],
      },
      {
        soru: 'Fatura nasıl ödenir?',
        adimlar: [
          '"Faturalarım" tablosunda durumu "Bekliyor" veya "Gecikti" olan faturanın satırındaki "Ödeme Bilgileri" düğmesine basın.',
          'Açılan pencerede banka, hesap sahibi ve IBAN bilgilerini görün.',
          'Bankanızdan bu hesaba EFT veya havale yapın; açıklamaya pencerede yazan "Fatura No" bilgisini ekleyin.',
          'Pencereyi "Kapat" ile kapatın. Ödemeniz doğrulandıktan sonra hesabınıza işlenir.',
        ],
      },
      {
        soru: 'Fatura PDF\'i nasıl indirilir?',
        adimlar: [
          '"Faturalarım" tablosunda faturanın "Orijinal fatura" sütunundaki "PDF indir" düğmesine basın.',
          'Sütunda "Yüklenmedi" yazıyorsa o faturanın PDF\'i henüz eklenmemiştir.',
        ],
      },
      {
        soru: 'Sözleşme talebi (yeni, uzatma, iptal) nasıl oluşturulur?',
        adimlar: [
          'Sayfanın üstünden "Uzatma Talebi" veya "İptal Talebi" düğmesine basın; aktif sözleşmeniz yoksa "Yeni Sözleşme Talebi" düğmesi çıkar.',
          'Yeni sözleşmede "Süre" alanını, uzatmada "Ek Ay" alanını (demo sözleşmede "Ek Gün") doldurun.',
          'İptal talebinde penceredeki uyarıyı ve varsa "Erken İptal Cezası" tutarını okuyun.',
          '"Açıklama / Neden" alanına notunuzu yazıp "Talep Gönder" düğmesine basın; talebiniz yönetici onayına gider.',
          'Sonucu "Sözleşme Taleplerim" tablosundaki "Durum" sütunundan izleyin.',
        ],
      },
    ],
    maddeler: [
      { baslik: 'Kısıtlı panel', metin: 'Aktif sözleşmeniz yoksa, sözleşmeniz onaylanmamışsa ya da gecikmiş ödemeniz varsa menüde yalnızca "Hesabım ve Ödemeler" kalır; diğer ekranlara girilemez. Sayfanın üstündeki "Paneliniz kısıtlı." uyarısı nedenini yazar.' },
      { baslik: 'Kısıt nasıl kalkar?', metin: 'Sözleşmeniz yoksa yeni sözleşme talebi gönderin, sözleşme onay bekliyorsa onaylayın, ödemeniz gecikmişse ödemenizi tamamlayın.' },
      { baslik: 'Fatura durumları', metin: '"Bekliyor": ödeme bekleniyor. "Gecikti": son ödeme tarihi geçti. "Ödendi": ödeme işlendi.' },
      { baslik: 'Yazdır / PDF', metin: '"Sözleşmem" penceresindeki bu düğme sözleşmeyi pencerenin içinde PDF olarak açar. "PDF’yi aç" ile yeni sekmede açabilir, "Metne dön" ile metne dönebilirsiniz.' },
    ],
    ipuclari: [
      'SMS kodu 5 dakika geçerlidir. Yeni kod istemek için düğmedeki geri sayımın bitmesini bekleyin.',
      'Bekleyen bir talebiniz varken yeni talep oluşturulamaz; sayfanın üstünde "Bekleyen talebiniz inceleniyor" yazar.',
      'Bu ekrandan kredi kartıyla ödeme alınmaz; ödeme EFT veya havale ile yapılır.',
      'İptal talebi onaylanırsa hizmet erişiminiz kapanır.',
    ],
  },
  {
    key: 'eczaci-destek',
    baslik: 'Görüş ve Destek',
    ikon: 'fa-headset',
    grup: 'Eczacı Paneli',
    roller: ['pharmacist'],
    rota: '/pharmacist/destek',
    ozet: 'e-isa ekibine görüş, öneri ve sorun bildirdiğiniz ekran. Taleplerinizin durumunu ve gelen yanıtları buradan izlersiniz.',
    nasil: [
      {
        soru: 'Yeni talep nasıl oluşturulur?',
        adimlar: [
          '"Yeni Talep" düğmesine basın.',
          '"Talep Türü" ve "İlgili Alan" seçin.',
          '"Alt Konu" seçin; bu liste seçtiğiniz alana göre dolar.',
          'Alan kioskla ilgiliyse çıkan "İlgili Kiosk" alanından kioskunuzu seçin.',
          '"Açıklama" alanına talebinizi ayrıntılı yazın.',
          '"Talebi Gönder" düğmesine basın.',
        ],
      },
      {
        soru: 'Talebin durumu ve gelen yanıt nasıl görülür?',
        adimlar: [
          '"Taleplerim" listesinde talebin "Durum" ve "Son Hareket" sütunlarına bakın.',
          'Ayrıntı için satıra tıklayın.',
          'Açılan pencerede yazışmayı okuyun; "e-isa Destek" etiketli iletiler destek ekibinin yanıtlarıdır.',
          'Pencereyi X düğmesiyle kapatın.',
        ],
      },
      {
        soru: 'Talebe nasıl yanıt yazılır?',
        adimlar: [
          'Talebin satırına tıklayıp pencereyi açın.',
          '"Yanıtınız" alanına iletinizi yazın.',
          '"Gönder" düğmesine basın.',
        ],
      },
    ],
    maddeler: [
      { baslik: 'Açık / Kapalı / Tümü', metin: '"Taleplerim" başlığının yanındaki bu düğmeler listeyi süzer. Ekran ilk açıldığında "Açık" seçilidir; kapanmış talepler için "Kapalı" düğmesine basın.' },
      { baslik: 'Sütunlar', metin: '"No" talep numarasını, "Açan" talebi oluşturan kişiyi, "Son Hareket" talepteki son işlemin zamanını gösterir.' },
      { baslik: 'İlgili Kiosk', metin: 'Yalnızca kioskla ilgili bir alan seçildiğinde çıkar. Birden fazla kioskunuz varsa ve konu kiosk cihazıyla ilgiliyse alan yıldızla işaretlenir.' },
    ],
    ipuclari: [
      '"Talep Türü", "İlgili Alan", "Alt Konu" ve "Açıklama" zorunludur.',
      'Açıklama ve yanıt en fazla 1000 karakter olabilir.',
      'Kapatılmış talebe yanıt yazılamaz; pencerede "Bu talep kapatılmıştır." yazar.',
    ],
  },
  {
    key: 'eczaci-duyurular',
    baslik: 'Duyurular',
    ikon: 'fa-bullhorn',
    grup: 'Eczacı Paneli',
    roller: ['pharmacist'],
    rota: '/pharmacist/announcements',
    ozet: 'Eczaneniz için bugün geçerli olan genel duyuruları okuduğunuz ekran. Okunmamış duyurular ve nöbet hatırlatmaları ayrıca panele girişte açılan pencerede gösterilir.',
    nasil: [
      {
        soru: 'Duyurular nasıl okunur ve okundu olarak işaretlenir?',
        adimlar: [
          'Soldaki menüden "Duyurular" ekranını açın.',
          'Duyurunun başlığını ve metnini okuyun.',
          'Duyurunun yanındaki "Okudum" düğmesine basın.',
          'Duyuru soluk görünür ve üzerinde "Okundu" yazar.',
        ],
      },
      {
        soru: 'Girişte açılan duyuru penceresi nasıl kapatılır?',
        adimlar: [
          'Penceredeki duyuruyu okuyun.',
          '"Genel Duyuru" ise "Okudum" düğmesine basın.',
          'Okunmamış başka duyuru varsa sıradaki açılır; hepsi bitince pencere kapanır.',
        ],
      },
      {
        soru: 'Nöbet hatırlatması geldiğinde ne yapılır?',
        adimlar: [
          '"Sistem Duyurusu" etiketli pencerede metni okuyun.',
          'Nöbet günlerinizi girmek için "Nöbet Günlerini Gir" düğmesine basın; "Nöbet Takvimi" ekranı açılır.',
          'O ay nöbetiniz yoksa "Bu Ay Nöbetim Yok" düğmesine basın.',
          'Daha sonra ilgilenmek için "Bugün İçin Okudum" düğmesine basın; hatırlatma o gün bir daha çıkmaz.',
        ],
      },
    ],
    maddeler: [
      { baslik: 'Önem etiketleri', metin: '"Bilgilendirme", "Uyarı" ve "İşlem gerekli" etiketleri duyurunun önemini gösterir.' },
      { baslik: 'Genel Duyuru', metin: 'Yöneticinin gönderdiği duyurudur; hem giriş penceresinde hem "Duyurular" ekranında görünür.' },
      { baslik: 'Sistem Duyurusu', metin: 'Nöbet günlerini girmek gibi sizden bir işlem bekleyen hatırlatmadır; yalnızca giriş penceresinde çıkar.' },
      { baslik: 'Okundu', metin: 'Okundu olarak işaretlenen duyuru listede kalır, ancak soluk gösterilir.' },
    ],
    ipuclari: [
      'Giriş penceresinde X düğmesi yoktur; pencere yalnızca üzerindeki düğmelerden biriyle kapanır.',
      'Listeyi güncellemek için "Yenile" düğmesine basın.',
    ],
  },
  {
    key: 'eczaci-kiosk-sesleri',
    baslik: 'Kiosk Sesleri',
    ikon: 'fa-volume-high',
    grup: 'Eczacı Paneli',
    roller: ['pharmacist'],
    rota: '/pharmacist/sesler',
    ozet: 'Kendi seslerinizi yükleyip eczanenizdeki tüm kiosklarda çaldırdığınız ekran. En fazla 5 ses ekleyebilir, her birinin hangi saatler arasında kaç kez çalacağını ayrı ayrı seçebilirsiniz.',
    nasil: [
      {
        soru: 'Yeni ses nasıl eklenir?',
        adimlar: [
          'Sayfanın üstündeki "Ses Ekle" düğmesine basın.',
          '"Ses dosyası" alanından dosyanızı seçin; isterseniz "Ad" alanını değiştirin.',
          '"Ne zaman çalsın?" bölümünden bir seçenek işaretleyin.',
          'Belirli saatlerde çalacaksa "Günler" bölümünden günleri, "Hangi saatler arasında, kaç kez?" bölümünden saat aralığını ve kaç kez çalacağını seçin.',
          'Altta yazan çalma saatlerini kontrol edip "Kaydet" düğmesine basın.',
        ],
      },
      {
        soru: 'Kaç kez çalacağı nasıl seçilir?',
        adimlar: [
          'Aralığın başlangıç ve bitiş saatini seçin; örneğin 09:00 – 19:00.',
          'Yanındaki listeden kaç kez çalacağını seçin; örneğin "5 kez". Bu ses 09:00, 11:00, 13:00, 15:00 ve 17:00\'de çalar.',
          'Günün başka saatlerinde de çalması için "Aralık Ekle" düğmesine basın.',
        ],
      },
      {
        soru: 'Sesin çalma planı nasıl değiştirilir?',
        adimlar: [
          'Sesin kartındaki kalem ikonuna ("Düzenle") basın.',
          'Günleri, aralıkları veya kaç kez çalacağını değiştirin.',
          '"Kaydet" düğmesine basın.',
        ],
      },
      {
        soru: 'Bir ses geçici olarak nasıl susturulur?',
        adimlar: [
          'Sesin kartındaki "Duraklat" düğmesine basın; ses silinmez, yalnızca çalmaz.',
          'Yeniden çalması için "Devam Ettir" düğmesine basın.',
        ],
      },
      {
        soru: 'Ses nasıl silinir?',
        adimlar: [
          'Sesin kartındaki çöp kutusu ikonuna ("Sil") basın.',
          'Açılan pencerede "Evet, Sil" düğmesine basın.',
        ],
      },
    ],
    maddeler: [
      { baslik: 'Seçtiğim saat aralıklarında', metin: 'Ses yalnızca seçtiğiniz gün ve aralıklarda çalar. Çalmalar aralığa eşit dağıtılır.' },
      { baslik: 'Diğer seslerle karışık', metin: 'Ses, kiosk boştayken aralıklarla çalan diğer seslerin arasına girer. Çalma saatleri kioskunuzun genel ses ayarına bağlıdır.' },
      { baslik: 'İkisi birden', metin: 'Ses hem seçtiğiniz aralıklarda hem de diğer seslerin arasında çalar.' },
      { baslik: 'Kiosk o sırada kullanılıyorsa', metin: 'Ses bekler ve kiosk ilk boş kaldığında çalar. 30 dakika içinde boş kalmazsa o çalma atlanır.' },
      { baslik: 'O sırada başka ses çalıyorsa', metin: 'Çalan sesin bitmesi beklenir, ardından sizin sesiniz çalar.' },
      { baslik: 'Engellendi', metin: 'Yönetici sesi durdurmuştur; gerekçesi kartta yazar. Engeli yalnızca yönetici kaldırabilir.' },
      { baslik: 'Yönetici ekledi', metin: 'Ses sizin adınıza yönetici tarafından eklenmiştir. Düzenleyebilir, duraklatabilir veya silebilirsiniz.' },
    ],
    ipuclari: [
      'Bir ses saatte en fazla 2 kez çalar. Bu yüzden 1 saatlik aralıkta en fazla 2, 2 saatlik aralıkta en fazla 4 kez seçilebilir.',
      'Aynı sesin iki çalması arasında en az 30 dakika olur; geciken bir çalma sonrakini de biraz erteleyebilir.',
      'Aralığın bitiş saatinde ses çalmaz: 07:00 – 08:00 arasında "1 kez" seçilirse ses yalnızca 07:00\'de çalar.',
      'Bir ses için en fazla 6 aralık eklenebilir ve aralıklar çakışamaz.',
      'Ses dosyası MP3, WAV veya OGG olmalı ve 20 MB\'ı geçmemelidir.',
      'Değişiklikler kiosklara bir sonraki güncellemede ulaşır; bu genellikle 15 dakika kadar sürer.',
      'Çalan ses ekrana dokunulunca susar ve kiosk boş kalınca baştan çalar; üç kez kesilirse o çalma için yeniden denenmez.',
      'Dosyanın kendisi değiştirilemez; yeni kayıt için eskisini silip yenisini ekleyin. Silinen ses geri alınamaz.',
    ],
  },
  {
    key: 'eczaci-nobet-takvimi',
    baslik: 'Nöbet Takvimi',
    ikon: 'fa-calendar-days',
    grup: 'Eczacı Paneli',
    roller: ['pharmacist'],
    rota: '/pharmacist/duty',
    ozet: 'Eczanenizin nöbet günlerini ay ay bildirdiğiniz ekran. Günleri takvimden seçer ya da o ay nöbetiniz olmadığını belirtirsiniz.',
    nasil: [
      {
        soru: 'Nöbet günleri nasıl girilir?',
        adimlar: [
          'Soldaki menüden "Nöbet Takvimi" ekranını açın.',
          'Sayfanın üstündeki ay alanından ayı seçin.',
          'Takvimde nöbetçi olduğunuz günlere tıklayın; seçilen günde "Nöbet" yazar.',
          'Yanlış seçtiğiniz güne yeniden tıklayarak seçimi kaldırın.',
          '"Kaydet" düğmesine basın.',
        ],
      },
      {
        soru: 'O ay nöbet olmadığı nasıl bildirilir?',
        adimlar: [
          'Sayfanın üstündeki ay alanından ayı seçin.',
          '"Bu Ay Nöbetim Yok" düğmesine basın; seçili günler silinir ve takvimden gün seçilemez.',
          '"Kaydet" düğmesine basın.',
          'Vazgeçmek için "Bu Ay Nöbetim Yok" düğmesine yeniden basın, günleri seçip kaydedin.',
        ],
      },
      {
        soru: 'Hatırlatma penceresinden nöbet nasıl bildirilir?',
        adimlar: [
          'Girişte açılan hatırlatmada "Nöbet Günlerini Gir" düğmesine basın; takvim ilgili ayla açılır.',
          'Günleri seçip "Kaydet" düğmesine basın.',
          'O ay nöbetiniz yoksa pencerede doğrudan "Bu Ay Nöbetim Yok" düğmesine basın; bilgi hemen kaydedilir.',
        ],
      },
    ],
    maddeler: [
      { baslik: 'Nöbet', metin: 'Kırmızı ve üzerinde "Nöbet" yazan günler nöbet günü olarak seçilmiştir.' },
      { baslik: 'Soluk günler', metin: 'Geçmiş günler soluk görünür ve seçilemez.' },
    ],
    ipuclari: [
      'Seçimler "Kaydet" düğmesine basılmadan kaydedilmez. Kaydetmeden ayı değiştirirseniz yaptığınız seçimler kaybolur.',
      'Geçmiş aylar görüntülenebilir ama değiştirilemez; "Kaydet" düğmesi pasif olur.',
      'Geçmiş bir gün nöbet olarak kayıtlıysa o ay için "Bu Ay Nöbetim Yok" seçilemez.',
    ],
  },
];
