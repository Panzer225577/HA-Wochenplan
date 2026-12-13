"""WebSocket-Befehle für die Planungsseite. Alle heißen `wochenplan/<befehl>`."""

from __future__ import annotations

from collections.abc import Awaitable, Callable
from datetime import date
from typing import Any

import voluptuous as vol
from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback

from .const import DOMAIN
from .fach.woche import wochenstart
from .plan import Wochenplan

Antwort = Callable[[Wochenplan, dict], Awaitable[Any]]


def _plan(hass: HomeAssistant) -> Wochenplan:
    return hass.data[DOMAIN]


def _befehl(name: str, schema: dict, ausfuehren: Antwort):
    @websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/{name}", **schema})
    @websocket_api.async_response
    async def handler(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict) -> None:
        if DOMAIN not in hass.data:
            connection.send_error(msg["id"], "nicht_bereit", "Der Wochenplan ist nicht eingerichtet.")
            return
        try:
            ergebnis = await ausfuehren(_plan(hass), msg)
        except ValueError as fehler:
            connection.send_error(msg["id"], "ungueltig", str(fehler))
            return
        connection.send_result(msg["id"], ergebnis)

    handler.__name__ = f"ws_{name}"
    return handler


async def _start(plan: Wochenplan, msg: dict) -> dict:
    heute = plan.heute()
    return {
        "heute": heute.isoformat(),
        "wochenstart": wochenstart(heute).isoformat(),
        "einstellungen": plan.einstellungen,
        "rezepte": plan.rezept_liste(),
    }


async def _woche(plan: Wochenplan, msg: dict) -> dict:
    return await plan.async_woche(wochenstart(date.fromisoformat(msg["start"])))


async def _tag(plan: Wochenplan, msg: dict) -> dict:
    felder = {k: msg[k] for k in ("art", "rezept_id", "portionen", "koch", "einkauf") if k in msg}
    return await plan.async_tag_setzen(msg["datum"], felder)


async def _aufgabe(plan: Wochenplan, msg: dict) -> dict:
    felder = {k: msg[k] for k in ("titel", "person", "erledigt") if k in msg}
    return await plan.async_aufgabe_setzen(msg["start"], msg["schluessel"], felder)


async def _rezept_speichern(plan: Wochenplan, msg: dict) -> dict:
    return await plan.async_rezept_speichern(msg["rezept"])


async def _rezept_loeschen(plan: Wochenplan, msg: dict) -> dict:
    await plan.async_rezept_loeschen(msg["rezept_id"])
    return {}


async def _importieren(plan: Wochenplan, msg: dict) -> dict:
    return {"ergebnisse": await plan.async_rezepte_importieren(msg["links"], msg.get("kategorie") or "")}


async def _vorschau(plan: Wochenplan, msg: dict) -> dict:
    return plan.einkauf_vorschau(msg["datum"])


async def _uebernehmen(plan: Wochenplan, msg: dict) -> dict:
    return {"neu": await plan.async_einkauf_uebernehmen(msg["posten"])}


async def _einstellungen(plan: Wochenplan, msg: dict) -> dict:
    return await plan.async_einstellungen_setzen(msg["einstellungen"])


BEFEHLE = [
    _befehl("start", {}, _start),
    _befehl("woche", {vol.Required("start"): str}, _woche),
    _befehl(
        "tag",
        {
            vol.Required("datum"): str,
            vol.Optional("art"): str,
            vol.Optional("rezept_id"): vol.Any(str, None),
            vol.Optional("portionen"): vol.Coerce(int),
            vol.Optional("koch"): vol.Any(str, None),
            vol.Optional("einkauf"): vol.Any(str, None),
        },
        _tag,
    ),
    _befehl(
        "aufgabe",
        {
            vol.Required("start"): str,
            vol.Required("schluessel"): str,
            vol.Optional("titel"): str,
            vol.Optional("person"): vol.Any(str, None),
            vol.Optional("erledigt"): bool,
        },
        _aufgabe,
    ),
    _befehl("rezept_speichern", {vol.Required("rezept"): dict}, _rezept_speichern),
    _befehl("rezept_loeschen", {vol.Required("rezept_id"): str}, _rezept_loeschen),
    _befehl("rezepte_importieren", {vol.Required("links"): [str], vol.Optional("kategorie"): str}, _importieren),
    _befehl("einkauf_vorschau", {vol.Required("datum"): str}, _vorschau),
    _befehl("einkauf_uebernehmen", {vol.Required("posten"): [vol.Any(str, dict)]}, _uebernehmen),
    _befehl("einstellungen", {vol.Required("einstellungen"): dict}, _einstellungen),
]


@callback
def registrieren(hass: HomeAssistant) -> None:
    for handler in BEFEHLE:
        websocket_api.async_register_command(hass, handler)
