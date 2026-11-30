"""Gedeelde HTTP-afhandeling voor de API-routes: time-outs en opnieuw proberen."""
from __future__ import annotations

import logging
import random
import time

import requests

TIMEOUT = (10, 180)  # verbinden, lezen (AI-bewerking kan even duren)
RETRY_STATUS = {429, 500, 502, 503, 504}
log = logging.getLogger(__name__)


class ServiceError(RuntimeError):
    """De dienst gaf een fout die opnieuw proberen niet oplost."""


def post_with_retry(url: str, *, service: str, attempts: int = 4, **kwargs) -> requests.Response:
    for attempt in range(1, attempts + 1):
        try:
            resp = requests.post(url, timeout=TIMEOUT, **kwargs)
        except requests.RequestException as e:
            if attempt == attempts:
                raise ServiceError(f"{service}: {e}") from e
            resp = None
        if resp is not None and resp.ok:
            return resp
        if resp is not None and resp.status_code not in RETRY_STATUS:
            raise ServiceError(f"{service}: HTTP {resp.status_code}: {resp.text[:300]}")
        if attempt == attempts:
            raise ServiceError(f"{service}: HTTP {resp.status_code} na {attempts} pogingen: {resp.text[:300]}")
        wait = float(resp.headers.get("Retry-After", 0) or 0) if resp is not None else 0
        wait = max(wait, 2 ** attempt) + random.uniform(0, 1)
        log.warning("%s: poging %d mislukt, opnieuw over %.1f s", service, attempt, wait)
        time.sleep(wait)
    raise AssertionError("onbereikbaar")
