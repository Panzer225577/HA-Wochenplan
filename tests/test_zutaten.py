import pytest

from fach.zutaten import Zutat, ist_vorrat, menge_text, zeile_lesen, zusammenzaehlen


@pytest.mark.parametrize(
    "zeile, menge, einheit, name",
    [
        ("200 g Mehl", 200, "g", "Mehl"),
        ("500 g Hackfleisch, gemischtes", 500, "g", "Hackfleisch, gemischtes"),
        ("2 Dose/n Mais (abgetropfte)", 2, "Dose", "Mais (abgetropfte)"),
        ("2 Zwiebel(n)", 2, "", "Zwiebel(n)"),
        ("1 Tüte/n Nacho(s)", 1, "Tüte", "Nacho(s)"),
        ("1/2 TL Salz", 0.5, "TL", "Salz"),
        ("1 1/2 EL Öl", 1.5, "EL", "Öl"),
        ("1½ Tassen Reis", 1.5, "Tasse", "Reis"),
        ("½ Bund Petersilie", 0.5, "Bund", "Petersilie"),
        ("1,5kg Kartoffeln", 1.5, "kg", "Kartoffeln"),
        ("2-3 Knoblauchzehen", 3, "", "Knoblauchzehen"),
        ("ca. 100 ml Sahne", 100, "ml", "Sahne"),
        ("1 Prise Zucker", 1, "Prise", "Zucker"),
        ("Salz und Pfeffer", None, "", "Salz und Pfeffer"),
        ("etwas Petersilie", None, "", "etwas Petersilie"),
        ("1 Pck. Backpulver", 1, "Pck.", "Backpulver"),
        ("1 Bund", 1, "", "Bund"),
    ],
)
def test_zeile_lesen(zeile, menge, einheit, name):
    z = zeile_lesen(zeile)
    assert z.menge == pytest.approx(menge) if menge is not None else z.menge is None
    assert z.einheit == einheit
    assert z.name == name
    assert z.text == zeile


def test_zusammenzaehlen_rechnet_in_grundeinheit():
    eintraege = [
        (zeile_lesen("500 g Mehl"), "Brot"),
        (zeile_lesen("1 kg Mehl"), "Kuchen"),
        (zeile_lesen("2 Zwiebel(n)"), "Brot"),
        (zeile_lesen("1 Zwiebel"), "Suppe"),
        (zeile_lesen("Salz"), "Brot"),
        (zeile_lesen("1 Prise Salz"), "Kuchen"),
    ]
    posten = {p.text: p for p in zusammenzaehlen(eintraege)}
    assert "1,5 kg Mehl" in posten
    assert posten["1,5 kg Mehl"].gerichte == ["Brot", "Kuchen"]
    assert "3 Zwiebel" in posten
    # Salz ohne Menge und Salz mit Prise bleiben getrennt, gehen aber nicht verloren
    assert "Salz" in posten
    assert "1 Prise Salz" in posten


def test_gleiche_zutat_mit_verschiedenen_einheiten_bleibt_getrennt():
    posten = zusammenzaehlen([(zeile_lesen("1 EL Öl"), "A"), (zeile_lesen("100 ml Öl"), "B")])
    assert sorted(p.text for p in posten) == ["1 EL Öl", "100 ml Öl"]


@pytest.mark.parametrize(
    "menge, einheit, text",
    [(1000, "g", "1 kg"), (1500, "ml", "1,5 l"), (0.3333, "TL", "0,33 TL"), (2.0, "", "2"), (None, "", "")],
)
def test_menge_text(menge, einheit, text):
    assert menge_text(menge, einheit) == text


@pytest.mark.parametrize(
    "name, erwartet",
    [("Salz", True), ("Salz und Pfeffer", True), ("Olivenöl", True), ("Wassermelone", False), ("Mehl", False)],
)
def test_vorrat(name, erwartet):
    assert ist_vorrat(name, ["Salz", "Pfeffer", "Öl", "Zucker", "Wasser"]) is erwartet


def test_zutat_dict_hin_und_zurueck():
    z = zeile_lesen("2 Dose/n Mais")
    assert Zutat.aus_dict(z.als_dict()) == z
