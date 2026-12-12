"""Einrichtung: zwei Personen mit ihren Kalendern und der Putzplan-Kalender."""

from __future__ import annotations

from typing import Any

import voluptuous as vol
from homeassistant.config_entries import ConfigFlow, ConfigFlowResult
from homeassistant.helpers.selector import EntitySelector, EntitySelectorConfig

from .const import DOMAIN

KALENDER = EntitySelector(EntitySelectorConfig(domain="calendar"))


class WochenplanConfigFlow(ConfigFlow, domain=DOMAIN):
    VERSION = 1

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        fehler: dict[str, str] = {}
        if user_input is not None:
            if not user_input.get("person1", "").strip():
                fehler["person1"] = "name_fehlt"
            else:
                return self.async_create_entry(title="Wochenplan", data=user_input)
        schema = vol.Schema(
            {
                vol.Required("person1"): str,
                vol.Optional("kalender1"): KALENDER,
                vol.Optional("person2"): str,
                vol.Optional("kalender2"): KALENDER,
                vol.Optional("putzplan"): KALENDER,
            }
        )
        return self.async_show_form(step_id="user", data_schema=schema, errors=fehler)
