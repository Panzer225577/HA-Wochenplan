import json

import pytest

from fach.rezept_import import ImportFehler, rezept_aus_html

URL = "https://www.chefkoch.de/rezepte/123/Testauflauf.html"


def seite(*bloecke) -> str:
    skripte = "".join(f'<script type="application/ld+json">{json.dumps(b)}</script>' for b in bloecke)
    return f"<html><head>{skripte}</head><body>…</body></html>"


GRAPH = {
    "@context": "https://schema.org",
    "@graph": [
        {
            "@type": "Recipe",
            "name": "Testauflauf von koch123",
            "recipeYield": ["4", "4 Portionen"],
            "keywords": "Auflauf, einfach, Ofen, einfach",
            "image": {"@id": URL + "#bild"},
            "recipeIngredient": ["500 g Nudeln", "200 g Käse (gerieben)", "1 Dose/n Tomaten"],
            "recipeInstructions": [
                {
                    "@type": "HowToSection",
                    "name": "Zubereitung",
                    "itemListElement": [
                        {"@type": "HowToStep", "text": "Nudeln &amp; Soße mischen."},
                        {"@type": "HowToStep", "text": "Backen."},
                    ],
                }
            ],
        },
        {"@type": "ImageObject", "@id": URL + "#bild", "url": "https://bilder.example/auflauf.jpg"},
    ],
}


def test_chefkoch_graph():
    r = rezept_aus_html(seite(GRAPH), URL)
    assert r["name"] == "Testauflauf"
    assert r["portionen"] == 4
    assert r["zutaten"] == ["500 g Nudeln", "200 g Käse (gerieben)", "1 Dose/n Tomaten"]
    assert r["zubereitung"] == "1. Nudeln & Soße mischen.\n2. Backen."
    assert r["bild"] == "https://bilder.example/auflauf.jpg"
    assert r["schlagworte"] == ["Auflauf", "einfach", "Ofen"]
    assert r["quelle"] == URL


def test_andere_seite_behaelt_von_im_namen_und_liest_einfache_formen():
    rezept = {
        "@context": "https://schema.org",
        "@type": ["Recipe", "NewsArticle"],
        "name": "Kuchen von Oma",
        "recipeYield": 12,
        "image": ["https://bilder.example/kuchen.jpg"],
        "recipeIngredient": ["250 g Mehl"],
        "recipeInstructions": "Alles verrühren.<br>Backen.",
        "keywords": ["Kuchen", "Backen"],
    }
    r = rezept_aus_html(seite({"@type": "WebSite"}, [rezept]), "https://www.lecker.de/kuchen-1.html")
    assert r["name"] == "Kuchen von Oma"
    assert r["portionen"] == 12
    assert r["bild"] == "https://bilder.example/kuchen.jpg"
    assert r["zubereitung"] == "1. Alles verrühren.\n2. Backen."
    assert r["schlagworte"] == ["Kuchen", "Backen"]


def test_ohne_portionen_zwei():
    r = rezept_aus_html(seite({"@type": "Recipe", "name": "X", "recipeIngredient": []}))
    assert r["portionen"] == 2


def test_kaputtes_json_wird_uebersprungen():
    html = '<script type="application/ld+json">{kaputt</script>' + seite({"@type": "Recipe", "name": "Y"})
    assert rezept_aus_html(html)["name"] == "Y"


def test_seite_ohne_rezept():
    with pytest.raises(ImportFehler, match="kein Rezept"):
        rezept_aus_html(seite({"@type": "WebSite", "name": "Blog"}))
