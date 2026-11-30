"""Inlezen, voorbereiden en opslaan van foto's. Geen AI, alleen Pillow."""
from __future__ import annotations

import io
from pathlib import Path

from PIL import Image, ImageOps

try:  # iPhone-foto's (HEIC). Optioneel: zonder pillow-heif alleen JPEG/PNG/WEBP.
    from pillow_heif import register_heif_opener

    register_heif_opener()
    HEIC = True
except ImportError:  # pragma: no cover
    HEIC = False

EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".tif", ".tiff"} | ({".heic", ".heif"} if HEIC else set())

# AI Relight van Photoroom werkt tot 3500x3500 px; het eindformaat wordt ~2500 px.
DEFAULT_MAX_SIDE = 3000


def find_photos(folder: Path) -> list[Path]:
    """Alle foto's in een map, op naam gesorteerd (niet recursief)."""
    return sorted(p for p in folder.iterdir() if p.is_file() and p.suffix.lower() in EXTENSIONS)


def load(path: Path) -> Image.Image:
    """Foto inlezen, rechtop zetten volgens EXIF en naar RGB."""
    with Image.open(path) as img:
        img = ImageOps.exif_transpose(img)
        return img.convert("RGB")


def limit_size(img: Image.Image, max_side: int = DEFAULT_MAX_SIDE) -> Image.Image:
    """Verkleinen tot de langste kant max_side is; nooit vergroten."""
    if max(img.size) <= max_side:
        return img
    img = img.copy()
    img.thumbnail((max_side, max_side), Image.Resampling.LANCZOS)
    return img


def to_jpeg(img: Image.Image, quality: int = 95) -> bytes:
    """JPEG-bytes zonder metadata (geen GPS e.d. naar externe diensten)."""
    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=quality, subsampling=0, optimize=True)
    return buf.getvalue()


def from_bytes(data: bytes) -> Image.Image:
    with Image.open(io.BytesIO(data)) as img:
        return img.convert("RGB")


def prepare(path: Path, max_side: int = DEFAULT_MAX_SIDE) -> bytes:
    """Stap 0 van elke route: inlezen, rechtop, verkleinen, als JPEG."""
    return to_jpeg(limit_size(load(path), max_side))
