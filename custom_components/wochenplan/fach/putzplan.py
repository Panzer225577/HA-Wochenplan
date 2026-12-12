"""Putzplan-Termine einer Woche als Aufgaben, die je eine Person bekommen.

Der Kalender bleibt die Quelle. Gespeichert wird nur die Zuteilung je Termin der Woche:
{schluessel: {titel, person, erledigt}}. Lange Aufgaben (selten, einmalig) sind nur markiert.
Nicht erledigte Aufgaben früherer Wochen rutschen nach, bis sie erledigt sind oder wieder im Kalender stehen.
"""

from __future__ import annotations

WOCHEN_ZURUECK = 4  # so weit sucht das Nachrutschen nach liegen gebliebenen Aufgaben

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


def _gleich(titel: str) -> str:
    return " ".join(titel.lower().split())


def liegen_geblieben(aktuell: list[dict], vorwochen: list[tuple[str, list[dict], bool]]) -> list[dict]:
    """Nicht erledigte Aufgaben früherer Wochen, die seitdem nicht wieder im Kalender standen.

    aktuell:   Aufgaben der angezeigten Woche (aus `einteilen`).
    vorwochen: neueste zuerst, je (wochenstart, Aufgaben aus `einteilen`, genutzt). Nur genutzte Wochen
               (mit mindestens einer Zuteilung) geben etwas ab, sonst käme beim ersten Öffnen alles Alte hoch.
    Ein gleichnamiger Termin in einer späteren Woche ersetzt die liegen gebliebene Aufgabe.
    """
    gesehen = {_gleich(a["titel"]) for a in aktuell}
    rest = []
    for start, aufgaben, genutzt in vorwochen:
        if genutzt:
            for a in aufgaben:
                k = _gleich(a["titel"])
                if not a["erledigt"] and k not in gesehen:
                    rest.append({**a, "woche": start, "uebertrag": True})
                    gesehen.add(k)
        gesehen |= {_gleich(a["titel"]) for a in aufgaben}
    rest.sort(key=lambda a: a["datum"])
    return rest
