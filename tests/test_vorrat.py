from fach.vorrat import bereinigen, knapp
from fach.zutaten import ist_vorrat


def test_knapp_heisst_offen_auf_der_liste():
    liste = [
        {"summary": "kaffee ", "status": "needs_action"},
        {"summary": "Klopapier", "status": "completed"},  # im Wagen: wieder da
        {"summary": "200 g Butter", "status": "needs_action"},
    ]
    assert knapp(["Klopapier", "Kaffee", "Butter"], liste) == ["Kaffee"]


def test_knapp_ohne_liste():
    assert knapp(["Kaffee"], []) == []


def test_bereinigen():
    assert bereinigen([" Salz ", "", "salz", "Wasser", "Spül  maschinentabs"]) == ["Salz", "Spül maschinentabs"]


def test_wasser_immer_abgewaehlt():
    assert ist_vorrat("200 ml Wasser", []) is True
    assert ist_vorrat("Mehl", []) is False
