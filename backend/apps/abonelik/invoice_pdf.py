"""Muhasebe programından gelen PDF'leri içeriğini değiştirmeden saklar."""
import hashlib
import logging

from apps.core.services.storage_service import StorageService
from apps.core.uow import ConcurrencyError, UnitOfWork
from .models import FaturaPdf

logger = logging.getLogger(__name__)


class InvoicePdfError(Exception):
    pass


def archive_pdf(fatura, uow):
    previous = fatura.pdfler.filter(aktif=True).first()
    if previous:
        previous.aktif = False
        uow.update(previous, update_fields=["aktif"])


def save_pdf(fatura, *, belge, surum, user):
    if fatura.surum != surum:
        raise ConcurrencyError()
    try:
        storage = StorageService()
        key, checksum = storage.upload_file_with_checksum(belge, prefix=f"faturalar/{fatura.pk}")
    except Exception as exc:
        logger.exception("Fatura PDF yükleme hatası, fatura=%s", fatura.pk)
        raise InvoicePdfError("Fatura PDF'si kaydedilemedi. Lütfen tekrar deneyin.") from exc

    try:
        with UnitOfWork(user=user) as uow:
            # Depolama sırasında satırı kilitleme. Sürüm değiştiyse yeni dosyayı yayımlama.
            uow.update(fatura, expected_version=surum, update_fields=[])
            archive_pdf(fatura, uow)
            uow.add(FaturaPdf(fatura=fatura, object_key=key, checksum=checksum, boyut=belge.size))
    except Exception:
        try:
            storage.delete_object(key)
        except Exception:
            logger.exception("Kaydedilemeyen PDF temizlenemedi, fatura=%s", fatura.pk)
        raise


def read_pdf(pdf):
    try:
        content = StorageService().read_object(pdf.object_key)
    except Exception as exc:
        logger.exception("Fatura PDF indirme hatası, fatura=%s", pdf.fatura_id)
        raise InvoicePdfError("Fatura PDF'si alınamadı. Lütfen tekrar deneyin.") from exc
    if len(content) != pdf.boyut or f"sha256:{hashlib.sha256(content).hexdigest()}" != pdf.checksum:
        logger.error("Fatura PDF bütünlük hatası, fatura=%s", pdf.fatura_id)
        raise InvoicePdfError("Fatura PDF'sinin bütünlüğü doğrulanamadı.")
    return content
