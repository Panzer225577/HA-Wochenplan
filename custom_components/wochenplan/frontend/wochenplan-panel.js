// Planungsseite des Wochenplans. Ohne Build-Schritt und ohne Bibliotheken:
// ein Web Component, das bei jeder Änderung neu zeichnet. Ausgelegt fürs Handy, am PC mehrspaltig.
// Look: die Woche als langer Kassenbon, jeder Tag ein abgerissenes Stück.

const ZUSAMMEN = "zusammen";
const EINKAUFSLISTE = "todo.einkaufsliste";
const WOCHENTAGE = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
const ART = { gericht: "Gericht", reste: "Reste", auswaerts: "Auswärts", frei: "Frei" };

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

function teile(iso) {
  const [j, m, t] = iso.split("-").map(Number);
  return new Date(Date.UTC(j, m - 1, t));
}
const isoPlus = (iso, tage) => {
  const d = teile(iso);
  d.setUTCDate(d.getUTCDate() + tage);
  return d.toISOString().slice(0, 10);
};
const datumKurz = (iso) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.`;
const wochentag = (iso) => WOCHENTAGE[(teile(iso).getUTCDay() + 6) % 7];
function kalenderwoche(iso) {
  const d = teile(iso);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7) + 3);
  const erster = new Date(Date.UTC(d.getUTCFullYear(), 0, 4));
  return 1 + Math.round(((d - erster) / 864e5 - 3 + ((erster.getUTCDay() + 6) % 7)) / 7);
}
function zahlText(n) {
  if (Math.abs(n - Math.round(n)) < 0.01) return String(Math.round(n));
  return n.toFixed(2).replace(/0+$/, "").replace(/\.$/, "").replace(".", ",");
}
// Vergleich von Vorratsartikel und Posten: Leerzeichen und Groß-/Kleinschreibung egal
const artikel = (text) => String(text || "").trim().replace(/\s+/g, " ").toLowerCase();
const symbol = (name) => `<ha-icon icon="mdi:${name}"></ha-icon>`;

// Zackenkante des Bons: Dreiecke als Maske, Farbe kommt aus --papier.
const ZACKEN = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='6'%3E%3Cpath d='M0 0h12L6 6z'/%3E%3C/svg%3E")`;

const STIL = `
:host { --theke:#e7e3da; --papier:#fbf9f4; --tinte:#1a1a1f; --leise:#5e5c58; --linie:#1a1a1f; --rot:#c4372e; --auf-rot:#fff;
  --schmal:"Roboto Condensed","Arial Narrow","sans-serif-condensed",Roboto,sans-serif;
  display:block; min-height:100vh; background:var(--theke); color:var(--tinte);
  font:400 15px/1.45 Roboto,system-ui,sans-serif; font-variant-numeric:tabular-nums; -webkit-tap-highlight-color:transparent; }
:host([dunkel]) { --theke:#121417; --papier:#1d1c1a; --tinte:#ede7db; --leise:#a8a398; --linie:#ede7db; --rot:#c93a31; }
* { box-sizing:border-box; }
::selection { background:var(--tinte); color:var(--papier); }
button, input, textarea, select { font:inherit; color:inherit; }
button { cursor:pointer; }
:focus-visible { outline:2px dashed var(--tinte); outline-offset:2px; }
ha-icon { --mdc-icon-size:20px; display:flex; }
.v { font-family:var(--schmal); font-stretch:condensed; text-transform:uppercase; letter-spacing:.07em; }
.leiste { position:sticky; top:0; z-index:3; display:flex; align-items:center; gap:4px; height:56px; padding:0 8px 0 12px;
  background:var(--theke); }
.leiste h1 { margin:0; font-size:15px; font-weight:800; flex:1; }
.leiste .kw { color:var(--leise); }
.symbol { background:none; border:0; padding:10px; display:flex; color:inherit; }
.reiter { position:sticky; top:56px; z-index:3; display:flex; margin:0 12px; border:2px solid var(--linie); background:var(--theke); }
.reiter button { flex:1; min-height:42px; padding:0 4px; background:none; border:0; font-weight:700; display:flex; align-items:center; justify-content:center; }
.reiter button + button { border-left:2px solid var(--linie); }
.reiter button.aktiv { background:var(--tinte); color:var(--papier); }
.reiter button.klein { flex:0 0 52px; }
main { padding:16px 12px 96px; max-width:1280px; margin:0 auto; }
.raster { display:grid; gap:22px; grid-template-columns:1fr; align-items:start; }
@media (min-width:900px) { .raster { grid-template-columns:repeat(auto-fill, minmax(340px, 1fr)); } }
.bon { position:relative; background:var(--papier); margin-bottom:6px; }
.bon::after { content:""; position:absolute; left:0; right:0; bottom:-6px; height:6px; background:var(--papier);
  -webkit-mask:${ZACKEN} repeat-x; mask:${ZACKEN} repeat-x; }
.bon > .innen { padding:12px 14px 16px; }
.band { display:flex; justify-content:space-between; padding:6px 14px; background:var(--rot); color:var(--auf-rot); font-weight:800; letter-spacing:.14em; }
.kopfzeile { font-weight:800; margin-bottom:6px; display:flex; justify-content:space-between; gap:8px; }
.kopfzeile span:nth-child(2) { font-weight:400; color:var(--leise); }
.termine { list-style:none; margin:0 0 6px; padding:0; color:var(--leise); }
.termine b { font-weight:500; }
.zeile { display:flex; align-items:center; gap:8px; min-height:40px; width:100%; }
.zeile > .v:first-child { color:var(--leise); flex:none; }
.pkt { flex:1; min-width:16px; align-self:flex-end; margin-bottom:13px; border-bottom:2px dotted var(--leise); }
.wert { font-weight:700; text-align:right; }
.zeilenknopf { background:none; border:0; padding:0; text-align:left; }
.zeilenknopf .wert { max-width:68%; overflow-wrap:anywhere; }
.personen { display:grid; grid-template-columns:auto 1fr; align-items:center; gap:8px; min-height:44px; }
.personen > .v { color:var(--leise); }
.personen .schilder { flex-wrap:nowrap; }
.kurz { display:flex; align-items:center; gap:8px; width:100%; background:none; border:0; padding:0; text-align:left; min-height:40px; }
.kurz .wert { font-weight:400; }
.schilder { display:flex; flex-wrap:wrap; justify-content:flex-end; gap:6px; }
.schild { min-height:36px; padding:0 8px; white-space:nowrap; border:2px solid var(--linie); background:none; font-weight:700; display:inline-flex; align-items:center; }
.schild.an { background:var(--tinte); color:var(--papier); }
.schild.zu { border-style:dashed; color:var(--leise); border-color:var(--leise); cursor:default; }
.tour + .tour { border-top:2px solid var(--linie); margin-top:12px; padding-top:12px; }
.tour .tage { display:grid; grid-template-columns:repeat(7, 1fr); gap:4px; margin:6px 0; }
.tour .tage .schild { justify-content:center; padding:0; }
.abdeckung { margin:6px 0 0; }
.abdeckung b { font-weight:700; }
.schild.frisch { animation:druck .2s cubic-bezier(.2,.7,.2,1); }
@keyframes druck { from { clip-path:inset(0 0 100% 0); } to { clip-path:inset(0 0 0 0); } }
.schilder.vorrat { justify-content:flex-start; margin:4px 0 2px; }
.leer-wert { color:var(--leise); font-weight:400; }
.zahl { min-width:28px; text-align:center; font-weight:700; }
.quadrat { width:40px; height:40px; border:2px solid var(--linie); background:none; display:grid; place-items:center; padding:0; }
.knopf { min-height:44px; padding:0 16px; border:2px solid var(--linie); background:var(--tinte); color:var(--papier); font-weight:800;
  display:inline-flex; align-items:center; justify-content:center; gap:8px; }
.knopf.zweit { background:none; color:var(--tinte); }
.knopf.gefahr { background:none; color:var(--rot); border-color:var(--rot); }
.knopf.breit { width:100%; margin-top:12px; }
.knopf[disabled] { border-style:dashed; background:none; color:var(--leise); border-color:var(--leise); cursor:default; }
.summe { display:flex; justify-content:space-between; border-top:2px solid var(--linie); margin-top:10px; padding-top:8px; font-weight:800; }
.wochenkopf { display:flex; align-items:center; gap:10px; margin-bottom:16px; }
.wochenkopf > div { flex:1; text-align:center; }
.wochenkopf b { display:block; font-weight:800; }
.wochenkopf small { display:block; color:var(--leise); font-size:inherit; }
.verweis { background:none; border:0; padding:4px 0; color:var(--tinte); text-decoration:underline; text-underline-offset:3px; }
.haken { appearance:none; -webkit-appearance:none; margin:0; width:24px; height:24px; flex:none; border:2px solid var(--linie); background:none; display:grid; place-items:center; }
.haken:checked { background:var(--tinte); }
.haken:checked::after { content:""; width:6px; height:11px; border:solid var(--papier); border-width:0 3px 3px 0; transform:translateY(-2px) rotate(45deg); }
.aufgabe { display:flex; flex-wrap:wrap; align-items:center; gap:8px 10px; padding:8px 0; }
.aufgabe + .aufgabe { border-top:2px dotted var(--leise); }
.aufgabe label { display:flex; align-items:center; gap:10px; flex:1 1 150px; min-height:40px; }
.aufgabe .wann { color:var(--leise); white-space:nowrap; }
.aufgabe.erledigt .titel { text-decoration:line-through; color:var(--leise); }
.marke { border:1px solid var(--leise); color:var(--leise); padding:0 4px; margin-left:6px; }
.leise { color:var(--leise); }
.hinweis { color:var(--leise); margin:4px 0 0; }
.suche, .feld input, .feld textarea, .feld select, .neu input { width:100%; min-height:44px; padding:8px 10px; border:2px solid var(--linie); border-radius:0;
  background:var(--papier); color:var(--tinte); font-size:15px; }
.suche { margin-bottom:12px; }
.liste { display:flex; flex-direction:column; }
.eintrag { display:flex; gap:12px; align-items:center; width:100%; text-align:left; padding:10px 0; background:none; border:0; }
.eintrag + .eintrag { border-top:2px dotted var(--leise); }
.gruppe { font-weight:800; margin:14px 0 2px; padding-bottom:4px; border-bottom:2px solid var(--linie); display:flex; justify-content:space-between; }
.gruppe:first-child { margin-top:0; }
.gruppe span:last-child { color:var(--leise); font-weight:400; }
.posten .marke { margin:0 4px 0 0; display:inline-block; }
.eintrag img { width:52px; height:52px; object-fit:cover; flex:none; filter:grayscale(.35) contrast(1.05); }
.eintrag .titel { font-weight:700; display:block; } .eintrag small { display:block; color:var(--leise); font-size:inherit; }
.werkzeug { display:flex; gap:8px; flex-wrap:wrap; margin-bottom:14px; }
.feld { display:flex; flex-direction:column; gap:4px; margin-bottom:14px; color:var(--leise); }
.feld textarea { min-height:120px; resize:vertical; }
.abschnitt { font-weight:800; margin:18px 0 8px; }
.abschnitt:first-child { margin-top:0; }
.neu { display:flex; gap:8px; margin-bottom:8px; }
.neu .knopf { flex:none; }
.posten { display:flex; align-items:center; gap:10px; min-height:44px; padding:4px 0; }
.posten + .posten { border-top:2px dotted var(--leise); }
.posten label { display:flex; align-items:center; gap:10px; flex:1; min-height:40px; }
.posten small { display:block; color:var(--leise); font-size:inherit; }
.posten.erledigt .titel { text-decoration:line-through; color:var(--leise); }
.schleier { position:fixed; inset:0; z-index:10; background:rgba(10,10,12,.6); display:flex; align-items:center; justify-content:center;
  padding:calc(24px + env(safe-area-inset-top)) 10px calc(72px + env(safe-area-inset-bottom)); }
.dialog { position:relative; background:var(--papier); width:100%; max-width:640px; max-height:100%; display:flex; flex-direction:column; }
.dialog::before, .dialog::after { content:""; position:absolute; left:0; right:0; height:6px; background:var(--papier);
  -webkit-mask:${ZACKEN} repeat-x; mask:${ZACKEN} repeat-x; }
.dialog::before { top:-6px; transform:scaleY(-1); }
.dialog::after { bottom:-6px; }
@media (min-width:700px) { .schleier { padding:24px; } }
.dialog header { display:flex; align-items:center; gap:8px; padding:8px 8px 8px 16px; border-bottom:2px solid var(--linie); }
.dialog header h2 { flex:1; margin:0; font-size:15px; font-weight:800; }
.dialog .inhalt { padding:14px 16px; overflow:auto; }
.dialog footer { display:flex; gap:8px; justify-content:flex-end; padding:12px 16px; border-top:2px solid var(--linie); flex-wrap:wrap; }
.dialog h3 { font-size:15px; font-weight:800; margin:14px 0 6px; }
.dialog ul { margin:0; padding-left:20px; }
.bild { width:100%; max-height:220px; object-fit:cover; margin-bottom:8px; }
.zubereitung { white-space:pre-wrap; line-height:1.55; }
.ok { font-weight:800; } .fehler { color:var(--rot); font-weight:800; }
a { color:var(--tinte); text-underline-offset:3px; }
.toast { position:fixed; left:50%; bottom:calc(80px + env(safe-area-inset-bottom)); transform:translateX(-50%); z-index:20; background:var(--tinte); color:var(--papier);
  padding:12px 18px; max-width:90vw; font-weight:700; animation:hoch .2s cubic-bezier(.2,.7,.2,1); }
@keyframes hoch { from { transform:translate(-50%, 12px); opacity:0; } }
@media (prefers-reduced-motion:reduce) { .schild.frisch, .toast { animation:none; } }
`;

class WochenplanPanel extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._reiter = "woche";
    this._suche = "";
    this._filter = null;
    this._dialog = null;
    this._toast = "";
    this._geladen = false;
    this._liste = null;
    this._neuText = "";
    this._aufgeklappt = new Set(); // vergangene Tage der Woche, die gerade offen stehen
    this.shadowRoot.addEventListener("click", (e) => this._klick(e));
    this.shadowRoot.addEventListener("change", (e) => this._aenderung(e));
    this.shadowRoot.addEventListener("input", (e) => this._eingabe(e));
    this.shadowRoot.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && e.target.id === "neu-posten") this._postenNeu();
    });
  }

  set hass(hass) {
    this._hass = hass;
    this.toggleAttribute("dunkel", Boolean(hass.themes?.darkMode));
    if (!this._geladen) {
      this._geladen = true;
      this._laden();
    }
  }
  get hass() {
    return this._hass;
  }
  set narrow(wert) {
    this._narrow = wert;
    if (this._basis) this._zeichnen();
  }

  disconnectedCallback() {
    this._listeAbmelden();
  }

  // ---------- Daten ----------

  async _ws(befehl, daten = {}) {
    try {
      return await this._hass.callWS({ type: `wochenplan/${befehl}`, ...daten });
    } catch (fehler) {
      this._melden(fehler?.message || String(fehler));
      throw fehler;
    }
  }

  async _laden() {
    try {
      this._basis = await this._ws("start");
    } catch (fehler) {
      this.shadowRoot.innerHTML = `<style>${STIL}</style><main><div class="bon"><div class="innen">Der Wochenplan antwortet nicht: ${esc(fehler?.message)}</div></div></main>`;
      return;
    }
    this._start = this._start || this._basis.wochenstart;
    await this._wocheLaden();
    this.shadowRoot.querySelector(".heute-bon")?.scrollIntoView({ block: "center" });
  }

  async _basisNeu() {
    this._basis = await this._ws("start");
  }

  async _wocheLaden() {
    this._woche = await this._ws("woche", { start: this._start });
    this._zeichnen();
  }

  get _personen() {
    return this._basis.einstellungen.personen;
  }
  get _mitZusammen() {
    return [...this._personen, { id: ZUSAMMEN, name: "Zusammen" }];
  }
  _rezept(id) {
    return this._basis.rezepte.find((r) => r.id === id);
  }

  // Die Einkaufsliste ist eine To-do-Liste von Home Assistant; das Abo hält sie auf beiden Handys gleich.
  async _listeAnmelden() {
    if (this._listeAbo) return;
    try {
      this._listeAbo = await this._hass.connection.subscribeMessage(
        (nachricht) => {
          this._liste = nachricht.items || [];
          if (this._reiter === "einkauf") this._zeichnen();
        },
        { type: "todo/item/subscribe", entity_id: EINKAUFSLISTE },
      );
    } catch (fehler) {
      this._liste = [];
      this._melden(`${EINKAUFSLISTE} lässt sich nicht lesen: ${fehler?.message || fehler}`);
    }
  }

  _listeAbmelden() {
    if (this._listeAbo) this._listeAbo();
    this._listeAbo = null;
  }

  async _todo(dienst, daten) {
    try {
      await this._hass.callService("todo", dienst, daten, { entity_id: EINKAUFSLISTE });
    } catch (fehler) {
      this._melden(fehler?.message || String(fehler));
    }
  }

  async _postenNeu() {
    const text = this._neuText.trim();
    if (!text) return;
    this._neuText = "";
    await this._todo("add_item", { item: text });
    this.shadowRoot.getElementById("neu-posten")?.focus();
  }

  // Die Meldung wird direkt eingesetzt, nicht neu gezeichnet: sonst gingen Eingaben in einem offenen Formular verloren.
  _melden(text) {
    this._toast = text;
    let feld = this.shadowRoot.querySelector(".toast");
    if (!feld) {
      feld = document.createElement("div");
      feld.className = "toast";
      feld.setAttribute("role", "status");
      this.shadowRoot.appendChild(feld);
    }
    feld.textContent = text;
    clearTimeout(this._toastUhr);
    this._toastUhr = setTimeout(() => {
      this._toast = "";
      this.shadowRoot.querySelector(".toast")?.remove();
    }, 3500);
  }

  // ---------- Zeichnen ----------

  _zeichnen() {
    if (!this._basis || !this._woche) return;
    const fokusNeu = this.shadowRoot.activeElement?.id === "neu-posten";
    const reiter = [
      ["woche", "Woche"],
      ["einkauf", "Einkauf"],
      ["rezepte", "Rezepte"],
    ];
    let inhalt = "";
    if (this._reiter === "woche") inhalt = this._wocheHtml();
    if (this._reiter === "einkauf") inhalt = this._einkaufHtml();
    if (this._reiter === "rezepte") inhalt = this._rezepteHtml();
    if (this._reiter === "einstellungen") inhalt = this._einstellungenHtml();
    this.shadowRoot.innerHTML = `
      <style>${STIL}</style>
      <div class="leiste">
        ${this._narrow ? `<button class="symbol" data-aktion="menue" aria-label="Menü">${symbol("menu")}</button>` : ""}
        <h1 class="v">Wochenplan</h1>
        <span class="kw v">KW ${kalenderwoche(this._basis.heute)} · ${wochentag(this._basis.heute)} ${datumKurz(this._basis.heute)}</span>
      </div>
      <nav class="reiter">${reiter
        .map(([id, text]) => `<button class="v ${this._reiter === id ? "aktiv" : ""}" data-aktion="reiter" data-reiter="${id}">${text}</button>`)
        .join("")}<button class="klein ${this._reiter === "einstellungen" ? "aktiv" : ""}" data-aktion="reiter" data-reiter="einstellungen" aria-label="Einstellungen">${symbol("cog-outline")}</button></nav>
      <main>${inhalt}</main>
      ${this._dialog ? this._dialogHtml() : ""}
      ${this._toast ? `<div class="toast" role="status">${esc(this._toast)}</div>` : ""}`;
    if (fokusNeu) {
      const feld = this.shadowRoot.getElementById("neu-posten");
      feld?.focus();
      feld?.setSelectionRange(feld.value.length, feld.value.length);
    }
    this._frisch = null;
  }

  _schild(text, aktiv, daten, frischSchluessel) {
    const frisch = aktiv && frischSchluessel && frischSchluessel === this._frisch;
    return `<button class="schild v ${aktiv ? "an" : ""} ${frisch ? "frisch" : ""}" aria-pressed="${aktiv}" ${daten}>${esc(text)}</button>`;
  }

  _wocheHtml() {
    const start = this._woche.start;
    const heute = this._basis.heute;
    const tage = Object.keys(this._woche.tage).sort();
    const nichtAktuell = start !== this._basis.wochenstart;
    const ohneEssen = tage.filter((iso) => this._woche.tage[iso].art === "leer").length;
    const frei = this._woche.aufgaben.filter((a) => !a.person).length;
    const touren = this._woche.einkaeufe.touren.length;
    const stand = [touren ? "" : "kein Einkauf", ohneEssen ? `${ohneEssen} ${ohneEssen === 1 ? "Tag" : "Tage"} ohne Essen` : "", frei ? `${frei} Aufgabe${frei === 1 ? "" : "n"} frei` : ""]
      .filter(Boolean)
      .join(" · ");
    return `
      <div class="wochenkopf">
        <button class="quadrat" data-aktion="woche" data-schritt="-7" aria-label="Vorige Woche">${symbol("chevron-left")}</button>
        <div><b class="v">KW ${kalenderwoche(start)} · ${datumKurz(start)}–${datumKurz(isoPlus(start, 6))}</b>
          <small>${stand || "Alles geplant"}</small>
          ${nichtAktuell ? `<button class="verweis" data-aktion="woche-heute">zur aktuellen Woche</button>` : ""}</div>
        <button class="quadrat" data-aktion="woche" data-schritt="7" aria-label="Nächste Woche">${symbol("chevron-right")}</button>
      </div>
      <div class="raster">
        ${tage.map((iso) => this._tagHtml(iso, iso === heute)).join("")}
        ${this._einkaeufeHtml()}
        ${this._aufgabenHtml()}
      </div>`;
  }

  _personName(id) {
    return this._mitZusammen.find((p) => p.id === id)?.name || id;
  }

  _zeitraumText(von, bis) {
    const tag = (iso) => `${wochentag(iso)} ${datumKurz(iso)}`;
    return von === bis ? tag(von) : `${tag(von)} bis ${tag(bis)}`;
  }

  _einkaeufeHtml() {
    const { touren, ungedeckt, vorher, naechste_woche_offen: offenDanach } = this._woche.einkaeufe;
    const sonntag = isoPlus(this._woche.start, 6);
    const tage = Object.keys(this._woche.tage).sort();
    const belegt = new Set(touren.map((t) => t.datum));
    const zeilen = touren
      .map((t, i) => {
        const d = `data-datum="${t.datum}"`;
        const naechste = t.bis > sonntag ? ` <span class="marke v">bis in KW ${kalenderwoche(t.bis)}</span>` : "";
        const abdeckung = t.gerichte.length
          ? `Für ${this._zeitraumText(t.von, t.bis)}${naechste}: <b>${esc(t.gerichte.join(", "))}</b>`
          : `Für ${this._zeitraumText(t.von, t.bis)} ist noch kein Gericht mit Rezept geplant.`;
        return `
        <div class="tour">
          <div class="kopfzeile v"><span>${i + 1}. Einkauf</span><span>${wochentag(t.datum)} ${datumKurz(t.datum)}</span></div>
          <div class="tage">${tage
            .map((iso) => {
              const anderer = belegt.has(iso) && iso !== t.datum;
              return anderer
                ? `<span class="schild zu v" aria-hidden="true">${wochentag(iso)}</span>`
                : this._schild(wochentag(iso), iso === t.datum, `data-aktion="tour-tag" data-alt="${t.datum}" data-datum="${iso}" aria-label="Einkauf am ${wochentag(iso)} ${datumKurz(iso)}"`, `tour-tag|${iso}`);
            })
            .join("")}</div>
          <div class="personen"><span class="v">Wer</span><div class="schilder">${this._mitZusammen
            .map((p) => this._schild(p.name, t.person === p.id, `data-aktion="tour-person" data-person="${esc(p.id)}" ${d}`, `tour-person|${t.datum}|${p.id}`))
            .join("")}</div></div>
          <p class="abdeckung">${abdeckung}${t.ohne_rezept ? ` <span class="leise">(${t.ohne_rezept} ${t.ohne_rezept === 1 ? "Gericht" : "Gerichte"} ohne Rezept)</span>` : ""}</p>
          <div class="werkzeug" style="margin:10px 0 0">
            <button class="knopf v" style="flex:1" data-aktion="einkauf-vorschau" ${d} ${t.gerichte.length ? "" : "disabled"}>${symbol("cart-arrow-down")} Zutaten auf die Liste</button>
            <button class="quadrat" style="height:44px;width:44px" data-aktion="tour-weg" ${d} aria-label="Einkauf am ${wochentag(t.datum)} entfernen">${symbol("close")}</button>
          </div>
        </div>`;
      })
      .join("");
    const frei = ungedeckt.length
      ? `<p class="hinweis" style="margin-top:12px">${ungedeckt.map((iso) => wochentag(iso)).join(", ")}: Gericht geplant, aber kein Einkauf davor.</p>`
      : "";
    return `
      <section class="bon"><div class="innen">
        <div class="kopfzeile v"><span>Einkauf</span><span>KW ${kalenderwoche(this._woche.start)}</span></div>
        ${vorher ? `<p class="hinweis" style="margin:0 0 10px">${this._zeitraumText(vorher.von, vorher.bis)}: kommt vom Einkauf am ${wochentag(vorher.datum)} ${datumKurz(vorher.datum)} (${esc(this._personName(vorher.person))}).</p>` : ""}
        ${touren.length ? zeilen : `<p class="hinweis">Noch kein Einkauf in dieser Woche. Ein Einkauf deckt alle Tage bis vor den nächsten ab, auch in die nächste Woche hinein.</p>`}
        ${offenDanach ? `<p class="hinweis" style="margin-top:12px">Der letzte Einkauf reicht bis Sonntag. Plant ihr die nächste Woche schon, kommen deren Gerichte bis zum nächsten Einkauf mit auf die Liste. <button class="verweis" data-aktion="woche" data-schritt="7">Nächste Woche planen</button></p>` : ""}
        ${frei}
        <button class="knopf zweit breit v" data-aktion="tour-neu" ${touren.length >= 7 ? "disabled" : ""}>${symbol("plus")} ${touren.length ? "Weiterer Einkauf" : "Einkauf planen"}</button>
      </div></section>`;
  }

  _aufgabenHtml() {
    const aufgaben = this._woche.aufgaben;
    const zeile = (a) => {
        const k = `data-schluessel="${esc(a.schluessel)}" data-titel="${esc(a.titel)}" data-woche="${a.woche}"`;
        return `
        <div class="aufgabe ${a.erledigt ? "erledigt" : ""}">
          <label><input class="haken" type="checkbox" data-aktion="erledigt" ${k} ${a.erledigt ? "checked" : ""}>
            <span><span class="titel">${esc(a.titel)}</span> <span class="wann v">${a.uebertrag ? `KW ${kalenderwoche(a.datum)}` : wochentag(a.datum)}</span>${a.lang ? `<span class="marke v">selten</span>` : ""}</span></label>
          <div class="schilder">${this._personen
            .map((p) => this._schild(p.name, a.person === p.id, `data-aktion="aufgabe-person" data-person="${esc(p.id)}" ${k}`, `aufgabe|${a.schluessel}|${p.id}`))
            .join("")}</div>
        </div>`;
      };
    const liegen = aufgaben.filter((a) => a.uebertrag);
    const neu = aufgaben.filter((a) => !a.uebertrag);
    const zeilen = liegen.length
      ? `<div class="abschnitt v">Liegen geblieben</div>${liegen.map(zeile).join("")}
         <div class="abschnitt v">Diese Woche</div>${neu.length ? neu.map(zeile).join("") : `<p class="hinweis">Keine Termine im Putzplan-Kalender.</p>`}`
      : neu.map(zeile).join("");
    const offen = aufgaben.filter((a) => !a.person).length;
    const erledigt = aufgaben.filter((a) => a.erledigt).length;
    return `
      <section class="bon"><div class="innen">
        <div class="kopfzeile v"><span>Putzen</span><span>KW ${kalenderwoche(this._woche.start)}</span></div>
        ${aufgaben.length ? zeilen : `<p class="hinweis">Keine Termine im Putzplan-Kalender in dieser Woche.</p>`}
        ${liegen.length ? `<p class="hinweis">Liegen gebliebenes rutscht weiter, bis es abgehakt ist oder wieder im Kalender steht.</p>` : ""}
        ${aufgaben.length ? `<div class="summe v"><span>${offen ? "Noch frei" : "Alles verteilt"}</span><span>${offen || `${erledigt}/${aufgaben.length} erledigt`}</span></div>` : ""}
      </div></section>`;
  }

  _tagHtml(iso, istHeute) {
    const tag = this._woche.tage[iso];
    const termine = this._woche.termine[iso] || [];
    const rezept = tag.art === "gericht" ? this._rezept(tag.rezept_id) : null;
    const d = `data-datum="${iso}"`;
    const vorbei = iso < this._basis.heute && !this._aufgeklappt.has(iso);
    const essen = rezept
      ? `<span class="wert">${esc(rezept.name)}</span>`
      : tag.art === "gericht"
        ? `<span class="wert">Gericht fehlt</span>`
        : tag.art !== "leer"
          ? `<span class="wert">${ART[tag.art]}</span>`
          : `<span class="wert leer-wert">wählen</span>`;
    return `
      ${vorbei ? `<section class="bon"><div class="innen" style="padding:4px 14px 6px"><button class="kurz" data-aktion="aufklappen" ${d} aria-label="${wochentag(iso)} bearbeiten">
          <span class="v leise">${wochentag(iso)} ${datumKurz(iso)}</span><span class="pkt"></span>${essen}${symbol("chevron-down")}</button></div></section>` : `
      <section class="bon ${istHeute ? "heute-bon" : ""}">
        ${istHeute ? `<div class="band v"><span>Heute</span><span>${wochentag(iso)} ${datumKurz(iso)}</span></div>` : ""}
        <div class="innen">
          ${istHeute ? "" : `<div class="kopfzeile v"><span>${wochentag(iso)} ${datumKurz(iso)}</span></div>`}
          ${
            termine.length
              ? `<ul class="termine">${termine.map((t) => `<li><b>${esc(t.zeit || "ganztägig")}</b> ${esc(t.titel)} · ${esc(t.person)}</li>`).join("")}</ul>`
              : ""
          }
          <div class="zeile">
            <button class="zeile zeilenknopf" data-aktion="rezept-waehlen" ${d}><span class="v leise">Essen</span><span class="pkt"></span>${essen}</button>
            ${rezept ? `<button class="symbol" data-aktion="rezept-ansehen" data-id="${esc(rezept.id)}" ${d} aria-label="Rezept ansehen">${symbol("book-open-variant")}</button>` : ""}
          </div>
          <div class="zeile" style="justify-content:flex-end"><div class="schilder">${["reste", "auswaerts", "frei"]
            .map((a) => this._schild(ART[a], tag.art === a, `data-aktion="art" data-art="${a}" ${d}`, `art|${iso}|${a}`))
            .join("")}</div></div>
          ${
            tag.art === "gericht"
              ? `<div class="zeile"><span class="v">Portionen</span><span class="pkt"></span>
                   <button class="quadrat" data-aktion="portionen" data-schritt="-1" ${d} aria-label="Eine Portion weniger">${symbol("minus")}</button>
                   <span class="zahl">${tag.portionen}</span>
                   <button class="quadrat" data-aktion="portionen" data-schritt="1" ${d} aria-label="Eine Portion mehr">${symbol("plus")}</button></div>
                 <div class="personen"><span class="v">Kocht</span><div class="schilder">${this._mitZusammen
                   .map((p) => this._schild(p.name, tag.koch === p.id, `data-aktion="koch" data-person="${esc(p.id)}" ${d}`, `koch|${iso}|${p.id}`))
                   .join("")}</div></div>`
              : ""
          }
          ${tag.einkauf ? `<div class="zeile"><span class="v">Einkauf</span><span class="pkt"></span><span class="schild an v">${esc(this._personName(tag.einkauf))}</span></div>` : ""}
        </div>
      </section>`}`;
  }

  _einkaufHtml() {
    if (this._liste === null) return `<section class="bon"><div class="innen"><p class="hinweis">Einkaufsliste lädt …</p></div></section>`;
    const offen = this._liste.filter((p) => p.status !== "completed");
    const erledigt = this._liste.filter((p) => p.status === "completed");
    const zeile = (p) => `
      <div class="posten ${p.status === "completed" ? "erledigt" : ""}">
        <label><input class="haken" type="checkbox" data-aktion="posten-haken" data-uid="${esc(p.uid)}" ${p.status === "completed" ? "checked" : ""}>
          <span><span class="titel">${esc(p.summary)}</span>${
            p.description ? `<small>${p.description.split(",").map((g) => g.trim()).filter(Boolean).map((g) => `<span class="marke v">${esc(g)}</span>`).join("")}</small>` : ""
          }</span></label>
        <button class="symbol" data-aktion="posten-weg" data-uid="${esc(p.uid)}" aria-label="${esc(p.summary)} löschen">${symbol("close")}</button>
      </div>`;
    const vorrat = this._basis.einstellungen.vorrat || [];
    const knapp = new Set(offen.map((p) => artikel(p.summary)));
    const kacheln = vorrat
      .map((v) => {
        const k = knapp.has(artikel(v));
        return `<button class="schild ${k ? "an" : ""}" data-aktion="vorrat" data-name="${esc(v)}" aria-pressed="${k}">${esc(v)}${k ? `&nbsp;<span class="v">knapp</span>` : ""}</button>`;
      })
      .join("");
    const anzahlKnapp = vorrat.filter((v) => knapp.has(artikel(v))).length;
    return `
      <div class="raster">
      <section class="bon"><div class="innen">
        <div class="kopfzeile v"><span>Vorrat</span><span>${anzahlKnapp ? `${anzahlKnapp} knapp` : "alles da"}</span></div>
        ${
          vorrat.length
            ? `<div class="schilder vorrat">${kacheln}</div><p class="hinweis">Antippen, wenn etwas knapp wird: Es kommt auf die Einkaufsliste. Abhaken im Laden macht es wieder „da“.</p>`
            : `<p class="hinweis">Noch kein Vorrat. In den Einstellungen eintragen, was ihr immer im Haus habt.</p>`
        }
      </div></section>
      <section class="bon"><div class="innen">
        <div class="kopfzeile v"><span>Einkaufsliste</span><span>${offen.length} offen</span></div>
        <div class="neu"><input id="neu-posten" placeholder="Was fehlt noch?" value="${esc(this._neuText)}" data-eingabe="neu" enterkeyhint="done" aria-label="Neuer Posten">
          <button class="knopf v" data-aktion="posten-neu" aria-label="Hinzufügen">${symbol("plus")}</button></div>
        ${offen.length ? offen.map(zeile).join("") : `<p class="hinweis">Nichts offen. Zutaten kommen über „Zutaten auf die Liste“ beim Einkaufstag dazu, Einzelnes hier oben.</p>`}
        ${
          erledigt.length
            ? `<div class="abschnitt v">Im Wagen (${erledigt.length})</div>${erledigt.map(zeile).join("")}
               <button class="knopf zweit breit v" data-aktion="erledigte-weg">${symbol("delete-sweep-outline")} Erledigte löschen</button>`
            : ""
        }
        <div class="summe v"><span>Posten</span><span>${this._liste.length}</span></div>
      </div></section>
      </div>`;
  }

  // Kategorien in der Reihenfolge der Einstellungen, dann sonst vergebene, zuletzt „Ohne Kategorie“ ("").
  _kategorien() {
    const liste = [...(this._basis.einstellungen.kategorien || [])];
    const benutzt = [...new Set(this._basis.rezepte.map((r) => r.kategorie || ""))];
    benutzt.filter((k) => k && !liste.includes(k)).sort().forEach((k) => liste.push(k));
    if (benutzt.includes("")) liste.push("");
    return liste;
  }

  _kategorieName(k) {
    return k || "Ohne Kategorie";
  }

  // Suche im Namen und in den Zutaten („Hack“ findet alles mit Hackfleisch).
  _rezeptTreffer() {
    const s = this._suche.trim().toLowerCase();
    return this._basis.rezepte.filter(
      (r) =>
        (!s || r.name.toLowerCase().includes(s) || r.zutaten.some((z) => (z.name || z.text || "").toLowerCase().includes(s))) &&
        (this._filter === null || (r.kategorie || "") === this._filter),
    );
  }

  _filterHtml() {
    const anzahl = (k) => this._basis.rezepte.filter((r) => (r.kategorie || "") === k).length;
    const kategorien = this._kategorien().filter((k) => anzahl(k));
    if (kategorien.length < 2) return "";
    return `<div class="schilder" style="justify-content:flex-start;margin-bottom:8px">${kategorien
      .map((k) => this._schild(`${this._kategorieName(k)} ${anzahl(k)}`, this._filter === k, `data-aktion="filter" data-kategorie="${esc(k)}"`))
      .join("")}</div>`;
  }

  _rezeptListeHtml(aktion) {
    const treffer = this._rezeptTreffer();
    if (!this._basis.rezepte.length) return `<p class="hinweis">Noch keine Rezepte. Leg eins an oder importiere per Link.</p>`;
    if (!treffer.length) return `<p class="hinweis">Nichts gefunden.</p>`;
    const eintrag = (r) => `
        <button class="eintrag" data-aktion="${aktion}" data-id="${esc(r.id)}">
          ${r.bild ? `<img src="${esc(r.bild)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ""}
          <span><span class="titel">${esc(r.name)}</span>
          <small>${r.zuletzt_gekocht ? `zuletzt ${datumKurz(r.zuletzt_gekocht)}${r.zuletzt_gekocht.slice(2, 4)}` : "noch nie geplant"}</small></span>
        </button>`;
    return this._kategorien()
      .map((k) => {
        const gruppe = treffer.filter((r) => (r.kategorie || "") === k);
        return gruppe.length
          ? `<div class="gruppe v"><span>${esc(this._kategorieName(k))}</span><span>${gruppe.length}</span></div>${gruppe.map(eintrag).join("")}`
          : "";
      })
      .join("");
  }

  _kategorieAuswahl(name, wert, leer = "– ohne –") {
    const liste = [...(this._basis.einstellungen.kategorien || [])];
    if (wert && !liste.includes(wert)) liste.push(wert);
    return `<select name="${name}"><option value="">${leer}</option>${liste
      .map((k) => `<option value="${esc(k)}" ${k === wert ? "selected" : ""}>${esc(k)}</option>`)
      .join("")}</select>`;
  }

  _rezepteHtml() {
    return `
      <div class="werkzeug">
        <button class="knopf v" data-aktion="rezept-neu">${symbol("plus")} Neues Rezept</button>
        <button class="knopf zweit v" data-aktion="import-oeffnen">${symbol("link-variant")} Per Link</button>
      </div>
      <section class="bon"><div class="innen">
        <input class="suche" type="search" placeholder="Rezept suchen" value="${esc(this._suche)}" data-eingabe="suche" aria-label="Rezept suchen">
        ${this._filterHtml()}
        <div class="liste" id="rezeptliste">${this._rezeptListeHtml("rezept-ansehen")}</div>
        <div class="summe v"><span>Rezepte</span><span>${this._basis.rezepte.length}</span></div>
      </div></section>`;
  }

  _kalenderAuswahl(name, wert) {
    const kalender = Object.keys(this._hass.states).filter((e) => e.startsWith("calendar.")).sort();
    return `<select name="${name}"><option value="">– keiner –</option>${kalender
      .map((k) => `<option value="${esc(k)}" ${k === wert ? "selected" : ""}>${esc(this._hass.states[k].attributes.friendly_name || k)}</option>`)
      .join("")}</select>`;
  }

  _einstellungenHtml() {
    const e = this._basis.einstellungen;
    const personen = [...e.personen, { id: "", name: "", kalender: "" }];
    return `
      <form id="einstellungen" class="bon" onsubmit="return false"><div class="innen">
        <div class="abschnitt v">Personen</div>
        ${personen
          .map(
            (p, i) => `
          <input type="hidden" name="id${i}" value="${esc(p.id)}">
          <label class="feld">${p.id ? "Name" : "Weitere Person (optional)"}<input name="name${i}" value="${esc(p.name)}"></label>
          <label class="feld">Kalender${this._kalenderAuswahl(`kalender${i}`, p.kalender)}</label>`,
          )
          .join("")}
        <p class="hinweis">Name leeren entfernt die Person.</p>
        <div class="abschnitt v">Putzplan</div>
        <label class="feld">Kalender${this._kalenderAuswahl("putzplan", e.putzplan)}</label>
        <div class="abschnitt v">Essen</div>
        <label class="feld">Standardportionen<input name="standard_portionen" type="number" min="1" max="50" value="${esc(e.standard_portionen)}"></label>
        <label class="feld">Vorrat: was ihr immer im Haus habt, ein Artikel je Zeile. Steht im Einkauf als Kachel; als Zutat wird es beim Übertragen abgewählt<textarea name="vorrat">${esc(e.vorrat.join("\n"))}</textarea></label>
        <label class="feld">Kategorien der Rezepte (eine je Zeile, in dieser Reihenfolge)<textarea name="kategorien">${esc((e.kategorien || []).join("\n"))}</textarea></label>
        <div class="abschnitt v">Einkaufsliste</div>
        <label class="feld">Abteilungen in der Reihenfolge eures Wegs durch den Markt, je Zeile „Abteilung: Begriff, Begriff“. Was nirgends passt, steht am Ende.<textarea name="abteilungen" rows="12">${esc(
          (e.abteilungen || []).map((a) => `${a.name}: ${a.begriffe.join(", ")}`).join("\n"),
        )}</textarea></label>
        <button class="knopf breit v" data-aktion="einstellungen-speichern" data-anzahl="${personen.length}">Speichern</button>
      </div></form>`;
  }

  // ---------- Dialoge ----------

  _dialogHtml() {
    const d = this._dialog;
    let kopf = "", inhalt = "", fuss = "";
    if (d.typ === "auswahl") {
      kopf = `Gericht für ${wochentag(d.datum)} ${datumKurz(d.datum)}`;
      inhalt = `<input class="suche" type="search" placeholder="Rezept suchen" value="${esc(this._suche)}" data-eingabe="suche" data-modus="auswahl" aria-label="Rezept suchen">
        ${this._filterHtml()}
        <div class="liste" id="rezeptliste">${this._rezeptListeHtml("auswahl-rezept")}</div>`;
      fuss = `${this._woche.tage[d.datum]?.rezept_id ? `<button class="knopf gefahr v" data-aktion="art" data-art="gericht" data-datum="${d.datum}" data-leeren="1">Gericht entfernen</button>` : ""}
        <button class="knopf zweit v" data-aktion="dialog-zu">Abbrechen</button>`;
    } else if (d.typ === "ansicht") {
      const r = this._rezept(d.id);
      if (!r) return "";
      const faktor = d.portionen ? d.portionen / r.portionen : 1;
      const portionen = d.portionen || r.portionen;
      kopf = esc(r.name);
      inhalt = `
        ${r.bild ? `<img class="bild" src="${esc(r.bild)}" alt="" referrerpolicy="no-referrer">` : ""}
        <h3 class="v">Zutaten für ${portionen} Portion${portionen === 1 ? "" : "en"}</h3>
        <ul>${r.zutaten
          .map((z) => `<li>${z.menge == null ? esc(z.text) : esc(`${zahlText(z.menge * faktor)} ${z.einheit} ${z.name}`.replace(/\s+/g, " "))}</li>`)
          .join("")}</ul>
        ${r.zubereitung ? `<h3 class="v">Zubereitung</h3><div class="zubereitung">${esc(r.zubereitung)}</div>` : ""}
        ${r.quelle ? `<p><a href="${esc(r.quelle)}" target="_blank" rel="noopener noreferrer">Original öffnen</a></p>` : ""}`;
      fuss = `<button class="knopf zweit v" data-aktion="rezept-bearbeiten" data-id="${esc(r.id)}">Bearbeiten</button>
        <button class="knopf v" data-aktion="dialog-zu">Schließen</button>`;
    } else if (d.typ === "rezept") {
      const r = d.rezept;
      kopf = r.id ? "Rezept bearbeiten" : "Neues Rezept";
      inhalt = `<form id="rezept" onsubmit="return false">
        <label class="feld">Name<input name="name" value="${esc(r.name)}" required></label>
        <label class="feld">Portionen<input name="portionen" type="number" min="1" max="50" value="${esc(r.portionen)}"></label>
        <label class="feld">Zutaten (eine je Zeile, z. B. „200 g Mehl“)<textarea name="zutaten" rows="8">${esc(r.zutaten.map((z) => z.text).join("\n"))}</textarea></label>
        <label class="feld">Zubereitung<textarea name="zubereitung" rows="8">${esc(r.zubereitung)}</textarea></label>
        <label class="feld">Kategorie${this._kategorieAuswahl("kategorie", r.kategorie || "")}</label>
        <label class="feld">Bild (Link)<input name="bild" value="${esc(r.bild)}"></label>
        <label class="feld">Quelle (Link)<input name="quelle" value="${esc(r.quelle)}"></label>
      </form>`;
      fuss = `${r.id ? `<button class="knopf gefahr v" data-aktion="rezept-loeschen" data-id="${esc(r.id)}">Löschen</button>` : ""}
        <button class="knopf zweit v" data-aktion="dialog-zu">Abbrechen</button>
        <button class="knopf v" data-aktion="rezept-speichern">Speichern</button>`;
    } else if (d.typ === "import") {
      kopf = "Rezepte per Link importieren";
      inhalt = d.ergebnisse
        ? `<div class="liste">${d.ergebnisse
            .map((e) =>
              e.ok
                ? `<button class="eintrag" data-aktion="rezept-ansehen" data-id="${esc(e.id)}"><span class="ok">${symbol("check")}</span><span><span class="titel">${esc(e.name)}</span><small>${esc(e.link)}</small></span></button>`
                : `<div class="eintrag"><span class="fehler">${symbol("alert-circle-outline")}</span><span><span class="titel">${esc(e.fehler)}</span><small>${esc(e.link)}</small></span></div>`,
            )
            .join("")}</div><p class="hinweis">Antippen zum Prüfen. Mengen und Zutaten am besten einmal ansehen.</p>`
        : `<label class="feld">Ein Link je Zeile, zum Beispiel von Chefkoch, Lecker oder Kitchen Stories
             <textarea id="links" rows="8" placeholder="https://www.chefkoch.de/rezepte/…"></textarea></label>
           <label class="feld">Kategorie für alle<span id="import-kategorie">${this._kategorieAuswahl("kategorie", this._filter || "")}</span></label>`;
      fuss = d.ergebnisse
        ? `<button class="knopf zweit v" data-aktion="import-oeffnen">Weitere Links</button><button class="knopf v" data-aktion="dialog-zu">Fertig</button>`
        : `<button class="knopf zweit v" data-aktion="dialog-zu">Abbrechen</button>
           <button class="knopf v" data-aktion="import-starten" ${d.laeuft ? "disabled" : ""}>${d.laeuft ? "Lädt …" : "Importieren"}</button>`;
    } else if (d.typ === "einkauf") {
      const v = d.vorschau;
      const gewaehlt = d.auswahl.size;
      kopf = `Einkauf ${wochentag(v.von)} ${datumKurz(v.von)}`;
      inhalt = `<p class="hinweis" style="margin-top:0">Zutaten der Gerichte von ${wochentag(v.von)} ${datumKurz(v.von)} bis ${wochentag(v.bis)} ${datumKurz(v.bis)}${
        v.gerichte.length ? `: ${esc(v.gerichte.join(", "))}` : ""
      }. Abhaken, was mit soll; Vorrat ist abgewählt.</p>
        ${
          v.posten.length
            ? v.posten
                .map(
                  (p, i) => `<div class="posten"><label><input class="haken" type="checkbox" data-aktion="einkauf-haken" data-index="${i}" ${d.auswahl.has(i) ? "checked" : ""}>
                    <span><span class="titel">${esc(p.text)}</span>${p.vorrat ? ` <span class="marke v">Vorrat</span>` : ""}<small>${esc(p.gerichte.join(", "))}</small></span></label></div>`,
                )
                .join("")
            : `<p>Bis zum nächsten Einkaufstag ist kein Gericht mit Rezept geplant. Erst Gerichte wählen, dann kommen ihre Zutaten hierher.</p>`
        }`;
      fuss = `<button class="knopf zweit v" data-aktion="dialog-zu">Abbrechen</button>
        <button class="knopf v" data-aktion="einkauf-uebernehmen" ${gewaehlt ? "" : "disabled"}>${gewaehlt} auf die Liste</button>`;
    }
    return `<div class="schleier" data-aktion="schleier"><div class="dialog" role="dialog" aria-modal="true" aria-label="${esc(kopf)}">
      <header><h2 class="v">${kopf}</h2><button class="symbol" data-aktion="dialog-zu" aria-label="Schließen">${symbol("close")}</button></header>
      <div class="inhalt">${inhalt}</div><footer>${fuss}</footer></div></div>`;
  }

  // ---------- Bedienung ----------

  _eingabe(e) {
    const ziel = e.target;
    if (ziel.dataset?.eingabe === "suche") {
      this._suche = ziel.value;
      const liste = this.shadowRoot.getElementById("rezeptliste");
      if (liste) liste.innerHTML = this._rezeptListeHtml(ziel.dataset.modus === "auswahl" ? "auswahl-rezept" : "rezept-ansehen");
    } else if (ziel.dataset?.eingabe === "neu") {
      this._neuText = ziel.value;
    }
  }

  async _aenderung(e) {
    const ziel = e.target;
    const aktion = ziel.dataset?.aktion;
    if (aktion === "erledigt") {
      await this._aufgabe(ziel.dataset, { erledigt: ziel.checked }).catch(() => {});
    } else if (aktion === "einkauf-haken") {
      const i = Number(ziel.dataset.index);
      ziel.checked ? this._dialog.auswahl.add(i) : this._dialog.auswahl.delete(i);
      this._zeichnen();
    } else if (aktion === "posten-haken") {
      await this._todo("update_item", { item: ziel.dataset.uid, status: ziel.checked ? "completed" : "needs_action" });
    }
  }

  async _tag(datum, felder) {
    const { einkaeufe, ...tag } = await this._ws("tag", { datum, ...felder });
    this._woche.tage[datum] = tag;
    if (einkaeufe) this._woche.einkaeufe = einkaeufe;
    this._zeichnen();
  }

  async _aufgabe(daten, felder) {
    const neu = await this._ws("aufgabe", { start: daten.woche || this._woche.start, schluessel: daten.schluessel, titel: daten.titel, ...felder });
    const eintrag = this._woche.aufgaben.find((a) => a.schluessel === daten.schluessel);
    if (eintrag) Object.assign(eintrag, { person: neu.person, erledigt: neu.erledigt });
    this._zeichnen();
  }

  _formular(id) {
    return Object.fromEntries(new FormData(this.shadowRoot.getElementById(id)).entries());
  }

  async _klick(e) {
    const knopf = e.target.closest("[data-aktion]");
    if (!knopf || knopf.tagName === "INPUT") return;
    const a = knopf.dataset.aktion;
    const daten = knopf.dataset;
    const tag = daten.datum ? this._woche.tage[daten.datum] : null;
    try {
      switch (a) {
        case "menue":
          this.dispatchEvent(new Event("hass-toggle-menu", { bubbles: true, composed: true }));
          break;
        case "reiter":
          this._reiter = daten.reiter;
          this._suche = "";
          this._filter = null;
          if (this._reiter === "einkauf") this._listeAnmelden();
          else this._listeAbmelden();
          this._zeichnen();
          break;
        case "aufklappen":
          this._aufgeklappt.add(daten.datum);
          this._zeichnen();
          break;
        case "woche":
          this._start = isoPlus(this._start, Number(daten.schritt));
          await this._wocheLaden();
          break;
        case "woche-heute":
          this._start = this._basis.wochenstart;
          await this._wocheLaden();
          break;
        case "art":
          if (daten.leeren) this._dialog = null;
          this._frisch = `art|${daten.datum}|${daten.art}`;
          await this._tag(daten.datum, { art: tag.art === daten.art || daten.leeren ? "leer" : daten.art });
          break;
        case "portionen":
          await this._tag(daten.datum, { portionen: Math.max(1, tag.portionen + Number(daten.schritt)) });
          break;
        case "tour-neu": {
          const tage = Object.keys(this._woche.tage).sort();
          const belegt = new Set(this._woche.einkaeufe.touren.map((t) => t.datum));
          const ab = tage.some((iso) => iso >= this._basis.heute) ? this._basis.heute : tage[0];
          const datum = tage.find((iso) => iso >= ab && !belegt.has(iso)) || tage.find((iso) => !belegt.has(iso));
          if (!datum) break;
          const ich = (this._hass.user?.name || "").toLowerCase();
          const person = (this._personen.find((p) => p.name.toLowerCase() === ich) || this._personen[0])?.id;
          this._frisch = `tour-tag|${datum}`;
          await this._tag(datum, { einkauf: person });
          break;
        }
        case "tour-tag": {
          if (daten.alt === daten.datum) break;
          const person = this._woche.tage[daten.alt].einkauf;
          this._frisch = `tour-tag|${daten.datum}`;
          await this._tag(daten.datum, { einkauf: person });
          await this._tag(daten.alt, { einkauf: null });
          break;
        }
        case "tour-person":
          this._frisch = `tour-person|${daten.datum}|${daten.person}`;
          await this._tag(daten.datum, { einkauf: daten.person });
          break;
        case "tour-weg":
          await this._tag(daten.datum, { einkauf: null });
          break;
        case "koch":
          this._frisch = `${a}|${daten.datum}|${daten.person}`;
          await this._tag(daten.datum, { [a]: tag[a] === daten.person ? null : daten.person });
          break;
        case "rezept-waehlen":
          this._suche = "";
          this._filter = null;
          this._dialog = { typ: "auswahl", datum: daten.datum };
          this._zeichnen();
          break;
        case "auswahl-rezept": {
          const datum = this._dialog.datum;
          this._dialog = null;
          await this._tag(datum, { rezept_id: daten.id });
          break;
        }
        case "rezept-ansehen":
          this._dialog = { typ: "ansicht", id: daten.id, portionen: tag ? tag.portionen : null };
          this._zeichnen();
          break;
        case "rezept-neu":
          this._dialog = { typ: "rezept", rezept: { id: null, name: "", portionen: this._basis.einstellungen.standard_portionen, zutaten: [], zubereitung: "", kategorie: this._filter || "", bild: "", quelle: "" } };
          this._zeichnen();
          break;
        case "rezept-bearbeiten":
          this._dialog = { typ: "rezept", rezept: structuredClone(this._rezept(daten.id)) };
          this._zeichnen();
          break;
        case "rezept-speichern": {
          const f = this._formular("rezept");
          const rezept = await this._ws("rezept_speichern", { rezept: { ...f, id: this._dialog.rezept.id } });
          await this._basisNeu();
          this._dialog = { typ: "ansicht", id: rezept.id, portionen: null };
          this._zeichnen();
          this._melden("Rezept gespeichert");
          break;
        }
        case "rezept-loeschen":
          if (!confirm("Rezept löschen? Tage, an denen es geplant ist, werden leer.")) break;
          await this._ws("rezept_loeschen", { rezept_id: daten.id });
          this._dialog = null;
          await this._basisNeu();
          await this._wocheLaden();
          this._melden("Rezept gelöscht");
          break;
        case "import-oeffnen":
          this._dialog = { typ: "import" };
          this._zeichnen();
          break;
        case "import-starten": {
          const links = this.shadowRoot.getElementById("links").value.split(/\s+/).filter((l) => l.startsWith("http"));
          const kategorie = this.shadowRoot.querySelector("#import-kategorie select")?.value || "";
          if (!links.length) {
            this._melden("Keine Links gefunden");
            break;
          }
          this._dialog.laeuft = true;
          this._zeichnen();
          try {
            const { ergebnisse } = await this._ws("rezepte_importieren", { links, kategorie });
            await this._basisNeu();
            this._dialog = { typ: "import", ergebnisse };
          } finally {
            if (this._dialog) this._dialog.laeuft = false;
          }
          this._zeichnen();
          break;
        }
        case "filter":
          this._filter = this._filter === daten.kategorie ? null : daten.kategorie;
          this._zeichnen();
          break;
        case "einkauf-vorschau": {
          const vorschau = await this._ws("einkauf_vorschau", { datum: daten.datum });
          const auswahl = new Set(vorschau.posten.map((p, i) => (p.vorrat ? null : i)).filter((i) => i !== null));
          this._dialog = { typ: "einkauf", vorschau, auswahl };
          this._zeichnen();
          break;
        }
        case "einkauf-uebernehmen": {
          const posten = this._dialog.vorschau.posten.filter((p, i) => this._dialog.auswahl.has(i)).map((p) => ({ text: p.text, gerichte: p.gerichte }));
          const { neu } = await this._ws("einkauf_uebernehmen", { posten });
          this._dialog = null;
          this._zeichnen();
          this._melden(neu === posten.length ? `${neu} Posten auf der Einkaufsliste` : `${neu} neu, ${posten.length - neu} standen schon drauf`);
          break;
        }
        case "posten-neu":
          await this._postenNeu();
          break;
        case "vorrat": {
          const offen = (this._liste || []).filter((p) => p.status !== "completed" && artikel(p.summary) === artikel(daten.name));
          if (offen.length) await this._todo("remove_item", { item: offen.map((p) => p.uid) });
          else await this._todo("add_item", { item: daten.name, description: "Vorrat" });
          break;
        }
        case "posten-weg":
          await this._todo("remove_item", { item: [daten.uid] });
          break;
        case "erledigte-weg":
          await this._todo("remove_completed_items", {});
          break;
        case "einstellungen-speichern": {
          const f = this._formular("einstellungen");
          const personen = [];
          for (let i = 0; i < Number(daten.anzahl); i++) {
            if ((f[`name${i}`] || "").trim()) personen.push({ id: f[`id${i}`] || null, name: f[`name${i}`], kalender: f[`kalender${i}`] });
          }
          const einstellungen = await this._ws("einstellungen", {
            einstellungen: { personen, putzplan: f.putzplan, vorrat: f.vorrat, standard_portionen: f.standard_portionen, kategorien: f.kategorien, abteilungen: f.abteilungen },
          });
          this._basis.einstellungen = einstellungen;
          await this._wocheLaden();
          this._melden("Einstellungen gespeichert");
          break;
        }
        case "schleier":
          if (e.target === knopf) {
            this._dialog = null;
            this._zeichnen();
          }
          break;
        case "dialog-zu":
          this._dialog = null;
          this._zeichnen();
          break;
        case "aufgabe-person": {
          const eintrag = this._woche.aufgaben.find((x) => x.schluessel === daten.schluessel);
          this._frisch = `aufgabe|${daten.schluessel}|${daten.person}`;
          await this._aufgabe(daten, { person: eintrag && eintrag.person === daten.person ? null : daten.person });
          break;
        }
      }
    } catch (fehler) {
      // Meldung kam schon über _ws; hier nur nicht weiterwerfen
    }
  }
}

customElements.define("wochenplan-panel", WochenplanPanel);
