"""Vorrat: was immer im Haus ist. Je Artikel nur „da“ oder „knapp“, gezählt wird nichts.

Knapp ist ein Artikel, solange er offen auf der Einkaufsliste steht (gleicher Name, Groß- und
Kleinschreibung egal). Abhaken im Laden oder Löschen macht ihn wieder „da“; einen eigenen
Zustand gibt es nicht, so kann er nicht von der Liste abweichen.
"""

from __future__ import annotations

MARKE = "Vorrat"  # Beschreibung des Postens auf der Einkaufsliste

# Ist immer da, braucht keine Kachel, wird beim Übertragen trotzdem abgewählt
IMMER_DA = ["Wasser"]


def _name(text: str) -> str:
    return " ".join(str(text or "").split()).lower()


def knapp(vorrat: list[str], liste: list[dict]) -> list[str]:
    """Vorratsartikel, die offen auf der Einkaufsliste stehen, in der Reihenfolge des Vorrats."""
    offen = {_name(e.get("summary")) for e in liste if e.get("status", "needs_action") == "needs_action"}
    return [v for v in vorrat if _name(v) in offen]


def bereinigen(vorrat: list[str]) -> list[str]:
    """Leere, doppelte und immer vorhandene Einträge raus; Reihenfolge bleibt."""
    immer = {_name(v) for v in IMMER_DA}
    gesehen: set[str] = set()
    ergebnis = []
    for v in vorrat:
        text = " ".join(str(v or "").split())
        if not text or _name(text) in immer or _name(text) in gesehen:
            continue
        gesehen.add(_name(text))
        ergebnis.append(text)
    return ergebnis
