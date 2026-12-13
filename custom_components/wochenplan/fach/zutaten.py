"""Zutatenzeilen lesen, umrechnen, zusammenzählen und gegen den Vorrat prüfen.

Reine Logik ohne Home Assistant, damit sie sich ohne laufendes System testen lässt.
"""

from __future__ import annotations

import math
import re
from dataclasses import dataclass, field

from .vorrat import IMMER_DA

BRUECHE = {"½": 0.5, "¼": 0.25, "¾": 0.75, "⅓": 1 / 3, "⅔": 2 / 3, "⅛": 0.125}

# Schreibweise (klein, ohne Punkt und Pluralendung) -> angezeigte Einheit
EINHEITEN = {
    "g": "g", "gr": "g", "gramm": "g",
    "kg": "kg", "kilo": "kg", "kilogramm": "kg",
    "mg": "mg",
    "ml": "ml", "cl": "cl", "dl": "dl",
    "l": "l", "liter": "l", "ltr": "l",
    "el": "EL", "essl": "EL", "esslöffel": "EL",
    "tl": "TL", "teel": "TL", "teelöffel": "TL",
    "prise": "Prise", "prisen": "Prise",
    "msp": "Msp.", "messerspitze": "Msp.", "messerspitzen": "Msp.",
    "pck": "Pck.", "päckchen": "Pck.", "pkt": "Pck.", "packung": "Pck.", "packungen": "Pck.",
    "dose": "Dose", "dosen": "Dose",
    "bund": "Bund",
    "zehe": "Zehe", "zehen": "Zehe",
    "stück": "Stück", "stk": "Stück", "st": "Stück",
    "becher": "Becher",
    "tasse": "Tasse", "tassen": "Tasse",
    "scheibe": "Scheibe", "scheiben": "Scheibe",
    "glas": "Glas", "gläser": "Glas",
    "flasche": "Flasche", "flaschen": "Flasche",
    "tüte": "Tüte", "tüten": "Tüte",
    "beutel": "Beutel",
    "würfel": "Würfel",
    "stange": "Stange", "stangen": "Stange",
    "zweig": "Zweig", "zweige": "Zweig",
    "blatt": "Blatt", "blätter": "Blatt",
    "kopf": "Kopf", "köpfe": "Kopf",
    "knolle": "Knolle", "knollen": "Knolle",
    "handvoll": "Handvoll",
    "schuss": "Schuss",
    "spritzer": "Spritzer",
    "tropfen": "Tropfen",
    "rolle": "Rolle", "rollen": "Rolle",
    "netz": "Netz",
    "schale": "Schale", "schalen": "Schale",
}

# Einheit -> (Grundeinheit, Faktor); so lassen sich 500 g und 1 kg zusammenzählen
GRUNDEINHEIT = {
    "kg": ("g", 1000.0),
    "mg": ("g", 0.001),
    "l": ("ml", 1000.0),
    "cl": ("ml", 10.0),
    "dl": ("ml", 100.0),
}

# Einheiten, die man nur ganz kaufen kann; "" steht für Stück ohne Einheit ("2 Zwiebeln")
GANZ_KAUFEN = {"", "Stück", "Dose", "Tüte", "Flasche", "Becher", "Pck.", "Glas", "Bund", "Kopf", "Knolle",
               "Netz", "Rolle", "Beutel", "Würfel", "Stange", "Schale"}

_ZAHL = r"\d+(?:[.,]\d+)?"
_MENGE = re.compile(
    r"^\s*(?:ca\.?\s*|etwa\s+)?"
    r"(?P<zahl>\d+\s+\d+/\d+|\d+/\d+|" + _ZAHL + r"\s*[½¼¾⅓⅔⅛]?|[½¼¾⅓⅔⅛])"
    r"(?:\s*(?:-|–|bis)\s*(?P<bis>\d+/\d+|" + _ZAHL + r"))?\s*",
    re.IGNORECASE,
)


@dataclass
class Zutat:
    """Eine Zutatenzeile, zerlegt. menge None heißt: ohne Mengenangabe."""

    menge: float | None
    einheit: str
    name: str
    text: str = ""

    def als_dict(self) -> dict:
        return {"menge": self.menge, "einheit": self.einheit, "name": self.name, "text": self.text}

    @classmethod
    def aus_dict(cls, d: dict) -> "Zutat":
        return cls(d.get("menge"), d.get("einheit") or "", d.get("name") or "", d.get("text") or "")


@dataclass
class Posten:
    """Eine Zeile der Einkaufsliste, aus einer oder mehreren Zutaten zusammengezählt."""

    name: str
    menge: float | None
    einheit: str
    schluessel: str
    gerichte: list[str] = field(default_factory=list)

    @property
    def text(self) -> str:
        return " ".join(t for t in (menge_text(self.menge, self.einheit), self.name) if t)


def zahl_lesen(s: str) -> float:
    """'1,5' -> 1.5, '1/2' -> 0.5, '1 1/2' -> 1.5, '1½' -> 1.5, '½' -> 0.5."""
    s = s.strip()
    bruch = 0.0
    if s and s[-1] in BRUECHE:
        bruch = BRUECHE[s[-1]]
        s = s[:-1].strip()
        if not s:
            return bruch
    teile = s.split()
    if len(teile) == 2:
        return float(teile[0]) + zahl_lesen(teile[1])
    if "/" in s:
        z, n = s.split("/")
        return float(z) / float(n) + bruch
    return float(s.replace(",", ".")) + bruch


def _einheit_schluessel(wort: str) -> str:
    w = wort.lower().rstrip(".")
    for endung in ("/n", "/e", "/s", "(n)", "(e)", "(s)", "(en)"):
        if w.endswith(endung):
            w = w[: -len(endung)]
    return w


def name_bereinigen(name: str) -> str:
    """'Hackfleisch, gemischtes' -> 'Hackfleisch', 'Gouda (geriebener)' -> 'Gouda', 'Zwiebel(n)' -> 'Zwiebel'."""
    n = name.split(",")[0]
    n = re.sub(r"\((?:n|e|s|en)\)", "", n)
    n = re.sub(r"\([^)]*\)", "", n)
    n = re.sub(r"/(?:n|e|s)\b", "", n)
    return re.sub(r"\s+", " ", n).strip(" -;:")


def schluessel(name: str) -> str:
    return name_bereinigen(name).lower()


def zeile_lesen(text: str) -> Zutat:
    """Eine Zutatenzeile wie '200 g Mehl' oder '2 Dose/n Mais (abgetropfte)' zerlegen."""
    roh = re.sub(r"\s+", " ", (text or "").strip())
    rest = roh
    menge: float | None = None
    m = _MENGE.match(rest)
    if m:
        try:
            menge = zahl_lesen(m.group("bis") or m.group("zahl"))
            rest = rest[m.end():]
        except (ValueError, ZeroDivisionError):
            menge = None
    einheit = ""
    wm = re.match(r"([^\s,]+)\s*", rest)
    if wm:
        gefunden = EINHEITEN.get(_einheit_schluessel(wm.group(1)))
        # Nur als Einheit nehmen, wenn danach noch ein Name kommt ("1 Bund Petersilie", nicht "1 Bund")
        if gefunden and rest[wm.end():].strip():
            einheit = gefunden
            rest = rest[wm.end():]
    name = rest.strip() or roh
    return Zutat(menge, einheit, name, roh)


def zeilen_lesen(text_oder_liste) -> list[Zutat]:
    zeilen = text_oder_liste.splitlines() if isinstance(text_oder_liste, str) else list(text_oder_liste)
    return [zeile_lesen(z) for z in zeilen if z and z.strip()]


def menge_text(menge: float | None, einheit: str) -> str:
    """Menge für die Anzeige: 1000 g -> '1 kg', 1.5 -> '1,5', 0.333 -> '0,33'."""
    if menge is None:
        return einheit
    if einheit == "g" and menge >= 1000:
        menge, einheit = menge / 1000, "kg"
    elif einheit == "ml" and menge >= 1000:
        menge, einheit = menge / 1000, "l"
    if abs(menge - round(menge)) < 0.01:
        zahl = str(int(round(menge)))
    else:
        zahl = f"{menge:.2f}".rstrip("0").rstrip(".").replace(".", ",")
    return f"{zahl} {einheit}".strip()


def skalieren(z: Zutat, faktor: float) -> Zutat:
    return Zutat(None if z.menge is None else z.menge * faktor, z.einheit, z.name, z.text)


def zusammenzaehlen(eintraege: list[tuple[Zutat, str]]) -> list[Posten]:
    """Gleiche Zutat mit vergleichbarer Einheit zusammenzählen. eintraege: (Zutat, Gerichtname)."""
    posten: dict[tuple[str, str], Posten] = {}
    for z, gericht in eintraege:
        einheit, menge = z.einheit, z.menge
        if einheit in GRUNDEINHEIT and menge is not None:
            einheit, faktor = GRUNDEINHEIT[einheit]
            menge = menge * faktor
        key = (schluessel(z.name), einheit if menge is not None else "")
        p = posten.get(key)
        if p is None:
            p = posten[key] = Posten(name_bereinigen(z.name) or z.name, None, key[1], key[0])
        if menge is not None:
            p.menge = (p.menge or 0.0) + menge
        if gericht and gericht not in p.gerichte:
            p.gerichte.append(gericht)
    return sorted(posten.values(), key=lambda p: (p.schluessel, p.einheit))


def zum_einkaufen(p: Posten) -> Posten:
    """Packungen und Stückzahlen auf ganze aufrunden: 0,5 Tüte -> 1 Tüte, 2,5 Dosen -> 3."""
    if p.menge is not None and p.einheit in GANZ_KAUFEN:
        p.menge = float(math.ceil(p.menge - 0.01))
    return p


def ist_vorrat(name: str, vorrat: list[str]) -> bool:
    """True, wenn ein Wort der Zutat ein Vorratsbegriff ist oder darauf endet ('Olivenöl' -> 'Öl')."""
    woerter = re.findall(r"[a-zäöüß]+", schluessel(name))
    begriffe = [v.strip().lower() for v in [*vorrat, *IMMER_DA] if v and v.strip()]
    return any(w == b or w.endswith(b) for w in woerter for b in begriffe)
