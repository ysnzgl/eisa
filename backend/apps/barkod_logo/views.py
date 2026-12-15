"""Barkod Logo yönetim view'leri (SuperAdmin JWT).

Ayrıca PNG yükleme için özel endpoint: POST /api/barkod-logo/upload-gorsel/
"""
import logging

from rest_framework import status
from rest_framework.parsers import MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.viewsets import ModelViewSet

from apps.core.media_proxy import media_proxy_url
from apps.core.services.storage_service import StorageService
from apps.pharmacies.permissions import IsSuperAdmin
from core_api.cookie_jwt import JWTCookieAuthentication as JWTAuthentication

from .models import BarkodLogo
from .serializers import BarkodLogoSerializer, validate_barkod_logo_png

logger = logging.getLogger(__name__)


class BarkodLogoViewSet(ModelViewSet):
    """CRUD — /api/barkod-logo/logolar/"""

    authentication_classes = [JWTAuthentication]
    permission_classes = [IsSuperAdmin]
    serializer_class = BarkodLogoSerializer

    def get_queryset(self):
        return BarkodLogo.objects.prefetch_related(
            "hedef_eczaneler", "hedef_iller", "hedef_ilceler__il", "hedef_bolgeler",
        ).order_by(
            "olusturulma_tarihi", "id"
        )

    def destroy(self, request, *args, **kwargs):
        return Response(
            {"detail": "Barkod logolar silinemez; geçmiş kayıtlar korunmalıdır. Pasifleştirme kullanın."},
            status=status.HTTP_405_METHOD_NOT_ALLOWED,
        )


class BarkodLogoGorselUploadView(APIView):
    """``POST /api/barkod-logo/upload-gorsel/``

    PNG doğrulama (format, max 336×336, ≤1 MB, şeffaf piksel yok, gri tonlu) ve depo yükleme.
    Her ortamda object_key tabanli proxy URL + sha256 checksum doner.
    Döner: {media_url, object_key, checksum}
    """

    authentication_classes = [JWTAuthentication]
    permission_classes = [IsSuperAdmin]
    parser_classes = [MultiPartParser]

    def post(self, request):
        uploaded = request.FILES.get("file")
        if not uploaded:
            return Response({"detail": "Dosya bulunamadı."}, status=status.HTTP_400_BAD_REQUEST)

        try:
            validate_barkod_logo_png(uploaded)
        except Exception as exc:
            detail = getattr(exc, "detail", None) or str(exc)
            if isinstance(detail, list):
                detail = detail[0]
            return Response({"detail": str(detail)}, status=status.HTTP_400_BAD_REQUEST)

        try:
            storage = StorageService()
            object_key, checksum = storage.upload_file_with_checksum(uploaded, prefix="barkod-logo")
            media_url = media_proxy_url(object_key, request)

        except Exception:
            logger.exception("Barkod logo görseli yüklenemedi")
            return Response(
                {"detail": "Dosya depoya yüklenirken bir hata oluştu."},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

        return Response(
            {"media_url": media_url, "object_key": object_key, "checksum": checksum},
            status=status.HTTP_201_CREATED,
        )
