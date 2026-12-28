/**
 * Yardım konuları — Web Sitesi (eisa.com.tr CMS) grubu.
 * Şema ve yazım kuralları: docs/ai/09-yardim-sistemi.md
 *
 * Bu dosyadaki konuların tümü aynı grup ve rollere sahiptir; ikisi dosya sonunda topluca eklenir.
 * `blokListesi: true` olan konuda blok kataloğu API'deki blok tiplerinden (ad + açıklama) doldurulur.
 */

const KONULAR = [
  {
    key: 'genel',
    baslik: 'Nasıl çalışır?',
    ikon: 'fa-compass',
    ozet:
      'eisa.com.tr tamamen bu modülden yönetilir. Sayfalar bloklardan oluşur; yaptığınız değişiklikler önce taslak olarak kaydedilir, siz "Yayınla" diyene kadar ziyaretçiler eski hâli görür.',
    adimlar: [
      'Sayfalar ekranından düzenlemek istediğiniz sayfayı açın.',
      'Soldaki listeden bir blok seçin, sağdaki formdan metin, görsel ve butonlarını değiştirin. Gerekirse yeni blok ekleyin veya blokları sürükleyerek sıralayın.',
      '"Taslağı Kaydet" ile çalışmanızı kaydedin (Ctrl+S). Bu adım siteyi değiştirmez.',
      '"Önizle" ile taslağı gerçek sitede, yalnızca sizin göreceğiniz şekilde açın ve kontrol edin.',
      'Her şey yolundaysa "Yayınla" deyin. Değişiklik birkaç saniye içinde eisa.com.tr\'de görünür.',
      'Bir hata fark ederseniz "Revizyonlar"dan önceki bir sürüme tek tıkla dönebilirsiniz.',
    ],
    ipuclari: [
      'Her Web Sitesi ekranının sağ üstünde, Yardım butonunun yanındaki "Önizle" siteyi yayınlanmamış taslaklarla birlikte açar; bu görünümü yalnızca siz görürsünüz.',
      'Taslak ile yayındaki sürüm farklıysa listede "Yayınlanmamış değişiklik" etiketi görünür.',
      'Önizleme bağlantısı güvenlik için 1 saat geçerlidir; süresi dolarsa "Önizle"ye yeniden basın.',
      'Aynı sayfayı iki kişi aynı anda düzenlerse, ikinci kaydeden uyarı alır; sayfayı yenileyip tekrar deneyin.',
    ],
  },
  {
    key: 'arama',
    baslik: 'Sitede ara',
    ikon: 'fa-magnifying-glass',
    ozet: 'Bir ifadeyi düzenlemek için sayfa sayfa gezmeniz gerekmez. Web Sitesi menüsündeki "Sitede ara" ile veya Ctrl+K (Mac: ⌘K) kısayoluyla eisa.com.tr\'nin tüm içeriğinde tek seferde arayın.',
    adimlar: [
      'Ctrl+K ile arama penceresini açın ve aradığınız ifadeyi yazın (en az 2 karakter).',
      'Sonuçlar sayfa, blog yazısı, menü ve site ayarlarına göre gruplanır; her sonuç ifadenin hangi blokta ve hangi alanda geçtiğini gösterir (ör. "Hero › Butonlar › 1. öğe › Etiket").',
      'Ok tuşlarıyla gezinip Enter\'a basın veya sonuca tıklayın.',
      'İlgili ekran açılır, alan vurgulanır ve aranan ifade seçili gelir; doğrudan düzenleyebilirsiniz.',
    ],
    maddeler: [
      { baslik: 'Neler aranır?', metin: 'Tek arama her şeyi tarar: sayfa blokları (başlık, metin, alt metin, buton, sayılar; iç içe listeler dahil), bölüm bağlantıları, sayfa başlığı ve SEO bilgileri, blog yazıları (içerik, özet, etiketler) ve kategorileri, menü öğeleri, site ayarları ve medya kütüphanesindeki görsel alternatif metinleri.' },
      { baslik: 'Taslak içerik', metin: 'Arama, düzenlediğiniz taslak hâlde yapılır. Yayınlanmamış değişiklikler de bulunur; gizli bloklar "gizli blok" etiketiyle gösterilir.' },
      { baslik: 'Akıllı eşleşme', metin: 'Büyük/küçük harf ve Türkçe karakter fark etmez: "saglik" yazınca "Sağlık" ve "SAĞLIK" da bulunur.' },
    ],
    ipuclari: ['Kaydetmediğiniz değişiklikler aramada görünmez; önce "Taslağı Kaydet" deyin.'],
  },
  {
    key: 'sayfalar',
    baslik: 'Sayfalar',
    ikon: 'fa-file-lines',
    rota: '/admin/web-sitesi',
    ozet: 'Sitedeki tüm sayfaların listesi. Buradan sayfa açabilir, yeni sayfa oluşturabilir ve taslağı önizleyebilirsiniz.',
    nasil: [
      {
        soru: 'Yeni sayfa nasıl oluşturulur?',
        adimlar: [
          '"Yeni Sayfa" düğmesine basın.',
          '"Başlık" alanını yazın; "Adres (slug)" başlıktan otomatik üretilir, isterseniz değiştirin.',
          'Adreste yalnızca küçük harf, rakam ve tire kullanın.',
          '"Oluştur ve Düzenle" düğmesine basın.',
          'Açılan sayfa editöründe blokları ekleyin; sayfa siz yayınlayana kadar taslak kalır.',
        ],
      },
      {
        soru: 'Bir sayfa nasıl bulunur ve düzenlemeye açılır?',
        adimlar: [
          '"Başlık veya adres ara…" kutusuna sayfanın adını veya adresini yazın.',
          'Sayfanın satırına tıklayın veya kalem ikonuna ("Düzenle") basın.',
        ],
      },
      {
        soru: 'Sayfanın taslağı yayınlamadan nasıl önizlenir?',
        adimlar: [
          'Sayfanın satırındaki göz ikonuna ("Önizle — taslağı yayınlamadan sitede aç") basın.',
          'Taslak, sitede yeni bir sekmede açılır.',
          'Siteyi anasayfadan başlayarak önizlemek için sağ üstteki "Önizle" düğmesini kullanın.',
        ],
      },
      {
        soru: 'Sayfa nasıl silinir?',
        adimlar: [
          'Sayfanın satırındaki çöp kutusu ikonuna ("Sil") basın.',
          'Onay penceresinde "Evet, Sil" düğmesine basın; sayfa tüm revizyonlarıyla birlikte kalıcı olarak silinir.',
        ],
      },
    ],
    maddeler: [
      { baslik: 'Yeni Sayfa', metin: 'Başlık ve adres (ör. "hizmetler" → eisa.com.tr/hizmetler) girerek boş bir sayfa oluşturur. Ardından editörde blok ekleyerek içeriği kurarsınız.' },
      { baslik: 'Durum', metin: '"Yayında" sayfalar sitede görünür. "Taslak" sayfalar yalnızca önizlemede görünür. "Yayınlanmamış değişiklik", taslağın yayındaki sürümden farklı olduğunu gösterir.' },
      { baslik: 'Önizle (göz ikonu)', metin: 'Sayfanın taslağını, yayınlamadan sitede yeni sekmede açar.' },
      { baslik: 'Düzenle (kalem ikonu)', metin: 'Sayfa editörünü açar. Satıra tıklamak da aynı işi yapar.' },
      { baslik: 'Sil', metin: 'Kilit ikonlu sistem sayfaları (Anasayfa, KVKK, Çerez Politikası) ve menüde kullanılan sayfalar silinemez.' },
    ],
  },
  {
    key: 'sayfa-editoru',
    baslik: 'Sayfa Editörü',
    ikon: 'fa-pen-ruler',
    ozet: 'Bir sayfanın bloklarını düzenlediğiniz ekran. Solda blok listesi, sağda seçili bloğun formu bulunur.',
    nasil: [
      {
        soru: 'Bir bloğun içeriği nasıl değiştirilir?',
        adimlar: [
          'Soldaki "Bloklar" listesinden düzenlemek istediğiniz bloğa tıklayın.',
          'Sağdaki formda bloğun alanlarını değiştirin.',
          'Liste alanlarında öğenin satırına tıklayarak içini açın; yeni öğe için "Öğe ekle" düğmesine basın.',
          '"Taslağı Kaydet" düğmesine basın.',
        ],
      },
      {
        soru: 'Blok nasıl eklenir, sıralanır veya kaldırılır?',
        adimlar: [
          'Soldaki listede bir blok seçin; yeni blok seçili bloğun altına eklenir.',
          '"Blok ekle" düğmesine basın ve açılan pencerede eklemek istediğiniz blok tipine tıklayın.',
          'Sırayı değiştirmek için bloğu solundaki tutamaçtan sürükleyin.',
          'Bloğu silmeden gizlemek için göz ikonuna ("Gizle") basın; blok listede "Gizli" etiketiyle kalır.',
          'Bloğu çoğaltmak için kopyala ikonuna ("Kopyala") basın.',
          'Bloğu silmek için çöp kutusu ikonuna ("Sil") basın ve onay penceresinde "Sil" düğmesine basın.',
          '"Taslağı Kaydet" düğmesine basın.',
        ],
      },
      {
        soru: 'Sayfa başlığı, adresi ve SEO bilgileri nasıl değiştirilir?',
        adimlar: [
          'Sayfa başlığının altındaki adrese ("Sayfa ve SEO ayarları") tıklayın.',
          '"Sayfa başlığı", "Adres (slug)", "SEO başlığı" ve "SEO açıklaması" alanlarını düzenleyin.',
          'Paylaşım görseli için "Paylaşım görseli (OG)" altındaki "Görsel seç" düğmesine basın.',
          '"Tamam" düğmesiyle paneli kapatın.',
          '"Taslağı Kaydet" düğmesine basın; değişiklikler bu adımda kaydedilir.',
        ],
      },
      {
        soru: 'Değişiklikler nasıl önizlenir ve yayınlanır?',
        adimlar: [
          '"Önizle" düğmesine basın; taslak kaydedilir ve sitede yeni sekmede açılır.',
          'Kontrol ettikten sonra editöre dönüp "Yayınla" düğmesine basın.',
          'İsterseniz "Revizyon notu (opsiyonel)" alanına kısa bir not yazın.',
          'Penceredeki "Yayınla" düğmesine basın.',
        ],
      },
      {
        soru: 'Önceki bir sürüme nasıl dönülür?',
        adimlar: [
          '"Revizyonlar" düğmesine basın.',
          'Dönmek istediğiniz sürümün altındaki "Bu sürüme geri dön" düğmesine basın.',
          'Onay penceresinde "Geri Al ve Yayınla" düğmesine basın; o sürüm hemen yeniden yayınlanır, kaydedilmemiş değişiklikler kaybolur.',
        ],
      },
    ],
    maddeler: [
      { baslik: 'Blok listesi (sol)', metin: 'Sayfadaki bölümler yukarıdan aşağıya bu sırayla gösterilir. Tutamaçtan sürükleyerek sıralayın; göz ikonuyla bloğu geçici olarak gizleyin, kopyala ile çoğaltın, çöp kutusuyla silin.' },
      { baslik: 'Blok ekle', metin: 'Hazır blok tiplerinden (Hero, Özellik Kartları, SSS, Başvuru Formu…) birini seçip sayfaya ekler.' },
      { baslik: 'Blok formu (sağ)', metin: 'Seçili bloğun alanları. Zorunlu alanlar * ile işaretlidir. Liste alanlarında (kartlar, sorular, adımlar) öğe ekleyip sıralayabilirsiniz.' },
      { baslik: 'Bölüm bağlantısı (anchor)', metin: 'Menüden doğrudan bu bloğa gitmek için kullanılır. Ör. "sss" yazarsanız eisa.com.tr/#sss bağlantısı bu bloğa kaydırır.' },
      { baslik: 'Sayfa ve SEO ayarları', metin: 'Başlığın altındaki adrese tıklayın: sayfa başlığı, adresi, Google\'da görünen başlık/açıklama ve paylaşım görseli.' },
      { baslik: 'Taslağı Kaydet', metin: 'Değişiklikleri kaydeder ama siteyi değiştirmez. Kaydedilmemiş değişiklik varken sayfadan çıkmak isterseniz uyarı alırsınız.' },
      { baslik: 'Önizle', metin: 'Önce taslağı kaydeder, sonra sitenin önizleme modunu yeni sekmede açar. Sayfanın üstünde kırmızı "Önizleme modu" bandı görürsünüz; bu görünüm yalnızca sizdedir.' },
      { baslik: 'Yayınla', metin: 'Taslağı canlıya alır. İsterseniz kısa bir not yazın ("Fiyat tablosu güncellendi" gibi); not revizyon geçmişinde görünür.' },
      { baslik: 'Revizyonlar', metin: 'Her yayın bir revizyon olarak saklanır. Eski bir revizyonda "Bu sürüme geri dön" deyip "Geri Al ve Yayınla" ile onaylarsanız o sürüm hemen yeniden yayınlanır.' },
      { baslik: 'Yayından kaldır', metin: 'Sayfayı siteden kaldırır (ziyaretçiler "sayfa bulunamadı" görür); içerik silinmez, tekrar yayınlanabilir.' },
    ],
    ipuclari: ['Kaydetmek için Ctrl+S kısayolunu kullanabilirsiniz.', 'Hata alırsanız ilgili blok ve alan kırmızı ile işaretlenir.'],
  },
  {
    key: 'bloklar',
    baslik: 'Blok tipleri',
    ikon: 'fa-cubes',
    ozet:
      'Sayfalar aşağıdaki hazır bloklardan kurulur. Tasarım her blokta sabittir; siz yalnızca içeriği doldurursunuz, böylece site her zaman tutarlı görünür.',
    // Blok listesi Yardım sayfasında API'deki blok tiplerinden (ad + açıklama) otomatik doldurulur.
    blokListesi: true,
  },
  {
    key: 'menuler',
    baslik: 'Menüler',
    ikon: 'fa-bars-staggered',
    rota: '/admin/web-sitesi/menuler',
    ozet: 'Sitenin üst menüsü (header), alt bilgi menüsü (footer) ve en alttaki yasal bağlantılar buradan yönetilir.',
    nasil: [
      {
        soru: 'Menüye yeni bağlantı nasıl eklenir?',
        adimlar: [
          'Düzenleyeceğiniz menünün sekmesini açın: "Üst Menü", "Alt Menü (Footer)" veya "Alt Bilgi Bağlantıları".',
          '"Öğe ekle" düğmesine basın; listenin sonuna "Yeni bağlantı" adlı bir öğe eklenir.',
          'Sağdaki "Öğe Ayarları" bölümünde "Etiket" alanına menüde görünecek adı yazın.',
          '"Bağlantı tipi"ni seçin; tipe göre açılan "Sayfa" veya "Adres" alanını doldurun.',
          '"Kaydet" düğmesine basın; yalnızca açık olan sekmedeki menü kaydedilir.',
        ],
      },
      {
        soru: 'Alt menü nasıl oluşturulur?',
        adimlar: [
          'Üst öğenin satırındaki aşağı kıvrılan ok ikonuna ("Alt öğe ekle") basın.',
          'Eklenen alt öğenin "Etiket" alanını ve bağlantısını doldurun.',
          'Var olan bir öğeyi alt menüye almak için tutamacından sürükleyip üst öğenin altına bırakın.',
          '"Kaydet" düğmesine basın.',
        ],
      },
      {
        soru: 'Menüden sayfadaki bir bölüme nasıl bağlantı verilir?',
        adimlar: [
          'Öğeye tıklayın ve "Bağlantı tipi" olarak "Sayfa bölümü (anchor)" seçin.',
          '"Sayfa" listesinden bölümün bulunduğu sayfayı seçin.',
          '"Bölüm (anchor)" alanının altında çıkan önerilerden birine tıklayın veya bölüm adını yazın.',
          'Öneri çıkmıyorsa Sayfa Editörü\'nde ilgili bloğun "Bölüm bağlantısı (anchor)" alanını doldurup kaydedin.',
          '"Kaydet" düğmesine basın.',
        ],
      },
      {
        soru: 'Üst menüde kırmızı buton nasıl gösterilir?',
        adimlar: [
          '"Üst Menü" sekmesinde buton olmasını istediğiniz öğeye tıklayın.',
          '"CTA butonu olarak göster" seçeneğini işaretleyin; öğe listede "CTA" etiketiyle görünür.',
          '"Kaydet" düğmesine basın.',
        ],
      },
      {
        soru: 'Menü öğesi nasıl gizlenir veya silinir?',
        adimlar: [
          'Öğeye tıklayın.',
          'Geçici olarak gizlemek için "Aktif (sitede göster)" işaretini kaldırın; öğe listede "Pasif" etiketiyle kalır.',
          'Tamamen kaldırmak için satırdaki çöp kutusu ikonuna ("Sil") basın ve onay penceresinde "Sil" düğmesine basın; alt öğeleri de silinir.',
          '"Kaydet" düğmesine basın.',
        ],
      },
    ],
    maddeler: [
      { baslik: 'Üst Menü', metin: 'Sayfanın üstündeki ana menü. "CTA" işaretli öğe kırmızı buton olarak sağda gösterilir (ör. "Ücretsiz Pilot").' },
      { baslik: 'Alt Menü (Footer)', metin: 'Her üst öğe bir sütundur, altındaki öğeler o sütunun bağlantılarıdır.' },
      { baslik: 'Alt Bilgi Bağlantıları', metin: 'En alttaki KVKK, Çerez Politikası gibi yasal bağlantılar.' },
      { baslik: 'Bağlantı tipi', metin: 'Sayfa: sitedeki bir sayfa. Bölüm: bir sayfadaki belirli blok (bölüm bağlantısı ile). Blog: blog listesi. Dış bağlantı: başka bir site.' },
      { baslik: 'Sürükle-bırak', metin: 'Öğeleri sürükleyerek sıralayın; bir öğeyi diğerinin altına alt menü olarak taşıyabilirsiniz (en fazla 2 seviye).' },
    ],
    ipuclari: ['Değişiklikler "Kaydet" ile hemen yayına alınır.', 'Yayında olmayan bir sayfaya bağlanan menü öğesi sitede gizlenir.'],
  },
  {
    key: 'blog',
    baslik: 'Blog',
    ikon: 'fa-newspaper',
    rota: '/admin/web-sitesi/blog',
    ozet: 'Haber ve bilgilendirme yazıları. Yazılar eisa.com.tr/blog altında listelenir ve arama motorları için önemli bir kanaldır.',
    nasil: [
      {
        soru: 'Yeni yazı nasıl yazılır ve yayınlanır?',
        adimlar: [
          '"Yazılar" sekmesindeyken "Yeni Yazı" düğmesine basın.',
          '"Başlık" alanını yazın; "Adres (slug)" başlıktan otomatik üretilir.',
          '"Özet" ve "İçerik" alanlarını doldurun.',
          'Sağdaki "Kapak görseli" bölümünde "Görsel seç" ile kapağı, "Sınıflandırma" bölümünde "Kategori"yi seçin.',
          'Taslak olarak saklamak için "Kaydet", sitede yayınlamak için "Yayınla" düğmesine basın.',
        ],
      },
      {
        soru: 'Yazının içine görsel veya bağlantı nasıl eklenir?',
        adimlar: [
          '"İçerik" alanında görselin geleceği yere tıklayın.',
          'Araç çubuğundaki resim ikonuna ("Görsel ekle") basın.',
          'Açılan pencerede görsele tıklayıp "Bu görseli kullan" düğmesine basın veya görsele çift tıklayın.',
          'Bağlantı için metni seçip zincir ikonuna ("Bağlantı") basın, adresi yazın ve "Uygula" düğmesine basın.',
        ],
      },
      {
        soru: 'Yazı ileri bir tarihte yayınlanacak şekilde nasıl zamanlanır?',
        adimlar: [
          'Henüz yayınlanmamış yazıyı açın.',
          'Sağdaki "Yayın" bölümünde "Durum" alanından "Yayında" seçin.',
          '"Yayın tarihi" alanına ileri bir tarih ve saat girin.',
          '"Zamanla" düğmesine basın; yazı listede "Zamanlanmış" olarak görünür.',
        ],
      },
      {
        soru: 'Var olan bir yazı nasıl düzenlenir veya silinir?',
        adimlar: [
          'Yazıyı bulmak için durum düğmelerini, "Tüm Kategoriler" listesini veya "Başlık ara…" kutusunu kullanın.',
          'Düzenlemek için satıra tıklayın veya kalem ikonuna ("Düzenle") basın.',
          'Değişikliği yapıp "Kaydet" düğmesine basın.',
          'Silmek için listede çöp kutusu ikonuna ("Sil") basın ve onay penceresinde "Evet, Sil" düğmesine basın.',
        ],
      },
      {
        soru: 'Kategori nasıl eklenir veya düzenlenir?',
        adimlar: [
          '"Kategoriler" sekmesini açın.',
          'Yeni kategori için "Yeni Kategori" düğmesine, var olanı değiştirmek için kalem ikonuna ("Düzenle") basın.',
          '"Ad" alanını yazın; yeni kategoride "Slug" addan otomatik üretilir.',
          '"Kaydet" düğmesine basın.',
        ],
      },
    ],
    maddeler: [
      { baslik: 'Yazı editörü', metin: 'Başlık, özet, kapak görseli ve içerik. İçerikte başlık, liste, alıntı, bağlantı ve medya kütüphanesinden görsel kullanabilirsiniz.' },
      { baslik: 'Adres', metin: 'Başlıktan otomatik üretilir (Türkçe karakterler dönüştürülür); isterseniz değiştirebilirsiniz.' },
      { baslik: 'Durum ve yayın tarihi', metin: '"Yayında" + ileri bir tarih seçerseniz yazı o tarihte otomatik görünür (zamanlanmış yayın).' },
      { baslik: 'Kategoriler', metin: 'Yazıları gruplamak için. Ziyaretçiler blog sayfasında kategoriye göre filtreleyebilir.' },
      { baslik: 'Önizle', metin: 'Yazının taslağını yayınlamadan sitede açar.' },
    ],
  },
  {
    key: 'medya',
    baslik: 'Medya Kütüphanesi',
    ikon: 'fa-photo-film',
    rota: '/admin/web-sitesi/medya',
    ozet: 'Sitede kullanılan tüm görseller. Burada yüklediğiniz görselleri bloklarda, blog yazılarında ve paylaşım görsellerinde seçebilirsiniz.',
    nasil: [
      {
        soru: 'Görsel nasıl yüklenir?',
        adimlar: [
          '"Görsel Yükle" düğmesine basıp dosyaları seçin veya görselleri ekrana sürükleyip bırakın.',
          'Yükleme bitince son yüklenen görsel seçilir ve ayrıntıları sağda açılır.',
          '"Alt metin (erişilebilirlik / SEO)" alanına görseli tarif eden kısa bir metin yazın.',
          '"Alt metni kaydet" düğmesine basın.',
        ],
      },
      {
        soru: 'Bir görsel nasıl bulunur ve alt metni nasıl düzenlenir?',
        adimlar: [
          '"Dosya adı veya alt metin ara…" kutusuna aradığınız ifadeyi yazın.',
          'Görsele tıklayın; ayrıntıları sağda açılır.',
          'Alt metni değiştirip "Alt metni kaydet" düğmesine basın.',
        ],
      },
      {
        soru: 'Yüklenen görsel bir blokta veya yazıda nasıl kullanılır?',
        adimlar: [
          'İlgili formdaki görsel alanında "Görsel seç" düğmesine basın.',
          'Açılan "Medya Kütüphanesi" penceresinde görsele tıklayıp "Bu görseli kullan" düğmesine basın veya görsele çift tıklayın.',
          'Görseli değiştirmek için "Değiştir", çıkarmak için "Kaldır" düğmesini kullanın.',
        ],
      },
      {
        soru: 'Görselin bağlantısı nasıl kopyalanır?',
        adimlar: [
          'Görsele tıklayın.',
          'Sağdaki ayrıntı bölümünde "URL kopyala" düğmesine basın; bağlantı panoya kopyalanır.',
        ],
      },
      {
        soru: 'Görsel nasıl silinir?',
        adimlar: [
          'Görsele tıklayın.',
          'Sağdaki ayrıntı bölümünde "Sil" düğmesine basın.',
          'Onay penceresinde "Evet, Sil" düğmesine basın.',
        ],
      },
    ],
    maddeler: [
      { baslik: 'Yükleme', metin: 'Dosyaları sürükleyip bırakın veya seçin. JPEG, PNG, WebP, GIF ve AVIF desteklenir; en fazla 10 MB. Güvenlik nedeniyle SVG kabul edilmez.' },
      { baslik: 'Alternatif metin', metin: 'Görseli tarif eden kısa metin. Görme engelli ziyaretçiler ve arama motorları için önemlidir; mutlaka doldurun.' },
      { baslik: 'Silme', metin: 'Silinen görsel, kullanıldığı yerlerde artık gösterilmez. Silmeden önce kullanılmadığından emin olun.' },
    ],
    ipuclari: ['Büyük fotoğrafları yüklemeden önce 2000 px genişliği geçmeyecek şekilde küçültmek sitenin hızını artırır.'],
  },
  {
    key: 'basvurular',
    baslik: 'Başvurular',
    ikon: 'fa-inbox',
    rota: '/admin/web-sitesi/basvurular',
    ozet: 'Sitedeki formlardan gelen başvurular; türleri "Pilot", "Sponsor" ve "Genel"dir. Menüdeki sayı yeni başvuruları gösterir.',
    nasil: [
      {
        soru: 'Başvuru nasıl incelenir ve durumu nasıl güncellenir?',
        adimlar: [
          'Başvurunun satırına tıklayın veya göz ikonuna ("Detay") basın.',
          'Açılan panelde başvuranın bilgilerini ve "Mesaj" bölümünü okuyun.',
          '"Durum" altında "Yeni", "İncelendi", "İletişimde" veya "Kapandı" seçeneklerinden birini seçin.',
          '"Kaydet" düğmesine basın.',
        ],
      },
      {
        soru: 'Başvuru birine nasıl atanır ve not nasıl eklenir?',
        adimlar: [
          'Başvurunun satırına tıklayarak detay panelini açın.',
          '"Atanan" listesinden kişiyi seçin; başvuruyu kendinize almak için "Bana ata" düğmesine basın.',
          '"İç notlar" alanına notunuzu yazın; bu notlar başvurana gösterilmez.',
          '"Kaydet" düğmesine basın.',
        ],
      },
      {
        soru: 'Başvurular nasıl aranır ve filtrelenir?',
        adimlar: [
          '"Ad, kurum, e-posta, telefon ara…" kutusuna aradığınız ifadeyi yazın.',
          '"Tüm Tipler" ve "Tüm Durumlar" listelerinden başvuru tipini ve durumunu seçin.',
          'Filtreleri sıfırlamak için "Temizle" düğmesine basın.',
        ],
      },
      {
        soru: 'Başvuru listesi Excel\'e nasıl aktarılır?',
        adimlar: [
          'Önce arama ve filtreleri ayarlayın; yalnızca filtreye uyan başvurular aktarılır.',
          '"Excel\'e Aktar" düğmesine basın; Excel dosyası bilgisayarınıza iner.',
        ],
      },
      {
        soru: 'Başvuru nasıl silinir?',
        adimlar: [
          'Satırdaki çöp kutusu ikonuna ("Sil") veya detay panelindeki "Sil" düğmesine basın.',
          'Onay penceresinde "Evet, Sil" düğmesine basın; bu işlem geri alınamaz.',
        ],
      },
    ],
    maddeler: [
      { baslik: 'Durum takibi', metin: 'Yeni → İncelendi → İletişimde → Kapandı. Durumu güncelleyerek ekipçe takip edin.' },
      { baslik: 'Not ve atama', metin: 'Detay panelinde iç notlar yazabilir ve başvuruyu bir ekip arkadaşına atayabilirsiniz.' },
      { baslik: 'Excel\'e Aktar', metin: 'Mevcut filtreyle listeyi Excel olarak indirir.' },
    ],
    ipuclari: ['Başvurular kişisel veri içerir (KVKK); işi biten kayıtları saklama süresi sonunda silin.'],
  },
  {
    key: 'ayarlar',
    baslik: 'Site Ayarları',
    ikon: 'fa-sliders',
    rota: '/admin/web-sitesi/ayarlar',
    ozet: 'Sitenin genelini etkileyen bilgiler: iletişim bilgileri, sosyal medya bağlantıları, footer metni ve varsayılan SEO ayarları.',
    nasil: [
      {
        soru: 'İletişim bilgileri nasıl güncellenir?',
        adimlar: [
          '"İletişim ve Kurumsal" bölümünde "E-posta", "Telefon", "WhatsApp" ve "Adres" alanlarını düzenleyin.',
          'Sitede görünmesini istemediğiniz alanı boş bırakın.',
          '"Kaydet" düğmesine basın.',
        ],
      },
      {
        soru: 'Footer metni nasıl değiştirilir?',
        adimlar: [
          '"İletişim ve Kurumsal" bölümünde "Footer açıklaması" alanını düzenleyin.',
          '"Kaydet" düğmesine basın.',
        ],
      },
      {
        soru: 'Sosyal medya bağlantısı nasıl eklenir veya kaldırılır?',
        adimlar: [
          '"Sosyal Medya" bölümünde "Bağlantı ekle" düğmesine basın.',
          'Listeden platformu seçin ve adresi https:// ile başlayacak şekilde yazın.',
          'Sırayı değiştirmek için satırı tutamacından sürükleyin; kaldırmak için çöp kutusu ikonuna ("Kaldır") basın.',
          '"Kaydet" düğmesine basın.',
        ],
      },
      {
        soru: 'Varsayılan SEO bilgileri ve paylaşım görseli nasıl ayarlanır?',
        adimlar: [
          '"Genel ve SEO" bölümünde "SEO başlık şablonu" alanını düzenleyin; şablonda "%s" bulunmalıdır.',
          '"Varsayılan SEO açıklaması" alanını yazın.',
          '"Varsayılan paylaşım görseli (OG)" altında "Görsel seç" düğmesiyle görseli seçin.',
          '"Kaydet" düğmesine basın.',
        ],
      },
    ],
    maddeler: [
      { baslik: 'İletişim bilgileri', metin: 'E-posta, telefon, WhatsApp ve adres; footer\'da ve formların yanında gösterilir. Boş bırakılan alan sitede gizlenir.' },
      { baslik: 'SEO', metin: 'Sayfanın kendi SEO açıklaması veya paylaşım görseli boşsa kullanılan varsayılanlar. Başlık şablonundaki %s yerine sayfa başlığı gelir.' },
      { baslik: 'Sosyal bağlantılar', metin: 'LinkedIn, Instagram vb. footer\'daki ikonlar.' },
    ],
    ipuclari: ['Ayarlar kaydedildiği anda tüm sayfalarda güncellenir.'],
  },
  {
    key: 'sss',
    baslik: 'Sık karşılaşılan durumlar',
    ikon: 'fa-life-ring',
    maddeler: [
      { baslik: 'Değişikliğim sitede görünmüyor', metin: '"Taslağı Kaydet" siteyi değiştirmez; "Yayınla" demeniz gerekir. Yayınladıysanız sayfayı birkaç saniye sonra yenileyin.' },
      { baslik: 'Önizleme açılmıyor veya "geçersiz" diyor', metin: 'Önizleme bağlantısı 1 saat geçerlidir. Editörde "Önizle"ye yeniden basın. Tarayıcı açılır pencereyi engellediyse izin verin.' },
      { baslik: 'Önizleme modundan nasıl çıkarım?', metin: 'Sitenin üstündeki kırmızı bantta "Çık" bağlantısına tıklayın.' },
      { baslik: 'Sayfa silinemiyor', metin: 'Sistem sayfaları ve menüde bağlantısı olan sayfalar silinemez. Önce menüden kaldırın.' },
      { baslik: 'Kim neyi yapabilir?', metin: 'Editör rolü yalnızca Web Sitesi modülünü görür. Süper Admin tüm panele erişir. Editör kullanıcıları Kullanıcı Yönetimi\'nden oluşturulur.' },
    ],
  },
];

export const WEB_SITESI_KONULARI = KONULAR.map((k) => ({
  grup: 'Web Sitesi',
  roller: ['superadmin', 'editor'],
  ...k,
}));