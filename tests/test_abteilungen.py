from const import STANDARD_ABTEILUNGEN
from fach.abteilungen import abteilung, abteilungen_lesen, abteilungen_text, sortieren

NAMEN = [a["name"] for a in STANDARD_ABTEILUNGEN]


def name(text: str) -> str:
    i = abteilung(text, STANDARD_ABTEILUNGEN)
    return NAMEN[i] if i < len(NAMEN) else "unbekannt"


def test_typische_posten_landen_richtig():
    assert name("3 Tomaten") == "Obst & Gemüse"
    assert name("2 Zwiebeln") == "Obst & Gemüse"
    assert name("500 g Kartoffeln") == "Obst & Gemüse"
    assert name("400 g Hackfleisch") == "Fleisch & Fisch"
    assert name("2 Hähnchenbrustfilets") == "Fleisch & Fisch"
    assert name("200 ml Schlagsahne") == "Kühlregal"
    assert name("4 Eier") == "Kühlregal"
    assert name("100 g Gouda, gerieben") == "Kühlregal"
    assert name("1 Becher Crème fraîche") == "Kühlregal"
    assert name("500 g Spaghetti") == "Nudeln, Reis & Trockenes"
    assert name("Toilettenpapier") == "Drogerie & Haushalt"


def test_laengster_begriff_gewinnt():
    assert name("2 EL Tomatenmark") == "Konserven & Soßen"
    assert name("1 Dose passierte Tomaten") == "Konserven & Soßen"
    assert name("1 TL Paprikapulver") == "Gewürze"
    assert name("1 Paprika") == "Obst & Gemüse"
    assert name("400 ml Kokosmilch") == "Konserven & Soßen"
    assert name("1 Pck. Pizzateig") == "Kühlregal"


def test_unbekanntes_ans_ende():
    assert abteilung("Geschenkpapier", STANDARD_ABTEILUNGEN) == len(STANDARD_ABTEILUNGEN)


def test_sortieren_haelt_reihenfolge_in_der_abteilung():
    liste = ["Milch", "Zwiebel", "Geschenk", "Butter", "Apfel"]
    assert sortieren(liste, STANDARD_ABTEILUNGEN) == ["Zwiebel", "Apfel", "Milch", "Butter", "Geschenk"]


def test_text_hin_und_zurueck():
    text = "Gemüse: Tomate, tomate, Gurke\n\n  Kühlung :Milch\n: ohne Namen"
    a = abteilungen_lesen(text)
    assert a == [{"name": "Gemüse", "begriffe": ["Tomate", "Gurke"]}, {"name": "Kühlung", "begriffe": ["Milch"]}]
    assert abteilungen_lesen(abteilungen_text(a)) == a
