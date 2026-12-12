// Karte „Heute“ für ein Dashboard: Gericht, Koch, Einkauf, Aufgaben der Woche, darunter „Morgen“.
// Liest nur sensor.wochenplan_heute. Einbinden: type: custom:wochenplan-heute-card

const escH = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

class WochenplanHeuteCard extends HTMLElement {
  setConfig(config) {
    this._config = { entity: "sensor.wochenplan_heute", ...config };
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
  }

  set hass(hass) {
    const zustand = hass.states[this._config.entity];
    const schluessel = zustand ? zustand.last_updated : "fehlt";
    if (schluessel === this._zuletzt) return;
    this._zuletzt = schluessel;
    this._zeichnen(zustand);
  }

  getCardSize() {
    return 3;
  }

  static getStubConfig() {
    return { entity: "sensor.wochenplan_heute" };
  }

  _zeichnen(zustand) {
    if (!zustand) {
      this.shadowRoot.innerHTML = `<ha-card><div style="padding:16px">${escH(this._config.entity)} fehlt. Ist der Wochenplan eingerichtet?</div></ha-card>`;
      return;
    }
    const a = zustand.attributes;
    const morgen = a.morgen || {};
    const aufgaben = a.aufgaben || [];
    const essen = (t) =>
      `${escH(t.gericht)}${t.koch ? ` <span class="leise">· kocht ${escH(t.koch)}</span>` : ""}`;
    this.shadowRoot.innerHTML = `
      <style>
        .inhalt { padding:12px 16px 4px; }
        .kopf { display:flex; justify-content:space-between; align-items:baseline; margin-bottom:8px; }
        .kopf b { font-size:16px; }
        .zeile { display:flex; gap:10px; align-items:flex-start; margin:6px 0; }
        .zeile ha-icon { --mdc-icon-size:20px; color:var(--secondary-text-color); flex:none; }
        .gross { font-size:17px; font-weight:500; }
        .leise { color:var(--secondary-text-color); font-weight:400; font-size:14px; }
        .erledigt { text-decoration:line-through; color:var(--secondary-text-color); }
        .morgen { border-top:1px solid var(--divider-color); margin-top:8px; padding-top:8px; font-size:14px; }
        .fuss { display:flex; justify-content:flex-end; padding:4px 8px 8px; }
        a { color:var(--primary-color); text-decoration:none; font-weight:500; padding:8px; }
      </style>
      <ha-card>
        <div class="inhalt">
          <div class="kopf"><b>Heute</b><span class="leise">${escH(this._datum(a.datum))}</span></div>
          <div class="zeile"><ha-icon icon="mdi:silverware-fork-knife"></ha-icon><span class="gross">${essen({ gericht: zustand.state, koch: a.koch })}</span></div>
          ${a.einkauf ? `<div class="zeile"><ha-icon icon="mdi:cart-outline"></ha-icon><span>Einkaufen: ${escH(a.einkauf)}</span></div>` : ""}
          ${
            aufgaben.length
              ? `<div class="zeile"><ha-icon icon="mdi:broom"></ha-icon><span>${aufgaben
                  .map((t) => `<span class="${t.erledigt ? "erledigt" : ""}">${escH(t.titel)} (${escH(t.person)})</span>`)
                  .join(", ")}</span></div>`
              : ""
          }
          <div class="morgen"><span class="leise">Morgen:</span> ${essen(morgen)}${morgen.einkauf ? ` <span class="leise">· einkaufen ${escH(morgen.einkauf)}</span>` : ""}</div>
        </div>
        <div class="fuss"><a href="${escH(a.panel || "/wochenplan")}">Zur Planung</a></div>
      </ha-card>`;
    this.shadowRoot.querySelector("a").addEventListener("click", (e) => {
      e.preventDefault();
      history.pushState(null, "", a.panel || "/wochenplan");
      window.dispatchEvent(new CustomEvent("location-changed"));
    });
  }

  _datum(iso) {
    if (!iso) return "";
    const [j, m, t] = iso.split("-").map(Number);
    const tag = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"][new Date(Date.UTC(j, m - 1, t)).getUTCDay()];
    return `${tag} ${String(t).padStart(2, "0")}.${String(m).padStart(2, "0")}.`;
  }
}

if (!customElements.get("wochenplan-heute-card")) {
  customElements.define("wochenplan-heute-card", WochenplanHeuteCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: "wochenplan-heute-card",
    name: "Wochenplan: Heute",
    description: "Gericht, Koch, Einkauf und Aufgaben für heute und morgen.",
  });
}
