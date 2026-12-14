"""Lookup tohumlama icin yardimcilar."""
from __future__ import annotations

import csv
from pathlib import Path

from .models import Cinsiyet, YasAraligi

VERGI_DAIRESI_CSV = Path(__file__).resolve().parent / "data" / "vergi_daireleri.csv"


CINSIYET_SEED = [
    {"kod": "F", "ad": "Kadin"},
    {"kod": "M", "ad": "Erkek"},
]

YAS_ARALIGI_SEED = [
    {"kod": "0-17", "ad": "0-17", "alt_sinir": 0, "ust_sinir": 17},
    {"kod": "18-25", "ad": "18-25", "alt_sinir": 18, "ust_sinir": 25},
    {"kod": "26-35", "ad": "26-35", "alt_sinir": 26, "ust_sinir": 35},
    {"kod": "36-50", "ad": "36-50", "alt_sinir": 36, "ust_sinir": 50},
    {"kod": "51-65", "ad": "51-65", "alt_sinir": 51, "ust_sinir": 65},
    {"kod": "65+", "ad": "65+", "alt_sinir": 65, "ust_sinir": None},
]




def seed_lookups() -> dict:
    """Tum lookup tablolarini idempotent sekilde tohumlar."""
    counts = {"cinsiyet": 0, "yas_araligi": 0}

    for item in CINSIYET_SEED:
        _, c = Cinsiyet.objects.get_or_create(kod=item["kod"], defaults=item)
        counts["cinsiyet"] += int(c)

    for item in YAS_ARALIGI_SEED:
        _, c = YasAraligi.objects.get_or_create(kod=item["kod"], defaults=item)
        counts["yas_araligi"] += int(c)



    return counts


def seed_vergi_daireleri(il_model=None, vergi_dairesi_model=None) -> dict:
    """GIB vergi dairesi listesini (data/vergi_daireleri.csv) idempotent yukler.

    `kod` uzerinden eslesir; ad/il degismisse gunceller. Sistemde olmayan il
    kodlu satirlar atlanir. Migration icinden tarihsel modellerle cagrilabilir.
    """
    if il_model is None or vergi_dairesi_model is None:
        from .models import Il, VergiDairesi
        il_model, vergi_dairesi_model = Il, VergiDairesi

    il_ids = set(il_model.objects.values_list("id", flat=True))
    counts = {"eklenen": 0, "guncellenen": 0, "atlanan": 0}
    with VERGI_DAIRESI_CSV.open(encoding="utf-8", newline="") as fh:
        for row in csv.DictReader(fh):
            il_id = int(row["il_id"])
            if il_id not in il_ids:
                counts["atlanan"] += 1
                continue
            _, created = vergi_dairesi_model.objects.update_or_create(
                kod=row["kod"].strip(), defaults={"il_id": il_id, "ad": row["ad"].strip()},
            )
            counts["eklenen" if created else "guncellenen"] += 1
    return counts
