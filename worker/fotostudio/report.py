"""overzicht.html: per foto naast elkaar origineel en de routes."""
from __future__ import annotations

import html
from dataclasses import dataclass, field
from pathlib import Path


@dataclass
class PhotoResult:
    name: str                                   # bestandsnaam zonder extensie
    files: dict[str, Path] = field(default_factory=dict)    # route -> resultaat
    errors: dict[str, str] = field(default_factory=dict)    # route -> foutmelding
    seconds: dict[str, float] = field(default_factory=dict)  # route -> duur


CSS = """
body{font-family:system-ui,sans-serif;margin:16px;background:#111;color:#eee}
h1{font-size:20px} p.info{color:#aaa;font-size:13px}
table{border-collapse:collapse;width:100%}
th{position:sticky;top:0;background:#222;padding:8px;font-weight:600}
td{padding:6px;vertical-align:top;border-top:1px solid #333;width:25%}
td.naam{width:auto;white-space:nowrap;color:#aaa;font-size:13px}
img{width:100%;height:auto;display:block;cursor:zoom-in}
.fout{color:#f77;font-size:13px;white-space:pre-wrap}
.overgeslagen{color:#888;font-size:13px}
.tijd{color:#888;font-size:12px}
"""


def write(out_dir: Path, columns: list[tuple[str, str]], results: list[PhotoResult], skipped: dict[str, str]) -> Path:
    """columns: [(routenaam, kop)], met 'origineel' als eerste."""
    rows = []
    for r in results:
        cells = [f'<td class="naam">{html.escape(r.name)}</td>']
        for route, _ in columns:
            if route in r.files:
                rel = r.files[route].relative_to(out_dir).as_posix()
                t = f'<div class="tijd">{r.seconds[route]:.1f} s</div>' if route in r.seconds else ""
                cells.append(f'<td><a href="{html.escape(rel)}" target="_blank">'
                             f'<img loading="lazy" src="{html.escape(rel)}" alt=""></a>{t}</td>')
            elif route in r.errors:
                cells.append(f'<td class="fout">fout: {html.escape(r.errors[route])}</td>')
            elif route in skipped:
                cells.append(f'<td class="overgeslagen">overgeslagen: {html.escape(skipped[route])}</td>')
            else:
                cells.append("<td></td>")
        rows.append("<tr>" + "".join(cells) + "</tr>")
    head = "".join(f"<th>{html.escape(label)}</th>" for _, label in columns)
    page = f"""<!DOCTYPE html>
<html lang="nl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Vergelijking fotobewerking</title><style>{CSS}</style></head>
<body><h1>Vergelijking fotobewerking ({len(results)} foto's)</h1>
<p class="info">Klik op een foto voor het volledige formaat. Let vooral op: velgen,
emblemen, krassen en deuken (mogen niet veranderen), ruiten, chroom en lakkleur.</p>
<table><thead><tr><th></th>{head}</tr></thead><tbody>
{''.join(rows)}
</tbody></table></body></html>
"""
    path = out_dir / "overzicht.html"
    path.write_text(page, encoding="utf-8")
    return path
