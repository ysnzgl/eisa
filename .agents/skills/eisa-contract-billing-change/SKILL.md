---
name: eisa-contract-billing-change
description: e-isa sözleşme, belge ve mali işlem değişiklikleri. Abonelik, SMS onayı, ıslak imza, Ek-1/Ek-2, belge şablonu, DOCX/PDF çıktısı, ilk fatura tarihi, öteleme, cihaz satış fiyatları ve taksitleri, vade, tahsilat, iptal veya erişim kilidi değişirken kullan.
---

# Sözleşme ve fatura değişikliği

## Nereye bakılır

- Kod: `backend/apps/abonelik`, `backend/apps/belgeler`, `backend/apps/sirket`, sponsor tahsilatı için `backend/apps/campaigns/services`.
- Güncel davranış: `docs/belge-merkezi.md`, `docs/ai/01-backend.md` ve `docs/ai/06-db-and-api-contracts.md` içindeki sözleşme ve fatura başlıkları.
- `docs/abonelik-sozlesme-*.md` tarihseldir. Bugünkü kural için kullanma.

## Bozulmaması gerekenler

- Onaylanmış veya imzalanmış belgeyi yerinde değiştirme. Yeni sürüm ya da revizyon oluştur, eski kopyayı ve onay kanıtını (hash, zaman, IP) koru.
- Eski onayı yeni metne taşıma. Metin değişirse yeniden onay gerekir.
- `backend/contract_templates` içindeki kaynak DOCX dosyalarını değiştirme. Yeni metin yeni dosya, yeni sürüm ve SHA-256 kaydı alır.
- `Sozlesme.objects` silinmişleri gizler. Arşiv ve mali geçmiş için `Sozlesme.tum_kayitlar` kullan.
- Ek-1'de eczanenin kendi IBAN'ı ile e-isa'nın tahsilat hesabını karıştırma. Taraf bilgilerini `contract_versions.party_fields` ile al. [Veri kaynakları](../../../docs/ai/01-backend.md#ek-1-veri-kaynakları-2026-12-31).
- Faturayı silme. İptal, düzeltme ve tahsilatı geri alma `invoice_corrections.py` üzerinden gerekçe ve geçmiş kaydıyla yapılır.
- Fatura üretimi ve ödeme tekrar çalışınca ikinci kayıt oluşturmaz. Sözleşme veya fatura satırı işlem boyunca kilitlenir.
- Kullanım faturası için [sabit aylık takvimi](../../../docs/ai/01-backend.md#kullanım-faturası-2026-12-31) kullan. Eski gün farkı kayıtları mali geçmişte kalır. Yeni kesimde veya iptal sonrası yeniden oluşturmada gün farkı ekleme.
- İlk kullanım kesimini hesaplarken aktivasyonun yalnız ayını kullan. Cihaz dönemi için kullanılan gün kontrolünü buraya taşıma. Paneldeki `firstInvoiceDate` ile sunucudaki `Sozlesme.ilk_fatura_tarihi` aynı sonucu vermeli. İlk kesim ile sıradaki faturayı ayrı tut.
- Cihaz taksit sayısı ile kullanım ötelemesi ayrı alanlardır. [Satış fiyatı ve taksit kurallarını](../../../docs/ai/06-db-and-api-contracts.md#sözleşme-ve-eczane-kartı-2026-12-31) kontrol et. Sözleşmedeki fiyatı güncel tarifeyle değiştirme. Eksik taksit fiyatını peşin tutardan türetme.
- Para hesabında `Decimal` kullan. Yuvarlama ve KDV kuralını mevcut servisten al.
- Belge metnini değiştirmek fiyatı, vadeyi veya vergiyi değiştirmez. İkisi birlikte değişecekse kullanıcıyla netleştir.
- Fatura PDF'leri ve imzalı taramalar gizlidir. Genel medya adresinden sunma, depolamadan silme.

Hukuki metin, tutar, vade veya vergi kuralı istekte açık değilse tahmin etme, sor.

## Test

- Değişen uygulamaya göre `apps/abonelik`, `apps/belgeler` ve sponsor tahsilatı için `apps/campaigns` testlerini çalıştır.
- [İlk kesim örneklerini](../../../docs/KULLANIM_REHBERI.md#ilk-fatura-tarihi) hem ayın ilk hem son gününde dene. Şubat, yıl değişimi, geçmiş başlangıç ve aynı işin iki kez çalışmasını da kontrol et.
- Taksit sayısı değiştiğinde Ek-1, Belge Merkezi ve cihaz faturalarını karşılaştır. Son taksit dahil matrahların toplamı planın toplam tutarına eşit olmalı.
- Çıktı değiştiyse PDF veya DOCX dosyasını üretip aç. Yalnız dosyanın oluşması yeterli değildir.
- Eczacı ve yönetici yetkisini ayrı test et.
