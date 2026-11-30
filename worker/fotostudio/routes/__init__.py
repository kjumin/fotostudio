"""Routes voor 'foto mooier maken'. Elke route: enhance(jpeg_bytes) -> jpeg_bytes.

Eis voor elke route: de auto zelf (vorm, velgen, emblemen, schade) verandert
nooit. Dus alleen licht, kleur, contrast en scherpte; geen generatieve
modellen, geen 'beautify', 'polish', 'upscale' of achtergrond-prompts.
"""
from __future__ import annotations

from dataclasses import dataclass
from typing import Callable


class RouteUnavailable(RuntimeError):
    """De route kan niet draaien (bijv. API-sleutel ontbreekt)."""


@dataclass(frozen=True)
class Route:
    name: str          # mapnaam in output/
    label: str         # kolomkop in overzicht.html
    enhance: Callable[[bytes], bytes]
