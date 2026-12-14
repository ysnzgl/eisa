"""Önceki ücretli ürün kutusu şemasını yalnızca boşsa değiştir."""
from importlib import import_module

from django.db import migrations, models


panel = import_module(".0038_eczane_paneli_urun_kutusu_ve_gosterim", __package__).Migration


def ucretli_kayitlari_koru(apps, schema_editor):
    db = schema_editor.connection
    kontroller = (
        ("Campaign", {"kanal": "URUN_KUTUSU"}),
        ("SponsorlukTarifesi", {"tur": "URUN_KUTUSU"}),
        ("UrunSponsorluk", {}),
        ("SponsorUrun", {}),
        ("OturumSponsorUrun", {}),
    )
    # Kontrolden sonra eski sürümün yeni kayıt eklemesini engelle.
    if db.vendor == "postgresql":
        tablolar = [schema_editor.quote_name(apps.get_model("campaigns", ad)._meta.db_table)
                    for ad, _ in kontroller]
        schema_editor.execute(f"LOCK TABLE {', '.join(tablolar)} IN SHARE ROW EXCLUSIVE MODE")

    for ad, filtre in kontroller:
        model = apps.get_model("campaigns", ad)
        if model.objects.using(db.alias).filter(**filtre).exists():
            raise RuntimeError(
                f"Eski ücretli ürün kutusu kaydı bulundu ({ad}). Kampanya geçişi durduruldu. "
                "Paket ve bonus bilgileri için aktarım planı hazırlanmadan devam etmeyin."
            )


class Migration(migrations.Migration):
    dependencies = [
        ("campaigns", "0038_urun_kutusu_sponsorlugu"),
        ("lookups", "0004_vergi_dairesi_verisi"),
        ("pharmacies", "0020_vergi_dairesi"),
    ]

    operations = [
        migrations.RunPython(ucretli_kayitlari_koru, migrations.RunPython.noop),
        migrations.DeleteModel(name="OturumSponsorUrun"),
        migrations.DeleteModel(name="SponsorUrun"),
        migrations.DeleteModel(name="UrunSponsorluk"),
        migrations.RemoveField(model_name="campaign", name="kanal"),
        migrations.AlterField(
            model_name="sponsorluktarifesi",
            name="tur",
            field=models.CharField(
                choices=[("ECZANE", "Eczane Sponsorluğu"), ("BOLGE", "Bölge Sponsorluğu")],
                max_length=12,
            ),
        ),
        *panel.operations,
    ]
