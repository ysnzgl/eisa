import json
from unittest.mock import MagicMock, patch

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from rest_framework.test import APIClient

from apps.pharmacies.models import EczaneSesi, KioskIdleAudio

pytestmark = pytest.mark.django_db

URL = "/api/pharmacies/me/sesler/"
YONETICI_URL = "/api/pharmacies/eczane-sesleri/"


def _aralik(baslangic, bitis, adet=1):
    return {"baslangic": baslangic, "bitis": bitis, "adet": adet}


@pytest.fixture
def storage():
    fake = MagicMock()
    fake.upload_file_with_checksum.side_effect = (
        (f"kiosk-audio/{index}.mp3", f"sha256:{index}") for index in range(100)
    )
    fake.read_object.return_value = b"ID3ses"
    with patch("apps.core.services.storage_service.StorageService", return_value=fake):
        yield fake


def _dosya(icerik=b"ID3" + b"\x00" * 32):
    return SimpleUploadedFile("duyuru.mp3", icerik, content_type="audio/mpeg")


def _ses(eczane, key, **kwargs):
    alanlar = {"mod": "SAATLI", "araliklar": [_aralik(10, 11)], "gunler": [1], **kwargs}
    return EczaneSesi.objects.create(
        eczane=eczane, ad=key, object_key=f"kiosk-audio/{key}.mp3", checksum=f"sha256:{key}",
        original_name=f"{key}.mp3", content_type="audio/mpeg", **alanlar,
    )


def _kiosk_client(kiosk):
    client = APIClient()
    client.credentials(
        HTTP_AUTHORIZATION=f"AppKey {kiosk.uygulama_anahtari}", HTTP_X_KIOSK_MAC=kiosk.mac_adresi,
    )
    return client


def test_upload_normalizes_schedule_and_sixth_sound_is_rejected(eczaci_client, eczane, storage):
    for index in range(5):
        response = eczaci_client.post(URL, {
            "ad": f"Ses {index}", "dosya": _dosya(), "mod": "SAATLI",
            "araliklar": json.dumps([_aralik(17, 19), _aralik(8, 10, 4)]), "gunler": [5, 1],
        }, format="multipart")
        assert response.status_code == 201, response.content
    assert response.json()["araliklar"] == [_aralik(8, 10, 4), _aralik(17, 19)]
    assert response.json()["gunler"] == [1, 5]

    response = eczaci_client.post(URL, {"ad": "Fazla", "dosya": _dosya(), "mod": "DONGU"}, format="multipart")
    assert response.status_code == 400
    assert "en fazla 5" in response.json()["detail"]
    assert eczane.sesler.count() == 5
    assert eczaci_client.get(URL).json()["en_fazla"] == 5


@pytest.mark.parametrize("degisen", [
    {"araliklar": "[]"},
    {"araliklar": "bozuk"},
    {"araliklar": json.dumps({"baslangic": 9})},
    {"araliklar": json.dumps([_aralik(9, 9)])},
    {"araliklar": json.dumps([_aralik(9, 25)])},
    {"araliklar": json.dumps([_aralik(9, 10, 3)])},
    {"araliklar": json.dumps([_aralik(9, 19, 21)])},
    {"araliklar": json.dumps([_aralik(9, 12), _aralik(11, 14)])},
    {"gunler": []},
    {"gunler": [8]},
    {"dosya": SimpleUploadedFile("x.mp3", b"hello", content_type="audio/mpeg")},
])
def test_invalid_upload_is_rejected(eczaci_client, eczane, storage, degisen):
    veri = {"ad": "Ses", "dosya": _dosya(), "mod": "SAATLI",
            "araliklar": json.dumps([_aralik(9, 19)]), "gunler": [1], **degisen}
    assert eczaci_client.post(URL, veri, format="multipart").status_code == 400
    assert not eczane.sesler.exists()
    storage.upload_file_with_checksum.assert_not_called()


def test_patch_cannot_leave_scheduled_sound_without_times(eczaci_client, eczane):
    ses = _ses(eczane, "a", mod="DONGU", araliklar=[], gunler=[])
    assert eczaci_client.patch(f"{URL}{ses.pk}/", {"mod": "SAATLI"}, format="json").status_code == 400
    response = eczaci_client.patch(
        f"{URL}{ses.pk}/", {"mod": "IKISI", "araliklar": [_aralik(11, 13)], "gunler": [2]}, format="json",
    )
    assert response.status_code == 200
    ses.refresh_from_db()
    assert (ses.mod, ses.araliklar, ses.gunler) == ("IKISI", [_aralik(11, 13)], [2])


def test_other_pharmacy_sound_is_unreachable(eczaci_client, eczane_b, storage):
    ses = _ses(eczane_b, "yabanci")
    assert eczaci_client.get(URL).json()["sesler"] == []
    assert eczaci_client.get(f"{URL}{ses.pk}/dinle/").status_code == 404
    assert eczaci_client.patch(f"{URL}{ses.pk}/", {"ad": "x"}, format="json").status_code == 404
    assert eczaci_client.delete(f"{URL}{ses.pk}/").status_code == 404
    storage.delete_object.assert_not_called()


def test_admin_role_has_no_own_sounds(admin_client):
    assert admin_client.get(URL).status_code == 403


def test_delete_removes_record_and_object(eczaci_client, eczane, storage):
    ses = _ses(eczane, "sil")
    assert eczaci_client.delete(f"{URL}{ses.pk}/").status_code == 204
    assert not eczane.sesler.exists()
    storage.delete_object.assert_called_once_with("kiosk-audio/sil.mp3")


def test_sync_splits_modes_and_ignores_passive(kiosk, eczane):
    _ses(eczane, "saatli")
    _ses(eczane, "dongu", mod="DONGU")
    ikisi = _ses(eczane, "ikisi", mod="IKISI", araliklar=[_aralik(9, 15, 3)], gunler=[6, 7])
    _ses(eczane, "pasif", mod="IKISI", aktif=False)
    _ses(eczane, "engelli", mod="IKISI", engellendi=True)

    config = _kiosk_client(kiosk).get("/api/kiosk/v1/sync/").json()["device_config"]
    # Yonetici sesi kapali olsa da eczacinin dongu sesleri calar.
    assert config["idle_audio"]["enabled"] is True
    assert [f["original_name"] for f in config["idle_audio"]["files"]] == ["dongu.mp3", "ikisi.mp3"]
    assert [f["original_name"] for f in config["scheduled_audios"]] == ["saatli.mp3", "ikisi.mp3"]
    son = config["scheduled_audios"][1]
    assert son["id"] == f"eczane-{ikisi.pk}"
    assert (son["times"], son["days"], son["grace_minutes"]) == (["09:00", "11:00", "13:00"], [6, 7], 30)


@pytest.mark.parametrize("araliklar,beklenen", [
    ([_aralik(7, 8)], ["07:00"]),
    ([_aralik(9, 19, 5)], ["09:00", "11:00", "13:00", "15:00", "17:00"]),
    ([_aralik(9, 11, 4)], ["09:00", "09:30", "10:00", "10:30"]),
    ([_aralik(9, 19, 3)], ["09:00", "12:20", "15:40"]),
    ([_aralik(8, 9, 2), _aralik(23, 24)], ["08:00", "08:30", "23:00"]),
])
def test_frequency_is_spread_evenly_inside_range(araliklar, beklenen):
    assert EczaneSesi(araliklar=araliklar).calma_saatleri == beklenen


def test_admin_block_stops_sound_and_pharmacist_cannot_lift_it(superadmin, eczaci, kiosk, eczane):
    ses = _ses(eczane, "a")
    yonetici, eczaci_istemci = APIClient(), APIClient()
    yonetici.force_authenticate(superadmin)
    eczaci_istemci.force_authenticate(eczaci)
    url = f"{YONETICI_URL}{ses.pk}/"

    assert yonetici.patch(url, {"engellendi": True}, format="json").status_code == 400
    assert yonetici.patch(url, {"engellendi": True, "neden": "Telifli müzik"}, format="json").status_code == 200
    eczaci_istemci.patch(f"{URL}{ses.pk}/", {"aktif": True, "engellendi": False}, format="json")
    kayit = eczaci_istemci.get(URL).json()["sesler"][0]
    assert (kayit["engellendi"], kayit["engel_nedeni"]) == (True, "Telifli müzik")
    sync = lambda: _kiosk_client(kiosk).get("/api/kiosk/v1/sync/").json()["device_config"]["scheduled_audios"]  # noqa: E731
    assert sync() == []

    assert yonetici.patch(url, {"engellendi": False}, format="json").json()["engel_nedeni"] == ""
    assert len(sync()) == 1


def test_admin_closes_pharmacy_sounds(superadmin, eczaci, kiosk, eczane, storage):
    _ses(eczane, "a", mod="IKISI")
    yonetici, eczaci_istemci = APIClient(), APIClient()
    yonetici.force_authenticate(superadmin)
    eczaci_istemci.force_authenticate(eczaci)
    url = f"{YONETICI_URL}eczane/{eczane.pk}/"

    assert yonetici.patch(url, {"kapali": True}, format="json").status_code == 400
    assert yonetici.patch(url, {"kapali": True, "neden": "Şikâyet"}, format="json").status_code == 200
    config = _kiosk_client(kiosk).get("/api/kiosk/v1/sync/").json()["device_config"]
    assert config["scheduled_audios"] == [] and config["idle_audio"]["enabled"] is False
    assert eczaci_istemci.get(URL).json()["kapatma_nedeni"] == "Şikâyet"
    response = eczaci_istemci.post(URL, {"ad": "Yeni", "dosya": _dosya(), "mod": "DONGU"}, format="multipart")
    assert response.status_code == 400
    storage.upload_file_with_checksum.assert_not_called()

    yonetici.patch(url, {"kapali": False}, format="json")
    assert len(_kiosk_client(kiosk).get("/api/kiosk/v1/sync/").json()["device_config"]["scheduled_audios"]) == 1


def test_admin_lists_uploads_and_deletes_for_any_pharmacy(admin_client, eczane, eczane_b, storage):
    _ses(eczane, "a")
    assert [e["id"] for e in admin_client.get(YONETICI_URL).json()["eczaneler"]] == [eczane.pk]
    bos = admin_client.get(YONETICI_URL, {"eczane": eczane_b.pk}).json()["eczaneler"]
    assert [(e["id"], e["sesler"]) for e in bos] == [(eczane_b.pk, [])]

    veri = {"ad": "Merkez", "mod": "DONGU"}
    assert admin_client.post(YONETICI_URL, {**veri, "dosya": _dosya()}, format="multipart").status_code == 400
    response = admin_client.post(
        YONETICI_URL, {**veri, "dosya": _dosya(), "eczane": eczane_b.pk}, format="multipart",
    )
    assert response.status_code == 201, response.content
    assert response.json()["yonetici_ekledi"] is True
    ses = eczane_b.sesler.get()
    assert b"".join(admin_client.get(f"{YONETICI_URL}{ses.pk}/dinle/").streaming_content) == b"ID3ses"
    assert admin_client.delete(f"{YONETICI_URL}{ses.pk}/").status_code == 204
    storage.delete_object.assert_called_once_with(ses.object_key)


def test_pharmacist_cannot_use_admin_endpoints(eczaci_client, eczane):
    ses = _ses(eczane, "a")
    assert eczaci_client.get(YONETICI_URL).status_code == 403
    assert eczaci_client.patch(f"{YONETICI_URL}{ses.pk}/", {"engellendi": False}, format="json").status_code == 403
    assert eczaci_client.delete(f"{YONETICI_URL}{ses.pk}/").status_code == 403
    assert eczaci_client.patch(f"{YONETICI_URL}eczane/{eczane.pk}/", {"kapali": False}, format="json").status_code == 403


def test_rotation_spreads_pharmacy_sounds_between_admin_sounds(kiosk, eczane):
    for index in range(4):
        KioskIdleAudio.objects.create(
            kiosk=kiosk, object_key=f"kiosk-audio/y{index}.mp3", original_name=f"y{index}",
            content_type="audio/mpeg", sira=index,
        )
    kiosk.idle_audio_enabled = True
    kiosk.save(update_fields=["idle_audio_enabled"])
    _ses(eczane, "e0", mod="DONGU")
    _ses(eczane, "e1", mod="DONGU")

    files = _kiosk_client(kiosk).get("/api/kiosk/v1/sync/").json()["device_config"]["idle_audio"]["files"]
    assert [f["original_name"] for f in files] == ["y0", "e0.mp3", "y1", "y2", "e1.mp3", "y3"]
    assert [f["order"] for f in files] == list(range(6))


def test_media_proxy_serves_only_own_pharmacy_sound(kiosk, eczane, eczane_b, storage):
    _ses(eczane, "bizim")
    _ses(eczane_b, "yabanci")
    storage.client.get_object.return_value.stream.return_value = iter([b"ID3"])
    client = _kiosk_client(kiosk)
    assert client.get("/api/kiosk/v1/media/kiosk-audio/bizim.mp3").status_code == 200
    assert client.get("/api/kiosk/v1/media/kiosk-audio/yabanci.mp3").status_code == 404
