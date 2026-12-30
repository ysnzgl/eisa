"""Eczane ve Kiosk URL yonlendirmeleri."""
from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .dashboard import EczaciDashboardView, EczaciLeaderboardView
from .sesler import (
    EczaneSesiDetailView,
    EczaneSesiDinleView,
    EczaneSesiListView,
    YoneticiEczaneSesDurumuView,
    YoneticiSesDetailView,
    YoneticiSesDinleView,
    YoneticiSesListView,
)
from .views import (
    EczaneViewSet,
    FizikselCihazViewSet,
    KioskProvisioningApproveView,
    KioskProvisioningDetailView,
    KioskProvisioningListView,
    KioskProvisioningRejectView,
    KioskViewSet,
)

kiosk_router = DefaultRouter()
kiosk_router.register(r"kiosks", KioskViewSet, basename="kiosk")
kiosk_router.register(r"cihazlar", FizikselCihazViewSet, basename="fiziksel-cihaz")

urlpatterns = [
    path("me/dashboard/", EczaciDashboardView.as_view(), name="eczaci-dashboard"),
    path("me/leaderboard/", EczaciLeaderboardView.as_view(), name="eczaci-leaderboard"),
    path("me/sesler/", EczaneSesiListView.as_view(), name="eczane-sesleri"),
    path("me/sesler/<int:pk>/", EczaneSesiDetailView.as_view(), name="eczane-sesi-detay"),
    path("me/sesler/<int:pk>/dinle/", EczaneSesiDinleView.as_view(), name="eczane-sesi-dinle"),
    path("eczane-sesleri/", YoneticiSesListView.as_view(), name="yonetici-sesler"),
    path("eczane-sesleri/<int:pk>/", YoneticiSesDetailView.as_view(), name="yonetici-ses-detay"),
    path("eczane-sesleri/<int:pk>/dinle/", YoneticiSesDinleView.as_view(), name="yonetici-ses-dinle"),
    path("eczane-sesleri/eczane/<int:pk>/", YoneticiEczaneSesDurumuView.as_view(), name="yonetici-eczane-ses-durumu"),
    # Admin: onay bekleyen cihaz yonetimi
    path("kiosks/provisioning/", KioskProvisioningListView.as_view(), name="kiosk-provisioning-list"),
    path("kiosks/provisioning/<uuid:pk>/", KioskProvisioningDetailView.as_view(), name="kiosk-provisioning-detail"),
    path("kiosks/provisioning/<uuid:pk>/approve/", KioskProvisioningApproveView.as_view(), name="kiosk-provisioning-approve"),
    path("kiosks/provisioning/<uuid:pk>/reject/", KioskProvisioningRejectView.as_view(), name="kiosk-provisioning-reject"),
    path(
        "",
        EczaneViewSet.as_view({"get": "list", "post": "create"}),
        name="eczane-list",
    ),
    path(
        "<int:pk>/",
        EczaneViewSet.as_view(
            {
                "get": "retrieve",
                "put": "update",
                "patch": "partial_update",
                "delete": "destroy",
            }
        ),
        name="eczane-detail",
    ),
    path("", include(kiosk_router.urls)),
]
