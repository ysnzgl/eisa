"""Ürün Kutucuğu Sponsorluğu API'si.

Admin (JWT SuperAdmin):
- ``v2/urun-sponsorluklari/`` CRUD, ``{id}/rapor/``, ``envanter/`` (tahmini kapasite)
Eczacı (JWT, yalnız kendi eczanesinin oturumu):
- ``v2/urun-kutulari/oturumlar/{oturum_id}/``          POST → kutuları seçer/döndürür
- ``v2/urun-kutulari/oturumlar/{oturum_id}/gosterim/`` POST {urun} → görünür gösterim
- ``v2/urun-kutulari/oturumlar/{oturum_id}/tiklama/``  POST {urun} → tıklama
Eczacı yanıtları sponsor firma, kampanya ve sayaç bilgisi içermez.
"""
from __future__ import annotations

import uuid

from django.db.models import Prefetch, Q
from django.shortcuts import get_object_or_404
from django.utils.dateparse import parse_datetime
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.analytics.models import OturumLogu
from apps.core.media_proxy import media_proxy_url
from apps.core.uow import UnitOfWork
from apps.pharmacies.permissions import IsEczaci, IsSuperAdmin
from core_api.cookie_jwt import JWTCookieAuthentication as JWTAuthentication

from .models import Bolge, Campaign, OturumSponsorUrun, SponsorUrun, UrunSponsorluk
from .serializers import UrunSponsorlukSerializer
from .services import urun_kutusu


class UrunSponsorlukViewSet(viewsets.ModelViewSet):
    serializer_class = UrunSponsorlukSerializer
    authentication_classes = [JWTAuthentication]
    permission_classes = [IsSuperAdmin]

    def get_queryset(self):
        qs = (
            Campaign.objects.filter(kanal=Campaign.Kanal.URUN_KUTUSU)
            .select_related("urun_sponsorluk")
            .prefetch_related(
                "urun_sponsorluk__hedef_iller", "urun_sponsorluk__hedef_ilceler__il",
                "urun_sponsorluk__hedef_eczaneler",
                Prefetch("sponsor_urunleri", queryset=SponsorUrun.objects.prefetch_related("etken_maddeler")),
            )
        )
        search = self.request.query_params.get("search")
        if search:
            qs = qs.filter(Q(name__icontains=search) | Q(advertiser_name__icontains=search))
        status_q = self.request.query_params.get("status")
        if status_q:
            qs = qs.filter(status=status_q)
        return qs.order_by("-olusturulma_tarihi")

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        if instance.tahsilatlar.exists() or instance.urun_kutusu_secimleri.exists():
            raise ValidationError({"detail": "Gösterimi veya tahsilatı bulunan sponsorluk silinemez; duraklatılabilir."})
        with UnitOfWork(user=request.user) as uow:
            uow.delete(instance)
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=True, methods=["get"])
    def rapor(self, request, pk=None):
        return Response(urun_kutusu.kampanya_raporu(self.get_object().urun_sponsorluk))

    @action(detail=False, methods=["post"])
    def envanter(self, request):
        data = request.data
        start = parse_datetime(str(data.get("start_date") or ""))
        end = parse_datetime(str(data.get("end_date") or ""))
        if not start or not end or start >= end:
            raise ValidationError({"detail": "Geçerli başlangıç ve bitiş tarihi gerekli."})
        tip = data.get("hedef_tipi") or UrunSponsorluk.HedefTipi.TUMU
        if tip not in UrunSponsorluk.HedefTipi.values:
            raise ValidationError({"hedef_tipi": "Geçersiz hedefleme."})
        bolge = Bolge.objects.prefetch_related("kapsamlar").filter(pk=data.get("bolge")).first() \
            if data.get("bolge") else None

        def ids(key):
            try:
                return [int(x) for x in data.get(key) or []]
            except (TypeError, ValueError):
                raise ValidationError({key: "Geçersiz kimlik listesi."})

        eczaneler = urun_kutusu.hedef_eczane_idleri(
            hedef_tipi=tip, bolge=bolge, il_ids=ids("hedef_iller"),
            ilce_ids=ids("hedef_ilceler"), eczane_ids=ids("hedef_eczaneler"),
        )
        return Response(urun_kutusu.envanter_tahmini(
            eczane_ids=eczaneler, start=start, end=end, haric_campaign_id=data.get("haric") or None,
        ))


def _eczaci_oturumu(request, oturum_id) -> OturumLogu:
    if not request.user.eczane_id:
        raise PermissionDenied("Eczane bağlantısı gerekli.")
    return get_object_or_404(
        OturumLogu.objects.select_related("eczane"), pk=oturum_id, eczane_id=request.user.eczane_id,
    )


class UrunKutusuOturumView(APIView):
    authentication_classes = [JWTAuthentication]
    permission_classes = [IsEczaci]

    def post(self, request, oturum_id):
        oturum = _eczaci_oturumu(request, oturum_id)
        rows = urun_kutusu.kutulari_getir(oturum)
        return Response({"urunler": [
            {
                "id": str(row.urun_id),
                "ad": row.urun.ad,
                "gorsel_url": media_proxy_url(row.urun.object_key, request)
                if row.urun.object_key else row.urun.gorsel_url,
                "sira": row.sira,
            }
            for row in rows
        ]})


class UrunKutusuOlayView(APIView):
    authentication_classes = [JWTAuthentication]
    permission_classes = [IsEczaci]
    olay = "gosterim"

    def post(self, request, oturum_id):
        oturum = _eczaci_oturumu(request, oturum_id)
        try:
            urun_id = uuid.UUID(str(request.data.get("urun")))
        except ValueError:
            raise ValidationError({"urun": "Geçersiz ürün."})
        kaydet = urun_kutusu.gosterim_kaydet if self.olay == "gosterim" else urun_kutusu.tiklama_kaydet
        try:
            yeni = kaydet(oturum_id=oturum.pk, urun_id=urun_id, eczane_id=oturum.eczane_id)
        except OturumSponsorUrun.DoesNotExist:
            return Response({"detail": "Kutu bulunamadı."}, status=status.HTTP_404_NOT_FOUND)
        return Response({"kaydedildi": yeni})