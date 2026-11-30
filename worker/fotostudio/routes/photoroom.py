"""Route a: Photoroom Image Editing API (Plus-plan), alleen AI Relight.

Documentatie: https://docs.photoroom.com/image-editing-api-plus-plan
- POST https://image-api.photoroom.com/v2/edit, multipart, veld imageFile.
- Header x-api-key. Sandbox: sleutel met prefix 'sandbox_' (gratis, watermerk,
  max 100 per dag / 1000 per maand).
- removeBackground=false: achtergrond blijft staan.
- lighting.mode=ai.auto: AI Relight (tot 3500x3500 px).
- Er is GEEN parameter voor reflectiecorrectie. Alleen beautify.mode=ai.car
  haalt reflecties weg, maar die herontwerpt het onderwerp en gooit de
  achtergrond weg; dat mag niet (de auto mag nooit veranderen).
- Antwoord: binaire afbeelding; fouten als JSON (400/402/500).
"""
from __future__ import annotations

import os

from . import RouteUnavailable
from .http import post_with_retry

URL = "https://image-api.photoroom.com/v2/edit"


def api_key() -> str:
    key = os.environ.get("PHOTOROOM_API_KEY", "").strip()
    if not key:
        raise RouteUnavailable("PHOTOROOM_API_KEY ontbreekt")
    # Standaard de sandbox (gratis testfoto's, met watermerk). Uit met PHOTOROOM_SANDBOX=0.
    if os.environ.get("PHOTOROOM_SANDBOX", "1") != "0" and not key.startswith("sandbox_"):
        key = "sandbox_" + key
    return key


def enhance(jpeg: bytes, *, lighting_mode: str = "ai.auto") -> bytes:
    """Belichting verbeteren; achtergrond, formaat en de auto blijven gelijk."""
    resp = post_with_retry(
        URL,
        headers={"x-api-key": api_key()},
        files={"imageFile": ("foto.jpg", jpeg, "image/jpeg")},
        data={
            "removeBackground": "false",
            "lighting.mode": lighting_mode,
            "outputSize": "originalImage",
            "export.format": "jpeg",
        },
        service="Photoroom",
    )
    return resp.content
