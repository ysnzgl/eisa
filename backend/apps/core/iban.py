import re

from rest_framework import serializers


def _normalize_iban(value):
    return re.sub(r"\s+", "", (value or "")).upper()


def _iban_is_valid(value):
    if not re.fullmatch(r"[A-Z]{2}\d{2}[A-Z0-9]{11,30}", value):
        return False
    rearranged = value[4:] + value[:4]
    numeric = "".join(str(ord(char) - 55) if char.isalpha() else char for char in rearranged)
    return int(numeric) % 97 == 1


class IbanField(serializers.CharField):
    def to_internal_value(self, data):
        value = _normalize_iban(super().to_internal_value(data))
        if not _iban_is_valid(value):
            raise serializers.ValidationError("Geçerli bir IBAN girin.")
        return value
