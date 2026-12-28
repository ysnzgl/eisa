"""Fiziksel donanım ile provizyonla tanınan kiosk kaydının tekil eşleştirmesi."""
from django.db import transaction
from rest_framework.exceptions import ValidationError

from apps.core.uow import UnitOfWork
from .models import FizikselCihaz, Kiosk


@transaction.atomic
def eslestir_cihaz(cihaz_id, kiosk_id, *, user=None):
    kiosk = Kiosk.objects.select_for_update().get(pk=kiosk_id)
    device = FizikselCihaz.objects.select_for_update().filter(pk=cihaz_id, aktif=True).first()
    if device is None:
        raise ValidationError({"fiziksel_cihaz_id": "Aktif fiziksel cihaz kaydı bulunamadı."})
    if device.kiosk_id not in (None, kiosk.pk):
        raise ValidationError({"fiziksel_cihaz_id": "Bu seri numarası başka bir kiosk ile eşleşmiş."})
    if device.eczane_id not in (None, kiosk.eczane_id):
        raise ValidationError({"fiziksel_cihaz_id": "Cihaz seçilen eczaneye ait değil."})
    if FizikselCihaz.objects.filter(kiosk=kiosk).exclude(pk=device.pk).exists():
        raise ValidationError({"fiziksel_cihaz_id": "Bu kiosk başka bir seri numarasıyla eşleşmiş."})
    kontrol_et_sozlesme(device, kiosk.eczane_id)
    if device.kiosk_id == kiosk.pk:
        return device
    device.kiosk = kiosk
    device.eczane_id = kiosk.eczane_id
    with UnitOfWork(user=user) as uow:
        uow.update(device, update_fields=["kiosk", "eczane"])
    return device


def kontrol_et_sozlesme(device, eczane_id):
    from apps.abonelik.services import cihaz_baglantilari, cihaz_sozlesme_planlari

    plans = cihaz_sozlesme_planlari().filter(cihazlar=device).exclude(sozlesme__eczane_id=eczane_id)
    links = cihaz_baglantilari(plans)
    if links:
        link = links[0]
        raise ValidationError({"detail": f"{device.seri_no} · {link['eczane_ad']} eczanesinin SZ-{link['id']} sözleşmesine bağlı."})


def bildirilen_seri(metadata):
    if not isinstance(metadata, dict):
        return ""
    serial = str(metadata.get("serial_no") or metadata.get("device_serial") or metadata.get("seri_no") or "").strip()
    if len(serial) > 128 or serial.lower() in {"unknown", "not specified", "default string", "to be filled by o.e.m.", "none", "system serial number"}:
        return ""
    return serial.upper()


@transaction.atomic
def provizyon_eslestir(kiosk, metadata, cihaz_id=None, user=None):
    serial = bildirilen_seri(metadata)
    if cihaz_id:
        device = eslestir_cihaz(cihaz_id, kiosk.pk, user=user)
        if serial and serial != device.seri_no.upper():
            raise ValidationError({"detail": "Seçilen cihazın seri numarası kioskun bildirdiği numarayla uyuşmuyor."})
        return device
    if not serial:
        return
    kiosk = Kiosk.objects.select_for_update().get(pk=kiosk.pk)
    linked = FizikselCihaz.objects.filter(kiosk=kiosk).first()
    if (linked and linked.seri_no.upper() == serial and linked.eczane_id == kiosk.eczane_id
            and linked.marka and linked.model and linked.model.lower() not in ("unknown", "not specified", "belirtilmedi")):
        return linked
    if linked and linked.seri_no.upper() != serial:
        raise ValidationError({"detail": "Kiosk farklı bir cihazla eşleşmiş."})
    vendor = str(metadata.get("system_vendor") or "").strip()[:100]
    model = str(metadata.get("system_model") or "").strip()[:150]
    device, _ = FizikselCihaz.objects.get_or_create(
        seri_no__iexact=serial,
        defaults=dict(seri_no=serial, marka=vendor, model=model or "Belirtilmedi"),
    )
    device = eslestir_cihaz(device.pk, kiosk.pk, user=user)
    changes = {}
    if not device.marka and vendor:
        changes["marka"] = vendor
    if model and device.model.lower() in ("", "unknown", "not specified", "belirtilmedi"):
        changes["model"] = model
    if changes:
        for key, value in changes.items():
            setattr(device, key, value)
        with UnitOfWork(user=user) as uow:
            uow.update(device, update_fields=list(changes))
    return device


def silme_engeli(device):
    if device.kiosk_id or getattr(device, "provizyon_aldi", False):
        return "Kiosk ile eşleşmiş veya provizyon almış cihaz silinemez."
    if device.sozlesmede_kullanildi or getattr(device, "plana_bagli", False):
        return "Sözleşmede kullanılmış cihaz silinemez."
    return ""
