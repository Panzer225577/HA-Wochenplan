"""Wochenplan: Tage, Rezepte, Einkaufsvorschau, offene Punkte.

Datenform (so liegt sie im Speicher von Home Assistant):
- rezepte: {id: {id, name, portionen, zutaten: [Zutat-Dict], zubereitung, bild, quelle, kategorie}}
- tage:    {"2026-12-14": {art, rezept_id, portionen, koch, einkauf}}
Ein Tag ohne Eintrag ist ein leerer Tag.
"""

from __future__ import annotations

from datetime import date, timedelta

from .abteilungen import abteilung
from .zutaten import Zutat, ist_vorrat, skalieren, zeilen_lesen, zum_einkaufen, zusammenzaehlen

ARTEN = ("leer", "gericht", "reste", "auswaerts", "frei")
ART_TEXT = {"leer": "Nicht geplant", "reste": "Reste", "auswaerts": "Auswärts", "frei": "Frei"}
ZUSAMMEN = "zusammen"
WOCHENTAGE = ("Mo", "Di", "Mi", "Do", "Fr", "Sa", "So")
LAENGSTER_EINKAUF = 14  # Tage, die ein Einkauf höchstens abdeckt


def wochenstart(tag: date) -> date:
    return tag - timedelta(days=tag.weekday())


def tage_der_woche(start: date) -> list[date]:
    return [start + timedelta(days=i) for i in range(7)]


def leerer_tag(portionen: int = 2) -> dict:
    return {"art": "leer", "rezept_id": None, "portionen": portionen, "koch": None, "einkauf": None}


def tag_holen(tage: dict, iso: str, portionen: int = 2) -> dict:
    return {**leerer_tag(portionen), **tage.get(iso, {})}


def tag_aendern(tag: dict, aenderung: dict, rezepte: dict, personen: list[str]) -> dict:
    """Prüft eine Änderung und gibt den neuen Tag zurück. ValueError bei ungültigen Werten."""
    neu = dict(tag)
    if "art" in aenderung:
        if aenderung["art"] not in ARTEN:
            raise ValueError(f"Unbekannte Art: {aenderung['art']}")
        neu["art"] = aenderung["art"]
        if neu["art"] != "gericht":
            neu["rezept_id"] = None
    if "rezept_id" in aenderung:
        rid = aenderung["rezept_id"]
        if rid is not None and rid not in rezepte:
            raise ValueError("Das Rezept gibt es nicht mehr.")
        neu["rezept_id"] = rid
        if rid is not None:
            neu["art"] = "gericht"
    if "portionen" in aenderung:
        p = int(aenderung["portionen"])
        if not 1 <= p <= 50:
            raise ValueError("Portionen zwischen 1 und 50.")
        neu["portionen"] = p
    erlaubt = [*personen, ZUSAMMEN]
    for feld in ("koch", "einkauf"):
        if feld in aenderung:
            wert = aenderung[feld] or None
            if wert is not None and wert not in erlaubt:
                raise ValueError(f"Unbekannte Person: {wert}")
            neu[feld] = wert
    return neu


def rezept_pruefen(eingabe: dict, rid: str) -> dict:
    """Rezept aus der Eingabe der Oberfläche oder des Imports. Zutaten als Text oder Zeilenliste."""
    name = str(eingabe.get("name") or "").strip()
    if not name:
        raise ValueError("Das Rezept braucht einen Namen.")
    try:
        portionen = int(eingabe.get("portionen") or 2)
    except (TypeError, ValueError) as fehler:
        raise ValueError("Portionen als ganze Zahl angeben.") from fehler
    if not 1 <= portionen <= 50:
        raise ValueError("Portionen zwischen 1 und 50.")
    zutaten = eingabe.get("zutaten") or []
    if isinstance(zutaten, list) and zutaten and isinstance(zutaten[0], dict):
        zutaten = [z.get("text") or "" for z in zutaten]
    return {
        "id": rid,
        "name": name,
        "portionen": portionen,
        "zutaten": [z.als_dict() for z in zeilen_lesen(zutaten)],
        "zubereitung": str(eingabe.get("zubereitung") or "").strip(),
        "bild": str(eingabe.get("bild") or "").strip(),
        "quelle": str(eingabe.get("quelle") or "").strip(),
        "kategorie": str(eingabe.get("kategorie") or "").strip(),
    }


def zuletzt_gekocht(tage: dict, heute: date) -> dict[str, str]:
    """rezept_id -> letztes Datum (ISO) bis heute, an dem das Rezept geplant war."""
    ergebnis: dict[str, str] = {}
    grenze = heute.isoformat()
    for iso, tag in tage.items():
        rid = tag.get("rezept_id")
        if tag.get("art") == "gericht" and rid and iso <= grenze and iso > ergebnis.get(rid, ""):
            ergebnis[rid] = iso
    return ergebnis


def einkaufszeitraum(tage: dict, datum: date) -> list[date]:
    """Tage, die der Einkauf an `datum` abdeckt: bis vor den nächsten Einkaufstag, höchstens 14 Tage."""
    zeitraum = [datum]
    for i in range(1, LAENGSTER_EINKAUF):
        tag = datum + timedelta(days=i)
        if tage.get(tag.isoformat(), {}).get("einkauf"):
            break
        zeitraum.append(tag)
    # Nicht über den letzten geplanten Tag hinaus anzeigen
    geplant = [d for d in zeitraum if tage.get(d.isoformat(), {}).get("art", "leer") != "leer"]
    if geplant:
        zeitraum = [d for d in zeitraum if d <= geplant[-1]]
    return zeitraum


def einkauf_vorschau(tage: dict, rezepte: dict, datum: date, vorrat: list[str], abteilungen: list[dict] | None = None) -> dict:
    """Zutaten der Gerichte im Einkaufszeitraum, auf die geplanten Portionen umgerechnet, nach Gang durch den Markt."""
    zeitraum = einkaufszeitraum(tage, datum)
    eintraege: list[tuple[Zutat, str]] = []
    gerichte: list[str] = []
    for d in zeitraum:
        tag = tage.get(d.isoformat(), {})
        rezept = rezepte.get(tag.get("rezept_id") or "")
        if tag.get("art") != "gericht" or not rezept:
            continue
        faktor = int(tag.get("portionen") or 2) / max(int(rezept.get("portionen") or 1), 1)
        gerichte.append(rezept["name"])
        for z in rezept.get("zutaten", []):
            eintraege.append((skalieren(Zutat.aus_dict(z), faktor), rezept["name"]))
    posten = [
        {"text": p.text, "name": p.name, "vorrat": ist_vorrat(p.name, vorrat), "gerichte": p.gerichte}
        for p in map(zum_einkaufen, zusammenzaehlen(eintraege))
    ]
    posten.sort(key=lambda p: (p["vorrat"], abteilung(p["name"], abteilungen or []), p["name"].lower()))
    return {
        "von": zeitraum[0].isoformat(),
        "bis": zeitraum[-1].isoformat(),
        "gerichte": gerichte,
        "posten": posten,
    }


def einkaeufe(tage: dict, rezepte: dict, start: date) -> dict:
    """Die Einkaufstouren der Woche ab `start` und was jede abdeckt.

    Eine Tour ist ein Tag mit `einkauf`; sie deckt die Tage bis vor die nächste Tour ab, auch über den Sonntag
    hinaus in die nächste Woche, soweit die schon geplant ist.
    `vorher`: Tour aus der Vorwoche, die noch in diese Woche reicht (von, bis).
    `naechste_woche_offen`: die letzte Tour reicht bis Sonntag, und der Montag danach ist nicht geplant;
    plant man ihn, kommen seine Gerichte mit auf diese Tour.
    `ungedeckt`: Tage der Woche mit Gericht, vor denen keine Tour liegt (auch keine aus der Vorwoche).
    """
    touren = []
    for d in tage_der_woche(start):
        tag = tage.get(d.isoformat(), {})
        if not tag.get("einkauf"):
            continue
        zeitraum = einkaufszeitraum(tage, d)
        gerichte, ohne_rezept = [], 0
        for z in zeitraum:
            t = tage.get(z.isoformat(), {})
            if t.get("art") != "gericht":
                continue
            rezept = rezepte.get(t.get("rezept_id") or "")
            if rezept:
                gerichte.append(rezept["name"])
            else:
                ohne_rezept += 1
        touren.append(
            {
                "datum": d.isoformat(),
                "person": tag["einkauf"],
                "von": zeitraum[0].isoformat(),
                "bis": zeitraum[-1].isoformat(),
                "gerichte": gerichte,
                "ohne_rezept": ohne_rezept,
            }
        )

    def gedeckt(d: date) -> bool:
        return any(tage.get((d - timedelta(days=i)).isoformat(), {}).get("einkauf") for i in range(LAENGSTER_EINKAUF))

    ungedeckt = [
        d.isoformat() for d in tage_der_woche(start) if tage.get(d.isoformat(), {}).get("art") == "gericht" and not gedeckt(d)
    ]

    vorher = None
    for i in range(1, LAENGSTER_EINKAUF):
        d = start - timedelta(days=i)
        tag = tage.get(d.isoformat(), {})
        if tag.get("einkauf"):
            zeitraum = einkaufszeitraum(tage, d)
            if zeitraum[-1] >= start:
                vorher = {"datum": d.isoformat(), "person": tag["einkauf"], "von": start.isoformat(), "bis": zeitraum[-1].isoformat()}
            break

    montag = tage.get((start + timedelta(days=7)).isoformat(), {})
    naechste_woche_offen = bool(touren) and touren[-1]["bis"] == (start + timedelta(days=6)).isoformat() and (
        montag.get("art", "leer") == "leer" and not montag.get("einkauf")
    )
    return {"touren": touren, "ungedeckt": ungedeckt, "vorher": vorher, "naechste_woche_offen": naechste_woche_offen}


def gericht_text(tag: dict, rezepte: dict) -> str:
    if tag.get("art") == "gericht":
        rezept = rezepte.get(tag.get("rezept_id") or "")
        return rezept["name"] if rezept else "Gericht fehlt"
    return ART_TEXT.get(tag.get("art", "leer"), "Nicht geplant")


def offene_punkte(tage: dict, start: date, aufgaben: list[dict], knapp: list[str] = ()) -> dict:
    """Was in der Woche ab `start` noch fehlt: Tage ohne Plan, Putzaufgaben ohne Person, knapper Vorrat."""
    fehlend = [d for d in tage_der_woche(start) if tage.get(d.isoformat(), {}).get("art", "leer") == "leer"]
    offen = [a["titel"] for a in aufgaben if not a.get("person")]
    teile = []
    if fehlend:
        tage_text = ", ".join(WOCHENTAGE[d.weekday()] for d in fehlend)
        teile.append(f"Noch kein Essen: {tage_text}")
    if offen:
        teile.append("Zu verteilen: " + ", ".join(dict.fromkeys(offen)))
    if knapp:
        teile.append("Knapp: " + ", ".join(knapp))
    return {
        "anzahl": len(fehlend) + len(offen) + len(knapp),
        "fehlende_tage": [d.isoformat() for d in fehlend],
        "offene_aufgaben": offen,
        "knapp": list(knapp),
        "nachricht": "\n".join(teile),
    }
