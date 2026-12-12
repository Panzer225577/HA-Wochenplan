"""Sensoren: was heute (und morgen) ansteht, und was für die nächste Woche noch offen ist."""

from __future__ import annotations

from datetime import timedelta
from typing import Any

from homeassistant.components.sensor import SensorEntity
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.helpers.entity_platform import AddEntitiesCallback
from homeassistant.helpers.event import async_track_time_change

from .const import DOMAIN, SIGNAL_GEAENDERT
from .fach.woche import wochenstart
from .plan import Wochenplan

SCAN_INTERVAL = timedelta(minutes=15)


async def async_setup_entry(hass: HomeAssistant, eintrag: ConfigEntry, hinzufuegen: AddEntitiesCallback) -> None:
    plan: Wochenplan = hass.data[DOMAIN]
    hinzufuegen([HeuteSensor(plan, eintrag.entry_id), OffenSensor(plan, eintrag.entry_id)], True)


class _Basis(SensorEntity):
    def __init__(self, plan: Wochenplan, entry_id: str, kennung: str) -> None:
        self._plan = plan
        self._attr_unique_id = f"{entry_id}_{kennung}"

    async def async_added_to_hass(self) -> None:
        self.async_on_remove(async_dispatcher_connect(self.hass, SIGNAL_GEAENDERT, self._geaendert))
        # Nach Mitternacht gilt ein neuer Tag
        self.async_on_remove(async_track_time_change(self.hass, self._mitternacht, hour=0, minute=0, second=5))

    @callback
    def _geaendert(self) -> None:
        self.async_schedule_update_ha_state(True)

    @callback
    def _mitternacht(self, _jetzt) -> None:
        self.async_schedule_update_ha_state(True)


class HeuteSensor(_Basis):
    """Zustand: das heutige Gericht. Attribute für die Karte „Heute“."""

    _attr_name = "Wochenplan heute"
    _attr_icon = "mdi:silverware-fork-knife"
    _attr_should_poll = False

    def __init__(self, plan: Wochenplan, entry_id: str) -> None:
        super().__init__(plan, entry_id, "heute")
        self._attr_native_value: str | None = None
        self._attr_extra_state_attributes: dict[str, Any] = {}

    async def async_update(self) -> None:
        heute = self._plan.heute()
        jetzt = self._plan.tag_zusammenfassung(heute)
        morgen = self._plan.tag_zusammenfassung(heute + timedelta(days=1))
        self._attr_native_value = jetzt["gericht"][:255]
        self._attr_extra_state_attributes = {
            **jetzt,
            "morgen": morgen,
            "aufgaben": self._plan.aufgaben_der_woche(wochenstart(heute)),
            "panel": "/wochenplan",
        }


class OffenSensor(_Basis):
    """Zustand: Zahl der offenen Punkte der nächsten Woche (fehlende Gerichte, unverteilte Aufgaben)."""

    _attr_name = "Wochenplan offen"
    _attr_icon = "mdi:calendar-alert"
    _attr_native_unit_of_measurement = None
    _attr_should_poll = True

    def __init__(self, plan: Wochenplan, entry_id: str) -> None:
        super().__init__(plan, entry_id, "offen")
        self._attr_native_value: int | None = None
        self._attr_extra_state_attributes: dict[str, Any] = {}

    async def async_update(self) -> None:
        naechste = wochenstart(self._plan.heute()) + timedelta(days=7)
        offen = await self._plan.async_offen(naechste)
        self._attr_native_value = offen.pop("anzahl")
        self._attr_extra_state_attributes = offen
