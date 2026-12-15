"""Barkod logo hedeflemesi kiosk seçiminden eczane/il/ilçe/bölge hedefine geçer.

Seçili kiosklar, bulundukları eczaneler hedefe yazılarak korunur; hiç kiosk
seçilmemiş logolar hedefsiz kalır (tüm kiosklara dağıtılmaya devam eder).
"""

from django.db import migrations, models


def kiosklari_eczanelere_tasi(apps, schema_editor):
    BarkodLogo = apps.get_model("barkod_logo", "BarkodLogo")
    for logo in BarkodLogo.objects.prefetch_related("hedef_kiosklar"):
        eczane_idleri = {k.eczane_id for k in logo.hedef_kiosklar.all() if k.eczane_id}
        if eczane_idleri:
            logo.hedef_eczaneler.set(eczane_idleri)


class Migration(migrations.Migration):

    dependencies = [
        ('barkod_logo', '0003_proxy_presigned_media_urls'),
        ('campaigns', '0039_sponsorluk_hedefleme'),
        ('lookups', '0004_vergi_dairesi_verisi'),
        ('pharmacies', '0020_vergi_dairesi'),
    ]

    operations = [
        migrations.AddField(
            model_name='barkodlogo',
            name='hedef_bolgeler',
            field=models.ManyToManyField(blank=True, related_name='barkod_logolar', to='campaigns.bolge'),
        ),
        migrations.AddField(
            model_name='barkodlogo',
            name='hedef_eczaneler',
            field=models.ManyToManyField(blank=True, related_name='barkod_logolar', to='pharmacies.eczane'),
        ),
        migrations.AddField(
            model_name='barkodlogo',
            name='hedef_ilceler',
            field=models.ManyToManyField(blank=True, related_name='barkod_logolar', to='lookups.ilce'),
        ),
        migrations.AddField(
            model_name='barkodlogo',
            name='hedef_iller',
            field=models.ManyToManyField(blank=True, related_name='barkod_logolar', to='lookups.il'),
        ),
        migrations.RunPython(kiosklari_eczanelere_tasi, migrations.RunPython.noop),
        migrations.RemoveField(
            model_name='barkodlogo',
            name='hedef_kiosklar',
        ),
    ]