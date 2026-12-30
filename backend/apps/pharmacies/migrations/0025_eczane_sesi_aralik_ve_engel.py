from collections import Counter

from django.db import migrations, models


def saatleri_araliga_cevir(apps, schema_editor):
    """Tek tek girilmis saatler, saat basina en fazla 2 calan birer saatlik araliklara donusur."""
    EczaneSesi = apps.get_model("pharmacies", "EczaneSesi")
    for ses in EczaneSesi.objects.using(schema_editor.connection.alias).exclude(saatler=[]):
        sayilar = Counter(int(saat[:2]) for saat in ses.saatler)
        ses.araliklar = [
            {"baslangic": saat, "bitis": saat + 1, "adet": min(sayi, 2)}
            for saat, sayi in sorted(sayilar.items())
        ]
        ses.save(update_fields=["araliklar"])


class Migration(migrations.Migration):

    dependencies = [
        ("pharmacies", "0024_sozlesme_parametreleri"),
    ]

    operations = [
        migrations.AddField(
            model_name="eczane",
            name="ses_kapali",
            field=models.BooleanField(default=False, help_text="Yönetici, eczanenin kendi seslerini tümden kapattı."),
        ),
        migrations.AddField(
            model_name="eczane",
            name="ses_kapatma_nedeni",
            field=models.CharField(blank=True, default="", max_length=250),
        ),
        migrations.AddField(
            model_name="eczanesesi",
            name="engellendi",
            field=models.BooleanField(default=False, help_text="Yönetici engeli; eczacı kaldıramaz."),
        ),
        migrations.AddField(
            model_name="eczanesesi",
            name="engel_nedeni",
            field=models.CharField(blank=True, default="", max_length=250),
        ),
        migrations.AddField(
            model_name="eczanesesi",
            name="araliklar",
            field=models.JSONField(
                blank=True, default=list,
                help_text='İstanbul saati; [{"baslangic": 9, "bitis": 19, "adet": 5}] = 09–19 arası 5 kez.',
            ),
        ),
        migrations.RunPython(saatleri_araliga_cevir, migrations.RunPython.noop),
        migrations.RemoveField(model_name="eczanesesi", name="saatler"),
    ]
