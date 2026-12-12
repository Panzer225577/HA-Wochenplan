"""Putzplan-Termine einer Woche als Aufgaben, die je eine Person bekommen.

Der Kalender bleibt die Quelle. Gespeichert wird nur die Zuteilung je Termin der Woche:
{schluessel: {titel, person, erledigt}}. Lange Aufgaben (selten, einmalig) sind nur markiert.
"""

from __future__ import annotations

SCHWELLE_WOCHEN = 4  # ab diesem Rhythmus gilt eine Aufgabe als lang


def ist_lang(rrule: str | None, schwelle_wochen: int = SCHWELLE_WOCHEN) -> bool:
    """Einmalige Termine und Serien ab `schwelle_wochen` Wochen Abstand sind lang."""
    if not rrule:
        return True
    teile = dict(t.split("=", 1) for t in rrule.upper().split(";") if "=" in t)
    frequenz = teile.get("FREQ", "")
    try:
        abstand = int(teile.get("INTERVAL", "1"))
    except ValueError:
        abstand = 1
    if frequenz in ("MONTHLY", "YEARLY"):
        return True
    if frequenz == "WEEKLY":
        return abstand >= schwelle_wochen
    if frequenz == "DAILY":
        return abstand >= schwelle_wochen * 7
    return False


def termin_schluessel(uid: str | None, recurrence_id: str | None, start: str, titel: str) -> str:
    return f"{uid or titel}|{recurrence_id or start}"


def einteilen(termine: list[dict], zuteilungen: dict) -> list[dict]:
    """termine: [{titel, uid, recurrence_id, rrule, start}] -> Aufgaben nach Datum, jede verteilbar."""
    aufgaben = []
    for t in sorted(termine, key=lambda t: (t["start"], t["titel"])):
        key = termin_schluessel(t.get("uid"), t.get("recurrence_id"), t["start"], t["titel"])
        z = zuteilungen.get(key, {})
        eintrag = {
            "schluessel": key,
            "titel": t["titel"],
            "datum": t["start"][:10],
            "person": z.get("person"),
            "erledigt": bool(z.get("erledigt")),
            "lang": ist_lang(t.get("rrule")),
        }
        aufgaben.append(eintrag)
    return aufgaben


def zuteilung_aendern(alt: dict, aenderung: dict, personen: list[str]) -> dict:
    neu = {"titel": alt.get("titel", ""), "person": alt.get("person"), "erledigt": bool(alt.get("erledigt"))}
    if "titel" in aenderung:
        neu["titel"] = str(aenderung["titel"])
    if "person" in aenderung:
        p = aenderung["person"] or None
        if p is not None and p not in personen:
            raise ValueError(f"Unbekannte Person: {p}")
        neu["person"] = p
    if "erledigt" in aenderung:
        neu["erledigt"] = bool(aenderung["erledigt"])
    return neu
