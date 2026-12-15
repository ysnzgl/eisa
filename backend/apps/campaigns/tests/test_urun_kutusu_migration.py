"""Yayımlanan ücretli şema ve daha önce kurulmuş panel şeması için yükseltme."""
from datetime import timedelta

import pytest
from django.db import connection
from django.db.migrations.executor import MigrationExecutor
from django.utils import timezone


ESKI = ("campaigns", "0038_urun_kutusu_sponsorlugu")
GECIS = ("campaigns", "0039_urun_kutusu_panel_gecisi")
PANEL = ("campaigns", "0038_eczane_paneli_urun_kutusu_ve_gosterim")
pytestmark = pytest.mark.django_db(transaction=True)


def guncelle():
    executor = MigrationExecutor(connection)
    return executor.migrate(executor.loader.graph.leaf_nodes())


def test_ucretli_kayit_varsa_durur_bossa_kiosk_kampanyasini_korur():
    executor = MigrationExecutor(connection)
    state = executor.migrate([("campaigns", "0037_review_billing_and_contribution_guards")])
    # Eski main sürümünde henüz birleştirilmemiş olan 0038'i kur.
    eski = executor.apply_migration(state, executor.loader.disk_migrations[ESKI])
    Campaign = eski.apps.get_model("campaigns", "Campaign")
    Paket = eski.apps.get_model("campaigns", "UrunSponsorluk")
    now = timezone.now()
    tarihler = dict(start_date=now, end_date=now + timedelta(days=30))
    kiosk = Campaign.objects.create(name="Kiosk", **tarihler)
    urun = Campaign.objects.create(name="Ürün", kanal="URUN_KUTUSU", **tarihler)
    Paket.objects.create(campaign=urun, hedef_gosterim=500, bonus_gosterim_sayisi=7)
    try:
        with pytest.raises(RuntimeError, match="ücretli ürün kutusu"):
            guncelle()
        assert GECIS not in executor.recorder.applied_migrations()
        paket = Paket.objects.get(campaign=urun)
        assert (paket.hedef_gosterim, paket.bonus_gosterim_sayisi) == (500, 7)
    finally:
        urun.delete()
        yeni = guncelle()
    assert yeni.apps.get_model("campaigns", "Campaign").objects.get(pk=kiosk.pk).name == "Kiosk"
    assert not yeni.apps.get_model("campaigns", "SponsorUrun").objects.exists()


def test_onceden_kurulan_panel_tablolari_yeniden_olusturulmaz():
    from apps.campaigns.models import UrunKutusuKampanyasi

    now = timezone.now()
    kayit = UrunKutusuKampanyasi.objects.create(
        name="Panel", start_at=now, end_at=now + timedelta(days=30), gosterim_sayisi=12,
    )
    # Panelden sonra gelen migration'lar (sponsorluk hedeflemesi) birleştirme öncesinde
    # yoktu; o durumu taklit etmek için önce bunlar geri alınır.
    MigrationExecutor(connection).migrate([PANEL, ("barkod_logo", "0003_proxy_presigned_media_urls")])
    recorder = MigrationExecutor(connection).recorder
    # Birleştirmeden önce yalnız panel migration'ı kaydediliyordu.
    assert PANEL in recorder.applied_migrations()
    recorder.record_unapplied(*GECIS)
    recorder.record_unapplied(*ESKI)
    guncelle()
    kayit.refresh_from_db()
    assert kayit.gosterim_sayisi == 12
    assert {PANEL, ESKI, GECIS} <= recorder.applied_migrations().keys()
