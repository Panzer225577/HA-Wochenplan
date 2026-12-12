"""Wochenplan: Essen, Einkauf und Putzaufgaben der Woche planen."""

from __future__ import annotations

from pathlib import Path

from homeassistant.components import frontend, panel_custom
from homeassistant.components.http import StaticPathConfig
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import Platform
from homeassistant.core import HomeAssistant
from homeassistant.helpers import config_validation as cv

from . import websocket
from .const import DOMAIN, PANEL_PFAD, STATISCH_URL, VERSION
from .plan import Wochenplan

PLATTFORMEN = [Platform.SENSOR, Platform.TODO]
CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)
_EINMALIG = f"{DOMAIN}_einmalig"


async def _oberflaeche_einmalig(hass: HomeAssistant) -> None:
    """Dateien, WebSocket-Befehle und die Karte lassen sich nicht abmelden: nur einmal je Start."""
    if hass.data.get(_EINMALIG):
        return
    hass.data[_EINMALIG] = True
    ordner = Path(__file__).parent / "frontend"
    await hass.http.async_register_static_paths([StaticPathConfig(STATISCH_URL, str(ordner), False)])
    websocket.registrieren(hass)
    frontend.add_extra_js_url(hass, f"{STATISCH_URL}/wochenplan-heute-card.js?v={VERSION}")


async def async_setup_entry(hass: HomeAssistant, eintrag: ConfigEntry) -> bool:
    plan = Wochenplan(hass, eintrag)
    await plan.async_laden()
    hass.data[DOMAIN] = plan
    await _oberflaeche_einmalig(hass)
    await panel_custom.async_register_panel(
        hass,
        frontend_url_path=PANEL_PFAD,
        webcomponent_name="wochenplan-panel",
        sidebar_title="Wochenplan",
        sidebar_icon="mdi:silverware-fork-knife",
        module_url=f"{STATISCH_URL}/wochenplan-panel.js?v={VERSION}",
        require_admin=False,
    )
    await hass.config_entries.async_forward_entry_setups(eintrag, PLATTFORMEN)
    return True


async def async_unload_entry(hass: HomeAssistant, eintrag: ConfigEntry) -> bool:
    ok = await hass.config_entries.async_unload_platforms(eintrag, PLATTFORMEN)
    if ok:
        frontend.async_remove_panel(hass, PANEL_PFAD)
        hass.data.pop(DOMAIN, None)
    return ok
