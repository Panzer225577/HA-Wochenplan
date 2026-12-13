# Wochenplan

Erweiterung für Home Assistant: Essen, Einkauf und Putzaufgaben der Woche planen. Ersetzt die App „Mein Kochbuch“ und nutzt den Putzplan-Kalender weiter.

## Was es kann

- **Rezepte**: selbst anlegen (eine Zutat pro Zeile, „200 g Mehl“) oder per Link importieren, auch viele Links auf einmal. Gelesen wird die maschinenlesbare Rezeptangabe der Seite (schema.org/Recipe), die Chefkoch, Lecker, Kitchen Stories, HelloFresh und die meisten anderen haben. Jedes Rezept hat eine Kategorie (Nudeln, Aufläufe, Pfanne …, Liste in den Einstellungen); die Rezeptliste ist danach gegliedert, Schildchen filtern, die Suche findet Namen und Zutaten. „Zuletzt geplant am“.
- **Woche Montag bis Sonntag**: je Tag Gericht, Reste, Auswärts oder Frei, Portionen, wer kocht (eine Person oder zusammen). Termine aus den Kalendern der Personen stehen beim Tag.
- **Einkauf**: Je Woche ein, zwei Einkäufe (Tag und wer). Jeder Einkauf zeigt, welche Tage und Gerichte er bis vor den nächsten abdeckt, auch über den Sonntag in die schon geplante nächste Woche; „Zutaten auf die Liste“ nimmt deren Zutaten, rechnet sie auf die geplanten Portionen um und zählt gleiche Zutaten zusammen. Vorrat (Salz, Öl …) ist abgewählt. Packungen und Stückzahlen werden auf ganze aufgerundet (0,5 Tüte → 1 Tüte), Gramm und Milliliter nicht. Vor dem Übertragen lässt sich noch abhaken.
- **Putzplan**: Alle Aufgaben aus dem Putzplan-Kalender der Woche werden einer Person zugeteilt und abgehakt; seltene (Rhythmus ab 4 Wochen, einmalige) sind markiert. Nicht Abgehaktes steht in der nächsten Woche unter „Liegen geblieben“.
- **Vorrat**: Was ihr immer im Haus habt (Salz, Kaffee, Klopapier …), steht im Reiter „Einkauf“ als Kachel. Antippen setzt den Artikel auf die Einkaufsliste und zeigt ihn als „knapp“; abhaken im Laden macht ihn wieder „da“, nochmal antippen nimmt ihn von der Liste. Als Zutat eines Rezepts ist er beim Übertragen abgewählt. Knappes steht in der Sonntagserinnerung.
- **Einkaufsliste**: Reiter „Einkauf“ zeigt `todo.einkaufsliste` live: von Hand ergänzen, abhaken, einzeln oder alle erledigten löschen. Sie steht in der Reihenfolge eures Wegs durch den Supermarkt (Abteilungen mit Begriffen, in den Einstellungen änderbar); Posten aus Gerichten tragen den Namen des Gerichts als Marke.
- **Home Assistant**: `todo.einkaufsliste` (gemeinsame Einkaufsliste, auch von Hand beschreibbar), `sensor.wochenplan_heute` (Gericht, Koch, Einkauf, Aufgaben, morgen), `sensor.wochenplan_offen` (offene Punkte der nächsten Woche und knapper Vorrat, mit fertiger Nachricht), Karte `custom:wochenplan-heute-card`.

## Installieren

1. Im Marketplace von Home Assistant: „Benutzerdefinierte Repositories“ → `Panzer225577/HA-Wochenplan`, Kategorie Integration → herunterladen → Home Assistant neu starten.
2. Einstellungen → Geräte & Dienste → Integration hinzufügen → „Wochenplan“: Personen, ihre Kalender und den Putzplan-Kalender wählen.
3. Im Seitenmenü erscheint „Wochenplan“.

Update: Version in `manifest.json` und `const.py` erhöhen, pushen, im Marketplace aktualisieren, neu starten.

## Bedienung

- **Woche**: Pfeile wechseln die Woche. „Essen“ antippen → Rezept wählen. Schildchen setzen Reste/Auswärts/Frei und Koch; nochmal tippen nimmt es zurück. Vergangene Tage der laufenden Woche stehen eingeklappt. Im Bon „Einkauf“ unter den Tagen: „Einkauf planen“, Tag und Person wählen, einmal „Zutaten auf die Liste“ für alle abgedeckten Tage; vor dem Übertragen lässt sich abwählen.
- **Einkauf**: oben Vorrat antippen, wenn etwas knapp wird; darunter Neues eintragen, abhaken, „Erledigte löschen“.
- **Rezepte**: Neues Rezept, Per Link importieren (Kategorie für alle Links wählbar), Suche und Kategorie-Schildchen. Antippen zeigt das Rezept, „Bearbeiten“ ändert es.
- **Einstellungen**: Personen und ihre Kalender, Putzplan-Kalender, Standardportionen, Vorrat (ein Artikel je Zeile), Kategorien, Abteilungen („Abteilung: Begriff, Begriff“ je Zeile, Reihenfolge = Weg durch den Markt).

## Entwicklung

```bash
py -3.12 -m venv .venv && .venv/Scripts/python.exe -m pip install -r requirements-test.txt
.venv/Scripts/python.exe -m pytest
```

Die Regeln liegen in `custom_components/wochenplan/fach/` und laufen ohne Home Assistant. Der Teil darum (`plan.py`, `websocket.py`, `sensor.py`, `todo.py`) wird am laufenden System geprüft.

## Entscheidungen

- Eigene Integration statt fertiger Marketplace-Lösungen: die gibt es, sie sind aber für viele Fälle gebaut und zu ausladend für eine Wochenplanung zu zweit (12.12.2026).
- Gleichzeitig zu zweit: Jede Änderung schickt nur das geänderte Feld, gespeichert ist sie sofort für alle. Die Einkaufsliste ist live auf beiden Handys (Pflicht: in der alten App überschrieb einer den anderen); Woche und Rezepte erst nach Wochenwechsel oder Neuöffnen, weil dort selten zwei gleichzeitig planen (13.12.2026).
- Der Putzplan-Kalender bleibt die Quelle; der Wochenplan speichert nur, wer welche Aufgabe der Woche übernimmt.
- Nicht abgehakte Aufgaben rutschen als „Liegen geblieben“ in die Folgewochen, bis sie erledigt sind oder derselbe Titel wieder im Kalender steht; höchstens 4 Wochen zurück und nur aus Wochen, in denen etwas zugeteilt war, sonst käme beim ersten Öffnen alles Alte hoch (12.12.2026).
- Putzaufgaben bekommen nur eine Person, keinen Tag: erledigt wird irgendwann in der Woche.
- Alle Putzaufgaben verteilbar, nicht nur die langen: so gewünscht nach dem ersten Test am Handy (12.12.2026).
- Einkaufsliste im Reiter über die To-do-Dienste von Home Assistant, kein eigener Befehl: dieselbe Liste wie in der App, Änderungen kommen per Abo auf beiden Handys an.
- Look „Kassenbon“: jeder Tag ein abgerissenes Bon-Stück, eine Schriftgröße, Rang über Fett, Versalien und Umkehrdruck; hebt sich bewusst vom übrigen Home Assistant ab, folgt aber hell/dunkel (12.12.2026).
- Keine Schriften aus dem Netz: schmale Versalien über die Systemschrift (Roboto Condensed bzw. Android `sans-serif-condensed`), damit alles im Heimnetz offline lädt.
- Notizen des Design-Skills (`PRODUCT.md`, `.impeccable/`) bleiben lokal und stehen in `.gitignore`.
- Einkaufstage haben keinen Standard, weil sie jede Woche anders liegen.
- Einkauf als eigener Bon je Woche statt Auswahl an jedem Tag: verführte dazu, jeden Tag zu belegen, dabei geht man höchstens zweimal die Woche (12.12.2026). Gespeichert bleibt `einkauf` am Tag.
- Einkauf über die Wochengrenze ohne eigene Einstellung: er reicht bis vor den nächsten Einkauf, die nächste Woche muss dafür geplant sein; die Woche danach zeigt, welcher Einkauf ihre ersten Tage abdeckt.
- Dialoge mittig mit Abstand unten: als Blatt am unteren Rand lagen die Knöpfe in der Home-Assistant-App unter der Navigationsleiste.
- Rezept-Import nur über schema.org/Recipe; Seiten ohne diese Angabe melden einen Fehler, statt ein Rezept zu raten.
- Bilder nur als Link auf das Webbild, kein Hochladen.
- Die Daten liegen im Speicher von Home Assistant (`.storage/wochenplan`) und sind in jeder Sicherung dabei.
- Planungsseite ohne Bibliotheken und Build-Schritt, ausgelegt fürs Handy, am PC mehrspaltig.
- Erinnerung Sonntag 18 Uhr und das Abschalten der alten Samstagserinnerung sind normale Automationen in Home Assistant, damit man sie dort sieht und ändern kann.
- Eine Kategorie je Rezept aus einer eigenen Liste statt freier Schlagworte; die Schlagworte von Chefkoch („Käse“, „Braten“) werden nicht mehr übernommen und beim Update entfernt (13.12.2026).
- Einkaufsliste nach Abteilung über Begriffe mit Wortende („Sahne“ trifft „Schlagsahne“), der längste Begriff gewinnt („Tomatenmark“ vor „Tomate“); Unbekanntes ans Ende. Sortiert wird beim Hinzufügen, damit auch die Liste in der Home-Assistant-App stimmt (13.12.2026).
- Gericht am Posten in der Beschreibung des To-do-Eintrags; von Hand Eingetragenes bleibt ohne.
- Vorrat kennt nur „da“ und „knapp“, gezählt wird nichts: Mengen pflegt niemand lange (13.12.2026).
- Knapp heißt: steht offen auf der Einkaufsliste (gleicher Name). Kein eigener Zustand, darum kann er nicht von der Liste abweichen; Abhaken im Laden macht den Artikel von selbst wieder „da“ (13.12.2026).
- Ein Vorrat für Kacheln und Rezepte: was immer im Haus ist, wird beim Übertragen der Zutaten abgewählt und hat eine Kachel. „Wasser“ ist fest immer da und braucht keine Kachel; beim Update fällt es aus der Liste (13.12.2026).
- Knapper Vorrat zählt in `sensor.wochenplan_offen` mit, so kommt er ohne Änderung an der Automation in die Sonntagserinnerung.
