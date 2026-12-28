# Sözleşme v2, SMS onayı ve teslim tutanağı

> **28 Aralık 2026 güncellemesi.** Aşağıdaki v2 metni ve ödeme örnekleri 13 Aralık sürümünü anlatır. Güncel şablon önceliği, seçili eski sözleşmelerin revizyonu, yeniden onay ve çıktılar için [Belge Merkezi rehberini](belge-merkezi.md) kullanın. Şablon yayını tek başına eski belgeleri veya fatura takvimini değiştirmez.

13 Aralık 2026 kullanıcı talebi esas alınmıştır. Word belgeleri içerik/şablon kaynağıdır; içlerindeki hükümler bağımsız yazılım talimatı olarak uygulanmamıştır. Satış personeli mevcut yönetici hesabını kullanır.

## Belge sürümü ve koruma

- Yayınlanmış şablon bulunmadığında yeni kayıtlar `services.sozlesme_olustur` üzerinden `2026-12-13-v2.1` ve `metin_tarihi=2026-12-13` alır. v2.1, v2 kaynaklarını kullanır. Ek-1 E bölümünde kullanım faturası için 10 takvim günü ve seçilmişse ilk son ödeme tarihi gösterilir. Eski v2 kopyaları kendi metinleriyle kalır.
- Mevcut `LEGACY` ve `2026-EK1` kayıtları dönüştürülmez. Onaylanmış eski HTML metinleri korunur. Migration eski onayları veya faturaları değiştirmez.
- Taslak kaydında Ek-1 ve Ek-2'nin doldurulmuş DOCX kopyaları saklanır. Eczane adresi, IBAN, cihaz veya tarife kayıtlarının daha sonra değişmesi kendiliğinden belgeyi değiştirmez. Taslak formu kaydetmek yeni kopya ve hash üretir; eski SMS kodu geçersizleşir.
- SMS onayında kabul edilen özgün DOCX ayrıca saklanır; arşiv kopyalarındaki onay alanları doldurulur. HTML, SHA-256, sürüm, telefon, kullanıcı, IP, cihaz, zaman ve önemli hükümler kabulü kaydedilir. Kodun kendisi arşivlenmez. Sunucu zamanı kaydı, harici bir zaman damgası hizmeti olarak sunulmaz.
- Onaylı sözleşmenin metni, cihaz planları ve aktivasyonu korunur. İptal, uzatma ve ödeme gününü değiştirme ayrı işlemlerdir. İmzalı Ek-2 yüklenebilir.

## Geçmiş tarihli kayıt ve Silinenler

Yeni eczanede ve yeni sözleşmede ilk vade, başlangıca öteleme ayları eklenip 10 takvim günü ileri gidilerek önerilir. Elle değiştirilen tarih korunur. Önerilen tarihe dönüldüğünde otomatik hesap yeniden devreye girer. Demo sözleşmelerinde ödeme tarihi yoktur.

Eski bir başlangıç için geçmiş vade girilebilir. Takvim tarihsel başlangıçtan hesaplanır. Bugüne dek kesilmesi gereken kullanım dönemleri kayıt sırasında ayrı ayrı faturalanır. Önizleme kaç kullanım faturası oluşacağını ve toplamı gösterir. Yeni faturaların kesimi fiili kayıt günü, vadesi bu günden 10 gün sonrasıdır. Mevcut sözleşmenin ödeme günü değiştirildiğinde geçmişe yeni vade atanmaz.

Sözleşmeler ekranında Sil işlemi onaylı kayıtlar dahil mantıksal silmedir. Silinenler filtresinde yönetici belgeleri görüntüleyebilir ve sözleşmeyi geri alabilir. Silinmiş sözleşme eczacıya görünmez, yeni fatura veya aktif sözleşme hesabına girmez. Açık borçlar, ödemeler, önceki faturalar, onay kanıtı ve belgeler korunur. Silme sırasında bekleyen SMS kodu geçersizleşir. Geri alma önceki durumu korur. Tarih çakışması varsa işlem reddedilir. Aktif bir sözleşme geri alınırsa ilk faturalandırma çalışmasında eksik dönemler tamamlanır.

Bu özellik için `abonelik.0030_sozlesme_mantiksal_silme` migration'ı uygulanır.

## Form ve Ek-1

Eczane unvanı/adresi, eczacı, SMS cep telefonu, cihaz modeli/adedi/seri numaraları, peşin/2 ay/4 ay/tahsis, taksit tarihleri, aylık kullanım bedeli, aktivasyon, en fazla 6 aylık kullanım ötelemesi, depozito, IBAN/banka ve teslim personeli/saati formdan alınır. Eczane ve banka bilgileri kayıtlardan önerilir; bu sözleşmeye ait kopyaları saklanır.

Ek-1'in tablo yapısı korunur. B'deki sabit fiyat matrisi, F'deki katkı payı ve G'deki bölge tablosu değiştirilmez. Satış bedeli seçilen model/vadenin kesin bedelinden hesaplanır (`birim_satis_bedeli`); yuvarlanmış vade yüzdesi nedeniyle kuruş/TL farkı oluşturulmaz. Farklı ekran modelleri ayrı planlarda girilir. Yeni standart süre, sabit Ek-1'deki 24 ay + ötelemedir; eski 12/36 ay ve farklı taksitli kayıtlar korunur. Sponsor fiyatı/tarifesi yeni Ek-1'e veya sözleşme tarife snapshot'ına taşınmaz.

Kaynak v2'nin 26.6 maddesi elektronik onay ifadesini zaten içerir; istenmeyen “2 nüsha olarak düzenlenmiş ve imza altına alınmıştır” cümlesi yeni ana sözleşmede yoktur. Ek-2'nin kendi ıslak imza beyanı korunur. Kaynaktaki öteleme bedeli gibi bu talepte değeri belirlenmeyen ek ticari hükümler için yeni tutar varsayılmaz.

## Onay ve erişim

1. Yönetici formu doldurur, kaydeder. Belge eksikleri panelde gösterilir.
2. Eczacı Hesabım ekranında ana sözleşme ve Ek-1'i açar, Bölüm J kabul kutusunu işaretler.
3. `POST sozlesmelerim/{id}/onay-kodu/` için `{belge_hash, onemli_hukumler_okundu: true}` gönderilir. Telefon formda kayıtlı cep numarasıdır; eczacı isteğiyle başka numaraya yönlendirilemez.
4. `POST sozlesmelerim/{id}/onayla/` aynı alanlar ve altı haneli `kod` alır. Kod 5 dakika geçerli, en fazla 5 deneme; tekrar gönderim arası 60 saniye, saatte en fazla 5 gönderim. İşlemler sözleşme satırını kilitler. Yanlış denemeler de kalıcı kaydedilir. Başarılı kod tekrar kullanılamaz; aynı başarılı isteğin tekrarı kaydı değiştirmez.
5. Eczacı yalnız kendi eczanesinin belgelerini okuyabilir/indirebilir/onaylayabilir. İptal/süresi dolmuş kayıt onaylanamaz. Metin yüklenemiyorsa arayüz kabul ve SMS işlemlerini açmaz.

`REMOTE_ADDR` güvenilen proxy CIDR'sindeyse `X-Forwarded-For` sağdan sola çözülür. Güvenilmeyen bağlantının başlığı kullanılmaz. Deployment K3s pod ağı `10.42.0.0/16` için yapılandırılmıştır; gerçek üretim proxy zinciri ve ağ erişimi dağıtımda doğrulanmalıdır. Backend'den doğru IP elde edilmesi proxy'nin istemci adresini iletmesine bağlıdır.

## Ek-2 ve faturalar

Ek-2 iki tarafın ıslak imzası içindir ve parasal tutar içermez. Aktivasyon Tarihi = Ek-2 imza tarihi = sözleşme başlangıcı. Ücretli kullanım aktivasyon + kullanım ötelemesinde başlar. Cihaz takvimi ayrı kalır. İmzalı dosyanın yüklenme zamanı bu tarihleri değiştirmez.

### Peşin kullanım ve gün farkı

- Yeni abonelik modülü faturalarının vadesi gerçek kesimden 10 takvim günü sonradır. Hafta sonları sayılır. Ödenmemiş fatura vadenin ertesi günü gecikmiş sayılır. Erişim kısıtı için mevcut 7 günlük ek süre ayrı işler. Açma bedeli bu ek süre içinde ödeme yapıldığı için doğmaz.
- Yönetici ilk son ödeme tarihini boş bırakırsa kesim ücretli kullanımın başladığı gün, sonraki kesimler aktivasyonun aylık karşılığında yapılır. Tarih seçilirse her ayın son ödeme gününden 10 gün geri gidilerek kesim planlanır. Kısa ayda son gün uygulanır, sonraki ayda asıl güne dönülür. Geç çalışan görev gerçek kesimden itibaren 10 gün tanır.
- 1 Mart başlangıç ve 25 Mart son ödeme örneğinde 15 Mart’ta tek fatura oluşur. 1–14 Mart farkı ve 15 Mart–14 Nisan peşin dönemi birlikte hesaplanır. 3.100 TL aylık bedelde vergi öncesi toplam 3.100 + 3.100 × 14 / 31 = 4.500 TL olur. 15 Nisan’da sıradaki tam dönem kesilir.
- Takvim sonradan değiştirilebilir. Kesilmiş, ödenmiş veya iptal edilmiş faturalar ve onaylı belge korunur. Yeni dönemin başlangıcı son faturanın kapsadığı aralığın bitişidir (bitiş günü hariç). İleri kaydırmada tam aylar ve kalan günlerin ilgili hizmet ayına oranı eklenir. Erken kesimde yalnız kalan günlerin yeni döneme oranı alınır. Sözleşme bitişi son dönemi sınırlar. KDV ve tevkifat, gün farkı dahil matrah üzerinden hesaplanır. Yeniden hesaplama aynı oranı kullanır.
- `POST /api/abonelik/sozlesmeler/fatura-onizleme/` yöneticiye formdaki bedellerle kayıt oluşturmadan bir sonraki kesimi, vadeyi, günleri ve toplamı gösterir. Eczacı aynı hesabı `hesabim/` yanıtındaki `sonraki_fatura` alanında görür. İlk tarih `ilk_fatura_odeme_tarihi` ile kaydedilir, güncellemede yeni takvimin ilk vadesi olarak kullanılır.

Ek-2'nin 4, 5 ve 7. bölümleri sahada elle işaretlenir. PDF ve Word indirme ile panel önizlemesi aynı saklanmış belgeyi kullanır. Ek-2 yüklemek ana sözleşmeyi ıslak imzaya çevirmez veya SMS onayını atlatmaz.

## Kurulum ve açık bağlantı

- `python manage.py migrate` ile `abonelik.0026`–`0028` uygulanmalıdır. 0028, kullanım faturalarının tekillik anahtarını sözleşme ve hizmet başlangıcına taşır. Aynı ayda farklı hizmet başlangıçları oluştuysa eski aylık tekillik kuralına dönmeden önce bu kayıtlar incelenmelidir.
- PDF artık ReportLab ile üretilir. LibreOffice ve `CONTRACT_LIBREOFFICE_BIN` gerekmez. Ek-1 ve Ek-2 için DOCX veya PDF, birleştirilmiş çıktı için PDF seçilir. [İstek parametreleri](ai/06-db-and-api-contracts.md).
- `TRUSTED_PROXY_CIDRS` yalnız gerçek proxy ağlarını içermelidir.
- **SMS sağlayıcısı kullanıcıdan bekleniyor.** `CONTRACT_SMS_BACKEND` gerçek sağlayıcı adaptörünün Python yoludur; adaptör `phone`, `message` alıp kabul edilen gönderimin kayıt numarasını döndürmelidir. Sağlayıcı yapılandırılmadığında kod gönderildi/başarıyla onaylandı sonucu üretilmez. Testlerde yalnız taklit sağlayıcı kullanılır; gerçek SMS gönderilmemiştir.
- Canlı ortama dağıtım veya canlı veritabanı migration'ı bu çalışmada yapılmamıştır.

## Doğrulama

Sabit ana metin/tablo eşitliği, öteleme ve kesin cihaz bedelleri, SMS kabul/kod/deneme/süre sınırları, belge değişikliği, sahiplik, güvenilen proxy zinciri, onaylı kopyaların korunması, Ek-2 yükleme ayrımı ve gerçek LibreOffice PDF yanıtı otomatik testlerle kontrol edilir. Örnek ana sözleşme + Ek-1 ve Ek-2 PDF'leri ayrıca görsel olarak incelenir.
