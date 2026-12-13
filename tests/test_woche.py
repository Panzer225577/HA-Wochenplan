from datetime import date

import pytest

from fach.putzplan import einteilen, ist_lang, liegen_geblieben, termin_schluessel, zuteilung_aendern
from fach.woche import (
    einkaeufe,
    einkauf_vorschau,
    einkaufszeitraum,
    gericht_text,
    offene_punkte,
    rezept_pruefen,
    tag_aendern,
    tag_holen,
    wochenstart,
    zuletzt_gekocht,
)

PERSONEN = ["alex", "bea"]
MO = date(2026, 12, 14)


@pytest.fixture
def rezepte():
    return {
        "nudeln": rezept_pruefen(
            {"name": "Nudeln", "portionen": 4, "zutaten": "500 g Nudeln\n1 Dose Tomaten\nSalz"}, "nudeln"
        ),
        "suppe": rezept_pruefen({"name": "Suppe", "portionen": 2, "zutaten": ["1 Dose Tomaten", "1 Zwiebel"]}, "suppe"),
    }


def test_wochenstart():
    assert wochenstart(date(2026, 12, 20)) == MO
    assert wochenstart(MO) == MO


def test_tag_aendern(rezepte):
    tag = tag_holen({}, "2026-12-14")
    tag = tag_aendern(tag, {"rezept_id": "nudeln", "koch": "bea"}, rezepte, PERSONEN)
    assert tag["art"] == "gericht" and tag["koch"] == "bea"
    tag = tag_aendern(tag, {"art": "reste"}, rezepte, PERSONEN)
    assert tag["rezept_id"] is None
    tag = tag_aendern(tag, {"einkauf": "zusammen"}, rezepte, PERSONEN)
    assert tag["einkauf"] == "zusammen"
    with pytest.raises(ValueError):
        tag_aendern(tag, {"koch": "fremder"}, rezepte, PERSONEN)
    with pytest.raises(ValueError):
        tag_aendern(tag, {"rezept_id": "gibtsnicht"}, rezepte, PERSONEN)
    with pytest.raises(ValueError):
        tag_aendern(tag, {"portionen": 0}, rezepte, PERSONEN)


def test_rezept_pruefen():
    r = rezept_pruefen({"name": " Pizza ", "portionen": "3", "zutaten": "200 g Mehl\n\n", "kategorie": " Ofen "}, "p")
    assert r["name"] == "Pizza" and r["portionen"] == 3
    assert r["zutaten"][0]["einheit"] == "g"
    assert r["kategorie"] == "Ofen"
    with pytest.raises(ValueError):
        rezept_pruefen({"name": ""}, "x")


def test_einkaufszeitraum_bis_vor_naechsten_einkaufstag():
    tage = {
        "2026-12-14": {"art": "gericht", "einkauf": "alex"},
        "2026-12-15": {"art": "gericht"},
        "2026-12-16": {"art": "reste"},
        "2026-12-17": {"art": "gericht", "einkauf": "bea"},
        "2026-12-20": {"art": "gericht"},
    }
    assert einkaufszeitraum(tage, MO) == [date(2026, 12, 14), date(2026, 12, 15), date(2026, 12, 16)]
    # Der letzte Einkauf reicht bis zum letzten geplanten Tag
    assert einkaufszeitraum(tage, date(2026, 12, 17))[-1] == date(2026, 12, 20)


def test_einkauf_vorschau_rechnet_portionen_um(rezepte):
    tage = {
        "2026-12-14": {"art": "gericht", "rezept_id": "nudeln", "portionen": 2, "einkauf": "alex"},
        "2026-12-15": {"art": "gericht", "rezept_id": "suppe", "portionen": 4},
        "2026-12-16": {"art": "reste"},
    }
    v = einkauf_vorschau(tage, rezepte, MO, ["Salz"])
    texte = [p["text"] for p in v["posten"]]
    assert v["von"] == "2026-12-14" and v["bis"] == "2026-12-16"
    assert "250 g Nudeln" in texte  # 500 g für 4, geplant 2
    assert "3 Dose Tomaten" in texte  # 0,5 + 2, aufgerundet
    assert texte[-1] == "Salz"  # Vorrat ans Ende
    assert v["posten"][-1]["vorrat"] is True
    assert v["gerichte"] == ["Nudeln", "Suppe"]


def test_zuletzt_gekocht():
    tage = {
        "2026-12-01": {"art": "gericht", "rezept_id": "a"},
        "2026-12-08": {"art": "gericht", "rezept_id": "a"},
        "2026-12-30": {"art": "gericht", "rezept_id": "a"},
        "2026-12-09": {"art": "reste", "rezept_id": None},
    }
    assert zuletzt_gekocht(tage, date(2026, 12, 12)) == {"a": "2026-12-08"}


def test_gericht_text(rezepte):
    assert gericht_text({"art": "gericht", "rezept_id": "suppe"}, rezepte) == "Suppe"
    assert gericht_text({"art": "auswaerts"}, rezepte) == "Auswärts"
    assert gericht_text({}, rezepte) == "Nicht geplant"


def test_offene_punkte():
    tage = {f"2026-12-{14 + i}": {"art": "gericht"} for i in range(5)}
    aufgaben = [
        {"titel": "Saugen", "person": None},
        {"titel": "Fenster", "person": None},
        {"titel": "Ofen", "person": "alex"},
        {"titel": "Saugen", "person": None},
    ]
    o = offene_punkte(tage, MO, aufgaben)
    assert o["anzahl"] == 5
    assert o["nachricht"] == "Noch kein Essen: Sa, So\nZu verteilen: Saugen, Fenster"


def test_offene_punkte_mit_knappem_vorrat():
    tage = {f"2026-12-{14 + i}": {"art": "gericht"} for i in range(7)}
    o = offene_punkte(tage, MO, [], ["Kaffee", "Klopapier"])
    assert o["anzahl"] == 2
    assert o["knapp"] == ["Kaffee", "Klopapier"]
    assert o["nachricht"] == "Knapp: Kaffee, Klopapier"


@pytest.mark.parametrize(
    "rrule, lang",
    [
        (None, True),
        ("FREQ=WEEKLY;BYDAY=SU", False),
        ("FREQ=WEEKLY;INTERVAL=3;BYDAY=SU", False),
        ("FREQ=WEEKLY;INTERVAL=4;BYDAY=SU", True),
        ("FREQ=WEEKLY;INTERVAL=52;BYDAY=SU", True),
        ("FREQ=MONTHLY;INTERVAL=6", True),
        ("FREQ=DAILY", False),
    ],
)
def test_ist_lang(rrule, lang):
    assert ist_lang(rrule) is lang


def test_einteilen_mit_zuteilung():
    termine = [
        {"titel": "Saugen", "uid": "s", "recurrence_id": "20261216", "rrule": "FREQ=WEEKLY;BYDAY=SU,WE", "start": "2026-12-16"},
        {"titel": "Fenster", "uid": "f", "recurrence_id": "20261220", "rrule": "FREQ=WEEKLY;INTERVAL=12", "start": "2026-12-20"},
    ]
    key = termin_schluessel("f", "20261220", "2026-12-20", "Fenster")
    e = einteilen(termine, {key: {"person": "bea", "erledigt": True}})
    assert [a["titel"] for a in e] == ["Saugen", "Fenster"]
    assert e[0]["datum"] == "2026-12-16" and e[0]["person"] is None and e[0]["lang"] is False
    assert e[1]["person"] == "bea" and e[1]["erledigt"] is True and e[1]["lang"] is True


def test_zuteilung_aendern():
    z = zuteilung_aendern({}, {"titel": "Fenster", "person": "alex"}, PERSONEN)
    assert z == {"titel": "Fenster", "person": "alex", "erledigt": False}
    assert zuteilung_aendern(z, {"person": None}, PERSONEN)["person"] is None
    with pytest.raises(ValueError):
        zuteilung_aendern(z, {"person": "zusammen"}, PERSONEN)


def test_einkauf_rundet_packungen_auf_aber_nicht_gramm(rezepte):
    rezepte["x"] = rezept_pruefen({"name": "X", "portionen": 8, "zutaten": "1 Tüte Nachos\n1 Eisbergsalat\n250 g Gouda"}, "x")
    v = einkauf_vorschau({"2026-12-14": {"art": "gericht", "rezept_id": "x", "portionen": 2}}, rezepte, MO, [])
    assert sorted(p["text"] for p in v["posten"]) == ["1 Eisbergsalat", "1 Tüte Nachos", "62,5 g Gouda"]


def test_einkaeufe_der_woche(rezepte):
    tage = {
        "2026-12-12": {"art": "gericht", "einkauf": "bea"},  # Samstag der Vorwoche deckt Mo ab
        "2026-12-14": {"art": "gericht", "rezept_id": "nudeln"},
        "2026-12-15": {"art": "gericht", "rezept_id": "suppe", "einkauf": "alex"},
        "2026-12-16": {"art": "gericht"},
        "2026-12-17": {"art": "reste"},
        "2026-12-18": {"art": "gericht", "rezept_id": "nudeln", "einkauf": "zusammen"},
        "2026-12-19": {"art": "gericht", "rezept_id": "suppe"},
    }
    e = einkaeufe(tage, rezepte, MO)
    assert [(t["datum"], t["person"]) for t in e["touren"]] == [("2026-12-15", "alex"), ("2026-12-18", "zusammen")]
    erste = e["touren"][0]
    assert (erste["von"], erste["bis"]) == ("2026-12-15", "2026-12-17")
    assert erste["gerichte"] == ["Suppe"] and erste["ohne_rezept"] == 1
    assert e["touren"][1]["bis"] == "2026-12-19"
    assert e["ungedeckt"] == []


def test_einkaeufe_meldet_ungedeckte_tage(rezepte):
    tage = {
        "2026-12-14": {"art": "gericht", "rezept_id": "nudeln"},
        "2026-12-16": {"art": "gericht", "rezept_id": "suppe", "einkauf": "alex"},
    }
    e = einkaeufe(tage, rezepte, MO)
    assert e["ungedeckt"] == ["2026-12-14"]
    assert einkaeufe({}, rezepte, MO) == {"touren": [], "ungedeckt": [], "vorher": None, "naechste_woche_offen": False}


def _a(titel, datum, erledigt=False):
    return {"schluessel": f"{titel}|{datum}", "titel": titel, "datum": datum, "person": "alex", "erledigt": erledigt, "lang": False}


def test_liegen_gebliebene_aufgaben_rutschen_nach():
    aktuell = [_a("Saugen", "2026-12-16")]
    vorwoche = [_a("Saugen", "2026-12-09"), _a("Fenster", "2026-12-12"), _a("Ofen", "2026-12-13", erledigt=True)]
    vor_zwei = [_a("Keller", "2026-11-30"), _a("Fenster", "2026-12-05")]
    rest = liegen_geblieben(aktuell, [("2026-12-07", vorwoche, True), ("2026-11-30", vor_zwei, True)])
    # Saugen steht diese Woche wieder an, Ofen ist erledigt, Fenster nur einmal (das neuere)
    assert [(a["titel"], a["woche"]) for a in rest] == [("Keller", "2026-11-30"), ("Fenster", "2026-12-07")]
    assert all(a["uebertrag"] for a in rest)


def test_ungenutzte_wochen_geben_nichts_ab():
    assert liegen_geblieben([], [("2026-12-07", [_a("Fenster", "2026-12-12")], False)]) == []


def test_einkauf_reicht_in_die_naechste_woche(rezepte):
    tage = {
        "2026-12-19": {"art": "gericht", "rezept_id": "nudeln", "einkauf": "bea"},  # Samstag
        "2026-12-20": {"art": "gericht", "rezept_id": "suppe"},
    }
    diese = einkaeufe(tage, rezepte, MO)
    assert diese["touren"][0]["bis"] == "2026-12-20" and diese["naechste_woche_offen"] is True
    # Nächste Woche geplant: der Samstagseinkauf deckt Mo und Di mit ab
    tage["2026-12-21"] = {"art": "gericht", "rezept_id": "suppe"}
    tage["2026-12-22"] = {"art": "gericht", "rezept_id": "nudeln"}
    tage["2026-12-23"] = {"art": "gericht", "einkauf": "alex"}
    diese = einkaeufe(tage, rezepte, MO)
    assert diese["touren"][0]["bis"] == "2026-12-22" and diese["naechste_woche_offen"] is False
    assert diese["touren"][0]["gerichte"] == ["Nudeln", "Suppe", "Suppe", "Nudeln"]
    naechste = einkaeufe(tage, rezepte, date(2026, 12, 21))
    assert naechste["vorher"] == {"datum": "2026-12-19", "person": "bea", "von": "2026-12-21", "bis": "2026-12-22"}
    assert naechste["ungedeckt"] == []
