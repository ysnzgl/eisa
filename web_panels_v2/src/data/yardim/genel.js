/**
 * Yardım konuları — tüm roller için ortak "Genel" konular.
 * Şema ve yazım kuralları: docs/ai/09-yardim-sistemi.md
 */
const TUM_ROLLER = ['superadmin', 'editor', 'pharmacist'];

export const GENEL_KONULARI = [
  {
    key: 'panel-temelleri',
    baslik: 'Panelin temelleri',
    ikon: 'fa-table-columns',
    grup: 'Genel',
    roller: TUM_ROLLER,
    ozet: 'Panel, soldaki menü ve sağdaki çalışma alanından oluşur. Menüden bir ekran seçersiniz; ekleme ve düzenleme işlemleri çoğunlukla açılan pencerelerde yapılır.',
    nasil: [
      {
        soru: 'Bir ekrana nasıl giderim?',
        adimlar: [
          'Sol menüden ekranın adına tıklayın.',
          'Yönetici panelinde menü gruplara ayrılmıştır; aradığınız ekran görünmüyorsa grup başlığına tıklayıp grubu açın.',
          'Açık bıraktığınız gruplar tarayıcınızda hatırlanır.',
        ],
      },
      {
        soru: 'Açık bir pencereyi nasıl kapatırım?',
        adimlar: [
          'Pencerenin sağ üstündeki çarpıya (X) basın.',
          'Pencerenin altında "Vazgeç", "İptal" veya "Kapat" düğmesi varsa onu da kullanabilirsiniz.',
        ],
      },
      {
        soru: 'Telefonda veya dar ekranda menüyü nasıl açarım?',
        adimlar: [
          'Ekranın sol üstündeki menü düğmesine (üç çizgi) basın.',
          'Açılan menüden ekranı seçin; menü kendiliğinden kapanır.',
          'Seçim yapmadan kapatmak için menünün dışına dokunun.',
        ],
      },
      {
        soru: 'Oturumu nasıl kapatırım?',
        adimlar: [
          'Sol menünün en altındaki "Çıkış" düğmesine basın.',
          'Giriş ekranına dönersiniz.',
        ],
      },
    ],
    maddeler: [
      { baslik: 'Kırmızı sayı rozetleri', metin: 'Menüde bir ekranın yanındaki sayı, o ekranda sizi bekleyen kayıtları gösterir (ör. yeni destek talebi, onay bekleyen sözleşme). Grup kapalıyken toplam sayı grup başlığında görünür.' },
      { baslik: 'Pencereler', metin: 'Pencereler boşluğa tıklayınca veya Esc tuşuyla kapanmaz. Böylece yarım kalan form yanlışlıkla kaybolmaz.' },
      { baslik: 'Bildirimler', metin: 'Kaydetme, silme ve hata mesajları ekranın üst ortasında kısa süre görünür.' },
    ],
    ipuclari: [
      'Bir işlemi nasıl yapacağınızdan emin değilseniz sol menünün altındaki "Yardım" düğmesine basın; bulunduğunuz ekranın adımları açılır.',
    ],
  },
  {
    key: 'yardim-kullanimi',
    baslik: 'Yardım nasıl kullanılır?',
    ikon: 'fa-circle-question',
    grup: 'Genel',
    roller: TUM_ROLLER,
    ozet: 'Panelin her ekranı için bir yardım konusu vardır: ekranın ne işe yaradığını ve işlemlerin adım adım nasıl yapıldığını anlatır. Yardım, bulunduğunuz ekrana göre kendiliğinden açılır.',
    nasil: [
      {
        soru: 'Bulunduğum ekranın yardımını nasıl açarım?',
        adimlar: [
          'Sol menünün altındaki "Yardım" düğmesine basın. Telefonda veya dar ekranda üst çubuğun sağındaki soru işareti ikonuna basın.',
          'Sağdan açılan pencerede ekranın özetini ve "Nasıl yapılır?" sorularını görürsünüz.',
          'Bir soruya tıklayın; adımları altında açılır.',
          'Pencereyi çarpı (X) veya "Kapat" ile kapatın.',
        ],
      },
      {
        soru: 'Başka bir konuyu nasıl ararım?',
        adimlar: [
          'Yardım penceresinin üstündeki arama kutusuna en az 2 harf yazın (ör. "fatura", "dosya", "nöbet").',
          'Sonuçlardan bir konuya tıklayın; konu aynı pencerede açılır.',
          'Bulunduğunuz ekranın yardımına geri dönmek için "Bu ekranın yardımına dön" bağlantısına basın.',
        ],
      },
      {
        soru: 'Tüm yardım konularını nasıl görürüm?',
        adimlar: [
          'Sol menüden "Yardım Merkezi"ni açın.',
          'Soldaki listeden bir konu seçin veya üstteki arama kutusunu kullanın.',
          'Konunun altındaki "Ekrana git" bağlantısı sizi ilgili ekrana götürür.',
        ],
      },
    ],
    maddeler: [
      { baslik: 'Nasıl yapılır?', metin: 'Her konuda, o ekranda en sık yapılan işlemler soru olarak listelenir. Soruya tıklayınca numaralı adımlar açılır.' },
      { baslik: 'Yenilikler', metin: 'Panele eklenen yeni özellikler Yardım Merkezi\'nin açılış sayfasında ve yardım penceresinin üstünde duyurulur. Görmediğiniz bir yenilik varsa "Yardım" düğmesinde kırmızı nokta belirir.' },
      { baslik: 'Sarı ipucu kutusu', metin: 'Sınırları, geri alınamayan işlemleri ve sık yapılan hataları gösterir. İşleme başlamadan önce göz atın.' },
    ],
    ipuclari: [
      'Arama büyük/küçük harf ve Türkçe karakter ayırmaz: "odeme" yazınca "Ödeme" de bulunur.',
    ],
  },
];
