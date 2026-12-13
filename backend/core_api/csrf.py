"""Cookie authentication requires CSRF validation, including anonymous login."""
from rest_framework.authentication import CSRFCheck
from rest_framework.exceptions import PermissionDenied


def enforce_csrf(request):
    check = CSRFCheck(lambda req: None)
    check.process_request(request)
    reason = check.process_view(request, None, (), {})
    if reason:
        raise PermissionDenied({
            "detail": "Güvenlik doğrulaması yenilenmeli. Lütfen tekrar deneyin.",
            "code": "csrf_failed",
        })
