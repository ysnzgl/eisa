/**
 * Yardım konuları — Destek & İletişim ve Yönetim menü grupları (superadmin).
 * Şema ve yazım kuralları: docs/ai/09-yardim-sistemi.md
 */
export const YONETICI_YONETIM_KONULARI = [
  {
    key: 'destek-yonetimi',
    baslik: 'Görüş ve Destek',
    ikon: 'fa-headset',
    grup: 'Destek & İletişim',
    roller: ['superadmin'],
    rota: '/admin/destek',
    ozet: 'Eczanelerin gönderdiği görüş ve destek taleplerini tek listede görür, yanıtlar ve durumlarını güncellersiniz.',
    nasil: [
      {
        soru: 'Bir talep nasıl bulunur?',
        adimlar: [
          'Destek & İletişim › Görüş ve Destek ekranını açın.',
          'Numarasını biliyorsanız "Ticket no..." kutusuna yazın.',
          '"Eczane filtrele..." alanından eczaneyi; "Tüm Türler", "Tüm Alanlar", "Tüm Alt Konular" ve "Tüm Durumlar" listelerinden süzgeci seçin.',
          'Tarih aralığı için iki tarih kutusunu doldurun; ilki başlangıç, ikincisi bitiş tarihidir.',
          'Bütün süzgeçleri sıfırlamak için "Temizle" düğmesine basın.',
        ],
      },
      {
        soru: 'Talep nasıl yanıtlanır?',
        adimlar: [
          'Listede talebin satırına tıklayın; açılan pencerede eczanenin mesajını ve önceki yazışmaları okuyun.',
          '"Yorum Ekle" alanına yanıtınızı yazıp "Yorum Gönder" düğmesine basın.',
          'Pencereyi sağ üstteki X düğmesiyle kapatın.',
        ],
      },
      {
        soru: 'Talebin durumu nasıl değiştirilir?',
        adimlar: [
          'Talebin satırına tıklayarak pencereyi açın.',
          'En alttaki "Durum Değiştir" listesinden yeni durumu seçin.',
          'Yanındaki "Kaydet" düğmesine basın.',
        ],
      },
    ],
    maddeler: [
      { baslik: 'Liste sütunları', metin: '"No" talep numarası, "Açan" talebi gönderen kullanıcı, "Kiosk" varsa talebin ilgili olduğu kiosk, "Son Hareket" talepteki son işlemin zamanıdır.' },
      { baslik: 'Durum', metin: 'Yeni, İnceleniyor, Yanıtlandı ve Kapatıldı. Siz yorum gönderdiğinizde durum kendiliğinden "Yanıtlandı" olur; eczane yeniden yazarsa "İnceleniyor" durumuna döner.' },
      { baslik: '"e-isa Destek" etiketi', metin: 'Yazışmada yönetici yanıtlarını gösterir. Bu mesajlar açık kırmızı zeminle eczanenin mesajlarından ayrılır.' },
      { baslik: 'Toplam', metin: 'Sağ üstteki sayı, seçili süzgeçlere uyan talep sayısıdır.' },
    ],
    ipuclari: [
      'Süzgeçler seçildiği anda uygulanır; ayrıca bir arama düğmesi yoktur.',
      'Alan değiştirildiğinde alt konu seçimi sıfırlanır ve liste o alanın alt konularıyla sınırlanır.',
      'Yorum en fazla 1000 karakter olabilir. Durumu "Kapatıldı" olan talepte yorum alanı görünmez.',
      'Liste sayfa başına 20 talep gösterir; alttaki ‹ ve › düğmeleriyle sayfa değiştirin.',
    ],
  },
  {
    key: 'is-takibi',
    baslik: 'İş Takibi',
    ikon: 'fa-list-check',
    grup: 'Destek & İletişim',
    roller: ['superadmin'],
    rota: '/admin/is-takip',
    ozet: 'Yönetici ekibinin kendi işlerini kaydettiği, bir yöneticiye atadığı ve durumunu izlediği iç iş listesi. İşlere PDF, Word ve Excel dosyaları eklenebilir.',
    nasil: [
      {
        soru: 'Yeni iş nasıl oluşturulur?',
        adimlar: [
          'Destek & İletişim › İş Takibi ekranında "Yeni İş" düğmesine basın.',
          '"Başlık" ve "İçerik" alanlarını doldurun; ikisi de zorunludur.',
          '"Durum" listesinden durumu, "Yapacak kullanıcı" listesinden işi üstlenecek yöneticiyi seçin.',
          '"Kaydet" düğmesine basın.',
        ],
      },
      {
        soru: 'Bir iş nasıl güncellenir veya silinir?',
        adimlar: [
          'Listede işin satırına tıklayın veya kalem ikonuna ("Düzenle") basın.',
          'Bilgileri ya da durumu değiştirip "Kaydet" düğmesine basın.',
          'Silmek için satırdaki çöp kutusu ikonuna ("Sil") basın ve "Evet, Sil" düğmesiyle onaylayın.',
        ],
      },
      {
        soru: 'İşe dosya nasıl eklenir?',
        adimlar: [
          'İşi oluştururken veya düzenlerken penceredeki "Dosyalar" bölümünden bir veya birden çok dosya seçin.',
          'Seçilen dosyalar "(yüklenmeyi bekliyor)" notuyla listelenir; yanlış seçtiğinizi "Kaldır" düğmesiyle çıkarın.',
          '"Kaydet" düğmesine basın; dosyalar işle birlikte yüklenir.',
        ],
      },
      {
        soru: 'Eklenen dosya nasıl önizlenir veya indirilir?',
        adimlar: [
          'İşin satırına tıklayarak pencereyi açın.',
          '"Dosyalar" bölümünde dosyanın yanındaki "Önizle" düğmesine basın; önizlemeyi "Kapat" düğmesiyle kapatın.',
          'Dosyayı bilgisayarınıza almak için "İndir" düğmesine basın.',
        ],
      },
    ],
    maddeler: [
      { baslik: 'Yükleme başarısız olursa', metin: 'İş yine de kaydedilir. Pencere açık kalır ve yüklenemeyen dosyalar seçili durur; yeniden seçmeden "Kaydet" düğmesine tekrar basmanız yeterlidir.' },
      { baslik: 'Durum', metin: 'Yeni, İnceleniyor, Yapıldı, Yapılmadı veya İptal. Üstteki "Toplam", "Yeni" ve "İnceleniyor" sayıları bu durumlara göre hesaplanır.' },
      { baslik: 'Yapacak kullanıcı', metin: 'Yalnızca aktif Süper Admin kullanıcıları listelenir; atama yapmayacaksanız "Seçilmedi" olarak bırakın. Seçilen kişi listede "Atanan" sütununda görünür.' },
      { baslik: 'Arama ve süzgeç', metin: '"Başlık, içerik, kişi veya durum ara..." kutusu ve "Tüm durumlar" listesi yazdıkça veya seçtikçe listeyi daraltır.' },
      { baslik: 'Önizleme', metin: 'PDF olduğu gibi açılır. Excel\'de her sayfanın ilk 200 satırı ve 50 sütunu, .docx Word dosyasında yalnızca metin gösterilir; eski .doc dosyaları önizlenmez, indirilir.' },
    ],
    ipuclari: [
      'Yalnızca PDF, Word (.doc, .docx) ve Excel (.xls, .xlsx) kabul edilir; dosya başına en fazla 25 MB. Uymayan dosya listeye eklenmez.',
      'Dosyalar seçildiği anda değil, "Kaydet" düğmesine basınca yüklenir. Yüklenmiş bir dosyayı bu ekrandan kaldırma düğmesi yoktur.',
      'Silinen iş geri getirilemez.',
    ],
  },
  {
    key: 'duyuru-yonetimi',
    baslik: 'Duyuru Yönetimi',
    ikon: 'fa-bell',
    grup: 'Destek & İletişim',
    roller: ['superadmin'],
    rota: '/admin/announcements',
    ozet: 'Eczanelere gösterilecek genel duyuruları oluşturup zamanladığınız ve sistemin sabit nöbet uyarılarının metnini düzenlediğiniz ekran.',
    nasil: [
      {
        soru: 'Yeni genel duyuru nasıl oluşturulur?',
        adimlar: [
          'Destek & İletişim › Duyuru Yönetimi ekranında "Yeni Duyuru" düğmesine basın.',
          '"Başlık" ve "Mesaj" alanlarını yazın.',
          '"Görsel tür / seviye" listesinden "Bilgilendirme", "Uyarı" veya "İşlem gerekli" seçin.',
          '"Zamanlama" bölümünde "Tekrar" türünü ve "Başlangıç" tarihini seçin; gerekiyorsa "Bitiş (opsiyonel)" tarihini girin.',
          '"Hedefleme" bölümünde "Hedef kapsamı" listesinden duyurunun kimlere gösterileceğini seçin.',
          '"Kaydet" düğmesine basın.',
        ],
      },
      {
        soru: 'Genel duyuru nasıl düzenlenir, pasife alınır veya silinir?',
        adimlar: [
          '"Genel Duyurular" listesinde duyurunun kalem ikonuna ("Düzenle") basın.',
          'Pasife almak için "Aktif" kutusunun işaretini kaldırıp "Kaydet" düğmesine basın.',
          'Silmek için çöp kutusu ikonuna ("Sil") basın ve "Evet, Sil" düğmesiyle onaylayın.',
        ],
      },
      {
        soru: 'Sistem nöbet uyarısının metni nasıl değiştirilir?',
        adimlar: [
          '"Sistem Nöbet Uyarıları" bölümünde ilgili karta tıklayın.',
          '"Başlık", "Mesaj", "Görsel tür / seviye" ve "Aksiyon butonu yazısı" alanlarını düzenleyin.',
          'Uyarıyı kapatmak isterseniz "Aktif" kutusunun işaretini kaldırın.',
          '"Kaydet" düğmesine basın.',
        ],
      },
    ],
    maddeler: [
      { baslik: 'Sistem Nöbet Uyarıları', metin: '"Korumalı" bölümdür. Uyarının ne zaman, hangi koşulda gösterileceği ve açacağı ekran sistem tarafından yönetilir; siz yalnızca metinleri, seviyeyi ve aktifliği değiştirirsiniz. Bu uyarılar silinemez.' },
      { baslik: 'Genel Duyurular', metin: 'Sistem koşullarından bağımsız, sizin oluşturduğunuz duyurulardır. Her satırda tekrar türü, hedef, "Aktif" ya da "Pasif" bilgisi ve tarih aralığı görünür.' },
      { baslik: 'Tekrar', metin: '"Tek seferlik", "Günlük", "Haftalık" veya "Aylık". "Haftalık" seçildiğinde duyurunun gösterileceği günleri gün düğmelerine ("Pzt" – "Paz") basarak işaretlersiniz.' },
      { baslik: 'Aylık seçenek', metin: '"Ayın belirli günü", "Belirli gün aralığı", "İlk N günü", "Son N günü" veya "Son haftası (son 7 gün)". Seçime göre "Ayın günü", "Başlangıç günü", "Bitiş günü" ya da "Gün sayısı" alanı açılır.' },
      { baslik: 'Hedef kapsamı', metin: '"Tüm eczaneler", "İl", "İlçe" veya "Eczane". "İlçe" seçildiğinde önce "İl (ilçeleri filtreler)" listesinden il, sonra ilçe seçilir.' },
    ],
    ipuclari: [
      '"Başlık", "Mesaj" ve "Başlangıç" zorunludur; başlık en fazla 200 karakter olabilir.',
      'Pasif duyurular ve uyarılar listede soluk görünür.',
      'Silinen duyuru geri getirilemez.',
    ],
  },
  {
    key: 'sozlesme-belgeler',
    baslik: 'Sözleşme ve Belgeler',
    ikon: 'fa-folder-open',
    grup: 'Yönetim',
    roller: ['superadmin'],
    rota: '/admin/belgeler',
    ozet: 'Üstteki özet kartlarına tıklayarak ilgili listeyi açabilirsiniz. Eczane sözleşmesi, sponsorluk belgesi, fiyat teklifi ve teslim tutanağı şablonlarını düzenlediğiniz, bu şablonlardan belge hazırladığınız ve sözleşmelerin belge durumunu izlediğiniz ekran. Yayınlama ve revizyon adımları "Belge yayını ve revizyonlar" konusundadır.',
    nasil: [
      {
        soru: 'Bir şablon nasıl düzenlenir?',
        adimlar: [
          'Yönetim › Sözleşme ve Belgeler ekranında "Şablonlar" sekmesini açın.',
          'Şablonun satırındaki "Düzenle" düğmesine basın.',
          'Soldaki "BELGE SETİ" listesinden ana metni veya düzenleyeceğiniz eki seçin.',
          'Metni sayfa üzerinde düzenleyin; biçim için sayfanın üstündeki araç çubuğunu kullanın.',
          'Sağdaki "Otomatik alanlar" listesinde bir alana tıklayarak onu imlecin bulunduğu yere ekleyin.',
          '"Taslağı kaydet" düğmesine basın.',
        ],
      },
      {
        soru: 'Yeni şablon nasıl oluşturulur?',
        adimlar: [
          'Liste ekranında "Yeni şablon" düğmesine basın.',
          'Üstteki başlık kutusuna belgenin adını yazın.',
          'Metni yazın; ek gerekiyorsa soldaki "+ Ek oluştur" düğmesiyle yeni bölüm ekleyin.',
          '"Taslağı kaydet" düğmesine basın.',
        ],
      },
      {
        soru: 'Belgenin PDF veya Word çıktısı nasıl alınır?',
        adimlar: [
          'Belgeyi "Düzenle" veya "Görüntüle" düğmesiyle açın.',
          'Eczane şablonunda gerçek değerleri görmek için üstteki "Önizleme için sözleşme" listesinden bir sözleşme seçin.',
          '"PDF / Yazdır" düğmesine basın; belgenin tamamı "PDF önizleme" penceresinde açılır ve "Yeni sekmede aç" bağlantısıyla ayrı sekmeye alınabilir.',
          'Yalnızca seçili bölüm için soldaki "Bölümü yazdır", Word dosyası için üstteki "Word" düğmesine basın.',
        ],
      },
      {
        soru: 'Fiyat teklifi veya sponsorluk belgesi nasıl hazırlanır?',
        adimlar: [
          '"Fiyat teklifleri" veya "Sponsorluk" sekmesinde şablonun satırındaki "+ Belge" düğmesine basın.',
          'Üstteki listeden sponsor ve kampanyayı, kiosk teklifinde ise sözleşmeyi seçin.',
          'Teklif hazırlıyorsanız "Sözleşmeye aktarılacak ticari koşullar" kutusunu doldurun.',
          'Metni kontrol edip "Taslağı kaydet" düğmesine basın.',
          'Belge kesinleşince teklifte "Kabulü kaydet", sponsorluk belgesinde "Arşive kilitle" düğmesine basın.',
          '"İşlem gerekçesi" kutusunu doldurup işlemi onaylayın; belge kilitlenir ve PDF önizlemesi açılır.',
        ],
      },
      {
        soru: 'Cihaz teslim durumu nasıl işlenir?',
        adimlar: [
          '"Teslim tutanakları" sekmesini açın.',
          'Eczanenin satırındaki listeden durumu seçin: "Hazırlandı", "Teslim bekliyor", "Islak imza bekliyor" veya "Tamamlandı".',
          'Seçim hemen kaydedilir; yapılan değişiklikleri satırdaki "Teslim geçmişi" başlığı altında görürsünüz.',
        ],
      },
    ],
    maddeler: [
      { baslik: 'Belge sekmeleri', metin: '"Şablonlar" kilitlenmemiş tüm şablon ve taslakları, "Sponsorluk" sponsorluk belgelerini, "Fiyat teklifleri" teklifleri, "Arşiv" kilitlenmiş belgeleri ve onaylı ya da imzalı sözleşmeleri listeler.' },
      { baslik: 'Sözleşme sekmeleri', metin: '"Eczane sözleşmeleri" bütün sözleşmeleri, "Teslim tutanakları" aynı sözleşmeleri teslim durumuyla, "Onay bekleyenler" onayı, imzası, imzalı Ek-2\'si eksik ya da revizyon taslağı bekleyen aktif sözleşmeleri gösterir.' },
      { baslik: 'Durum etiketleri', metin: '"Hazır taslak" sistemle gelen, henüz kaydedilmemiş şablondur. Diğerleri: "Taslak", "Yayında", "Revizyon taslağı", "Uygulandı", "Kabul edildi" ve "Arşivde".' },
      { baslik: 'Kapsam listesi', metin: 'Belge açıkken üstteki ilk listedir: "Standart şablon", "Eczaneye özel", "Sadece bu sözleşme", "Sponsora özel", "Teklif hazırla" veya "Belge hazırla". Kapsamı değiştirmek, açık metinden o kapsamda yeni bir kayıt başlatır.' },
      { baslik: 'Otomatik alanlar', metin: 'Çıktıda yerine gerçek bilginin yazıldığı yer tutuculardır; "Alan ara…" kutusuyla süzebilirsiniz. Adı "tablo." ile başlayan alanlar tek başına, boş bir paragrafa eklenmelidir.' },
      { baslik: 'Araç çubuğu', metin: '"Word al" seçili bölümün yerine bir .docx dosyasının metin ve tablolarını aktarır; "Görsel" 750 KB altında PNG veya JPEG ekler. Eczane şablonunda "Her zaman" listesi, paragrafın yalnızca seçilen koşulda ("Tahsis varsa", "Peşin satışta", "Vadeli satışta", "Ötelemede") çıkmasını sağlar.' },
      { baslik: 'Satır düğmeleri', metin: '"Ek-2" eczane şablonunu doğrudan cihaz teslim ekinde açar. "Kabul edildi" durumundaki teklifte görünen "Sözleşmeye dönüştür", ilgili sözleşme belgesini açar ve teklifin ticari koşullarını Ek-1\'in sonuna ekler. Standart şablon açıkken görünen "Kopyala" ise şablonun ayrı bir kopyasını başlatır.' },
    ],
    ipuclari: [
      'İlk "Taslağı kaydet" işleminden sonra değişiklikler, son değişiklikten 20 saniye sonra kendiliğinden kaydedilir. Her kayıt yeni bir sürüm oluşturur.',
      'Kaydedilmemiş değişiklik varken geri okuyla listeye dönerseniz onay sorulur; onaylarsanız değişiklikler silinir.',
      'Kilitlenen belge artık düzenlenemez; yalnızca PDF ve Word dosyaları açılabilir.',
      '"Tamamlandı" teslim durumu, sözleşmeye imzalı Ek-2 yüklenmeden seçilemez.',
    ],
  },
  {
    key: 'sozlesme-belgeler-revizyon',
    baslik: 'Belge yayını ve revizyonlar',
    ikon: 'fa-code-compare',
    grup: 'Yönetim',
    roller: ['superadmin'],
    rota: '/admin/belgeler',
    ozet: 'Bir şablonu yayına almayı, yeni sürümü mevcut sözleşmelere uygulamayı, revizyon taslaklarını onaya açmayı ve eski sürümlere dönmeyi anlatır.',
    nasil: [
      {
        soru: 'Şablon nasıl yayınlanır?',
        adimlar: [
          'Yönetim › Sözleşme ve Belgeler ekranında şablonu "Düzenle" düğmesiyle açın.',
          'Sağ üstteki "Yayınla" düğmesine basın.',
          'Eczane ve sponsorluk şablonlarında "Hayır, yalnızca yeni sözleşmelerde kullan" seçeneğini işaretli bırakın.',
          '"İşlem gerekçesi" kutusunu doldurup penceredeki "Yayınla" düğmesine basın.',
        ],
      },
      {
        soru: 'Yeni sürüm mevcut sözleşmelere nasıl uygulanır?',
        adimlar: [
          '"Yayınla" penceresinde "Evet, seçeceğim sözleşmelere de uygula" seçeneğini işaretleyin.',
          'Listeden kayıtları tek tek işaretleyin veya "Özel metinler hariç tüm aktifler" düğmesine basın.',
          '"Özel metin" notu taşıyan bir kayıt seçtiyseniz "Özel metinler için yeni şablonu taslak olarak kullan." kutusunu da işaretleyin.',
          '"İşlem gerekçesi" kutusunu doldurup seçili kayıt sayısını gösteren "Yayınla ve seçime uygula" düğmesine basın.',
        ],
      },
      {
        soru: 'Revizyon taslağı nasıl incelenip onaya açılır?',
        adimlar: [
          '"Eczane sözleşmeleri" sekmesinde sözleşmenin satırındaki "Revizyonu incele" düğmesine basın.',
          'Yeni metni ve ekleri kontrol edin; düzeltme yaptıysanız "Taslağı kaydet" düğmesine basın.',
          '"Sözleşmeye uygula" düğmesine basın ve "Önceki sürümü arşivle ve yeni sürümü onaya aç" kutusunu işaretleyin.',
          '"İşlem gerekçesi" kutusunu doldurup penceredeki "Sözleşmeye uygula" düğmesine basın.',
        ],
      },
      {
        soru: 'Onaylanmamış tek bir sözleşmenin metni nasıl değiştirilir?',
        adimlar: [
          '"Eczane sözleşmeleri" sekmesinde sözleşmenin satırındaki "Metni düzenle" düğmesine basın.',
          'Metni düzenleyip "Taslağı kaydet" düğmesine basın.',
          '"Sözleşmeye uygula" düğmesine basın, "İşlem gerekçesi" kutusunu doldurup işlemi onaylayın.',
        ],
      },
      {
        soru: 'Eski bir sürüm nasıl karşılaştırılır veya geri alınır?',
        adimlar: [
          'Belgeyi açıp "Sürümler" düğmesine basın.',
          'Farkları görmek için sürümün satırındaki "Karşılaştır" düğmesine basın.',
          'Geri almak için "Sürümler" penceresinde "Taslağa al" düğmesine basın ve çıkan soruyu onaylayın.',
          '"Taslağı kaydet" düğmesine basın; eski metin yeni bir sürüm olarak kaydedilir.',
        ],
      },
    ],
    maddeler: [
      { baslik: 'Ana işlem düğmesi', metin: 'Kapsama göre değişir: şablonlarda "Yayınla", tek sözleşmede "Sözleşmeye uygula", teklifte "Kabulü kaydet", diğer belgelerde "Arşive kilitle".' },
      { baslik: '"Güncelle" ve "Revizyon taslağı"', metin: 'Seçim listesindeki etikettir. Onaylı, imzalı veya özel metinli sözleşmeler için ayrı bir revizyon taslağı hazırlanır; diğer seçimler hemen güncellenir. "İptal" ve "Süresi doldu" etiketli sözleşmeler seçilemez.' },
      { baslik: 'Sponsorluk belgeleri', metin: 'Seçilen her belge için aynı kampanyaya bağlı yeni bir revizyon taslağı hazırlanır; eski belge korunur. Bu listede toplu seçim düğmesi "Tüm belgeler" adını taşır.' },
      { baslik: 'Revizyonun sonucu', metin: 'Mevcut belge ve onay kanıtları arşive alınır. Yeni sürüm, sözleşmenin imza türüne göre yeniden ıslak imza veya yeni SMS onayı bekler; önceki imza yeni metne taşınmaz.' },
      { baslik: 'Sürüm geçmişi', metin: 'Karşılaştırmada önceki metin kırmızı, çalışma alanındaki metin yeşil gösterilir. "Sadece" ile başlayan düğme, eski sürümden yalnızca o an seçili bölümü geri alır.' },
      { baslik: 'Standart sürüm uyarısı', metin: 'Özel bir belge açıkken "Farklı bir standart sürüm yayında." uyarısı çıkarsa "Farkları göster" ile değişiklikleri görebilir, "Seçili bölümü güncelle" ile o bölümü standart metinle değiştirebilirsiniz.' },
      { baslik: 'Önceki belgeler', metin: 'Sözleşme satırında bu başlığın altında arşivlenen her sürüm için "PDF", "İmzalı kopyalar" ve "Arşiv ZIP" düğmeleri bulunur.' },
    ],
    ipuclari: [
      '"İşlem gerekçesi" yazılmadan yayınlama, uygulama ve kilitleme düğmeleri etkinleşmez.',
      'Yayınlamak veya sözleşmeye uygulamak faturaları ve fatura takvimini değiştirmez.',
      '"Önizlemede eksik alanlar" uyarısı değeri bulunamayan otomatik alanları sayar; bu alanlar tamamlanmadan "Kabulü kaydet" ve "Arşive kilitle" yapılamaz.',
      'Eczane sözleşmesinde Ek-1\'deki "BÖLÜM J" başlığı silinirse yayınlama ve sözleşmeye uygulama reddedilir.',
    ],
  },
  {
    key: 'sirket-tanimi',
    baslik: 'Şirket Tanımı',
    ikon: 'fa-building',
    grup: 'Yönetim',
    roller: ['superadmin'],
    rota: '/admin/sirket-tanimi',
    ozet: 'Sözleşme, fatura ve havale süreçlerinde kullanılan şirket bilgilerini ve tahsilat için banka hesaplarını tanımladığınız ekran.',
    nasil: [
      {
        soru: 'Şirket bilgileri nasıl güncellenir?',
        adimlar: [
          'Yönetim › Şirket Tanımı ekranını açın.',
          '"Ticari ve Vergi Bilgileri", "Adres ve İletişim" ve "Yetkili Bilgileri" bölümlerindeki alanları doldurun.',
          'Yıldızlı (*) alanları boş bırakmayın.',
          'Sağ üstteki "Değişiklikleri Kaydet" düğmesine basın.',
        ],
      },
      {
        soru: 'Banka hesabı nasıl eklenir?',
        adimlar: [
          '"Banka Hesapları" bölümündeki artı düğmesine veya "Yeni banka hesabı ekle" satırına basın.',
          '"Banka adı *", "Para birimi *", "Hesap sahibi / alıcı unvanı *" ve "IBAN *" alanlarını doldurun.',
          'İsterseniz şube, hesap numarası, "Gösterim sırası" ve "Açıklama" bilgilerini ekleyin.',
          'Hesap ödeme ekranlarında kullanılacaksa "Aktif hesap", öncelikli gösterilecekse "Varsayılan hesap" kutusunu işaretleyin.',
          '"Hesabı Kaydet" düğmesine basın.',
        ],
      },
      {
        soru: 'Banka hesabı nasıl düzenlenir veya silinir?',
        adimlar: [
          'Hesap kartındaki "Düzenle" düğmesine basın.',
          'Bilgileri değiştirip "Hesabı Kaydet" düğmesine basın.',
          'Silmek için karttaki çöp kutusu ikonuna basın ve "Evet, Sil" düğmesiyle onaylayın.',
        ],
      },
    ],
    maddeler: [
      { baslik: 'Profil doluluğu', metin: 'Ticari unvan, vergi dairesi, vergi numarası, açık adres, e-posta ve telefon alanlarından kaçının dolu olduğunu yüzde olarak gösterir.' },
      { baslik: 'Aktif banka hesabı', metin: 'Aktif işaretli hesapların sayısıdır; altında toplam kayıt sayısı yazar.' },
      { baslik: '"Varsayılan" ve "Pasif" etiketleri', metin: '"Varsayılan" öncelikli ödeme hesabını gösterir; aynı anda tek hesap varsayılan olabilir ve yenisini seçtiğinizde önceki bu özelliğini kaybeder. "Pasif", "Aktif hesap" işareti kaldırılmış hesaptır.' },
      { baslik: 'IBAN kopyalama', metin: 'Kartta IBAN\'ın yanındaki kopyalama ikonu ("IBAN\'ı kopyala") numarayı panoya alır.' },
      { baslik: 'Merkezi kullanım', metin: 'Şirket bilgileri yeni oluşturulan sözleşmelere otomatik aktarılır. Onaylanmış sözleşmelerin metni değişmez.' },
    ],
    ipuclari: [
      'Vergi numarası 10, MERSİS numarası 16 rakamdan oluşmalıdır; hatalı girişte uyarı ilgili alanın altında görünür.',
      'Banka hesapları kendi penceresinde hemen kaydedilir; "Değişiklikleri Kaydet" yalnızca şirket bilgilerini kaydeder.',
      'Banka hesabı kaydedildiğinde veya silindiğinde şirket bilgileri yeniden yüklenir ve kaydetmediğiniz değişiklikler kaybolur. Önce "Değişiklikleri Kaydet" düğmesine basın.',
      '"Varsayılan hesap" yalnızca "Aktif hesap" işaretliyken seçilebilir. Silinen hesap geri getirilemez.',
    ],
  },
  {
    key: 'kullanici-yonetimi',
    baslik: 'Kullanıcı Yönetimi',
    ikon: 'fa-user-gear',
    grup: 'Yönetim',
    roller: ['superadmin'],
    rota: '/admin/users',
    ozet: 'Panele giriş yapan kullanıcıları oluşturduğunuz, rolünü ve eczanesini belirlediğiniz, parolasını sıfırladığınız ve hesabını kapatıp açtığınız ekran.',
    nasil: [
      {
        soru: 'Yeni kullanıcı nasıl oluşturulur?',
        adimlar: [
          'Yönetim › Kullanıcı Yönetimi ekranında "Yeni Kullanıcı" düğmesine basın.',
          '"Kullanıcı Adı *" alanını doldurun; isterseniz "E-posta", "Ad" ve "Soyad" bilgilerini yazın.',
          '"Rol *" listesinden kullanıcının rolünü seçin.',
          'Rol "Eczacı" ise "Eczane" listesinden kullanıcının eczanesini seçin.',
          '"Parola *" alanına en az 10 karakterlik bir parola yazın.',
          '"Oluştur" düğmesine basın.',
        ],
      },
      {
        soru: 'Kullanıcının bilgileri veya rolü nasıl değiştirilir?',
        adimlar: [
          'Kullanıcının satırındaki kalem ikonuna ("Düzenle") basın.',
          'E-posta, ad, soyad, rol veya eczane bilgisini değiştirin.',
          '"Güncelle" düğmesine basın.',
        ],
      },
      {
        soru: 'Parola nasıl sıfırlanır?',
        adimlar: [
          'Kullanıcının satırındaki anahtar ikonuna ("Parola Sıfırla") basın.',
          '"Yeni Parola" alanına en az 10 karakterlik parolayı yazın.',
          '"Sıfırla" düğmesine basın ve belirlediğiniz parolayı kullanıcıya iletin.',
        ],
      },
      {
        soru: 'Kullanıcı nasıl pasifleştirilir veya yeniden aktifleştirilir?',
        adimlar: [
          'Aktif kullanıcının satırındaki üstü çizili kullanıcı ikonuna ("Pasifleştir") basın.',
          'Onay penceresinde "Pasifleştir" düğmesine basın; kullanıcı artık giriş yapamaz.',
          'Hesabı yeniden açmak için pasif kullanıcının satırındaki onay işaretli kullanıcı ikonuna ("Aktifleştir") basın.',
        ],
      },
    ],
    maddeler: [
      { baslik: 'Süper Admin', metin: 'Yönetici panelinin tamamına erişir. Listedeki rol etiketinde "Admin" olarak görünür.' },
      { baslik: 'Eczacı', metin: 'Eczane panelini kullanır. Hangi eczaneye bağlı olduğu "Eczane" alanından seçilir.' },
      { baslik: 'Editör (Web Sitesi)', metin: 'Yalnızca Web Sitesi bölümüne erişir; eczane seçilmez. Listedeki rol etiketinde "Editör" olarak görünür.' },
      { baslik: 'Arama ve süzgeçler', metin: '"Kullanıcı adı, e-posta, eczane ara..." kutusu ile "Tüm Roller" ve "Tüm Durumlar" listeleri kullanıcı listesini daraltır.' },
      { baslik: 'Durum ve Son Giriş', metin: '"Aktif" kullanıcı giriş yapabilir, "Pasif" kullanıcı yapamaz. "Son Giriş" kullanıcının panele en son girdiği tarihtir.' },
    ],
    ipuclari: [
      'Kullanıcı adı oluşturulduktan sonra değiştirilemez.',
      '"Eczane" alanı yalnızca "Eczacı" rolünde seçilebilir; rol değiştirildiğinde eczane seçimi temizlenir.',
      'Bu ekranda kullanıcı silme işlemi yoktur; hesabı kapatmak için pasifleştirin. Aktifleştirme onay sormadan hemen uygulanır.',
    ],
  },
];
