"""Rezept aus einer Webseite lesen.

Chefkoch, Lecker, Kitchen Stories, HelloFresh und die meisten anderen Rezeptseiten legen das Rezept
maschinenlesbar als JSON-LD nach schema.org/Recipe in die Seite. Nur das wird gelesen; Seiten ohne
diese Angabe ergeben eine klare Fehlermeldung statt eines geratenen Rezepts.
"""

from __future__ import annotations

import html as html_lib
import json
import re
from urllib.parse import urlparse

_SKRIPT = re.compile(
    r"<script[^>]*type\s*=\s*[\"']?application/ld\+json[\"']?[^>]*>(.*?)</script>",
    re.IGNORECASE | re.DOTALL,
)


class ImportFehler(ValueError):
    """Die Seite enthält kein lesbares Rezept."""


def _knoten(daten, sammlung: list) -> None:
    if isinstance(daten, list):
        for d in daten:
            _knoten(d, sammlung)
    elif isinstance(daten, dict):
        sammlung.append(daten)
        if "@graph" in daten:
            _knoten(daten["@graph"], sammlung)


def _ist_rezept(k: dict) -> bool:
    t = k.get("@type")
    return t == "Recipe" or (isinstance(t, list) and "Recipe" in t)


def _text(s) -> str:
    s = html_lib.unescape(str(s or ""))
    s = re.sub(r"<br\s*/?>", "\n", s, flags=re.IGNORECASE)
    s = re.sub(r"<[^>]+>", "", s)
    return re.sub(r"[ \t\r\f\v]+", " ", s).strip()


def _aufloesen(wert, index: dict):
    if isinstance(wert, dict) and "@id" in wert and len(wert) <= 2 and wert["@id"] in index:
        return index[wert["@id"]]
    return wert


def _bild(wert, index: dict) -> str:
    wert = _aufloesen(wert, index)
    if isinstance(wert, list):
        for w in wert:
            b = _bild(w, index)
            if b:
                return b
        return ""
    if isinstance(wert, dict):
        return str(wert.get("url") or wert.get("contentUrl") or "")
    return str(wert or "")


def _portionen(wert) -> int:
    werte = wert if isinstance(wert, list) else [wert]
    for w in werte:
        m = re.search(r"\d+", str(w or ""))
        if m and int(m.group()) > 0:
            return int(m.group())
    return 2


def _schritte(wert, index: dict) -> list[str]:
    wert = _aufloesen(wert, index)
    if isinstance(wert, str):
        return [z.strip() for z in _text(wert).split("\n") if z.strip()]
    if isinstance(wert, list):
        schritte: list[str] = []
        for w in wert:
            schritte.extend(_schritte(w, index))
        return schritte
    if isinstance(wert, dict):
        if wert.get("itemListElement"):
            return _schritte(wert["itemListElement"], index)
        t = _text(wert.get("text") or wert.get("name") or "")
        return [t] if t else []
    return []


def _schlagworte(rezept: dict) -> list[str]:
    roh = rezept.get("keywords") or []
    if isinstance(roh, str):
        roh = roh.split(",")
    worte: list[str] = []
    for w in roh:
        w = _text(w)
        if w and w.lower() not in (x.lower() for x in worte):
            worte.append(w)
    return worte[:6]


def rezept_aus_html(seite: str, url: str = "") -> dict:
    """Liefert {name, portionen, zutaten (Textzeilen), zubereitung, bild, quelle, schlagworte}."""
    knoten: list[dict] = []
    for m in _SKRIPT.finditer(seite or ""):
        try:
            _knoten(json.loads(m.group(1).strip(), strict=False), knoten)
        except ValueError:
            continue
    index = {k["@id"]: k for k in knoten if isinstance(k.get("@id"), str)}
    rezept = next((k for k in knoten if _ist_rezept(k)), None)
    if rezept is None:
        raise ImportFehler("Auf der Seite ist kein Rezept im Standardformat (schema.org/Recipe) hinterlegt.")

    name = _text(rezept.get("name")) or "Ohne Namen"
    if "chefkoch." in urlparse(url).netloc:
        name = re.sub(r"\s+von\s+\S+$", "", name)  # Chefkoch hängt den Benutzernamen an

    zutaten = [_text(z) for z in (rezept.get("recipeIngredient") or rezept.get("ingredients") or [])]
    schritte = _schritte(rezept.get("recipeInstructions"), index)
    return {
        "name": name,
        "portionen": _portionen(rezept.get("recipeYield")),
        "zutaten": [z for z in zutaten if z],
        "zubereitung": "\n".join(f"{i}. {s}" for i, s in enumerate(schritte, 1)),
        "bild": _bild(rezept.get("image"), index),
        "quelle": url,
        "schlagworte": _schlagworte(rezept),
    }
