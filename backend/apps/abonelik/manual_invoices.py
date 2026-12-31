"""Sözleşmeye bağlı manuel fatura ve aynı borcun tekrar kesilmesini önleyen kontroller."""
import datetime as dt
from decimal import Decimal

from django.db import transaction
from django.db.models import Q
from django.utils import timezone

from apps.core.uow import UnitOfWork
from . import services
from .models import CihazOdemePlani, Fatura, FaturaKalemi, Sozlesme


ABONELIK = Q(tip=Fatura.Tip.KULLANIM_BEDELI) | Q(kalemler__tip=FaturaKalemi.KalemTip.ABONELIK)
CIHAZ_TIPLERI = (Fatura.Tip.CIHAZ_TAKSIT, Fatura.Tip.CIHAZ_KIRA)


def check_conflicts(invoice, lines):
    """Ayrı ve birleşik fatura aynı dönemin aynı kalemini içeremez."""
    existing = Fatura.objects.filter(sozlesme_id=invoice.sozlesme_id, eczane_id=invoice.eczane_id,
                                     donem=invoice.donem).exclude(durum=Fatura.Durum.IPTAL)
    if invoice.pk:
        existing = existing.exclude(pk=invoice.pk)
    for line in lines:
        if line["tip"] == FaturaKalemi.KalemTip.ABONELIK:
            conflict = existing.filter(ABONELIK)
            if invoice.hizmet_baslangic and invoice.hizmet_bitis:
                conflict = conflict.exclude(hizmet_bitis__lte=invoice.hizmet_baslangic).exclude(
                    hizmet_baslangic__gte=invoice.hizmet_bitis)
        elif line["tip"] in CIHAZ_TIPLERI:
            plan = line["cihaz_plani"]
            conflict = existing.filter(
                Q(tip__in=CIHAZ_TIPLERI, cihaz_plani=plan) |
                Q(kalemler__tip__in=CIHAZ_TIPLERI, kalemler__cihaz_plani=plan)
            )
        else:
            continue
        other = conflict.first()
        if other:
            raise ValueError(f"Bu dönem için aynı kalem #{other.pk} numaralı faturada var. "
                             "Önce ilgili faturayı iptal edin.")


def check_subscription_month(invoice):
    start = dt.date.fromisoformat(invoice.donem + "-01")
    if (invoice.kullanim_ek_gun or invoice.kullanim_tam_ay != 1
            or invoice.hizmet_baslangic not in (None, start)
            or invoice.hizmet_bitis not in (None, services.add_months(start, 1))):
        raise ValueError("Yalnızca tam takvim ayına ait kullanım faturası yeniden oluşturulabilir.")


def _subscription_period(contract, month, source):
    # İptalden sonra da yalnız tam aylık kullanım faturası kesilebilir.
    invoices = contract.faturalar.filter(ABONELIK, donem=month)
    if source:
        previous = invoices.filter(pk=source, durum=Fatura.Durum.IPTAL).first()
        if not previous:
            raise ValueError("İptal edilen abonelik faturası bu sözleşme ve döneme ait değil.")
    else:
        previous = (invoices.filter(durum=Fatura.Durum.IPTAL).order_by("-iptal_tarihi", "-id").first()
                    or invoices.first())
    if previous:
        check_subscription_month(previous)
        if previous.hizmet_baslangic and previous.hizmet_bitis:
            return dict(hizmet_baslangic=previous.hizmet_baslangic, hizmet_bitis=previous.hizmet_bitis)
    for cycle in services.kalan_kullanim_donemleri(contract):
        period = services.donem_str(cycle["period"])
        if period == month:
            return dict(hizmet_baslangic=cycle["period"], hizmet_bitis=cycle["hizmet_bitis"],
                        kullanim_tam_ay=cycle["tam_ay"], kullanim_ek_gun=cycle["ek_gun"],
                        kullanim_baz_gun=cycle["baz_gun"])
        if period > month:
            break
    if previous:
        # Tarih aralığı tutmayan eski fatura, dönem bilgisiyle izlenmeye devam eder.
        return {}
    raise ValueError("Bu ayda başlayan abonelik dönemi yok. Sözleşmenin ödeme takvimini kontrol edin.")


def _device_period(contract, month, plan_id):
    plans = contract.cihaz_planlari.filter(tip__in=("SATILIK", "KIRALIK")).exclude(durum="IPTAL")
    if not plan_id:
        if plans.exists():
            raise ValueError("Sözleşmeye ait cihaz planını seçin.")
        return None, None, {}
    plan = plans.filter(pk=plan_id).first()
    if not plan:
        raise ValueError("Cihaz planı bu sözleşmede kullanılamıyor.")
    start = services.cihaz_donem_tarihi(plan, 0)
    offset = services._ay_farki(start, dt.date.fromisoformat(month + "-01"))
    sale = plan.tip == CihazOdemePlani.Tip.SATILIK
    if offset < 0 or (sale and offset >= plan.taksit_sayisi):
        raise ValueError("Seçilen dönem cihaz ödeme planının dışında.")
    period = services.cihaz_donem_tarihi(plan, offset)
    if period >= contract.bitis_tarihi:
        raise ValueError("Cihaz dönemi sözleşme bitişinden önce olmalı.")
    return plan, offset + 1 if sale else None, dict(
        hizmet_baslangic=period,
        hizmet_bitis=min(services.cihaz_donem_tarihi(plan, offset + 1), contract.bitis_tarihi),
    )


@transaction.atomic
def create_manual_invoice(*, user, sozlesme, donem, kesim_tarihi, vade_tarihi, aciklama,
                          abonelik=None, cihaz=None, cihaz_plani=None, kaynak_fatura=None):
    if kesim_tarihi.day != 15 or vade_tarihi != kesim_tarihi.replace(day=25):
        raise ValueError("Fatura kesimi ayın 15'i, son ödeme tarihi aynı ayın 25'i olmalıdır.")
    # Otomatik kesimle aynı sözleşme kilidini kullan.
    contract = Sozlesme.objects.select_for_update().filter(
        pk=sozlesme, tur=Sozlesme.Tur.STANDART, durum=Sozlesme.Durum.AKTIF,
    ).first()
    if not contract:
        raise ValueError("Faturalandırılabilir bir standart sözleşme seçin.")
    if not (services.donem_str(contract.baslangic_tarihi) <= donem <=
            services.donem_str(contract.bitis_tarihi - dt.timedelta(days=1))):
        raise ValueError("Fatura dönemi sözleşme tarihleri içinde olmalı.")

    lines = []
    kind = Fatura.Tip.KULLANIM_BEDELI
    plan = number = None
    dates = {}
    if abonelik:
        dates = _subscription_period(contract, donem, kaynak_fatura)
        lines.append(services._vergi_kalemi(
            tip=FaturaKalemi.KalemTip.ABONELIK, matrah=abonelik["matrah"],
            kdv_orani=abonelik.get("kdv_orani", contract.kdv_orani),
            tevkifat_orani=abonelik.get("tevkifat_orani", contract.tevkifat_orani),
            cihaz_plani=None, taksit_no=None, aciklama=f"{donem} abonelik bedeli",
        ))
    if cihaz:
        plan, number, device_dates = _device_period(contract, donem, cihaz_plani)
        if not abonelik:
            dates = device_dates
        rent = plan and plan.tip == CihazOdemePlani.Tip.KIRALIK
        device_type = Fatura.Tip.CIHAZ_KIRA if rent else Fatura.Tip.CIHAZ_TAKSIT
        kind = Fatura.Tip.BIRLESIK if abonelik else device_type
        label = "Cihaz kirası" if rent else (f"Cihaz taksiti {number}/{plan.taksit_sayisi}" if plan else "Cihaz bedeli")
        lines.append(services._vergi_kalemi(
            tip=device_type, matrah=cihaz["matrah"],
            kdv_orani=cihaz.get("kdv_orani", plan.cihaz_kdv_orani if plan else 0),
            tevkifat_orani=cihaz.get("tevkifat_orani", plan.tevkifat_orani if plan else ""),
            cihaz_plani=plan, taksit_no=number, aciklama=label,
        ))
    totals = {field: sum(line[field] for line in lines)
              for field in ("matrah", "kdv_tutari", "tevkifat_tutari", "tutar")}
    if max(totals.values()) > Decimal("9999999999.99"):
        raise ValueError("Fatura tutarı izin verilen üst sınırı aşıyor.")
    invoice = Fatura(
        manuel=True, sozlesme=contract, eczane_id=contract.eczane_id, tip=kind, donem=donem,
        kesim_tarihi=kesim_tarihi, vade_tarihi=vade_tarihi, cihaz_plani=plan, taksit_no=number,
        durum=Fatura.Durum.GECIKTI if vade_tarihi < timezone.localdate() else Fatura.Durum.BEKLIYOR,
        aciklama=aciklama or " · ".join(line["aciklama"] for line in lines), **dates, **totals,
    )
    check_conflicts(invoice, lines)
    with UnitOfWork(user=user) as uow:
        uow.add(invoice)
        for line in lines:
            uow.add(FaturaKalemi(fatura=invoice, **line))
    return invoice
