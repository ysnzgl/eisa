import datetime as dt
from decimal import Decimal
from unittest.mock import MagicMock

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from rest_framework.test import APIClient

from apps.abonelik import services
from apps.abonelik.invoice_corrections import correct, preview
from apps.abonelik.models import Fatura, FaturaPdf, Sozlesme
from apps.core.services.storage_service import StorageService


PDF = b"%PDF-1.7\n%\xe2\xe3\xcf\xd3\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n"


@pytest.fixture
def storage(monkeypatch):
    # Yalnız RustFS istemcisini taklit et. Seek, SHA-256 ve bağlantı kapatma gerçek servis üzerinden çalışır.
    client = MagicMock()
    objects = {}

    def put(*, object_name, data, length, content_type, **kwargs):
        assert content_type == "application/pdf"
        objects[object_name] = data.read(length)

    def get(bucket, key):
        result = MagicMock()
        result.read.return_value = objects[key]
        return result

    client.put_object.side_effect = put
    client.get_object.side_effect = get
    client.remove_object.side_effect = lambda bucket, key: objects.pop(key)
    monkeypatch.setattr(StorageService, "_instance", None)
    monkeypatch.setattr("apps.core.services.storage_service.Minio", lambda **kwargs: client)
    return client, objects


@pytest.fixture
def invoice(eczane):
    return Fatura.objects.create(
        eczane=eczane, tip="KULLANIM_BEDELI", donem="2026-12",
        tutar=Decimal("120.00"), vade_tarihi=dt.date(2026, 12, 25),
    )


@pytest.fixture
def pharmacy(eczaci):
    client = APIClient()
    client.force_authenticate(eczaci)
    return client


def url(invoice, *, admin=False):
    path = "faturalar" if admin else "faturalarim"
    return f"/api/abonelik/{path}/{invoice.pk}/orijinal-pdf/"


def upload(client, invoice, data=PDF, name="Muhasebe.PDF"):
    return client.post(url(invoice, admin=True), {
        "belge": SimpleUploadedFile(name, data, content_type="application/pdf"),
        "surum": invoice.surum,
    }, format="multipart")


def test_round_trip_and_payment(invoice, storage, admin_client, superadmin, pharmacy):
    client, objects = storage
    assert pharmacy.get("/api/abonelik/faturalarim/").json()[0]["orijinal_pdf"] is None
    assert pharmacy.get(url(invoice)).status_code == 404
    client.get_object.assert_not_called()
    response = upload(admin_client, invoice)
    assert response.status_code == 200, response.content
    invoice.refresh_from_db()
    assert response.json()["surum"] == invoice.surum == 2
    assert invoice.tutar == Decimal("120.00") and invoice.durum == "BEKLIYOR"
    assert not invoice.odemeler.exists()
    pdf = invoice.orijinal_pdf
    assert pdf.olusturan == superadmin
    assert pdf.object_key.startswith(f"faturalar/{invoice.pk}/")
    assert objects[pdf.object_key] == PDF
    info = pharmacy.get("/api/abonelik/faturalarim/").json()[0]["orijinal_pdf"]
    assert info == response.json()["orijinal_pdf"]
    assert set(info) == {"olusturulma_tarihi", "boyut"} and info["boyut"] == len(PDF)
    assert pdf.object_key.encode() not in response.content
    services.ode_fatura(invoice, user=superadmin)
    for actor, admin in [(admin_client, True), (pharmacy, False)]:
        download = actor.get(url(invoice, admin=admin))
        assert download.status_code == 200
        assert download["Content-Type"] == "application/pdf"
        assert download["Content-Disposition"] == f'attachment; filename="fatura-{invoice.pk}.pdf"'
        assert download["Cache-Control"] == "private, no-store"
        assert b"".join(download.streaming_content) == PDF


def test_only_admin_writes_and_only_owner_downloads(invoice, storage, admin_client, pharmacy, eczane_b):
    client, _ = storage
    invoice.eczane = eczane_b
    invoice.save()
    assert upload(admin_client, invoice).status_code == 200
    assert pharmacy.get("/api/abonelik/faturalarim/").json() == []
    assert pharmacy.get(url(invoice)).status_code == 404
    assert pharmacy.get(url(invoice, admin=True)).status_code == 403
    assert upload(pharmacy, invoice).status_code == 403
    assert pharmacy.post(url(invoice), {}).status_code == 405
    assert APIClient().get(url(invoice)).status_code == 401
    assert APIClient().get(url(invoice, admin=True)).status_code == 401
    client.get_object.assert_not_called()
    client.put_object.assert_called_once()


@pytest.mark.parametrize("name,content", [
    ("belge.html", PDF), ("sahte.pdf", b"<html>"), ("bos.pdf", b""),
    ("eksik.pdf", b"%PDF-1.7\n"),
])
def test_invalid_upload_rejected_before_storage(invoice, admin_client, storage, name, content):
    assert upload(admin_client, invoice, content, name).status_code == 400
    storage[0].put_object.assert_not_called()
    assert not invoice.pdfler.exists()


def test_size_limit(invoice, admin_client, storage):
    large = PDF.replace(b"1 0 obj", b" " * (10 * 1024 * 1024) + b"1 0 obj")
    assert upload(admin_client, invoice, large).status_code == 400
    storage[0].put_object.assert_not_called()


def test_requires_one_file_and_version(invoice, admin_client, storage):
    path = url(invoice, admin=True)
    assert admin_client.post(path, {"surum": 1}, format="multipart").status_code == 400
    files = [SimpleUploadedFile(f"{i}.pdf", PDF) for i in range(2)]
    assert admin_client.post(path, {"belge": files, "surum": 1}, format="multipart").status_code == 400
    assert admin_client.post(path, {"belge": SimpleUploadedFile("a.pdf", PDF)}, format="multipart").status_code == 400
    storage[0].put_object.assert_not_called()


def test_concurrent_edit_during_upload_discards_new_file(invoice, storage, admin_client):
    client, objects = storage
    original_put = client.put_object.side_effect

    def concurrent_edit(**kwargs):
        original_put(**kwargs)
        Fatura.objects.filter(pk=invoice.pk).update(surum=2)

    client.put_object.side_effect = concurrent_edit
    assert upload(admin_client, invoice).status_code == 409
    assert not invoice.pdfler.exists()
    assert not objects


def test_replacement_keeps_old_file_private_and_checks_version(invoice, storage, admin_client, pharmacy):
    assert upload(admin_client, invoice).status_code == 200
    assert upload(admin_client, invoice).status_code == 409
    invoice.refresh_from_db()
    original = invoice.orijinal_pdf
    new = PDF.replace(b"1.7", b"2.0")
    assert upload(admin_client, invoice, new).status_code == 200
    original.refresh_from_db()
    assert not original.aktif
    assert storage[1][original.object_key] == PDF
    assert b"".join(pharmacy.get(url(invoice)).streaming_content) == new


def test_failed_replacement_keeps_previous_pdf(invoice, storage, admin_client, pharmacy, monkeypatch):
    client, objects = storage
    assert upload(admin_client, invoice).status_code == 200
    invoice.refresh_from_db()
    with monkeypatch.context() as patch:
        patch.setattr(FaturaPdf, "save", MagicMock(side_effect=RuntimeError("database error")))
        assert upload(admin_client, invoice).status_code == 500
    assert len(objects) == 1
    assert invoice.orijinal_pdf.aktif
    client.put_object.side_effect = OSError("private storage error")
    error = upload(admin_client, invoice)
    assert error.status_code == 503 and b"private storage error" not in error.content
    assert b"".join(pharmacy.get(url(invoice)).streaming_content) == PDF
    objects[invoice.orijinal_pdf.object_key] = PDF.replace(b"1.7", b"2.0")
    assert pharmacy.get(url(invoice)).status_code == 503


def test_rebuild_archives_old_pdf(invoice, storage, admin_client, superadmin):
    invoice.sozlesme = Sozlesme.objects.create(
        eczane=invoice.eczane, baslangic_tarihi=dt.date(2026, 12, 1),
        sozlesme_tipi_ay=24, aylik_kullanim_bedeli=Decimal("150.00"),
    )
    invoice.save()
    assert upload(admin_client, invoice).status_code == 200
    invoice.refresh_from_db()
    correct(invoice.pk, islem="YENIDEN_OLUSTUR", neden="Bedel değişti", surum=invoice.surum,
            user=superadmin, onizleme_anahtari=preview(invoice)["onizleme_anahtari"])
    assert not invoice.pdfler.get().aktif
    assert admin_client.get(url(invoice, admin=True)).status_code == 404
    storage[0].get_object.assert_not_called()
