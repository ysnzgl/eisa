---
name: eisa-contract-billing-change
description: e-isa sözleşme, belge ve mali işlem değişiklikleri. Abonelik, SMS onayı, ıslak imza, Ek-1/Ek-2, belge şablonu, DOCX/PDF çıktısı, fatura, vade, tahsilat, iptal veya erişim kilidi değişirken kullan.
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
- Faturayı silme. İptal, düzeltme ve tahsilatı geri alma `invoice_corrections.py` üzerinden gerekçe ve geçmiş kaydıyla yapılır.
- Fatura üretimi ve ödeme tekrar çalışınca ikinci kayıt oluşturmaz. Sözleşme veya fatura satırı işlem boyunca kilitlenir.
- Para hesabında `Decimal` kullan. Yuvarlama ve KDV kuralını mevcut servisten al.
- Belge metnini değiştirmek fiyatı, vadeyi veya vergiyi değiştirmez. İkisi birlikte değişecekse kullanıcıyla netleştir.
- Fatura PDF'leri ve imzalı taramalar gizlidir. Genel medya adresinden sunma, depolamadan silme.

Hukuki metin, tutar, vade veya vergi kuralı istekte açık değilse tahmin etme, sor.

## Test

- Değişen uygulamaya göre `apps/abonelik`, `apps/belgeler` ve sponsor tahsilatı için `apps/campaigns` testlerini çalıştır.
- Dönem sınırlarını dene: ay sonu, şubat, geçmiş ilk vade, aynı işin iki kez çalışması.
- Çıktı değiştiyse PDF veya DOCX dosyasını üretip aç. Yalnız dosyanın oluşması yeterli değildir.
- Eczacı ve yönetici yetkisini ayrı test et.
