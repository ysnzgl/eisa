# Onaylı kaynak sözleşmeler

## 13 Aralık 2026 — `2026-12-13-v2.1`

v2 kaynaklarının dosya içerikleri korunur. Yeni sürümde `contract_v2.fill_ek1`, E tablosundaki aylık kullanım vadesini 10 takvim günü olarak yazar ve seçilmişse ilk ödeme tarihini ekler. Eski v2 arşivi aynı kalır. Ek-2'ye fiyat veya vade eklenmez.

## 13 Aralık 2026 — `2026-12-13-v2`

Yeni sözleşmeler aşağıdaki kaynakları kullanır. Eski dosyalar ve sürümler korunur.
V2 kaynakları ortam değişkeniyle değiştirilmez; yeni metin yeni dosya ve sürüm alır.

| Dosya | SHA-256 |
|---|---|
| e-isa_Eczane_Sozlesmesi_Ek1_v2.docx | 76B5D02C6E309EA92AEE9BCD230FE5DCFBA74FE9884402D3F1356694F084DFF1 |
| e-isa_Teslim_Tutanagi_Ek2_v2.docx | 0DDB6D198927EF3F476F8DE590606144958037ABF739A9D3D938B598811AFBB4 |

`contract_v2.py` yalnız değişken alanları doldurur. Ek-1 B/F/G tabloları sabittir;
sponsor fiyatı eklenmez. Ek-2'nin 4/5/7 bölümleri saha için korunur. PDF,
saklanmış DOCX'ten LibreOffice ile üretilir. [Akış ve kurulum](../../docs/abonelik-sozlesme-v2-2026-12-13.md).

## 8 Kasım 2026 — `2026-EK1` (önceki sürüm)

8 Kasım 2026'da kullanıcının sağladığı iki DOCX değiştirilmeden bu klasöre kopyalandı.
Uygulama önce `EISA_CONTRACT_EK1_TEMPLATE` / `EISA_CONTRACT_EK2_TEMPLATE` ortam
değişkenlerine, sonra bu sürümlü kaynaklara bakar. Kaynak dosyaları yerinde değiştirmeyin.

| Dosya | SHA-256 |
|---|---|
| e-isa_Eczane_Sozlesmesi_Ek1_Son.docx | 72CBDF349394D9AAFD070E747DF5C27E6FA55E70BF1467056687A7F3C9661F71 |
| e-isa_Zimmet_Tutanagi_Ek2.docx | 113EC517C0528AB4E73C2AA1E8240877B0502E9B23C02A7EDB23E8C4870D30A2 |

`apps/abonelik/contract_docx.py` değişken alanları doldurur. Ek-2'nin 4, 5 ve 7.
bölümleri (XML'deki 3, 4 ve 5. tablo indeksleri) elle tamamlanmak üzere korunur.
Ekran önizlemesi doldurulan DOCX'teki tam metin ve tablolardan üretilir; Word'ün
sayfalama ve görsel yerleşiminin birebir tarayıcı karşılığı değildir.
