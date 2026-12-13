from django.db import migrations, models


class Migration(migrations.Migration):
    """Yalnız görünen etiket: status=1 "İncelendi" -> "Okutuldu". DB değeri değişmez."""

    dependencies = [("analytics", "0019_backfill_oturum_satis_status")]
    operations = [
        migrations.AlterField(
            model_name="oturumlogu",
            name="status",
            field=models.PositiveSmallIntegerField(
                choices=[(0, "Bekliyor"), (1, "Okutuldu"), (2, "Satış yapıldı"), (3, "Satış yapılmadı")],
                default=0,
                db_index=True,
            ),
        ),
    ]
