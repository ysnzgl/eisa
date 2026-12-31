import json
from types import SimpleNamespace
from unittest.mock import Mock

import pytest
from django.core.cache import cache
from rest_framework.exceptions import ValidationError

from apps.abonelik.contract_approval import send_contract_sms
from apps.core.services import netgsm


def response(http_status, **data):
    return SimpleNamespace(status=http_status, data=json.dumps(data).encode())


def token(value="first"):
    return response(200, access_token=value, refresh_token="next", expires_in=3600)


@pytest.fixture
def http(settings, monkeypatch):
    settings.NETGSM_API_KEY = "test-key"
    settings.NETGSM_SMS_SENDER = "EISA"
    settings.NETGSM_WHATSAPP_USER = "user"
    settings.NETGSM_WHATSAPP_PASSWORD = "pass"
    settings.CONTRACT_SMS_BACKEND = "apps.core.services.netgsm.send_otp"
    request = Mock()
    monkeypatch.setattr(netgsm._http, "request", request)
    cache.clear()
    yield request
    cache.clear()


def test_bulk_partial_rejection_and_single_share_token(http):
    http.side_effect = [
        token(),
        response(202, jobId="123", status="QUEUED", accepted=1, rejected=1,
                 rejectedItems=[{"index": 1, "reason": "MESSAGE_TOO_LONG"}], rejectedItemsTruncated=False),
        response(202, jobId="124", status="QUEUED", accepted=1, rejected=0,
                 rejectedItems=[], rejectedItemsTruncated=False),
    ]
    result = netgsm.send_bulk_sms(messages=[("0500 000 00 00", "İlk"), ("+905000000001", "İkinci")],
                                  iys_filter="BRAND")
    assert result == netgsm.SmsResult("123", 1, 1, ((1, "MESSAGE_TOO_LONG"),), False)
    assert netgsm.send_sms(phone="5000000000", message="Bilgi") == "124"
    auth, bulk, single = http.call_args_list
    assert auth.kwargs["json"] == {"refresh_token": "test-key"}
    assert bulk.args == ("POST", "https://ext-api.netgsm.com.tr/sms/v3/send")
    assert bulk.kwargs["json"] == {
        "sender": "EISA", "encoding": "TURKISH", "iysFilter": "BRAND",
        "messages": [{"recipient": "+905000000000", "text": "İlk"},
                     {"recipient": "+905000000001", "text": "İkinci"}],
    }
    assert single.kwargs["headers"]["Authorization"] == "Bearer first"


def test_contract_otp_refreshes_once_on_401(http, settings):
    settings.NETGSM_OTP_ENTERPRISE = True
    http.side_effect = [token(), response(401), token("new"), response(202, jobId="765")]
    assert send_contract_sms(phone="+905000000000", message="Kod") == "765"
    assert http.call_args_list[2].kwargs["json"] == {"refresh_token": "next"}
    assert http.call_args.args[1].endswith("/sms/v3/send/otp")
    assert http.call_args.kwargs["headers"] == {"Authorization": "Bearer new", "x-client": "enterprise"}
    assert http.call_args.kwargs["json"] == {"sender": "EISA", "recipient": "+905000000000", "text": "Kod"}


@pytest.mark.parametrize("failure", [
    TimeoutError("private"), response(503, message="private"), response(202, jobId=""),
    SimpleNamespace(status=202, data=b"private"),
])
def test_ambiguous_result_never_retried_or_exposed(http, failure):
    http.side_effect = [token(), failure]
    with pytest.raises(ValidationError) as exc:
        send_contract_sms(phone="05000000000", message="private")
    assert "private" not in str(exc.value)
    assert http.call_count == 2
    assert http.call_args.kwargs["retries"] is False
    assert http.call_args.kwargs["redirect"] is False


@pytest.mark.parametrize("messages", [
    [], [("02120000000", "A")], [("5000000000", " ")],
    [("05000000000", "A"), ("905000000000", "B")],
])
def test_invalid_batch_never_sent(http, messages):
    with pytest.raises(ValueError):
        netgsm.send_bulk_sms(messages=messages, iys_filter="NONE")
    with pytest.raises(ValueError):
        netgsm.send_bulk_sms(messages=[("5000000000", "A")], iys_filter="typo")
    http.assert_not_called()


def test_whatsapp_text_and_templates(http, settings):
    settings.NETGSM_WHATSAPP_FROM = "908500000000"
    http.return_value = response(200, status=True, data={"id": "wa-id"})
    assert netgsm.send_whatsapp(phone="05000000000", message="İleti") == "wa-id"
    assert http.call_args.args[1].endswith("/messages/text")
    assert http.call_args.kwargs["headers"] == {"Authorization": "Basic dXNlcjpwYXNz"}
    assert http.call_args.kwargs["json"] == {"message": "İleti", "to": "905000000000", "from": "908500000000"}
    for values in ([], ["A"], {"ad": "A"}):
        assert netgsm.send_whatsapp_template(phone="5000000000", template="bilgi", parameters=values) == "wa-id"
        assert http.call_args.args[1].endswith("/messages/template")
        payload = http.call_args.kwargs["json"]
        assert payload["template"] == "bilgi" and payload["language"] == "tr"
        if values:
            field = {"type": "text", "text": "A"}
            if isinstance(values, dict):
                field["parameter_name"] = "ad"
            assert payload["components"] == [{"type": "body", "parameters": [field]}]
        else:
            assert "components" not in payload


def test_whatsapp_failure_with_http_200(http):
    http.return_value = response(200, status=False, message="private")
    with pytest.raises(netgsm.NetgsmError) as exc:
        netgsm.send_whatsapp(phone="5000000000", message="private")
    assert "private" not in str(exc.value)


def test_missing_configuration(http, settings):
    settings.NETGSM_API_KEY = settings.NETGSM_WHATSAPP_PASSWORD = ""
    with pytest.raises(netgsm.NetgsmError):
        netgsm.send_sms(phone="5000000000", message="A")
    with pytest.raises(netgsm.NetgsmError):
        netgsm.send_whatsapp(phone="5000000000", message="A")
    http.assert_not_called()
