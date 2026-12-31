# Sözleşme ve belgeler

**31 Aralık 2026** · [Kısa kullanım rehberi](KULLANIM_REHBERI.md) · [API ve veri modeli](ai/06-db-and-api-contracts.md)

## Kurulum

Backend sanal ortamında bağımlılıkları güncelleyin ve veritabanı geçişlerini uygulayın. Paneli aynı API sürümüyle dağıtın.

```powershell
Set-Location backend
../.venv/Scripts/python -m pip install -r requirements.txt
../.venv/Scripts/python manage.py migrate
Set-Location ../web_panels
npm.cmd ci
npm.cmd run build
```

Django uygulaması `apps.belgeler` ve `belgeler.0001_initial`, `0002_oncekisozlesme` ve `0003_teslim_tutanagi` geçişleri belge ve arşiv tablolarını ekler. Mevcut onay, abonelik ve fatura kayıtlarını dönüştürmez. PDF üretimi ReportLab, DejaVu fontları ve uygulama içindeki logo ile çalışır. Ayrı bir ofis paketi gerekmez.

## İlk kullanım

1. Yönetim → Sözleşme ve Belgeler → Şablonlar ekranına süper yönetici olarak girin. Eczacılar kendi sözleşmelerine Hesabım üzerinden erişir.
2. Sekiz başlangıç taslağı 26 Aralık paketinden gelir. Kurulum bunları otomatik yayınlamaz ve daha önce kaydettiğiniz belgeleri değiştirmez. Soldan ana metni veya eklerden birini açın. **Bölümde ara** kutusuna yazın. Editörde Ctrl+F bu kutuya odaklanır. Enter ve Shift+Enter sonuçlar arasında ilerler.
3. Sağdan alan ekleyin. `{{sirket.ticari_unvan}}` şirket tanımından gelir. Şablonda `{{eczane.adi}}` üzerine geldiğinizde “Örnek Eczanesi” görünür. PDF önizlemesi örnek bilgileri kullanır. Editördeki Word çıktısında alan adları korunur. Tek sözleşmede ilgili kaydın bilgileri gösterilir. `{{tablo.cihazlar}}` gibi tabloları tek başına biçimsiz bir paragrafa yerleştirin. İpucunda ilk beş satır görünür. Satış, tahsis ve öteleme koşullarını paragraf düzeyinde seçebilirsiniz.
4. Bir kez taslağı kaydedin. Bundan sonraki değişiklikler 20 saniye hareketsizlikten sonra kaydedilir. Her kayıt ayrı bir sürüm oluşturur. Yayınlanan sürüm, daha yeni bir taslak kaydedildiğinde yürürlükte kalır.
5. Yayın öncesi metni, tablo değerlerini ve ticari koşulları inceleyin. Özellikle 26 Aralık Ek-1 Bölüm E içindeki 7 iş günü ile mevcut ayın 15'inde kesim ve 25'inde ödeme takvimini uzlaştırın. Belge düzenlemek fiyat, fatura, vergi, hakediş veya kampanya kurallarını değiştirmez.
6. Standart veya eczaneye özel şablonu gerekçeyle yayınlayın. Yeni sözleşme önce eczaneye özel yayını, sonra standart yayını seçer. Hiçbiri yoksa mevcut Word üretimi sürer. Sürüm belge seti düzeyinde sabitlenir. Bir eki değiştirmek de yeni set sürümü oluşturur.
7. Tek bir kayıt için Eczane sözleşmeleri → Metni düzenle → Sözleşmeye uygula seçeneğini kullanın. Uygulama, onaysız SMS sözleşmesinin kopyalarını yeniler. SMS ana sözleşmeyle Ek-1'i kapsar. Ek-2 sahada imzalanır. Onaylı sözleşmeler yerinde düzenlenmez.
8. Sürümler ekranında eski metni karşılaştırın, bütün sürümü ya da yalnızca seçili eki taslağa alın. Karşılaştırma paragraf ve hücre metinlerini temel alır. Görsel ve biçim farkları için PDF'yi ayrıca kontrol edin.

## Ek-1 ve cihaz taksitleri

Ek-1 için unvan, adres, eczacı ve SMS telefonu eczane kartından gelir. Tahsilat hesabı şirket tanımından alınır. Eczanenin kendi banka bilgilerini tahsilat hesabı yerine kullanmayın.

Şablonda `{{tablo.cihaz_fiyatlari}}` cihaz fiyatlarını, `{{tablo.taksit_plani}}` seçilen cihazların ödeme şeklini, birim bedelini ve taksit tarihlerini gösterir. Her tabloyu ayrı bir paragrafa yerleştirin. Sözleşme oluşturulduğunda kaydedilen fiyatlar korunur. Sonradan yayımlanan fiyatlar mevcut sözleşmeye aktarılmaz.

Önizlemede cihaz taksitleri ile [ilk kullanım faturasının tarihini](KULLANIM_REHBERI.md#ilk-fatura-tarihi) ayrı kontrol edin. Belgeyi düzenlemek faturalama takvimini değiştirmez.

## Bağımsız teslim tutanağı

Ek-2 şablonu belge setinde düzenlenir. Saha bilgilerini **Abonelik ve Ödeme → Sözleşmeler → Teslim formu oluştur** üzerinden ayrı kaydedin. Teslim eden, 10 rakamlı telefon, teslim alan, tarih, kontrol listesi ve hasar bilgileri yalnızca tutanağa yazılır. Otomatik alanlar arasında `{{teslim.eden}}`, `{{teslim.alan}}`, `{{teslim.telefon}}`, `{{teslim.tarih}}` ve `{{teslim.hasar}}` bulunur. Aktivasyon tarihi ayrı kalır.

İlk tutanak sözleşmenin bağlı olduğu şablonun Ek-2 metnini kullanır. Şablon bağlantısı yoksa 26 Aralık kataloğundaki metin esas alınır. Tutanak kaydedilince şablon sabitlenir. Düzenleme ayrı sürüm üretir ve önceki PDF’ler **Sürüm geçmişi** üzerinden açılır. İmzalı dosya yüklendiğinde form kilitlenir.

Sözleşme görüntüleyicisindeki Ek-2 sekmesi ve birleşik çıktı son kaydedilen tutanağı kullanır. Yeni tutanak oluşturulmamış kayıtlarda önceki Ek-2 görünümü korunur. Ana sözleşmenin yeni sürüme geçirilmesi teslim kaydını ve imzalı tutanağı silmez.

## Onay bekleyenler

Sayaç ve liste yalnızca aktif, süresi dolmamış ve ana sözleşmesi henüz SMS ile onaylanmamış veya ıslak imzayla tamamlanmamış kayıtları gösterir. Onaylı bir sözleşmenin Ek-2 belgesi eksikse **Teslim tutanakları** sekmesini kullanın. Revizyon taslağı hazırlamak mevcut onayı değiştirmez.

## Önceki sözleşmelere yeni sürümü uygulama

Şablonu yayınlayın, ardından **Abonelik ve Ödeme → Sözleşmeler** ekranını açın. **Yeni sözleşmeyi uygula** düğmesi, geçerli yayın ile kayıtlı belge seti farklı olduğunda görünür. Ana metin, ekler, üstbilgi ve altbilgi karşılaştırılır. Aynı metnin yeni sürüm numarası alması tek başına güncelleme gerektirmez. Eczaneye özel yayın önceliklidir. İptal edilen, silinen ve süresi biten kayıtlar kapsam dışıdır.

- Seçilen onaysız standart taslaklar hemen yenilenir. Önceki belge arşivlenir ve bekleyen SMS geçersizleşir.
- İmzalı, onaylı veya özel metinli sözleşmeler için revizyon taslağı hazırlanır. Özel metinlerde ek onay istenir. **Sözleşmeler → Revizyonu incele** ile yeni metni, ekleri ve imza yöntemini kontrol edin. Gerektiğinde değiştirip taslağı kaydedin. Islak imza kullanılan belgelerde elektronik onay ifadelerini ve imza bloklarını gözden geçirin.
- **Sözleşmeye uygula** adımında önceki kopyanın arşivlenmesi ayrıca onaylanır. Uygulamadan sonra yeni metin yeniden imza veya SMS onayı bekler. Eski imza, onay tarihi ve kanıtları yeni belgeye aktarılmaz. Fatura ve ödeme tarihleri aynı kalır.
- **Önceki belgeler** altında önceki PDF, ZIP içindeki kayıt bilgileri ve varsa imzalı taramalar bulunur. Taramalar mevcut depolama anahtarlarıyla saklandığından eski nesneleri depolamadan silmeyin.
- Genel ve bölgesel sponsorlukta aynı türde seçilen belgeler için kampanyaya bağlı ayrı revizyon taslakları oluşturulur. Sponsor kapsamı seçilmişse yalnız o firmaya ait kayıtlar listelenir. Önceki belgeler korunur.

## Sponsorluk ve teklifler

Genel sponsorlukta iki, bölgeselde üç ek bulunur. Sponsora özel kapsam, mevcut kampanyadaki reklamveren adına bağlıdır. Aynı unvanın yazımını tutarlı kullanın. Yayın noktaları kampanyanın atanmış kiosklarından alınır.

Fiyat tekliflerinde + Belge ile müşteri veya kampanyayı seçin. Teklifin sözleşmeye taşınacak ticari koşullarını ilgili alana girin. Kabulü kaydet işlemi kabul dayanağını kaydeder ve belgeyi kilitler. Sözleşmeye dönüştür işlemi bu koşulları Ek-1'e ekler. Kiosk teklifi için onaysız bir abonelik kaydı gerekir. Kabul kaydı elektronik imza sağlamaz. Sponsorluk belgeleri yönetici tarafından arşive kilitlenir.

## Çıktı ve arşiv

Yazdır / PDF ile seçili belgeyi, Tümünü yazdır / PDF ile ana metni ve teslim tutanağını birlikte açın. PDF görüntüleyicinin yazdırma komutunu kullanın. Tarayıcıda gömülü PDF görüntüleme kapalıysa PDF’yi aç bağlantısını kullanın. Islak imzalı taramalar ayrı bağlantıdadır. Eski kayıtlarda bulunmayan bir tutanak bugünkü verilerle geriye dönük oluşturulmaz.

### Word ile düzenleme

1. Düzenlenebilir belgede **Word** ile ana metni ve ekleri tek DOCX dosyası olarak indirin. `{{eczane.adi}}` gibi ifadeler aynen korunur. Kilitli arşiv kopyaları ve sözleşme görüntüleyicisindeki imza belgeleri doldurulmuş olarak kalır.
2. **Word al** ile DOCX dosyasını seçin. Uygulamanın bölüm işaretleri korunmuşsa ana metin ve tüm ekler onayınızla birlikte değiştirilir. İşaretsiz dosya yalnızca açık bölümü değiştirir. Onay metninde kapsamı kontrol edin.
3. Tanımsız veya eksik alanlar kırmızı dalgalı çizgiyle gösterilir. **Bölüme git** ile hatalı eke geçebilirsiniz. Alanları sağdaki listeden ekleyin. Tüm hatalar düzeltilene kadar otomatik kayıt, taslak kaydı ve yayınlama durur.

Özel Word stilleri, üstbilgiler, birleştirilmiş hücreler ve görseller birebir taşınmayabilir. A4 sayfa sonlarını PDF önizlemesinde kontrol edin.

### Tablo düzenleme

**Tablo** düğmesinden satır ve sütun sayılarını girin. İmza alanlarını yan yana yerleştirmek için **Kenarlıksız** seçeneğini kullanabilirsiniz. Bir hücreye tıklayarak satır veya sütun ekleyebilir, silebilir ya da **Kenarlıkları gizle / göster** ile tüm tablonun çizgilerini değiştirebilirsiniz. Bu tercih Word ve PDF çıktısına da uygulanır.

## Doğrulama

```powershell
.venv/Scripts/python -m pytest backend/apps/abonelik
npm.cmd --prefix web_panels run test -- --run
npm.cmd --prefix web_panels run build
```

