"""python manage.py seed_vergi_daireleri — GIB vergi dairesi listesini yukler/gunceller."""
from django.core.management.base import BaseCommand

from apps.lookups.seed import seed_vergi_daireleri


class Command(BaseCommand):
    help = "Vergi dairesi lookup tablosunu data/vergi_daireleri.csv dosyasindan idempotent yukler."

    def handle(self, *args, **options):
        counts = seed_vergi_daireleri()
        self.stdout.write(self.style.SUCCESS(
            f"Vergi daireleri: +{counts['eklenen']} eklendi, {counts['guncellenen']} guncellendi, "
            f"{counts['atlanan']} satir (il bulunamadi) atlandi"
        ))
