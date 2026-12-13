"""Konstanten des Wochenplans."""

DOMAIN = "wochenplan"
VERSION = "0.6.0"  # gleich mit manifest.json, der Test hält es fest
SIGNAL_GEAENDERT = "wochenplan_geaendert"
SPEICHER_SCHLUESSEL = "wochenplan"
SPEICHER_VERSION = 1
PANEL_PFAD = "wochenplan"
STATISCH_URL = "/wochenplan_statisch"
ZUSAMMEN = "zusammen"
STANDARD_VORRAT = ["Salz", "Pfeffer", "Öl", "Zucker", "Kaffee", "Klopapier", "Spülmaschinentabs", "Waschmittel"]
STANDARD_KATEGORIEN = ["Nudeln", "Aufläufe", "Pfanne", "Suppen & Eintöpfe", "Ofen", "Reis & Bowls", "Salate", "Backen", "Snacks"]
# Reihenfolge = Weg durch den Supermarkt; in den Einstellungen änderbar
STANDARD_ABTEILUNGEN = [
    {"name": "Obst & Gemüse", "begriffe": [
        "Apfel", "Banane", "Birne", "Zitrone", "Limette", "Orange", "Beere", "Erdbeere", "Traube", "Avocado", "Tomate",
        "Gurke", "Paprika", "Zucchini", "Aubergine", "Zwiebel", "Knoblauch", "Kartoffel", "Möhre", "Karotte", "Lauch",
        "Porree", "Sellerie", "Brokkoli", "Blumenkohl", "Kohl", "Kohlrabi", "Spinat", "Salat", "Rucola", "Champignon",
        "Pilz", "Ingwer", "Chili", "Frühlingszwiebel", "Petersilie", "Schnittlauch", "Basilikum", "Koriander", "Dill",
        "Minze", "Kürbis", "Rote Bete", "Spargel", "Radieschen", "Mango", "Ananas", "Kiwi"]},
    {"name": "Brot & Backwaren", "begriffe": [
        "Brot", "Brötchen", "Toast", "Baguette", "Wrap", "Tortilla", "Fladenbrot", "Ciabatta", "Croissant"]},
    {"name": "Fleisch & Fisch", "begriffe": [
        "Fleisch", "Hack", "Rind", "Schwein", "Hähnchen", "Huhn", "Pute", "Brust", "Filet", "Schnitzel", "Gulasch",
        "Steak", "Speck", "Schinken", "Bacon", "Wurst", "Würstchen", "Salami", "Chorizo", "Lachs", "Lachsfilet",
        "Garnele", "Fisch", "Hähnchenbrust", "Geschnetzeltes"]},
    {"name": "Kühlregal", "begriffe": [
        "Milch", "Sahne", "Schmand", "Crème fraîche", "Creme fraiche", "Quark", "Joghurt", "Butter", "Käse", "Gouda",
        "Emmentaler", "Parmesan", "Mozzarella", "Feta", "Frischkäse", "Ricotta", "Mascarpone", "Ei", "Hefe",
        "Blätterteig", "Pizzateig", "Tofu", "Margarine", "Gnocchi", "Schupfnudel"]},
    {"name": "Nudeln, Reis & Trockenes", "begriffe": [
        "Nudel", "Spaghetti", "Penne", "Fusilli", "Tagliatelle", "Lasagneplatte", "Makkaroni", "Reis", "Couscous",
        "Bulgur", "Linse", "Quinoa", "Mehl", "Zucker", "Backpulver", "Vanillezucker", "Haferflocken", "Paniermehl",
        "Semmelbrösel", "Stärke", "Kaffee", "Tee", "Nuss", "Nüsse", "Mandel", "Walnuss", "Rosine", "Müsli", "Schokolade", "Kakao"]},
    {"name": "Konserven & Soßen", "begriffe": [
        "Tomatenmark", "passierte Tomate", "gehackte Tomate", "stückige Tomate", "Dosentomate", "Mais", "Kidneybohne",
        "Kichererbse", "Thunfisch", "Kokosmilch", "Brühe", "Fond", "Senf", "Ketchup", "Mayonnaise", "Sojasoße",
        "Sojasauce", "Soße", "Sauce", "Essig", "Öl", "Olive", "Pesto", "Honig", "Marmelade", "Gurken im Glas"]},
    {"name": "Gewürze", "begriffe": [
        "Salz", "Pfeffer", "Paprikapulver", "Curry", "Oregano", "Thymian", "Rosmarin", "Zimt", "Muskat", "Kreuzkümmel",
        "Kümmel", "Gewürz", "Lorbeer", "Chiliflocke", "Kurkuma"]},
    {"name": "Tiefkühl", "begriffe": [
        "TK", "Tiefkühl", "Erbse", "Pommes", "Fischstäbchen", "Rahmspinat", "Pizza"]},
    {"name": "Getränke", "begriffe": [
        "Saft", "Wein", "Bier", "Cola", "Mineralwasser", "Sprudel", "Limo"]},
    {"name": "Drogerie & Haushalt", "begriffe": [
        "Spülmittel", "Waschmittel", "Toilettenpapier", "Klopapier", "Küchenrolle", "Zahnpasta", "Shampoo", "Duschgel",
        "Müllbeutel", "Alufolie", "Frischhaltefolie", "Backpapier", "Taschentuch", "Schwamm", "Spülmaschinentab"]},
]
