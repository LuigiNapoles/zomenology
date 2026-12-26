"""Guarda en data/ids_publicados.txt los eventos que ya tienen enlace directo (#e42).

Uso: py scripts/ids_publicados.py
Lee public/data/events.json y undated.json (ejecuta antes scripts/build_data.py).

tests/ids.test.ts compara los datos con esta lista. Si falta un evento, el test falla y la web
no se publica. Regenera la lista solo cuando los eventos que desaparecen estén revisados.

Cada línea: id, espacio, huella de la descripción (8 caracteres de SHA-1).
"""

from __future__ import annotations

import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "data" / "ids_publicados.txt"


def main() -> None:
    prints: dict[int, str] = {}
    for name in ("events.json", "undated.json"):
        data = json.loads((ROOT / "public" / "data" / name).read_text(encoding="utf-8"))
        for e in data["events"]:
            prints[e["id"]] = hashlib.sha1(e["d"].encode("utf-8")).hexdigest()[:8]
    text = "".join(f"{i} {prints[i]}\n" for i in sorted(prints))
    OUT.write_text(text, encoding="utf-8", newline="\n")
    print(f"{len(prints)} eventos guardados en {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
