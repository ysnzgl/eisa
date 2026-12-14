"""Vergi dairesi listesini (data/vergi_daireleri.csv) yukler.

Il tablosu bos olan ortamlarda (testler) satir eklemez; il tohumlandiktan sonra
`manage.py seed_vergi_daireleri` ile tekrar calistirilabilir.
"""
from django.db import migrations


def yukle(apps, schema_editor):
    from apps.lookups.seed import seed_vergi_daireleri

    seed_vergi_daireleri(apps.get_model("lookups", "Il"), apps.get_model("lookups", "VergiDairesi"))


class Migration(migrations.Migration):

    dependencies = [
        ("lookups", "0003_vergi_dairesi"),
    ]

    operations = [
        migrations.RunPython(yukle, migrations.RunPython.noop),
    ]
