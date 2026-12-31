/**
 * Yenilikler — kullanıcıya duyurulan panel değişiklikleri (en yeni en üstte).
 * Kullanıcının gördüğü bir özellik eklendiğinde veya değiştiğinde buraya bir kayıt eklenir
 * ve ilgili yardım konusu güncellenir. Kurallar: docs/ai/09-yardim-sistemi.md
 *
 *  tarih  — 'YYYY-AA-GG'
 *  baslik — kısa başlık
 *  metin  — kullanıcı diliyle 1–2 cümle: ne değişti, ne işe yarar
 *  konu   — ilgili yardım konusunun anahtarı (kayıt, o konuyu görebilen rollere gösterilir)
 */
export const YENILIKLER = [
  {
    tarih: '2026-12-31',
    baslik: 'Ek-1 bilgileri eczane kartından geliyor',
    metin: 'Eczane ve eczacı bilgilerini sözleşmede yeniden girmeniz gerekmiyor. SMS için ayrı bir cep numarasını eczane kartında saklayabilirsiniz.',
    konu: 'abonelik-odeme',
  },
  {
    tarih: '2026-12-31',
    baslik: 'Sözleşme ve Belgeler ekranı yenilendi',
    metin: 'Belge listesi ve düzenleyici artık Abonelik ve Ödeme ekranıyla aynı tasarımı kullanıyor. Telefonda tüm belge sekmelerini iki sütunda görebilirsiniz.',
    konu: 'sozlesme-belgeler',
  },
  {
    tarih: '2026-12-31',
    baslik: 'Aylık fatura takvimi',
    metin: 'İlk Fatura Tarihi aktivasyon ayına göre otomatik hesaplanır. Öteleme için Yok veya 3–6 ay seçilebilir. Kesim ayın 15’inde, son ödeme 25’indedir. Cihaz satışında 1–6 taksit seçilebilir.',
    konu: 'abonelik-odeme',
  },
  {
    tarih: '2026-12-31',
    baslik: 'Kiosk Sesleri',
    metin: 'Kendi seslerinizi yükleyip kiosklarınızda istediğiniz gün ve saatler arasında dilediğiniz kadar ya da diğer seslerle karışık çaldırabilirsiniz. En fazla 5 ses eklenebilir.',
    konu: 'eczaci-kiosk-sesleri',
  },
  {
    tarih: '2026-12-31',
    baslik: 'Eczane Sesleri',
    metin: 'Eczanelerin kiosklarında çaldırdığı kendi seslerini dinleyebilir, gerekçeyle engelleyebilir, silebilir veya eczane adına ses ekleyebilirsiniz.',
    konu: 'eczane-sesleri',
  },
  {
    tarih: '2026-12-28',
    baslik: 'Her ekranda yardım',
    metin: 'Sol menünün altındaki "Yardım" düğmesi bulunduğunuz ekranın ne işe yaradığını ve işlemlerin adım adım nasıl yapıldığını gösterir. Tüm konular menüdeki "Yardım Merkezi"nde aranabilir.',
    konu: 'yardim-kullanimi',
  },
  {
    tarih: '2026-12-28',
    baslik: 'Sözleşme ve Belgeler',
    metin: 'Eczane ve sponsorluk sözleşmeleri, ekleri ve teklifler artık sürümlü şablonlarla bu ekrandan düzenlenip yayınlanıyor.',
    konu: 'sozlesme-belgeler',
  },
  {
    tarih: '2026-12-27',
    baslik: 'İş Takibi: dosyalar pencerede görünür',
    metin: 'İş oluşturma ve düzenleme penceresi büyütüldü; uzun içerikli işlerde de "Dosyalar" bölümüne pencereyi kaydırarak ulaşabilirsiniz.',
    konu: 'is-takibi',
  },
  {
    tarih: '2026-12-15',
    baslik: 'Sponsorluklarda bölge, il, ilçe ve eczane hedefi',
    metin: 'Kiosk, Barkod Logo, Eczacı Ekran ve Ürün Kutucuğu sponsorlukları birden fazla bölge, il, ilçe ve eczane seçilerek hedeflenebilir. Hedefe sonradan eklenen eczaneler kendiliğinden dahil olur.',
    konu: 'sponsorluk-genel',
  },
];
