"""Route c: goedkoop, lokaal. Vaste filters met OpenCV, geen AI, geen kosten.

Alleen per-pixel licht/kleur en een milde verscherping; de geometrie blijft
exact gelijk (zelfde formaat, niets verplaatst, niets toegevoegd).
"""
from __future__ import annotations

import cv2
import numpy as np


def white_balance(bgr: np.ndarray, strength: float = 0.6) -> np.ndarray:
    """Gray-world-witbalans, gedeeltelijk toegepast (strength 0-1)."""
    img = bgr.astype(np.float32)
    means = img.reshape(-1, 3).mean(axis=0)
    gain = means.mean() / np.maximum(means, 1e-6)
    gain = 1 + strength * (gain - 1)
    return np.clip(img * gain, 0, 255).astype(np.uint8)


def contrast(bgr: np.ndarray, clip_limit: float = 1.6, tiles: int = 8) -> np.ndarray:
    """Lokaal contrast (CLAHE) op alleen de helderheid (L in Lab)."""
    lab = cv2.cvtColor(bgr, cv2.COLOR_BGR2LAB)
    l, a, b = cv2.split(lab)
    l = cv2.createCLAHE(clipLimit=clip_limit, tileGridSize=(tiles, tiles)).apply(l)
    return cv2.cvtColor(cv2.merge((l, a, b)), cv2.COLOR_LAB2BGR)


def saturation(bgr: np.ndarray, factor: float = 1.08) -> np.ndarray:
    hsv = cv2.cvtColor(bgr, cv2.COLOR_BGR2HSV).astype(np.float32)
    hsv[..., 1] = np.clip(hsv[..., 1] * factor, 0, 255)
    return cv2.cvtColor(hsv.astype(np.uint8), cv2.COLOR_HSV2BGR)


def sharpen(bgr: np.ndarray, amount: float = 0.5, sigma: float = 1.2) -> np.ndarray:
    """Unsharp mask."""
    blur = cv2.GaussianBlur(bgr, (0, 0), sigma)
    return cv2.addWeighted(bgr, 1 + amount, blur, -amount, 0)


def enhance(jpeg: bytes, *, quality: int = 95) -> bytes:
    bgr = cv2.imdecode(np.frombuffer(jpeg, np.uint8), cv2.IMREAD_COLOR)
    if bgr is None:
        raise ValueError("foto kon niet gelezen worden")
    out = sharpen(saturation(contrast(white_balance(bgr))))
    ok, buf = cv2.imencode(".jpg", out, [cv2.IMWRITE_JPEG_QUALITY, quality])
    if not ok:
        raise ValueError("JPEG opslaan mislukt")
    return buf.tobytes()
