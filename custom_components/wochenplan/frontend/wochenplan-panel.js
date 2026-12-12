// Planungsseite des Wochenplans. Ohne Build-Schritt und ohne Bibliotheken:
// ein Web Component, das bei jeder Änderung neu zeichnet. Ausgelegt fürs Handy, am PC mehrspaltig.

const ZUSAMMEN = "zusammen";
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

const STIL = `
:host { display:block; min-height:100vh; background:var(--primary-background-color); color:var(--primary-text-color);
  font-family:var(--ha-font-family-body, Roboto, sans-serif); -webkit-tap-highlight-color:transparent; }
* { box-sizing:border-box; }
button, input, textarea, select { font:inherit; color:inherit; }
.leiste { position:sticky; top:0; z-index:3; display:flex; align-items:center; gap:4px; height:56px; padding:0 8px;
  background:var(--app-header-background-color, var(--primary-color)); color:var(--app-header-text-color, #fff); }
.leiste h1 { margin:0 0 0 8px; font-size:20px; font-weight:400; }
.symbol { background:none; border:0; padding:8px; border-radius:50%; cursor:pointer; display:flex; }
.reiter { position:sticky; top:56px; z-index:3; display:flex;
  background:var(--app-header-background-color, var(--primary-color)); color:var(--app-header-text-color, #fff); }
.reiter button { flex:1; padding:12px 4px; background:none; border:0; border-bottom:3px solid transparent; opacity:.75; cursor:pointer; }
.reiter button.aktiv { opacity:1; border-bottom-color:currentColor; }
main { padding:12px; max-width:1280px; margin:0 auto 80px; }
.raster { display:grid; gap:12px; grid-template-columns:1fr; }
@media (min-width:900px) { .raster { grid-template-columns:repeat(auto-fill, minmax(330px, 1fr)); } }
.karte { background:var(--card-background-color, #fff); border:1px solid var(--divider-color);
  border-radius:var(--ha-card-border-radius, 12px); padding:12px; }
.karte h2 { font-size:16px; margin:0 0 8px; }
.heute { border:2px solid var(--primary-color); }
.wochenkopf { display:flex; align-items:center; justify-content:space-between; margin-bottom:12px; }
.wochenkopf div { text-align:center; } .wochenkopf small { display:block; color:var(--secondary-text-color); }
.pfeil { width:44px; height:44px; border-radius:50%; border:1px solid var(--divider-color); background:var(--card-background-color); font-size:22px; cursor:pointer; }
.tagkopf { display:flex; align-items:center; gap:8px; margin-bottom:6px; font-weight:500; }
.marke { font-size:12px; background:var(--primary-color); color:var(--text-primary-color, #fff); border-radius:10px; padding:1px 8px; }
.termine { list-style:none; margin:0 0 8px; padding:0; font-size:13px; color:var(--secondary-text-color); }
.termine li { padding:2px 0; } .termine b { color:var(--primary-text-color); font-weight:500; }
.zeile { display:flex; align-items:center; gap:8px; margin:8px 0; flex-wrap:wrap; }
.beschriftung { min-width:72px; font-size:13px; color:var(--secondary-text-color); display:flex; align-items:center; gap:4px; }
.chips { display:flex; flex-wrap:wrap; gap:6px; }
.chip { min-height:36px; padding:6px 12px; border-radius:18px; border:1px solid var(--divider-color); background:none; cursor:pointer; font-size:14px; }
.chip.aktiv { background:var(--primary-color); border-color:var(--primary-color); color:var(--text-primary-color, #fff); }
.gericht { flex:1; min-height:44px; text-align:left; padding:8px 12px; border-radius:8px; cursor:pointer;
  border:1px solid var(--divider-color); background:var(--secondary-background-color, transparent); font-weight:500; }
.gericht.leer { font-weight:400; color:var(--secondary-text-color); border-style:dashed; }
.zahl { min-width:28px; text-align:center; font-weight:500; }
.rund { width:36px; height:36px; border-radius:50%; border:1px solid var(--divider-color); background:none; cursor:pointer; font-size:18px; }
.knopf { min-height:40px; padding:8px 16px; border-radius:20px; border:0; cursor:pointer;
  background:var(--primary-color); color:var(--text-primary-color, #fff); font-weight:500; }
.knopf.zweit { background:none; color:var(--primary-color); border:1px solid var(--primary-color); }
.knopf.gefahr { background:none; color:var(--error-color, #db4437); border:1px solid var(--error-color, #db4437); }
.knopf[disabled] { opacity:.5; }
.verweis { background:none; border:0; color:var(--primary-color); cursor:pointer; padding:4px 0; text-decoration:underline; }
.aufgabe { display:flex; flex-direction:column; gap:6px; padding:8px 0; border-top:1px solid var(--divider-color); }
.aufgabe:first-of-type { border-top:0; }
.aufgabe label { display:flex; align-items:center; gap:8px; }
.aufgabe.erledigt span { text-decoration:line-through; color:var(--secondary-text-color); }
input[type=checkbox] { width:22px; height:22px; accent-color:var(--primary-color); }
details summary { cursor:pointer; color:var(--secondary-text-color); padding:6px 0; }
.leise { color:var(--secondary-text-color); font-size:13px; }
.suche { width:100%; min-height:44px; padding:8px 12px; border-radius:8px; border:1px solid var(--divider-color);
  background:var(--card-background-color); margin-bottom:8px; }
.liste { display:flex; flex-direction:column; gap:6px; }
.eintrag { display:flex; gap:10px; align-items:center; width:100%; text-align:left; padding:10px; cursor:pointer;
  border:1px solid var(--divider-color); border-radius:8px; background:var(--card-background-color); }
.eintrag img { width:48px; height:48px; object-fit:cover; border-radius:6px; flex:none; }
.eintrag .titel { font-weight:500; } .eintrag small { display:block; color:var(--secondary-text-color); }
.werkzeug { display:flex; gap:8px; flex-wrap:wrap; margin-bottom:8px; }
.feld { display:flex; flex-direction:column; gap:4px; margin-bottom:12px; font-size:13px; color:var(--secondary-text-color); }
.feld input, .feld textarea, .feld select { min-height:40px; padding:8px; border-radius:8px; border:1px solid var(--divider-color);
  background:var(--card-background-color); font-size:15px; color:var(--primary-text-color); }
.feld textarea { min-height:120px; resize:vertical; }
.schleier { position:fixed; inset:0; z-index:10; background:rgba(0,0,0,.45); display:flex; align-items:flex-end; justify-content:center; }
.dialog { background:var(--card-background-color, #fff); width:100%; max-width:640px; max-height:92vh; display:flex; flex-direction:column;
  border-radius:16px 16px 0 0; }
@media (min-width:700px) { .schleier { align-items:center; } .dialog { border-radius:16px; } }
.dialog header { display:flex; align-items:center; gap:8px; padding:12px 16px; border-bottom:1px solid var(--divider-color); }
.dialog header h2 { flex:1; margin:0; font-size:18px; }
.dialog .inhalt { padding:12px 16px; overflow:auto; }
.dialog footer { display:flex; gap:8px; justify-content:flex-end; padding:12px 16px; border-top:1px solid var(--divider-color); flex-wrap:wrap; }
.posten { display:flex; align-items:flex-start; gap:10px; padding:8px 0; border-bottom:1px solid var(--divider-color); }
.posten small { display:block; color:var(--secondary-text-color); }
.bild { width:100%; max-height:220px; object-fit:cover; border-radius:8px; margin-bottom:8px; }
.zubereitung { white-space:pre-wrap; line-height:1.5; }
.ok { color:var(--success-color, #43a047); } .fehler { color:var(--error-color, #db4437); }
.toast { position:fixed; left:50%; bottom:24px; transform:translateX(-50%); z-index:20; background:#323232; color:#fff;
  padding:12px 20px; border-radius:8px; max-width:90vw; }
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
    this.shadowRoot.addEventListener("click", (e) => this._klick(e));
    this.shadowRoot.addEventListener("change", (e) => this._aenderung(e));
    this.shadowRoot.addEventListener("input", (e) => this._eingabe(e));
  }

  set hass(hass) {
    this._hass = hass;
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
      this.shadowRoot.innerHTML = `<style>${STIL}</style><main><div class="karte">Der Wochenplan antwortet nicht: ${esc(fehler?.message)}</div></main>`;
      return;
    }
    this._start = this._start || this._basis.wochenstart;
    await this._wocheLaden();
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

  // Die Meldung wird direkt eingesetzt, nicht neu gezeichnet: sonst gingen Eingaben in einem offenen Formular verloren.
  _melden(text) {
    this._toast = text;
    let feld = this.shadowRoot.querySelector(".toast");
    if (!feld) {
      feld = document.createElement("div");
      feld.className = "toast";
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
    const reiter = [
      ["woche", "Woche"],
      ["rezepte", "Rezepte"],
      ["einstellungen", "Einstellungen"],
    ];
    let inhalt = "";
    if (this._reiter === "woche") inhalt = this._wocheHtml();
    if (this._reiter === "rezepte") inhalt = this._rezepteHtml();
    if (this._reiter === "einstellungen") inhalt = this._einstellungenHtml();
    this.shadowRoot.innerHTML = `
      <style>${STIL}</style>
      <div class="leiste">
        ${this._narrow ? `<button class="symbol" data-aktion="menue" aria-label="Menü"><ha-icon icon="mdi:menu"></ha-icon></button>` : ""}
        <h1>Wochenplan</h1>
      </div>
      <nav class="reiter">${reiter
        .map(([id, text]) => `<button class="${this._reiter === id ? "aktiv" : ""}" data-aktion="reiter" data-reiter="${id}">${text}</button>`)
        .join("")}</nav>
      <main>${inhalt}</main>
      ${this._dialog ? this._dialogHtml() : ""}
      ${this._toast ? `<div class="toast">${esc(this._toast)}</div>` : ""}`;
  }

  _chip(text, aktiv, daten) {
    return `<button class="chip ${aktiv ? "aktiv" : ""}" ${daten}>${esc(text)}</button>`;
  }

  _wocheHtml() {
    const start = this._woche.start;
    const heute = this._basis.heute;
    const tage = Object.keys(this._woche.tage).sort();
    const nichtAktuell = start !== this._basis.wochenstart;
    return `
      <div class="wochenkopf">
        <button class="pfeil" data-aktion="woche" data-schritt="-7" aria-label="Vorige Woche">‹</button>
        <div><b>KW ${kalenderwoche(start)}</b><small>${datumKurz(start)} – ${datumKurz(isoPlus(start, 6))}</small>
          ${nichtAktuell ? `<button class="verweis" data-aktion="woche-heute">zur aktuellen Woche</button>` : ""}</div>
        <button class="pfeil" data-aktion="woche" data-schritt="7" aria-label="Nächste Woche">›</button>
      </div>
      <div class="raster">
        ${this._aufgabenHtml()}
        ${tage.map((iso) => this._tagHtml(iso, iso === heute)).join("")}
      </div>`;
  }

  _aufgabenHtml() {
    const { lang, woechentlich } = this._woche.aufgaben;
    const zeilen = lang
      .map(
        (a) => `
        <div class="aufgabe ${a.erledigt ? "erledigt" : ""}">
          <label><input type="checkbox" data-aktion="erledigt" data-schluessel="${esc(a.schluessel)}" data-titel="${esc(a.titel)}" ${a.erledigt ? "checked" : ""}>
            <span>${esc(a.titel)}</span></label>
          <div class="chips">${this._personen
            .map((p) =>
              this._chip(p.name, a.person === p.id, `data-aktion="aufgabe-person" data-person="${esc(p.id)}" data-schluessel="${esc(a.schluessel)}" data-titel="${esc(a.titel)}"`),
            )
            .join("")}</div>
        </div>`,
      )
      .join("");
    const offen = lang.filter((a) => !a.person).length;
    return `
      <section class="karte">
        <h2>Putzaufgaben verteilen ${lang.length ? `<span class="leise">(${offen ? `${offen} offen` : "alle verteilt"})</span>` : ""}</h2>
        ${lang.length ? zeilen : `<div class="leise">Keine langen Aufgaben in dieser Woche.</div>`}
        ${
          woechentlich.length
            ? `<details><summary>Wöchentlich (${woechentlich.length})</summary>
                <ul class="termine">${woechentlich.map((a) => `<li><b>${wochentag(a.datum)}</b> ${esc(a.titel)}</li>`).join("")}</ul></details>`
            : ""
        }
      </section>`;
  }

  _tagHtml(iso, istHeute) {
    const tag = this._woche.tage[iso];
    const termine = this._woche.termine[iso] || [];
    const rezept = tag.art === "gericht" ? this._rezept(tag.rezept_id) : null;
    const d = `data-datum="${iso}"`;
    return `
      <section class="karte ${istHeute ? "heute" : ""}">
        <div class="tagkopf">${wochentag(iso)} ${datumKurz(iso)} ${istHeute ? `<span class="marke">heute</span>` : ""}</div>
        ${
          termine.length
            ? `<ul class="termine">${termine
                .map((t) => `<li><b>${esc(t.zeit || "ganztägig")}</b> ${esc(t.titel)} · ${esc(t.person)}</li>`)
                .join("")}</ul>`
            : ""
        }
        <div class="zeile">
          <button class="gericht ${rezept ? "" : "leer"}" data-aktion="rezept-waehlen" ${d}>${
            rezept ? esc(rezept.name) : tag.art === "gericht" ? "Gericht fehlt" : "Gericht wählen"
          }</button>
          ${rezept ? `<button class="symbol" data-aktion="rezept-ansehen" data-id="${esc(rezept.id)}" ${d} aria-label="Rezept ansehen"><ha-icon icon="mdi:book-open-variant"></ha-icon></button>` : ""}
        </div>
        <div class="chips">${["reste", "auswaerts", "frei"]
          .map((a) => this._chip(ART[a], tag.art === a, `data-aktion="art" data-art="${a}" ${d}`))
          .join("")}</div>
        ${
          tag.art === "gericht"
            ? `<div class="zeile"><span class="beschriftung">Portionen</span>
                 <button class="rund" data-aktion="portionen" data-schritt="-1" ${d}>−</button>
                 <span class="zahl">${tag.portionen}</span>
                 <button class="rund" data-aktion="portionen" data-schritt="1" ${d}>+</button></div>
               <div class="zeile"><span class="beschriftung">Kocht</span><div class="chips">${this._mitZusammen
                 .map((p) => this._chip(p.name, tag.koch === p.id, `data-aktion="koch" data-person="${esc(p.id)}" ${d}`))
                 .join("")}</div></div>`
            : ""
        }
        <div class="zeile"><span class="beschriftung">Einkauf</span><div class="chips">${this._mitZusammen
          .map((p) => this._chip(p.name, tag.einkauf === p.id, `data-aktion="einkauf" data-person="${esc(p.id)}" ${d}`))
          .join("")}</div></div>
        ${tag.einkauf ? `<button class="knopf zweit" data-aktion="einkauf-vorschau" ${d}>Einkaufsliste füllen</button>` : ""}
      </section>`;
  }

  _rezeptTreffer() {
    const s = this._suche.trim().toLowerCase();
    return this._basis.rezepte.filter(
      (r) =>
        (!s || r.name.toLowerCase().includes(s) || r.schlagworte.some((w) => w.toLowerCase().includes(s))) &&
        (!this._filter || r.schlagworte.some((w) => w.toLowerCase() === this._filter.toLowerCase())),
    );
  }

  _rezeptListeHtml(aktion) {
    const treffer = this._rezeptTreffer();
    if (!this._basis.rezepte.length) return `<div class="leise">Noch keine Rezepte. Leg eins an oder importiere per Link.</div>`;
    if (!treffer.length) return `<div class="leise">Nichts gefunden.</div>`;
    return treffer
      .map(
        (r) => `
        <button class="eintrag" data-aktion="${aktion}" data-id="${esc(r.id)}">
          ${r.bild ? `<img src="${esc(r.bild)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ""}
          <span><span class="titel">${esc(r.name)}</span>
          <small>${r.zuletzt_gekocht ? `zuletzt ${datumKurz(r.zuletzt_gekocht)}${r.zuletzt_gekocht.slice(2, 4)}` : "noch nie geplant"}${
            r.schlagworte.length ? " · " + esc(r.schlagworte.join(", ")) : ""
          }</small></span>
        </button>`,
      )
      .join("");
  }

  _rezepteHtml() {
    const worte = [...new Set(this._basis.rezepte.flatMap((r) => r.schlagworte.map((w) => w.toLowerCase())))].sort();
    return `
      <div class="werkzeug">
        <button class="knopf" data-aktion="rezept-neu">Neues Rezept</button>
        <button class="knopf zweit" data-aktion="import-oeffnen">Per Link importieren</button>
      </div>
      <input class="suche" type="search" placeholder="Rezept suchen" value="${esc(this._suche)}" data-eingabe="suche">
      ${worte.length ? `<div class="chips" style="margin-bottom:8px">${worte.map((w) => this._chip(w, this._filter === w, `data-aktion="filter" data-wort="${esc(w)}"`)).join("")}</div>` : ""}
      <div class="liste" id="rezeptliste">${this._rezeptListeHtml("rezept-ansehen")}</div>`;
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
      <form id="einstellungen" class="karte" onsubmit="return false">
        <h2>Personen</h2>
        ${personen
          .map(
            (p, i) => `
          <input type="hidden" name="id${i}" value="${esc(p.id)}">
          <label class="feld">${p.id ? "Name" : "Weitere Person (optional)"}<input name="name${i}" value="${esc(p.name)}"></label>
          <label class="feld">Kalender${this._kalenderAuswahl(`kalender${i}`, p.kalender)}</label>`,
          )
          .join("")}
        <p class="leise">Name leeren entfernt die Person.</p>
        <h2>Putzplan</h2>
        <label class="feld">Kalender${this._kalenderAuswahl("putzplan", e.putzplan)}</label>
        <h2>Essen</h2>
        <label class="feld">Standardportionen<input name="standard_portionen" type="number" min="1" max="50" value="${esc(e.standard_portionen)}"></label>
        <label class="feld">Vorrat (eine Zutat je Zeile, kommt nicht auf die Einkaufsliste)<textarea name="vorrat">${esc(e.vorrat.join("\n"))}</textarea></label>
        <button class="knopf" data-aktion="einstellungen-speichern" data-anzahl="${personen.length}">Speichern</button>
      </form>`;
  }

  // ---------- Dialoge ----------

  _dialogHtml() {
    const d = this._dialog;
    let kopf = "", inhalt = "", fuss = "";
    if (d.typ === "auswahl") {
      kopf = `Gericht für ${wochentag(d.datum)} ${datumKurz(d.datum)}`;
      inhalt = `<input class="suche" type="search" placeholder="Rezept suchen" value="${esc(this._suche)}" data-eingabe="suche" data-modus="auswahl">
        <div class="liste" id="rezeptliste">${this._rezeptListeHtml("auswahl-rezept")}</div>`;
      fuss = `${this._woche.tage[d.datum]?.rezept_id ? `<button class="knopf gefahr" data-aktion="art" data-art="gericht" data-datum="${d.datum}" data-leeren="1">Gericht entfernen</button>` : ""}
        <button class="knopf zweit" data-aktion="dialog-zu">Abbrechen</button>`;
    } else if (d.typ === "ansicht") {
      const r = this._rezept(d.id);
      if (!r) return "";
      const faktor = d.portionen ? d.portionen / r.portionen : 1;
      const portionen = d.portionen || r.portionen;
      kopf = esc(r.name);
      inhalt = `
        ${r.bild ? `<img class="bild" src="${esc(r.bild)}" alt="" referrerpolicy="no-referrer">` : ""}
        <h3>Zutaten für ${portionen} Portion${portionen === 1 ? "" : "en"}</h3>
        <ul>${r.zutaten
          .map((z) => `<li>${z.menge == null ? esc(z.text) : esc(`${zahlText(z.menge * faktor)} ${z.einheit} ${z.name}`.replace(/\s+/g, " "))}</li>`)
          .join("")}</ul>
        ${r.zubereitung ? `<h3>Zubereitung</h3><div class="zubereitung">${esc(r.zubereitung)}</div>` : ""}
        ${r.quelle ? `<p><a href="${esc(r.quelle)}" target="_blank" rel="noopener noreferrer">Original öffnen</a></p>` : ""}`;
      fuss = `<button class="knopf zweit" data-aktion="rezept-bearbeiten" data-id="${esc(r.id)}">Bearbeiten</button>
        <button class="knopf" data-aktion="dialog-zu">Schließen</button>`;
    } else if (d.typ === "rezept") {
      const r = d.rezept;
      kopf = r.id ? "Rezept bearbeiten" : "Neues Rezept";
      inhalt = `<form id="rezept" onsubmit="return false">
        <label class="feld">Name<input name="name" value="${esc(r.name)}" required></label>
        <label class="feld">Portionen<input name="portionen" type="number" min="1" max="50" value="${esc(r.portionen)}"></label>
        <label class="feld">Zutaten (eine je Zeile, z. B. „200 g Mehl“)<textarea name="zutaten" rows="8">${esc(r.zutaten.map((z) => z.text).join("\n"))}</textarea></label>
        <label class="feld">Zubereitung<textarea name="zubereitung" rows="8">${esc(r.zubereitung)}</textarea></label>
        <label class="feld">Schlagworte (mit Komma getrennt)<input name="schlagworte" value="${esc(r.schlagworte.join(", "))}"></label>
        <label class="feld">Bild (Link)<input name="bild" value="${esc(r.bild)}"></label>
        <label class="feld">Quelle (Link)<input name="quelle" value="${esc(r.quelle)}"></label>
      </form>`;
      fuss = `${r.id ? `<button class="knopf gefahr" data-aktion="rezept-loeschen" data-id="${esc(r.id)}">Löschen</button>` : ""}
        <button class="knopf zweit" data-aktion="dialog-zu">Abbrechen</button>
        <button class="knopf" data-aktion="rezept-speichern">Speichern</button>`;
    } else if (d.typ === "import") {
      kopf = "Rezepte per Link importieren";
      inhalt = d.ergebnisse
        ? `<div class="liste">${d.ergebnisse
            .map((e) =>
              e.ok
                ? `<button class="eintrag" data-aktion="rezept-ansehen" data-id="${esc(e.id)}"><span class="ok">✓</span><span><span class="titel">${esc(e.name)}</span><small>${esc(e.link)}</small></span></button>`
                : `<div class="eintrag"><span class="fehler">✗</span><span><span class="titel">${esc(e.fehler)}</span><small>${esc(e.link)}</small></span></div>`,
            )
            .join("")}</div><p class="leise">Antippen zum Prüfen. Mengen und Zutaten am besten einmal ansehen.</p>`
        : `<label class="feld">Ein Link je Zeile, zum Beispiel von Chefkoch, Lecker oder Kitchen Stories
             <textarea id="links" rows="8" placeholder="https://www.chefkoch.de/rezepte/…"></textarea></label>`;
      fuss = d.ergebnisse
        ? `<button class="knopf zweit" data-aktion="import-oeffnen">Weitere Links</button><button class="knopf" data-aktion="dialog-zu">Fertig</button>`
        : `<button class="knopf zweit" data-aktion="dialog-zu">Abbrechen</button>
           <button class="knopf" data-aktion="import-starten" ${d.laeuft ? "disabled" : ""}>${d.laeuft ? "Lädt …" : "Importieren"}</button>`;
    } else if (d.typ === "einkauf") {
      const v = d.vorschau;
      const gewaehlt = d.auswahl.size;
      kopf = `Einkauf ${wochentag(v.von)} ${datumKurz(v.von)}`;
      inhalt = `<p class="leise">Für ${wochentag(v.von)} ${datumKurz(v.von)} bis ${wochentag(v.bis)} ${datumKurz(v.bis)}${
        v.gerichte.length ? `: ${esc(v.gerichte.join(", "))}` : ""
      }</p>
        ${
          v.posten.length
            ? v.posten
                .map(
                  (p, i) => `<label class="posten"><input type="checkbox" data-aktion="einkauf-haken" data-index="${i}" ${d.auswahl.has(i) ? "checked" : ""}>
                    <span>${esc(p.text)}${p.vorrat ? ` <span class="leise">(Vorrat)</span>` : ""}<small>${esc(p.gerichte.join(", "))}</small></span></label>`,
                )
                .join("")
            : `<p>In diesem Zeitraum ist kein Gericht mit Rezept geplant.</p>`
        }`;
      fuss = `<button class="knopf zweit" data-aktion="dialog-zu">Abbrechen</button>
        <button class="knopf" data-aktion="einkauf-uebernehmen" ${gewaehlt ? "" : "disabled"}>${gewaehlt} auf die Einkaufsliste</button>`;
    }
    return `<div class="schleier" data-aktion="schleier"><div class="dialog" role="dialog">
      <header><h2>${kopf}</h2><button class="symbol" data-aktion="dialog-zu" aria-label="Schließen"><ha-icon icon="mdi:close"></ha-icon></button></header>
      <div class="inhalt">${inhalt}</div><footer>${fuss}</footer></div></div>`;
  }

  // ---------- Bedienung ----------

  _eingabe(e) {
    const ziel = e.target;
    if (ziel.dataset?.eingabe === "suche") {
      this._suche = ziel.value;
      const liste = this.shadowRoot.getElementById("rezeptliste");
      if (liste) liste.innerHTML = this._rezeptListeHtml(ziel.dataset.modus === "auswahl" ? "auswahl-rezept" : "rezept-ansehen");
    }
  }

  async _aenderung(e) {
    const ziel = e.target;
    const aktion = ziel.dataset?.aktion;
    if (aktion === "erledigt") {
      await this._aufgabe(ziel.dataset, { erledigt: ziel.checked });
    } else if (aktion === "einkauf-haken") {
      const i = Number(ziel.dataset.index);
      ziel.checked ? this._dialog.auswahl.add(i) : this._dialog.auswahl.delete(i);
      this._zeichnen();
    }
  }

  async _tag(datum, felder) {
    const tag = await this._ws("tag", { datum, ...felder });
    this._woche.tage[datum] = tag;
    this._zeichnen();
  }

  async _aufgabe(daten, felder) {
    const neu = await this._ws("aufgabe", { start: this._woche.start, schluessel: daten.schluessel, titel: daten.titel, ...felder });
    const eintrag = this._woche.aufgaben.lang.find((a) => a.schluessel === daten.schluessel);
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
          await this._tag(daten.datum, { art: tag.art === daten.art || daten.leeren ? "leer" : daten.art });
          break;
        case "portionen":
          await this._tag(daten.datum, { portionen: Math.max(1, tag.portionen + Number(daten.schritt)) });
          break;
        case "koch":
        case "einkauf":
          await this._tag(daten.datum, { [a]: tag[a] === daten.person ? null : daten.person });
          break;
        case "rezept-waehlen":
          this._suche = "";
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
          this._dialog = { typ: "rezept", rezept: { id: null, name: "", portionen: this._basis.einstellungen.standard_portionen, zutaten: [], zubereitung: "", schlagworte: [], bild: "", quelle: "" } };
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
          if (!links.length) {
            this._melden("Keine Links gefunden");
            break;
          }
          this._dialog.laeuft = true;
          this._zeichnen();
          try {
            const { ergebnisse } = await this._ws("rezepte_importieren", { links });
            await this._basisNeu();
            this._dialog = { typ: "import", ergebnisse };
          } finally {
            if (this._dialog) this._dialog.laeuft = false;
          }
          this._zeichnen();
          break;
        }
        case "filter":
          this._filter = this._filter === daten.wort ? null : daten.wort;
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
          const posten = this._dialog.vorschau.posten.filter((p, i) => this._dialog.auswahl.has(i)).map((p) => p.text);
          const { neu } = await this._ws("einkauf_uebernehmen", { posten });
          this._dialog = null;
          this._melden(neu === posten.length ? `${neu} Posten auf der Einkaufsliste` : `${neu} neu, ${posten.length - neu} standen schon drauf`);
          break;
        }
        case "einstellungen-speichern": {
          const f = this._formular("einstellungen");
          const personen = [];
          for (let i = 0; i < Number(daten.anzahl); i++) {
            if ((f[`name${i}`] || "").trim()) personen.push({ id: f[`id${i}`] || null, name: f[`name${i}`], kalender: f[`kalender${i}`] });
          }
          const einstellungen = await this._ws("einstellungen", {
            einstellungen: { personen, putzplan: f.putzplan, vorrat: f.vorrat, standard_portionen: f.standard_portionen },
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
          const eintrag = this._woche.aufgaben.lang.find((x) => x.schluessel === daten.schluessel);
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
