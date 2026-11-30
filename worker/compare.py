#!/usr/bin/env python3
"""Vergelijkingstest: elke foto door drie routes, resultaat naast elkaar.

    python compare.py                    # ./input -> ./output
    python compare.py --input map --output map --workers 5 --routes photoroom,local

Routes: photoroom (AI Relight), claid (HDR), local (vaste filters).
Ontbreekt een API-sleutel, dan wordt die route overgeslagen.
"""
from __future__ import annotations

import argparse
import logging
import sys
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

from fotostudio import imaging
from fotostudio.report import PhotoResult, write as write_report
from fotostudio.routes import Route, RouteUnavailable
from fotostudio.routes import claid, local, photoroom

ROUTES = [
    Route("photoroom", "Photoroom (AI Relight)", photoroom.enhance),
    Route("claid", "Claid (HDR)", claid.enhance),
    Route("goedkoop", "Goedkoop (lokale filters)", local.enhance),
]
KEY_CHECKS = {"photoroom": photoroom.api_key, "claid": claid.api_key}

log = logging.getLogger("compare")


def available_routes(selected: set[str] | None) -> tuple[list[Route], dict[str, str]]:
    """Routes die kunnen draaien, en per overgeslagen route de reden."""
    active, skipped = [], {}
    for route in ROUTES:
        if selected and route.name not in selected:
            skipped[route.name] = "niet gekozen"
            continue
        try:
            if route.name in KEY_CHECKS:
                KEY_CHECKS[route.name]()
        except RouteUnavailable as e:
            skipped[route.name] = str(e)
            log.warning("Route %s overgeslagen: %s", route.name, e)
            continue
        active.append(route)
    return active, skipped


def process_photo(path: Path, out_dir: Path, routes: list[Route], max_side: int) -> PhotoResult:
    """Eén foto: voorbereiden en door alle routes. Fouten per route, nooit stoppen."""
    result = PhotoResult(name=path.stem)
    try:
        prepared = imaging.prepare(path, max_side)
    except Exception as e:  # noqa: BLE001 - per foto loggen, door met de rest
        log.error("%s: inlezen mislukt: %s", path.name, e)
        result.errors["origineel"] = str(e)
        return result
    original = out_dir / "origineel" / f"{path.stem}.jpg"
    original.write_bytes(prepared)
    result.files["origineel"] = original

    for route in routes:
        start = time.monotonic()
        try:
            data = route.enhance(prepared)
            target = out_dir / route.name / f"{path.stem}.jpg"
            target.write_bytes(data)
            result.files[route.name] = target
            result.seconds[route.name] = time.monotonic() - start
            log.info("%s: %s klaar (%.1f s)", path.name, route.name, result.seconds[route.name])
        except Exception as e:  # noqa: BLE001
            result.errors[route.name] = str(e)
            log.error("%s: %s mislukt: %s", path.name, route.name, e)
    return result


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--input", type=Path, default=Path("input"))
    ap.add_argument("--output", type=Path, default=Path("output"))
    ap.add_argument("--workers", type=int, default=5, help="foto's tegelijk (standaard 5)")
    ap.add_argument("--max-side", type=int, default=imaging.DEFAULT_MAX_SIDE,
                    help="langste kant vóór bewerking (Photoroom Relight: max 3500)")
    ap.add_argument("--routes", help="komma-gescheiden subset: photoroom,claid,goedkoop")
    args = ap.parse_args(argv)

    args.output.mkdir(parents=True, exist_ok=True)
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s %(levelname)-7s %(message)s",
        datefmt="%H:%M:%S",
        handlers=[logging.StreamHandler(), logging.FileHandler(args.output / "compare.log", encoding="utf-8")],
    )
    # requests/urllib3 niet laten meepraten
    logging.getLogger("urllib3").setLevel(logging.WARNING)

    if not args.input.is_dir():
        log.error("Map %s bestaat niet. Zet de foto's van één auto in ./input/.", args.input)
        return 2
    photos = imaging.find_photos(args.input)
    if not photos:
        log.error("Geen foto's gevonden in %s (%s).", args.input, ", ".join(sorted(imaging.EXTENSIONS)))
        return 2

    selected = {r.strip() for r in args.routes.split(",")} if args.routes else None
    routes, skipped = available_routes(selected)
    for name in ["origineel", *(r.name for r in routes)]:
        (args.output / name).mkdir(exist_ok=True)

    log.info("%d foto's, routes: %s, %d tegelijk", len(photos), ", ".join(r.name for r in routes) or "geen", args.workers)
    results: list[PhotoResult] = []
    with ThreadPoolExecutor(max_workers=max(1, args.workers)) as pool:
        futures = [pool.submit(process_photo, p, args.output, routes, args.max_side) for p in photos]
        for f in as_completed(futures):
            results.append(f.result())
    results.sort(key=lambda r: r.name)

    columns = [("origineel", "Origineel")] + [(r.name, r.label) for r in ROUTES]
    report = write_report(args.output, columns, results, skipped)
    errors = sum(len(r.errors) for r in results)
    log.info("Klaar: %s (%d fouten, zie compare.log)", report, errors)
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
