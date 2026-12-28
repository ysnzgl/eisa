from django.db import migrations, models


def mevcut_baglantilari_isaretle(apps, schema_editor):
    device = apps.get_model("pharmacies", "FizikselCihaz")
    device.objects.using(schema_editor.connection.alias).filter(
        odeme_planlari__isnull=False
    ).update(sozlesmede_kullanildi=True)


class Migration(migrations.Migration):
    dependencies = [
        ("pharmacies", "0020_vergi_dairesi"),
        ("abonelik", "0025_physical_device_inventory"),
    ]
    operations = [
        migrations.AddField(
            model_name="fizikselcihaz",
            name="sozlesmede_kullanildi",
            field=models.BooleanField(default=False, editable=False),
        ),
        migrations.RunPython(mevcut_baglantilari_isaretle, migrations.RunPython.noop),
    ]
