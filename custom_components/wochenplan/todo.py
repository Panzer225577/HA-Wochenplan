"""Gemeinsame Einkaufsliste als To-do-Liste (todo.einkaufsliste)."""

from __future__ import annotations

import uuid

from homeassistant.components.todo import TodoItem, TodoItemStatus, TodoListEntity, TodoListEntityFeature
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.helpers.entity_platform import AddEntitiesCallback

from .const import DOMAIN, SIGNAL_GEAENDERT
from .plan import Wochenplan


async def async_setup_entry(hass: HomeAssistant, eintrag: ConfigEntry, hinzufuegen: AddEntitiesCallback) -> None:
    hinzufuegen([Einkaufsliste(hass.data[DOMAIN], eintrag.entry_id)])


def _status(wert: TodoItemStatus | str | None) -> str:
    """Home Assistant reicht den Status je nach Weg als Aufzählung oder als Text herein."""
    return TodoItemStatus(wert or TodoItemStatus.NEEDS_ACTION).value


class Einkaufsliste(TodoListEntity):
    _attr_name = "Einkaufsliste"
    _attr_icon = "mdi:cart-outline"
    _attr_should_poll = False
    _attr_supported_features = (
        TodoListEntityFeature.CREATE_TODO_ITEM
        | TodoListEntityFeature.UPDATE_TODO_ITEM
        | TodoListEntityFeature.DELETE_TODO_ITEM
        | TodoListEntityFeature.MOVE_TODO_ITEM
        | TodoListEntityFeature.SET_DESCRIPTION_ON_ITEM
    )

    def __init__(self, plan: Wochenplan, entry_id: str) -> None:
        self._plan = plan
        self._attr_unique_id = f"{entry_id}_einkaufsliste"

    async def async_added_to_hass(self) -> None:
        self.async_on_remove(async_dispatcher_connect(self.hass, SIGNAL_GEAENDERT, self._geaendert))

    @callback
    def _geaendert(self) -> None:
        self.async_write_ha_state()

    @property
    def _liste(self) -> list[dict]:
        return self._plan.daten["einkaufsliste"]

    @property
    def todo_items(self) -> list[TodoItem]:
        return [
            TodoItem(
                uid=e["uid"],
                summary=e["summary"],
                status=TodoItemStatus(e.get("status", "needs_action")),
                description=e.get("description"),
            )
            for e in self._liste
        ]

    async def async_create_todo_item(self, item: TodoItem) -> None:
        self._liste.append(
            {
                "uid": uuid.uuid4().hex,
                "summary": item.summary or "",
                "status": _status(item.status),
                "description": item.description,
            }
        )
        self._plan.liste_sortieren()  # neuer Posten an seine Stelle im Weg durch den Markt
        await self._plan.async_speichern()

    async def async_update_todo_item(self, item: TodoItem) -> None:
        for e in self._liste:
            if e["uid"] == item.uid:
                if item.summary is not None:
                    e["summary"] = item.summary
                if item.status is not None:
                    e["status"] = _status(item.status)
                e["description"] = item.description
                break
        await self._plan.async_speichern()

    async def async_delete_todo_items(self, uids: list[str]) -> None:
        weg = set(uids)
        self._liste[:] = [e for e in self._liste if e["uid"] not in weg]
        await self._plan.async_speichern()

    async def async_move_todo_item(self, uid: str, previous_uid: str | None = None) -> None:
        eintrag = next((e for e in self._liste if e["uid"] == uid), None)
        if eintrag is None:
            return
        self._liste.remove(eintrag)
        stelle = 0
        if previous_uid:
            stelle = next((i + 1 for i, e in enumerate(self._liste) if e["uid"] == previous_uid), len(self._liste))
        self._liste.insert(stelle, eintrag)
        await self._plan.async_speichern()
