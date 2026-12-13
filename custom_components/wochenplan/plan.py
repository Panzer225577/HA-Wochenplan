"""Der Wochenplan im laufenden Home Assistant: Speicher, Kalender, Rezept-Import.

Die Regeln stehen in `fach/`; hier wird nur gelesen, geschrieben und Bescheid gegeben.
"""

from __future__ import annotations

import logging
import uuid
from datetime import date, datetime, timedelta
from typing import Any

import aiohttp
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.dispatcher import async_dispatcher_send
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util
from homeassistant.util import slugify

from .const import (
    SIGNAL_GEAENDERT,
    SPEICHER_SCHLUESSEL,
    SPEICHER_VERSION,
    STANDARD_ABTEILUNGEN,
    STANDARD_KATEGORIEN,
    STANDARD_VORRAT,
)
from .fach import abteilungen, putzplan, vorrat, woche
from .fach.rezept_import import ImportFehler, rezept_aus_html

_LOGGER = logging.getLogger(__name__)

BROWSER = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/130.0 Safari/537.36"
)


def _einstellungen_aus_eintrag(daten: dict) -> dict:
    personen = []
    for nr in ("1", "2"):
        name = (daten.get(f"person{nr}") or "").strip()
        if name:
            personen.append({"id": slugify(name), "name": name, "kalender": daten.get(f"kalender{nr}") or ""})
    return {
        "personen": personen,
        "putzplan": daten.get("putzplan") or "",
        "vorrat": list(STANDARD_VORRAT),
        "standard_portionen": 2,
        "kategorien": list(STANDARD_KATEGORIEN),
        "abteilungen": [dict(a, begriffe=list(a["begriffe"])) for a in STANDARD_ABTEILUNGEN],
    }


class Wochenplan:
    def __init__(self, hass: HomeAssistant, eintrag: ConfigEntry) -> None:
        self.hass = hass
        self.eintrag = eintrag
        self._speicher: Store[dict] = Store(hass, SPEICHER_VERSION, SPEICHER_SCHLUESSEL)
        self.daten: dict[str, Any] = {}

    # ---------- Speicher ----------

    async def async_laden(self) -> None:
        daten = await self._speicher.async_load() or {}
        daten.setdefault("einstellungen", _einstellungen_aus_eintrag(dict(self.eintrag.data)))
        daten.setdefault("rezepte", {})
        daten.setdefault("tage", {})
        daten.setdefault("aufgaben", {})  # {wochenstart: {schluessel: zuteilung}}
        daten.setdefault("einkaufsliste", [])
        # Bis 0.4.0 gab es keine Kategorien und Abteilungen, dafür Schlagworte aus dem Import
        daten["einstellungen"].setdefault("kategorien", list(STANDARD_KATEGORIEN))
        daten["einstellungen"].setdefault("abteilungen", [dict(a, begriffe=list(a["begriffe"])) for a in STANDARD_ABTEILUNGEN])
        # Seit 0.6.0 ist der Vorrat auch eine Kachelreihe im Einkauf; Wasser ist fest immer da
        daten["einstellungen"]["vorrat"] = vorrat.bereinigen(daten["einstellungen"].get("vorrat", []))
        for rezept in daten["rezepte"].values():
            rezept.setdefault("kategorie", "")
            rezept.pop("schlagworte", None)
        self.daten = daten

    def liste_sortieren(self) -> None:
        """Einkaufsliste in die Reihenfolge des Wegs durch den Markt bringen."""
        liste = self.daten["einkaufsliste"]
        liste[:] = abteilungen.sortieren(liste, self.einstellungen.get("abteilungen", []), lambda e: e.get("summary", ""))

    async def async_speichern(self) -> None:
        await self._speicher.async_save(self.daten)
        async_dispatcher_send(self.hass, SIGNAL_GEAENDERT)

    # ---------- Kurzwege ----------

    @property
    def einstellungen(self) -> dict:
        return self.daten["einstellungen"]

    @property
    def rezepte(self) -> dict:
        return self.daten["rezepte"]

    @property
    def tage(self) -> dict:
        return self.daten["tage"]

    @property
    def personen_ids(self) -> list[str]:
        return [p["id"] for p in self.einstellungen["personen"]]

    def personen_name(self, pid: str | None) -> str | None:
        if pid is None:
            return None
        if pid == woche.ZUSAMMEN:
            return "Zusammen"
        return next((p["name"] for p in self.einstellungen["personen"] if p["id"] == pid), pid)

    @staticmethod
    def heute() -> date:
        return dt_util.now().date()

    # ---------- Kalender ----------

    async def async_termine(self, entity_id: str, von: date, bis: date) -> list[Any]:
        """Termine eines Kalenders in [von, bis). Fehlt der Kalender: leere Liste."""
        komponente = self.hass.data.get("calendar")
        entitaet = komponente.get_entity(entity_id) if komponente and entity_id else None
        if entitaet is None:
            return []
        start = dt_util.start_of_local_day(von)
        ende = dt_util.start_of_local_day(bis)
        try:
            return list(await entitaet.async_get_events(self.hass, start, ende))
        except Exception:  # noqa: BLE001 - ein kaputter Kalender soll die Seite nicht verhindern
            _LOGGER.exception("Kalender %s ließ sich nicht lesen", entity_id)
            return []

    async def async_putzplan(self, start: date) -> list[dict]:
        """Liegen gebliebene Aufgaben der Vorwochen, dann die der Woche; jede trägt ihre Woche (`woche`)."""
        frueheste = start - timedelta(weeks=putzplan.WOCHEN_ZURUECK)
        je_woche: dict[str, list[dict]] = {}
        for t in await self.async_termine(self.einstellungen.get("putzplan", ""), frueheste, start + timedelta(days=7)):
            if isinstance(t.start, datetime):
                beginn = dt_util.as_local(t.start).isoformat()
            else:
                beginn = t.start.isoformat() if isinstance(t.start, date) else str(t.start)
            woche_von = woche.wochenstart(date.fromisoformat(beginn[:10])).isoformat()
            je_woche.setdefault(woche_von, []).append(
                {
                    "titel": (t.summary or "").strip(),
                    "uid": getattr(t, "uid", None),
                    "recurrence_id": getattr(t, "recurrence_id", None),
                    "rrule": getattr(t, "rrule", None),
                    "start": beginn,
                }
            )

        def eingeteilt(w: date) -> list[dict]:
            iso = w.isoformat()
            return [{**a, "woche": iso, "uebertrag": False} for a in putzplan.einteilen(je_woche.get(iso, []), self.daten["aufgaben"].get(iso, {}))]

        aktuell = eingeteilt(start)
        vorwochen = []
        for i in range(1, putzplan.WOCHEN_ZURUECK + 1):
            w = start - timedelta(weeks=i)
            vorwochen.append((w.isoformat(), eingeteilt(w), bool(self.daten["aufgaben"].get(w.isoformat()))))
        return putzplan.liegen_geblieben(aktuell, vorwochen) + aktuell

    async def async_persoenliche_termine(self, start: date) -> dict[str, list[dict]]:
        """{iso-Tag: [{titel, zeit, person}]} aus den Kalendern der Personen."""
        ende = start + timedelta(days=7)
        je_tag: dict[str, list[dict]] = {}
        for person in self.einstellungen["personen"]:
            for t in await self.async_termine(person.get("kalender", ""), start, ende):
                if isinstance(t.start, datetime):
                    lokal = dt_util.as_local(t.start)
                    tage, zeit = [lokal.date()], lokal.strftime("%H:%M")
                else:
                    letzter = t.end - timedelta(days=1) if t.end > t.start else t.start
                    tage = [t.start + timedelta(days=i) for i in range((letzter - t.start).days + 1)]
                    zeit = ""
                for tag in tage:
                    if start <= tag < ende:
                        je_tag.setdefault(tag.isoformat(), []).append(
                            {"titel": t.summary, "zeit": zeit, "person": person["name"]}
                        )
        for liste in je_tag.values():
            liste.sort(key=lambda e: (e["zeit"] or "", e["titel"] or ""))
        return je_tag

    # ---------- Ansichten ----------

    def rezept_liste(self) -> list[dict]:
        zuletzt = woche.zuletzt_gekocht(self.tage, self.heute())
        liste = [{**r, "zuletzt_gekocht": zuletzt.get(rid)} for rid, r in self.rezepte.items()]
        return sorted(liste, key=lambda r: r["name"].lower())

    async def async_woche(self, start: date) -> dict:
        portionen = self.einstellungen.get("standard_portionen", 2)
        tage = {d.isoformat(): woche.tag_holen(self.tage, d.isoformat(), portionen) for d in woche.tage_der_woche(start)}
        return {
            "start": start.isoformat(),
            "tage": tage,
            "termine": await self.async_persoenliche_termine(start),
            "aufgaben": await self.async_putzplan(start),
            "einkaeufe": woche.einkaeufe(self.tage, self.rezepte, start),
        }

    def tag_zusammenfassung(self, tag: date) -> dict:
        t = woche.tag_holen(self.tage, tag.isoformat())
        return {
            "datum": tag.isoformat(),
            "art": t["art"],
            "gericht": woche.gericht_text(t, self.rezepte),
            "koch": self.personen_name(t["koch"]) if t["art"] == "gericht" else None,
            "einkauf": self.personen_name(t["einkauf"]),
        }

    def aufgaben_der_woche(self, start: date) -> list[dict]:
        zuteilungen = self.daten["aufgaben"].get(start.isoformat(), {})
        return [
            {"titel": z.get("titel", ""), "person": self.personen_name(z.get("person")), "erledigt": z.get("erledigt", False)}
            for z in zuteilungen.values()
            if z.get("person")
        ]

    async def async_offen(self, start: date) -> dict:
        aufgaben = await self.async_putzplan(start)
        knapp = vorrat.knapp(self.einstellungen.get("vorrat", []), self.daten["einkaufsliste"])
        return {"woche": start.isoformat(), **woche.offene_punkte(self.tage, start, aufgaben, knapp)}

    # ---------- Ändern ----------

    async def async_tag_setzen(self, iso: str, aenderung: dict) -> dict:
        """Gibt den neuen Tag und die Einkaufstouren seiner Woche zurück (ein Gericht ändert, was eine Tour abdeckt)."""
        tag = date.fromisoformat(iso)
        alt = woche.tag_holen(self.tage, iso, self.einstellungen.get("standard_portionen", 2))
        neu = woche.tag_aendern(alt, aenderung, self.rezepte, self.personen_ids)
        self.tage[iso] = neu
        await self.async_speichern()
        return {**neu, "einkaeufe": woche.einkaeufe(self.tage, self.rezepte, woche.wochenstart(tag))}

    async def async_aufgabe_setzen(self, start: str, schluessel: str, aenderung: dict) -> dict:
        date.fromisoformat(start)
        woche_aufgaben = self.daten["aufgaben"].setdefault(start, {})
        neu = putzplan.zuteilung_aendern(woche_aufgaben.get(schluessel, {}), aenderung, self.personen_ids)
        woche_aufgaben[schluessel] = neu
        await self.async_speichern()
        return neu

    async def async_rezept_speichern(self, eingabe: dict) -> dict:
        rid = eingabe.get("id") or uuid.uuid4().hex[:12]
        rezept = woche.rezept_pruefen(eingabe, rid)
        self.rezepte[rid] = rezept
        await self.async_speichern()
        return rezept

    async def async_rezept_loeschen(self, rid: str) -> None:
        self.rezepte.pop(rid, None)
        for tag in self.tage.values():
            if tag.get("rezept_id") == rid:
                tag["rezept_id"] = None
                tag["art"] = "leer"
        await self.async_speichern()

    async def async_rezepte_importieren(self, links: list[str], kategorie: str = "") -> list[dict]:
        sitzung = async_get_clientsession(self.hass)
        ergebnisse = []
        for link in [l.strip() for l in links if l and l.strip()]:
            try:
                async with sitzung.get(
                    link, headers={"User-Agent": BROWSER, "Accept-Language": "de-DE,de;q=0.9"},
                    timeout=aiohttp.ClientTimeout(total=20),
                ) as antwort:
                    if antwort.status != 200:
                        raise ImportFehler(f"Die Seite antwortet mit Fehler {antwort.status}.")
                    seite = await antwort.text(errors="replace")
                rid = uuid.uuid4().hex[:12]
                rezept = woche.rezept_pruefen({**rezept_aus_html(seite, link), "kategorie": kategorie}, rid)
                self.rezepte[rid] = rezept
                ergebnisse.append({"link": link, "ok": True, "id": rid, "name": rezept["name"]})
            except ImportFehler as fehler:
                ergebnisse.append({"link": link, "ok": False, "fehler": str(fehler)})
            except Exception as fehler:  # noqa: BLE001 - Netzfehler je Link melden, nicht abbrechen
                _LOGGER.warning("Import von %s fehlgeschlagen: %s", link, fehler)
                ergebnisse.append({"link": link, "ok": False, "fehler": "Die Seite ließ sich nicht laden."})
        if any(e["ok"] for e in ergebnisse):
            await self.async_speichern()
        return ergebnisse

    def einkauf_vorschau(self, iso: str) -> dict:
        return woche.einkauf_vorschau(
            self.tage, self.rezepte, date.fromisoformat(iso), self.einstellungen.get("vorrat", []), self.einstellungen.get("abteilungen", [])
        )

    async def async_einkauf_uebernehmen(self, posten: list) -> int:
        """Posten als Text oder {text, gerichte}; die Gerichte stehen in der Beschreibung. Steht er schon offen drauf,
        kommen nur fehlende Gerichte dazu."""
        liste = self.daten["einkaufsliste"]
        offen = {e["summary"].lower(): e for e in liste if e.get("status") == "needs_action"}
        neu = 0
        for p in posten:
            text = str((p.get("text") if isinstance(p, dict) else p) or "").strip()
            gerichte = [str(g).strip() for g in (p.get("gerichte") or [] if isinstance(p, dict) else []) if str(g).strip()]
            if not text:
                continue
            da = offen.get(text.lower())
            if da is not None:
                bisher = [g.strip() for g in (da.get("description") or "").split(",") if g.strip()]
                dazu = [g for g in gerichte if g not in bisher]
                if dazu:
                    da["description"] = ", ".join(bisher + dazu)
                continue
            eintrag = {"uid": uuid.uuid4().hex, "summary": text, "status": "needs_action", "description": ", ".join(gerichte) or None}
            liste.append(eintrag)
            offen[text.lower()] = eintrag
            neu += 1
        self.liste_sortieren()
        await self.async_speichern()
        return neu

    async def async_einstellungen_setzen(self, eingabe: dict) -> dict:
        personen = []
        for p in eingabe.get("personen") or []:
            name = str(p.get("name") or "").strip()
            if name:
                pid = p.get("id") or slugify(name)
                personen.append({"id": pid, "name": name, "kalender": str(p.get("kalender") or "").strip()})
        if not personen:
            raise ValueError("Mindestens eine Person eintragen.")
        if len({p["id"] for p in personen}) != len(personen):
            raise ValueError("Zwei Personen mit gleichem Namen.")
        try:
            portionen = int(eingabe.get("standard_portionen") or 2)
        except (TypeError, ValueError) as fehler:
            raise ValueError("Standardportionen als ganze Zahl angeben.") from fehler
        neuer_vorrat = eingabe.get("vorrat") or []
        if isinstance(neuer_vorrat, str):
            neuer_vorrat = neuer_vorrat.splitlines()
        kategorien = eingabe.get("kategorien")
        if kategorien is None:
            kategorien = self.einstellungen.get("kategorien", [])
        if isinstance(kategorien, str):
            kategorien = kategorien.splitlines()
        kategorien = list(dict.fromkeys(k.strip() for k in kategorien if k and k.strip()))
        roh_abteilungen = eingabe.get("abteilungen")
        neue_abteilungen = (
            abteilungen.abteilungen_lesen(roh_abteilungen) if roh_abteilungen is not None else self.einstellungen.get("abteilungen", [])
        )
        self.daten["einstellungen"] = {
            "personen": personen,
            "putzplan": str(eingabe.get("putzplan") or "").strip(),
            "vorrat": vorrat.bereinigen(neuer_vorrat),
            "standard_portionen": max(1, min(portionen, 50)),
            "kategorien": kategorien,
            "abteilungen": neue_abteilungen,
        }
        self.liste_sortieren()
        await self.async_speichern()
        return self.daten["einstellungen"]
