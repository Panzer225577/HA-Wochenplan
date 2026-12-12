# Wochenplan

Erweiterung für Home Assistant: Essen, Einkauf und Putzaufgaben der Woche planen. Ersetzt die App „Mein Kochbuch“ und nutzt den Putzplan-Kalender weiter.

## Was es kann

- **Rezepte**: selbst anlegen (eine Zutat pro Zeile, „200 g Mehl“) oder per Link importieren, auch viele Links auf einmal. Gelesen wird die maschinenlesbare Rezeptangabe der Seite (schema.org/Recipe), die Chefkoch, Lecker, Kitchen Stories, HelloFresh und die meisten anderen haben. Suche, Schlagworte, „zuletzt geplant am“.
- **Woche Montag bis Sonntag**: je Tag Gericht, Reste, Auswärts oder Frei, Portionen, wer kocht (eine Person oder zusammen). Termine aus den Kalendern der Personen stehen beim Tag.
- **Einkauf**: An jedem Tag lässt sich eintragen, wer einkauft. „Einkaufsliste füllen“ nimmt die Zutaten der Gerichte bis vor den nächsten Einkaufstag, rechnet sie auf die geplanten Portionen um und zählt gleiche Zutaten zusammen. Vorrat (Salz, Öl …) ist abgewählt. Packungen und Stückzahlen werden auf ganze aufgerundet (0,5 Tüte → 1 Tüte), Gramm und Milliliter nicht. Vor dem Übertragen lässt sich noch abhaken.
- **Putzplan**: Lange Aufgaben (Rhythmus ab 4 Wochen, einmalige Termine) aus dem Putzplan-Kalender der Woche werden einer Person zugeteilt und abgehakt. Wöchentliche stehen zusammengeklappt zur Info.
- **Home Assistant**: `todo.einkaufsliste` (gemeinsame Einkaufsliste, auch von Hand beschreibbar), `sensor.wochenplan_heute` (Gericht, Koch, Einkauf, Aufgaben, morgen), `sensor.wochenplan_offen` (offene Punkte der nächsten Woche, mit fertiger Nachricht), Karte `custom:wochenplan-heute-card`.

## Installieren

1. Im Marketplace von Home Assistant: „Benutzerdefinierte Repositories“ → `Panzer225577/HA-Wochenplan`, Kategorie Integration → herunterladen → Home Assistant neu starten.
2. Einstellungen → Geräte & Dienste → Integration hinzufügen → „Wochenplan“: Personen, ihre Kalender und den Putzplan-Kalender wählen.
3. Im Seitenmenü erscheint „Wochenplan“.

Update: Version in `manifest.json` und `const.py` erhöhen, pushen, im Marketplace aktualisieren, neu starten.

## Bedienung

- **Woche**: Pfeile wechseln die Woche. Gericht antippen → Rezept wählen. Chips setzen Reste/Auswärts/Frei, Koch und Einkauf; nochmal tippen nimmt es zurück. Beim Einkaufstag „Einkaufsliste füllen“.
- **Rezepte**: Neues Rezept, Per Link importieren, Suche und Schlagworte. Antippen zeigt das Rezept, „Bearbeiten“ ändert es.
- **Einstellungen**: Personen und ihre Kalender, Putzplan-Kalender, Standardportionen, Vorrat.

## Entwicklung

```bash
py -3.12 -m venv .venv && .venv/Scripts/python.exe -m pip install -r requirements-test.txt
.venv/Scripts/python.exe -m pytest
```

Die Regeln liegen in `custom_components/wochenplan/fach/` und laufen ohne Home Assistant. Der Teil darum (`plan.py`, `websocket.py`, `sensor.py`, `todo.py`) wird am laufenden System geprüft.

## Entscheidungen

- Eigene Integration statt fertiger Marketplace-Lösungen: die gibt es, sie sind aber für viele Fälle gebaut und zu ausladend für eine Wochenplanung zu zweit (12.12.2026).
- Planung an einem Gerät, daher kein Schutz gegen gleichzeitiges Bearbeiten; gespeichert ist es sofort für alle.
- Der Putzplan-Kalender bleibt die Quelle; der Wochenplan speichert nur, wer welche Aufgabe der Woche übernimmt. Aufgaben ziehen nicht um und rutschen nicht nach, wenn sie liegen bleiben.
- Putzaufgaben bekommen nur eine Person, keinen Tag: erledigt wird irgendwann in der Woche.
- Einkaufstage haben keinen Standard, weil sie jede Woche anders liegen.
- Rezept-Import nur über schema.org/Recipe; Seiten ohne diese Angabe melden einen Fehler, statt ein Rezept zu raten.
- Bilder nur als Link auf das Webbild, kein Hochladen.
- Die Daten liegen im Speicher von Home Assistant (`.storage/wochenplan`) und sind in jeder Sicherung dabei.
- Planungsseite ohne Bibliotheken und Build-Schritt, ausgelegt fürs Handy, am PC mehrspaltig.
- Erinnerung Sonntag 18 Uhr und das Abschalten der alten Samstagserinnerung sind normale Automationen in Home Assistant, damit man sie dort sieht und ändern kann.
