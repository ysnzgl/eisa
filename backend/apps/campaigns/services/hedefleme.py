"""Sponsorlukların ortak hedefleme kuralı: eczane, il, ilçe ve sponsorluk bölgesi.

Bir eczane; seçilen eczanelerden biriyse, ili veya ilçesi seçildiyse ya da kapsamına
girdiği aktif ve geçerli bir bölge seçildiyse hedeftedir (herhangi biri yeterli).
Kural her sorguda yeniden değerlendirilir; hedef bölgeye/ile sonradan eklenen eczane
sponsorluğu otomatik alır. Kiosk sponsorluğu, Eczacı Ekran, Ürün Kutucuğu ve Barkod
Logo aynı kuralı kullanır.
"""
from __future__ import annotations

from django.db.models import Q
from django.utils import timezone

from ..models import Bolge


def gecerli_bolgeler(gun=None):
    gun = gun or timezone.localdate()
    return Bolge.objects.filter(aktif=True, gecerlilik_baslangic__lte=gun).filter(
        Q(gecerlilik_bitis__isnull=True) | Q(gecerlilik_bitis__gte=gun)
    )


def eczanenin_bolgeleri(eczane, gun=None) -> list[int]:
    """Eczaneyi kapsayan geçerli bölgeler (il tamamı veya eşleşen ilçe)."""
    return list(
        gecerli_bolgeler(gun).filter(
            Q(kapsamlar__il_id=eczane.il_id)
            & (Q(kapsamlar__ilce__isnull=True) | Q(kapsamlar__ilce_id=eczane.ilce_id))
        ).values_list("pk", flat=True).distinct()
    )


def eczaneyi_hedefleyen(eczane, *, eczane_alani, il_alani, ilce_alani, bolge_alani, gun=None) -> Q:
    """Sponsorluk modelinde, verilen eczaneyi hedefleyen kayıtlar için Q."""
    q = (
        Q(**{f"{eczane_alani}__id": eczane.pk})
        | Q(**{f"{il_alani}__id": eczane.il_id})
        | Q(**{f"{ilce_alani}__id": eczane.ilce_id})
    )
    bolge_idleri = eczanenin_bolgeleri(eczane, gun)
    if bolge_idleri:
        q |= Q(**{f"{bolge_alani}__id__in": bolge_idleri})
    return q


def hedefsiz(*, eczane_alani, il_alani, ilce_alani, bolge_alani) -> Q:
    """Dört hedef alanı da boş olan kayıtlar."""
    return Q(**{
        f"{eczane_alani}__isnull": True, f"{il_alani}__isnull": True,
        f"{ilce_alani}__isnull": True, f"{bolge_alani}__isnull": True,
    })


def hedefteki_eczaneler(*, eczane_idleri=(), il_idleri=(), ilce_idleri=(), bolge_idleri=(), gun=None) -> Q:
    """Eczane modelinde hedefe giren eczaneler için Q (hedef yoksa hiçbiri)."""
    q = Q(pk__in=list(eczane_idleri)) | Q(il_id__in=list(il_idleri)) | Q(ilce_id__in=list(ilce_idleri))
    bolge_idleri = list(bolge_idleri)
    if bolge_idleri:
        for bolge in gecerli_bolgeler(gun).filter(pk__in=bolge_idleri).prefetch_related("kapsamlar"):
            for k in bolge.kapsamlar.all():
                q |= Q(il_id=k.il_id, ilce_id=k.ilce_id) if k.ilce_id else Q(il_id=k.il_id)
    return q