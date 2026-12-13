"""Abteilungen im Supermarkt: in welcher Reihenfolge die Einkaufsliste steht.

Die Abteilungen stehen in der Reihenfolge des Wegs durch den Markt, jede mit Begriffen.
Ein Posten gehört zu der Abteilung, deren Begriff am genauesten passt; unbekannte kommen ans Ende.
"""

from __future__ import annotations

import re

from .zutaten import schluessel

# Endungen, die ein Begriff in der Einkaufsliste haben darf: "Tomate" passt auf "Tomaten", "Kartoffel" auf "Kartoffeln"
_ENDUNG = r"(?:n|en|e|s|er|ern|nen)?"


def abteilungen_lesen(eingabe) -> list[dict]:
    """Aus der Liste der Oberfläche oder dem Text 'Name: Begriff, Begriff' je Zeile: [{name, begriffe}]."""
    if isinstance(eingabe, str):
        eingabe = eingabe.splitlines()
    ergebnis: list[dict] = []
    for zeile in eingabe or []:
        if isinstance(zeile, dict):
            name, begriffe = str(zeile.get("name") or ""), zeile.get("begriffe") or []
        else:
            name, _, rest = str(zeile).partition(":")
            begriffe = rest.split(",")
        name = name.strip()
        if not name:
            continue
        sauber: list[str] = []
        for b in begriffe:
            b = str(b).strip()
            if b and b.lower() not in (x.lower() for x in sauber):
                sauber.append(b)
        ergebnis.append({"name": name, "begriffe": sauber})
    return ergebnis


def abteilungen_text(abteilungen: list[dict]) -> str:
    return "\n".join(f"{a['name']}: {', '.join(a['begriffe'])}" for a in abteilungen)


def _woerter(text: str) -> list[str]:
    # Mengen und Einheiten stören nicht: sie passen auf keinen Begriff
    return re.findall(r"[^\W\d_]+", schluessel(text))


def abteilung(text: str, abteilungen: list[dict]) -> int:
    """Stelle der Abteilung für einen Posten ('400 g Hackfleisch'); unbekannt: hinter der letzten.

    Ein Begriff passt auf ein Wort, wenn das Wort auf ihn endet (mit Pluralendung): 'Sahne' auf 'Schlagsahne'.
    Der längste passende Begriff gewinnt, so schlägt 'Tomatenmark' die 'Tomate'.
    """
    woerter = _woerter(text)
    beste, laenge = len(abteilungen), 0
    for i, a in enumerate(abteilungen):
        for b in a["begriffe"]:
            b = b.lower().strip()
            if len(b) <= laenge or not b:
                continue
            muster = re.compile(re.escape(b) + _ENDUNG + "$")
            if any(muster.search(w) for w in woerter) or (" " in b and b in " ".join(woerter)):
                beste, laenge = i, len(b)
    return beste


def sortieren(eintraege: list, abteilungen: list[dict], text=lambda e: e) -> list:
    """Nach Abteilung sortieren; innerhalb einer Abteilung bleibt die bisherige Reihenfolge."""
    return sorted(eintraege, key=lambda e: abteilung(text(e), abteilungen))
