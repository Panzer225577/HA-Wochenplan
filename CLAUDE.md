# Claude: Wochenplan

HA-Integration (custom_components/wochenplan), Auslieferung über Marketplace aus `Panzer225577/HA-Wochenplan`. Überblick, Entscheidungen: README.md. Offenes: TODO.md.

- Test: `.venv/Scripts/python.exe -m pytest` (nur `fach/` + statische Prüfungen; HA nicht installierbar unter Windows/py3.12).
- `fach/` importiert nie `homeassistant` (Test hält es fest). Regeln dorthin, HA-Teil dünn halten.
- Neuer WebSocket-Befehl: in `websocket.py` per `_befehl(...)`, Seite ruft `_ws("<name>")`; `test_aufbau` vergleicht beide.
- Version: `manifest.json` und `const.py` gleich (Test). Bei jeder Änderung an `frontend/` hochzählen, sonst hält der Browser die alte Datei (`?v=`).
- Live prüfen per ha-mcp: Adresse und Gerät stehen in `CLAUDE.local.md` (nicht im Repo). Kein Dateizugriff von hier; Weg ist Push (Besitzer) → `ha_manage_hacs` download → Neustart nur nach Freigabe.
- Entitäten: `todo.einkaufsliste`, `sensor.wochenplan_heute`, `sensor.wochenplan_offen`. Automationen „Wochenplan: Sonntagserinnerung“ nutzen die Handy-Benachrichtigungen aus `CLAUDE.local.md`.
- Seite: ein Web Component, zeichnet komplett neu; Meldungen (`_melden`) direkt ins DOM, sonst gehen Formulareingaben verloren.
- Reiter Einkauf: `todo/item/subscribe` + Dienste `todo.*` direkt aus der Seite, kein `_ws`.
- Vorschau ohne HA: `.impeccable/review/harness.html` (lokal, Testdaten) über `python -m http.server`, Look-Vertrag in `.impeccable/surfaces/`.
- Deutsch; auf `„` gehört `“`.
