"""Which visitor a request came from, for rate limits.

The dashboard server calls this API for every visitor, so the connecting address is the same for
all of them. It passes on each visitor's address together with PROXY_SECRET. Anyone can call this
API directly, so an address without the right secret is ignored.
"""

import hmac
import logging
import os
from ipaddress import ip_address, ip_network

from fastapi import Request

from backend.auth.security import secret

log = logging.getLogger("uvicorn.error")
# Optional, but a value that is set must be strong.
PROXY_SECRET = secret("PROXY_SECRET") if os.getenv("PROXY_SECRET", "").strip() else ""
if not PROXY_SECRET:
    log.warning("PROXY_SECRET is not set. Dashboard visitors share one rate limit.")


def source_of(request: Request) -> str:
    given = request.headers.get("x-verbox-proxy", "")
    if PROXY_SECRET and hmac.compare_digest(given.encode(), PROXY_SECRET.encode()):
        try:
            address = ip_address(request.headers.get("x-verbox-client", "").strip())
        except ValueError:
            pass
        else:
            address = getattr(address, "ipv4_mapped", None) or address
            if address.version == 6:
                # One home or phone usually controls a whole /64, so count it as one visitor.
                return "visitor:" + str(ip_network((address, 64), strict=False))
            return "visitor:" + str(address)
    return request.client.host if request.client else "unknown"
