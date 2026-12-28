"""APScheduler job fonksiyonları — abonelik faturalandırma otomasyonu.

``run_scheduler`` management command'ı bu fonksiyonları kaydeder. Tüm işler
idempotenttir; günde bir kez çalışacak şekilde tasarlanmıştır ama aynı gün
birden çok kez tetiklense de mükerrer fatura üretmez.

Jobs:
  gunluk_faturalandirma — Kullanım bedeli + cihaz taksiti + cihaz kira üretir, gecikmişleri işaretler.
"""
from __future__ import annotations

import logging

logger = logging.getLogger(__name__)


def gunluk_faturalandirma() -> None:
    """Günlük abonelik faturalandırma döngüsü.

    1) Aktif sözleşmeler için içinde bulunulan dönemin kullanım bedelini üret
       (öteleme dönemi ve sözleşme bitişi dikkate alınır).
    2) Cihaz kira/taksit faturalarını da 15 kesim / 25 vade takviminde üret.
    3) Vadesi geçmiş faturaları GECIKTI yap.
    """
    from apps.abonelik.services import (
        faturala_ayri,
        guncelle_gecikmis_faturalar,
    )

    yeni = faturala_ayri()
    gecikmis = guncelle_gecikmis_faturalar()
    logger.info(
        "gunluk_faturalandirma tamamlandi: ayri=%d gecikmis=%d",
        yeni, gecikmis,
    )
