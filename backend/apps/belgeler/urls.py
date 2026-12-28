from django.urls import path

from .views import Archive, Center, Detail

urlpatterns = [
    path("arsiv/<int:pk>/", Archive.as_view()),
    path("", Center.as_view()),
    path("<int:pk>/", Detail.as_view()),
]
