from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("campaigns", "0039_sponsorluk_hedefleme")]

    operations = [
        migrations.AddField(
            model_name="sponsorluktarifesi",
            name="ucretlendirme",
            field=models.CharField(
                max_length=12, default="SABIT",
                choices=[("SABIT", "Sabit bedel"), ("CIHAZ_BASI", "Cihaz başı ücret")],
            ),
        ),
    ]
