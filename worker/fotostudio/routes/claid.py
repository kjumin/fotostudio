"""Route b: Claid.ai Image Editing API, licht- en kleurcorrectie (HDR).

Documentatie: https://docs.claid.ai/image-editing-api
- POST https://api.claid.ai/v1/image/edit/upload, multipart: 'file' (de foto)
  en 'data' (JSON met operations/output).
- Header Authorization: Bearer <sleutel>.
- operations.adjustments.hdr (0-100, 100 aanbevolen): balanceert licht en kleur.
- Bewust NIET: restorations.polish en restorations.upscale ("redraw" /
  "rendering out new pixels") en generative.*: die kunnen details veranderen.
- Geen 'resizing' meegeven: dan blijft het formaat gelijk.
- Antwoord: JSON met data.output.tmp_url (24 uur geldig); die downloaden we.
- Limiet: 4 verzoeken per seconde, 120 per minuut (429 -> opnieuw proberen).
"""
from __future__ import annotations

import json
import os

import requests

from . import RouteUnavailable
from .http import TIMEOUT, ServiceError, post_with_retry

URL = "https://api.claid.ai/v1/image/edit/upload"


def api_key() -> str:
    key = os.environ.get("CLAID_API_KEY", "").strip()
    if not key:
        raise RouteUnavailable("CLAID_API_KEY ontbreekt")
    return key


def enhance(jpeg: bytes, *, hdr: int = 100, quality: int = 95) -> bytes:
    """Licht en kleur verbeteren; formaat en de auto blijven gelijk."""
    data = {
        "operations": {"adjustments": {"hdr": hdr}},
        "output": {"format": {"type": "jpeg", "quality": quality}},
    }
    resp = post_with_retry(
        URL,
        headers={"Authorization": f"Bearer {api_key()}"},
        files={
            # Bestandsnaam zonder extensie, zoals de documentatie aanraadt.
            "file": ("foto", jpeg, "image/jpeg"),
            "data": (None, json.dumps(data), "application/json"),
        },
        service="Claid",
    )
    try:
        url = resp.json()["data"]["output"]["tmp_url"]
    except (ValueError, KeyError, TypeError) as e:
        raise ServiceError(f"Claid: onverwacht antwoord: {resp.text[:300]}") from e
    result = requests.get(url, timeout=TIMEOUT)
    result.raise_for_status()
    return result.content
