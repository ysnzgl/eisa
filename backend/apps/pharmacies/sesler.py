"""Eczane kiosk sesleri: eczacının kendi sesleri ve yönetici denetimi."""
import io
import logging

from django.db.models import Prefetch, Q
from django.http import FileResponse
from django.shortcuts import get_object_or_404
from rest_framework import serializers, status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.audit.models import DenetimLogu, kayit_birak
from apps.core.uow import UnitOfWork
from apps.users.models import Kullanici
from core_api.cookie_jwt import JWTCookieAuthentication

from .models import Eczane, EczaneSesi
from .permissions import IsEczaciPanelAcik, IsSuperAdmin
from .views import _client_ip, _validate_idle_audio

logger = logging.getLogger(__name__)

_SINIR_MESAJI = f"Bir eczanenin en fazla {EczaneSesi.EN_FAZLA} sesi olabilir. Yeni ses için önce birini silin."
_KAPALI_MESAJI = "Bu eczanenin kendi sesleri yönetici tarafından kapatıldı."


class AralikSerializer(serializers.Serializer):
    baslangic = serializers.IntegerField(min_value=0, max_value=23)
    bitis = serializers.IntegerField(min_value=1, max_value=24)
    adet = serializers.IntegerField(min_value=1)

    def validate(self, attrs):
        if attrs["baslangic"] >= attrs["bitis"]:
            raise serializers.ValidationError("Aralığın bitişi başlangıcından sonra olmalıdır.")
        if attrs["adet"] > (attrs["bitis"] - attrs["baslangic"]) * EczaneSesi.SAATTE_EN_FAZLA:
            raise serializers.ValidationError(f"Bir ses saatte en fazla {EczaneSesi.SAATTE_EN_FAZLA} kez çalabilir.")
        return attrs


def _ilk_hata(hatalar):
    while isinstance(hatalar, (list, dict)):
        hatalar = next(h for h in (hatalar.values() if isinstance(hatalar, dict) else hatalar) if h)
    return str(hatalar)


class EczaneSesiSerializer(serializers.ModelSerializer):
    # Multipart yuklemede JSON metni olarak gelir.
    araliklar = serializers.JSONField(required=False)
    gunler = serializers.ListField(child=serializers.IntegerField(min_value=1, max_value=7), required=False)
    yonetici_ekledi = serializers.SerializerMethodField()

    class Meta:
        model = EczaneSesi
        fields = (
            "id", "ad", "original_name", "mod", "araliklar", "gunler", "aktif",
            "engellendi", "engel_nedeni", "yonetici_ekledi", "olusturulma_tarihi",
        )
        read_only_fields = ("id", "original_name", "engellendi", "engel_nedeni", "olusturulma_tarihi")

    def get_yonetici_ekledi(self, obj):
        return bool(obj.olusturan and obj.olusturan.rol == Kullanici.Rol.SUPERADMIN)

    def validate_araliklar(self, value):
        serializer = AralikSerializer(data=value, many=True)
        if not serializer.is_valid():
            raise serializers.ValidationError(_ilk_hata(serializer.errors))
        araliklar = sorted((dict(item) for item in serializer.validated_data), key=lambda item: item["baslangic"])
        if len(araliklar) > EczaneSesi.EN_FAZLA_ARALIK:
            raise serializers.ValidationError(f"Bir ses için en fazla {EczaneSesi.EN_FAZLA_ARALIK} aralık eklenebilir.")
        if any(onceki["bitis"] > sonraki["baslangic"] for onceki, sonraki in zip(araliklar, araliklar[1:])):
            raise serializers.ValidationError("Saat aralıkları çakışmamalıdır.")
        return araliklar

    def validate_gunler(self, value):
        return sorted(set(value))

    def validate(self, attrs):
        def deger(alan, varsayilan):
            return attrs.get(alan, getattr(self.instance, alan, varsayilan))

        if deger("mod", EczaneSesi.Mod.SAATLI) != EczaneSesi.Mod.DONGU:
            if not deger("araliklar", []):
                raise serializers.ValidationError({"araliklar": ["En az bir saat aralığı ekleyin."]})
            if not deger("gunler", []):
                raise serializers.ValidationError({"gunler": ["En az bir gün seçin."]})
        return attrs


class _NedenSerializer(serializers.Serializer):
    neden = serializers.CharField(max_length=250, required=False, allow_blank=True, default="")

    def zorunlu_neden(self, gerekli):
        neden = self.validated_data["neden"]
        if gerekli and not neden:
            raise serializers.ValidationError({"neden": ["Gerekçe yazın; eczacı bu metni görür."]})
        return neden if gerekli else ""


class SesEngelSerializer(_NedenSerializer):
    engellendi = serializers.BooleanField()


class SesKapaliSerializer(_NedenSerializer):
    kapali = serializers.BooleanField()


def _nesneyi_sil(object_key):
    """Depodaki dosyayı siler; kayıt zaten silindiği için hata işlemi bozmaz."""
    from apps.core.services.storage_service import StorageService
    try:
        StorageService().delete_object(object_key)
    except Exception:
        logger.exception("Eczane sesi depodan silinemedi", extra={"object_key": object_key})


def _ekleme_engeli(eczane):
    if eczane.ses_kapali:
        return _KAPALI_MESAJI
    if eczane.sesler.count() >= EczaneSesi.EN_FAZLA:
        return _SINIR_MESAJI
    return None


class _SesView(APIView):
    authentication_classes = [JWTCookieAuthentication]

    def _denetim(self, eylem, hedef, ozet, **metadata):
        kayit_birak(
            eylem=eylem, aktor=self.request.user, hedef=hedef, ozet=f"{ozet}: {hedef.ad}",
            metadata=metadata, ip_adresi=_client_ip(self.request),
        )

    def _ses_denetimi(self, eylem, ses, ozet, **metadata):
        self._denetim(eylem, ses, ozet, eczane_id=ses.eczane_id, object_key=ses.object_key, **metadata)

    def _ekle(self, request, eczane):
        serializer = EczaneSesiSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        dosya = request.FILES.get("dosya")
        if dosya is None:
            return Response({"dosya": ["Ses dosyası seçin."]}, status=status.HTTP_400_BAD_REQUEST)
        content_type, hata = _validate_idle_audio(dosya)
        if hata:
            return Response({"dosya": [hata]}, status=status.HTTP_400_BAD_REQUEST)
        engel = _ekleme_engeli(eczane)
        if engel:
            return Response({"detail": engel}, status=status.HTTP_400_BAD_REQUEST)

        from apps.core.services.storage_service import StorageService
        try:
            object_key, checksum = StorageService().upload_file_with_checksum(dosya, prefix="kiosk-audio")
        except Exception:
            logger.exception("Eczane sesi yuklenemedi", extra={"eczane_id": eczane.pk})
            return Response({"detail": "Ses dosyası depolama alanına yüklenemedi."}, status=503)

        ses = None
        try:
            with UnitOfWork(user=request.user) as uow:
                # Eszamanli yuklemeler siniri asmasin diye eczane satiri kilitlenir.
                engel = _ekleme_engeli(Eczane.objects.select_for_update().get(pk=eczane.pk))
                if engel is None:
                    ses = uow.add(EczaneSesi(
                        eczane=eczane, object_key=object_key, checksum=checksum,
                        original_name=dosya.name[:255], content_type=content_type,
                        **serializer.validated_data,
                    ))
        finally:
            if ses is None:
                _nesneyi_sil(object_key)
        if ses is None:
            return Response({"detail": engel}, status=status.HTTP_400_BAD_REQUEST)
        self._ses_denetimi(DenetimLogu.Eylem.OLUSTUR, ses, "Eczane sesi yuklendi")
        return Response(EczaneSesiSerializer(ses).data, status=status.HTTP_201_CREATED)

    def _sil(self, request, ses):
        self._ses_denetimi(DenetimLogu.Eylem.SIL, ses, "Eczane sesi silindi")
        with UnitOfWork(user=request.user) as uow:
            uow.delete(ses)
        _nesneyi_sil(ses.object_key)
        return Response(status=status.HTTP_204_NO_CONTENT)

    @staticmethod
    def _dosya(ses):
        from apps.core.services.storage_service import StorageService
        try:
            veri = StorageService().read_object(ses.object_key)
        except Exception:
            return Response({"detail": "Ses dosyası okunamadı."}, status=503)
        response = FileResponse(io.BytesIO(veri), content_type=ses.content_type)
        response["Cache-Control"] = "private, no-store"
        return response


# ── Eczacı ───────────────────────────────────────────────────────────────────

class EczaneSesiListView(_SesView):
    """``GET/POST /api/pharmacies/me/sesler/``"""

    permission_classes = [IsEczaciPanelAcik]

    def get(self, request):
        eczane = get_object_or_404(Eczane, pk=request.user.eczane_id)
        return Response({
            "en_fazla": EczaneSesi.EN_FAZLA,
            "gecerlilik_dakika": EczaneSesi.GECERLILIK_DAKIKA,
            "kapali": eczane.ses_kapali,
            "kapatma_nedeni": eczane.ses_kapatma_nedeni,
            "sesler": EczaneSesiSerializer(eczane.sesler.select_related("olusturan"), many=True).data,
        })

    def post(self, request):
        return self._ekle(request, get_object_or_404(Eczane, pk=request.user.eczane_id))


class EczaneSesiDetailView(_SesView):
    """``PATCH/DELETE /api/pharmacies/me/sesler/<id>/`` — dosya değişmez, silinip yeniden yüklenir."""

    permission_classes = [IsEczaciPanelAcik]

    def patch(self, request, pk):
        with UnitOfWork(user=request.user) as uow:
            ses = get_object_or_404(
                EczaneSesi.objects.select_for_update(), pk=pk, eczane_id=request.user.eczane_id,
            )
            serializer = EczaneSesiSerializer(ses, data=request.data, partial=True)
            serializer.is_valid(raise_exception=True)
            for alan, deger in serializer.validated_data.items():
                setattr(ses, alan, deger)
            uow.update(ses)
        self._ses_denetimi(DenetimLogu.Eylem.GUNCELLE, ses, "Eczane sesi guncellendi")
        return Response(EczaneSesiSerializer(ses).data)

    def delete(self, request, pk):
        return self._sil(request, get_object_or_404(EczaneSesi, pk=pk, eczane_id=request.user.eczane_id))


class EczaneSesiDinleView(_SesView):
    """``GET /api/pharmacies/me/sesler/<id>/dinle/``"""

    permission_classes = [IsEczaciPanelAcik]

    def get(self, request, pk):
        return self._dosya(get_object_or_404(EczaneSesi, pk=pk, eczane_id=request.user.eczane_id))


# ── Yönetici ─────────────────────────────────────────────────────────────────

class YoneticiSesListView(_SesView):
    """``GET/POST /api/pharmacies/eczane-sesleri/`` — eczane bazında sesler / eczane adına yükleme.

    Filtresiz liste sesi olan veya sesleri kapatılmış eczaneleri, ``?eczane=<id>`` ise
    hiç sesi olmasa da o eczaneyi döndürür.
    """

    permission_classes = [IsSuperAdmin]

    def get(self, request):
        eczaneler = Eczane.objects.select_related("il", "ilce").prefetch_related(
            Prefetch("sesler", queryset=EczaneSesi.objects.select_related("olusturan"))
        ).order_by("ad", "id")
        eczane_id = request.query_params.get("eczane")
        if eczane_id:
            if not eczane_id.isdecimal():
                return Response({"detail": "Geçersiz eczane."}, status=status.HTTP_400_BAD_REQUEST)
            eczaneler = eczaneler.filter(pk=eczane_id)
        else:
            eczaneler = eczaneler.filter(Q(sesler__isnull=False) | Q(ses_kapali=True)).distinct()
        return Response({
            "en_fazla": EczaneSesi.EN_FAZLA,
            "eczaneler": [{
                "id": eczane.pk,
                "ad": eczane.ad,
                "il_adi": eczane.il.ad,
                "ilce_adi": eczane.ilce.ad,
                "kapali": eczane.ses_kapali,
                "kapatma_nedeni": eczane.ses_kapatma_nedeni,
                "sesler": EczaneSesiSerializer(eczane.sesler.all(), many=True).data,
            } for eczane in eczaneler],
        })

    def post(self, request):
        eczane_id = str(request.data.get("eczane") or "")
        if not eczane_id.isdecimal():
            return Response({"eczane": ["Eczane seçin."]}, status=status.HTTP_400_BAD_REQUEST)
        return self._ekle(request, get_object_or_404(Eczane, pk=eczane_id))


class YoneticiSesDetailView(_SesView):
    """``PATCH {engellendi, neden}`` / ``DELETE /api/pharmacies/eczane-sesleri/<id>/``"""

    permission_classes = [IsSuperAdmin]

    def patch(self, request, pk):
        serializer = SesEngelSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        engellendi = serializer.validated_data["engellendi"]
        neden = serializer.zorunlu_neden(engellendi)
        with UnitOfWork(user=request.user) as uow:
            ses = get_object_or_404(EczaneSesi.objects.select_for_update(), pk=pk)
            ses.engellendi, ses.engel_nedeni = engellendi, neden
            uow.update(ses, update_fields=["engellendi", "engel_nedeni"])
        self._ses_denetimi(
            DenetimLogu.Eylem.GUNCELLE, ses,
            "Eczane sesi engellendi" if engellendi else "Eczane sesi engeli kaldirildi", neden=neden,
        )
        return Response(EczaneSesiSerializer(ses).data)

    def delete(self, request, pk):
        return self._sil(request, get_object_or_404(EczaneSesi, pk=pk))


class YoneticiSesDinleView(_SesView):
    """``GET /api/pharmacies/eczane-sesleri/<id>/dinle/``"""

    permission_classes = [IsSuperAdmin]

    def get(self, request, pk):
        return self._dosya(get_object_or_404(EczaneSesi, pk=pk))


class YoneticiEczaneSesDurumuView(_SesView):
    """``PATCH {kapali, neden} /api/pharmacies/eczane-sesleri/eczane/<eczane_id>/``"""

    permission_classes = [IsSuperAdmin]

    def patch(self, request, pk):
        serializer = SesKapaliSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        kapali = serializer.validated_data["kapali"]
        neden = serializer.zorunlu_neden(kapali)
        with UnitOfWork(user=request.user) as uow:
            eczane = get_object_or_404(Eczane.objects.select_for_update(), pk=pk)
            eczane.ses_kapali, eczane.ses_kapatma_nedeni = kapali, neden
            uow.update(eczane, update_fields=["ses_kapali", "ses_kapatma_nedeni"])
        self._denetim(
            DenetimLogu.Eylem.GUNCELLE, eczane,
            "Eczane sesleri kapatildi" if kapali else "Eczane sesleri acildi", neden=neden,
        )
        return Response({"kapali": kapali, "kapatma_nedeni": neden})
