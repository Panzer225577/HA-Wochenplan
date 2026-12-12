"""Statische Prüfungen für die Teile, die nur im laufenden Home Assistant laufen."""

import json
import re
from pathlib import Path

WURZEL = Path(__file__).resolve().parents[1]
KOMPONENTE = WURZEL / "custom_components" / "wochenplan"


def lies(pfad: Path) -> str:
    return pfad.read_text(encoding="utf-8")


def test_version_gleich_in_manifest_und_const():
    manifest = json.loads(lies(KOMPONENTE / "manifest.json"))
    const = re.search(r'VERSION = "([^"]+)"', lies(KOMPONENTE / "const.py")).group(1)
    assert manifest["version"] == const


def test_marketplace_dateien():
    hacs = json.loads(lies(WURZEL / "hacs.json"))
    assert hacs["name"] == "Wochenplan"
    manifest = json.loads(lies(KOMPONENTE / "manifest.json"))
    assert manifest["domain"] == "wochenplan" and manifest["config_flow"] is True


def test_seite_nutzt_nur_vorhandene_befehle():
    js = lies(KOMPONENTE / "frontend" / "wochenplan-panel.js")
    genutzt = set(re.findall(r'_ws\("([a-z_]+)"', js))
    vorhanden = set(re.findall(r'_befehl\(\s*"([a-z_]+)"', lies(KOMPONENTE / "websocket.py")))
    assert genutzt, "keine Befehle in der Seite gefunden"
    assert genutzt <= vorhanden, f"fehlen im Server: {genutzt - vorhanden}"


def test_dateien_der_oberflaeche_heissen_wie_angemeldet():
    init = lies(KOMPONENTE / "__init__.py")
    for datei in re.findall(r"/([a-z-]+\.js)\?v=", init):
        assert (KOMPONENTE / "frontend" / datei).exists(), datei
    assert 'customElements.define("wochenplan-panel"' in lies(KOMPONENTE / "frontend" / "wochenplan-panel.js")


def test_uebersetzungen_vollstaendig():
    strings = json.loads(lies(KOMPONENTE / "strings.json"))
    assert json.loads(lies(KOMPONENTE / "translations" / "de.json")) == strings
    en = json.loads(lies(KOMPONENTE / "translations" / "en.json"))
    assert en["config"]["step"]["user"]["data"].keys() == strings["config"]["step"]["user"]["data"].keys()
    felder = set(re.findall(r'vol\.(?:Required|Optional)\("([a-z0-9]+)"', lies(KOMPONENTE / "config_flow.py")))
    assert felder == set(strings["config"]["step"]["user"]["data"])


def test_fach_kennt_kein_home_assistant():
    for datei in (KOMPONENTE / "fach").glob("*.py"):
        assert "homeassistant" not in lies(datei), datei.name


def test_befehle_nutzen_keine_reservierten_felder():
    # "id" und "type" gehören dem WebSocket-Protokoll; ein Feld so zu nennen überschreibt die Nachrichtennummer
    ws = lies(KOMPONENTE / "websocket.py")
    felder = re.findall(r'vol\.(?:Required|Optional)\("([a-z_]+)"\)', ws)
    assert "id" not in felder
    js = lies(KOMPONENTE / "frontend" / "wochenplan-panel.js")
    assert not re.search(r'_ws\("[a-z_]+",\s*\{\s*(?:id|type)\s*:', js)
