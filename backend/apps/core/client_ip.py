"""Forwarded adreslerini yalnız yapılandırılmış proxy ağlarından kabul eder."""
from ipaddress import ip_address, ip_network

from django.conf import settings


def get_client_ip(request):
    def parse(value):
        try:
            return ip_address(value.strip())
        except ValueError:
            return None

    peer = parse(request.META.get("REMOTE_ADDR", ""))
    if peer is None:
        return None
    networks = [ip_network(value) for value in getattr(settings, "TRUSTED_PROXY_CIDRS", [])]
    trusted = lambda addr: any(addr in network for network in networks)
    if not trusted(peer):
        return str(peer)
    header = request.META.get("HTTP_X_FORWARDED_FOR", "")
    if not header:
        return str(peer)
    chain = [parse(value) for value in header.split(",")]
    if len(chain) > 32 or any(value is None for value in chain):
        return str(peer)
    # Sağdan sola: istemcinin ekleyebileceği sahte sol başlıkları kullanma.
    for address in reversed(chain):
        if not trusted(address):
            return str(address)
    return str(peer)
