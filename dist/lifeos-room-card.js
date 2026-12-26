/*
 * LifeOS Raumkarte für Home Assistant
 * Nordlicht-Design aus LifeOS: Glas-Karte, Minze, Lavendel, Koralle.
 *
 * type: custom:lifeos-room-card
 * name: Schlafzimmer
 * icon: mdi:bed-outline
 * temperature: sensor.schlafzimmer_temperatur
 * humidity: sensor.schlafzimmer_luftfeuchtigkeit
 * climate: climate.schlafzimmer
 * lights:
 *   - light.schlafzimmer_licht
 *   - entity: light.schlafzimmer_nachtlicht
 *     name: Nachtlicht
 * windows:
 *   - binary_sensor.fenster_schlafzimmer_links
 *   - binary_sensor.fenster_schlafzimmer_rechts
 * media: media_player.schlafzimmer
 */

const VERSION = "1.0.0";

const C = {
  ink: "#F3F2F4",
  mute: "#8A8EA4",
  mint: "#5BE7BD",
  lav: "#8371F2",
  coral: "#F2867A",
  line: "rgba(255,255,255,0.08)",
};

const FONT = "'Instrument Sans', -apple-system, system-ui, sans-serif";
const HFONT = "'Bricolage Grotesque', 'Instrument Sans', system-ui, sans-serif";

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function norm(list) {
  return (list || []).map((x) => (typeof x === "string" ? { entity: x } : x)).filter((x) => x && x.entity);
}

function num(hass, id) {
  const s = id && hass.states[id];
  if (!s) return null;
  const v = parseFloat(s.state);
  return Number.isFinite(v) ? v : null;
}

function fmt(v, digits = 1) {
  return v === null ? "–" : v.toLocaleString("de-DE", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

function lightColor(st) {
  const a = st.attributes || {};
  if (Array.isArray(a.rgb_color)) return `rgb(${a.rgb_color.join(",")})`;
  if (a.color_temp_kelvin) {
    const k = a.color_temp_kelvin;
    if (k <= 2700) return "rgb(255,190,120)";
    if (k <= 3500) return "rgb(255,214,160)";
    if (k <= 4500) return "rgb(255,236,210)";
    return "rgb(235,242,255)";
  }
  return C.mint;
}

class LifeosRoomCard extends HTMLElement {
  static getStubConfig() {
    return { name: "Raum", icon: "mdi:sofa-outline", temperature: "", lights: [], windows: [] };
  }

  setConfig(config) {
    if (!config || !config.name) throw new Error("Bitte einen Namen angeben (name).");
    this._config = {
      icon: "mdi:home-outline",
      ...config,
      lights: norm(config.lights),
      windows: norm(config.windows),
    };
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this._sig = null;
    if (this._hass) this._render();
  }

  set hass(hass) {
    this._hass = hass;
    const sig = this._signature();
    if (sig !== this._sig) {
      this._sig = sig;
      this._render();
    }
  }

  getCardSize() {
    return 3;
  }

  getGridOptions() {
    return { columns: 12, min_columns: 6, rows: "auto" };
  }

  _ids() {
    const c = this._config;
    return [c.temperature, c.humidity, c.climate, c.media, ...c.lights.map((l) => l.entity), ...c.windows.map((w) => w.entity)].filter(Boolean);
  }

  _signature() {
    if (!this._hass || !this._config) return null;
    return this._ids()
      .map((id) => {
        const s = this._hass.states[id];
        if (!s) return id + ":-";
        const a = s.attributes || {};
        return [id, s.state, a.brightness, a.rgb_color, a.color_temp_kelvin, a.temperature, a.hvac_action, a.media_title].join("|");
      })
      .join(";");
  }

  _name(id, fallback) {
    const s = this._hass.states[id];
    return fallback || (s && s.attributes.friendly_name) || id;
  }

  _render() {
    if (!this._hass || !this._config || !this.shadowRoot) return;
    const h = this._hass;
    const c = this._config;

    const temp = num(h, c.temperature);
    const hum = num(h, c.humidity);

    const cl = c.climate && h.states[c.climate];
    const heatOn = cl && cl.state !== "off" && cl.state !== "unavailable";
    const heating = cl && cl.attributes.hvac_action === "heating";
    const target = cl ? cl.attributes.temperature : null;

    const lights = c.lights.map((l) => {
      const s = h.states[l.entity];
      const on = s && s.state === "on";
      const bri = on && s.attributes.brightness ? Math.round((s.attributes.brightness / 255) * 100) : null;
      return { ...l, on, bri, color: on ? lightColor(s) : null, label: this._name(l.entity, l.name), missing: !s };
    });
    const openWins = c.windows.filter((w) => h.states[w.entity] && h.states[w.entity].state === "on");
    const winTotal = c.windows.length;

    const media = c.media && h.states[c.media];
    const playing = media && (media.state === "playing" || media.state === "paused");

    const anyOn = lights.some((l) => l.on);
    const accent = openWins.length ? C.coral : heating ? C.coral : anyOn ? C.mint : "rgba(255,255,255,0.0)";

    const lightPills = lights
      .map(
        (l, i) => `
      <button class="pill ${l.on ? "on" : ""}" data-light="${i}" style="${l.on ? `--lc:${l.color}` : ""}" aria-pressed="${l.on}" title="Tippen: an/aus · Halten: Farbe und Helligkeit">
        <span class="dot"></span>
        <span class="pl">${esc(l.label)}</span>
        ${l.bri !== null ? `<span class="pv">${l.bri} %</span>` : ""}
      </button>`
      )
      .join("");

    const winDots = c.windows
      .map((w) => {
        const open = h.states[w.entity] && h.states[w.entity].state === "on";
        return `<span class="wd ${open ? "open" : ""}" title="${esc(this._name(w.entity, w.name))}: ${open ? "offen" : "zu"}"></span>`;
      })
      .join("");

    const winText = !winTotal
      ? ""
      : openWins.length
      ? `${openWins.length} offen: ${openWins.map((w) => esc(this._name(w.entity, w.name))).join(", ")}`
      : winTotal === 1
      ? "Fenster zu"
      : "Alle Fenster zu";

    this.shadowRoot.innerHTML = `
      <style>
        :host { display: block; }
        ha-card {
          position: relative; overflow: hidden;
          background: linear-gradient(180deg, rgba(255,255,255,0.07), rgba(255,255,255,0.025));
          border: 1px solid rgba(255,255,255,0.09);
          border-radius: 22px;
          -webkit-backdrop-filter: blur(18px); backdrop-filter: blur(18px);
          box-shadow: 0 1px 0 rgba(255,255,255,0.05) inset, 0 20px 40px -24px rgba(0,0,0,0.6);
          color: ${C.ink}; font-family: ${FONT};
          padding: 16px 18px 16px;
        }
        ha-card::before {
          content: ""; position: absolute; inset: 0 auto 0 0; width: 3px;
          background: ${accent}; opacity: ${accent.includes("0.0") ? 0 : 0.9};
        }
        .top { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
        .who { display: flex; align-items: center; gap: 10px; min-width: 0; cursor: pointer; }
        .ic { width: 38px; height: 38px; border-radius: 12px; display: grid; place-items: center; background: rgba(255,255,255,0.06); flex: none; }
        .ic ha-icon { --mdc-icon-size: 22px; color: ${anyOn ? C.mint : C.mute}; }
        .name { font-family: ${HFONT}; font-size: 20px; font-weight: 700; letter-spacing: -0.01em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .sub { font-size: 13px; color: ${C.mute}; margin-top: 1px; }
        .temp { text-align: right; cursor: pointer; flex: none; }
        .tv { font-family: ${HFONT}; font-size: 40px; font-weight: 800; letter-spacing: -0.04em; line-height: 0.95; }
        .tv small { font-size: 18px; font-weight: 700; color: ${C.mute}; margin-left: 2px; }
        .th { font-size: 13px; color: ${C.mute}; margin-top: 4px; }
        .row { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 14px; }
        button { font: inherit; color: inherit; }
        .pill {
          display: inline-flex; align-items: center; gap: 8px; min-height: 40px; padding: 0 14px 0 12px;
          border-radius: 999px; border: 1px solid ${C.line}; background: rgba(255,255,255,0.03);
          cursor: pointer; font-size: 14px; font-weight: 600; color: ${C.ink};
          -webkit-tap-highlight-color: transparent; user-select: none; touch-action: manipulation;
          transition: background 0.2s ease, border-color 0.2s ease;
        }
        .pill .dot { width: 10px; height: 10px; border-radius: 50%; background: #2A2E33; flex: none; }
        .pill.on { background: color-mix(in srgb, var(--lc) 22%, transparent); border-color: color-mix(in srgb, var(--lc) 60%, transparent); }
        .pill.on .dot { background: var(--lc); box-shadow: 0 0 10px 2px color-mix(in srgb, var(--lc) 55%, transparent); }
        .pill .pv { font-weight: 500; color: ${C.mute}; }
        .pill.on .pv { color: ${C.ink}; opacity: 0.8; }
        .chips { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
        .chip {
          display: inline-flex; align-items: center; gap: 8px; min-height: 36px; padding: 0 12px;
          border-radius: 12px; background: rgba(255,255,255,0.04); border: 1px solid ${C.line};
          font-size: 13px; color: ${C.mute}; cursor: pointer;
        }
        .chip ha-icon { --mdc-icon-size: 18px; }
        .chip.heat { background: rgba(242,134,122,${heating ? 0.22 : 0.12}); border-color: rgba(242,134,122,0.5); color: #F7C1B9; }
        .chip.heat ha-icon { color: ${C.coral}; }
        .chip.win ha-icon { color: ${openWins.length ? C.coral : C.mint}; }
        .chip.win.open { background: rgba(242,134,122,0.16); border-color: rgba(242,134,122,0.55); color: #F7C1B9; }
        .chip.media ha-icon { color: ${C.lav}; }
        .chip.media span { max-width: 180px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .wds { display: inline-flex; gap: 4px; }
        .wd { width: 8px; height: 8px; border-radius: 50%; background: ${C.mint}; opacity: 0.7; }
        .wd.open { background: ${C.coral}; opacity: 1; box-shadow: 0 0 8px rgba(242,134,122,0.7); }
        button:focus-visible, .who:focus-visible, .temp:focus-visible, .chip:focus-visible { outline: 2px solid ${C.mint}; outline-offset: 2px; }
      </style>
      <ha-card>
        <div class="top">
          <div class="who" role="button" tabindex="0" data-more="${esc(c.climate || c.temperature || "")}">
            <div class="ic"><ha-icon icon="${esc(c.icon)}"></ha-icon></div>
            <div style="min-width:0">
              <div class="name">${esc(c.name)}</div>
              <div class="sub">${anyOn ? `${lights.filter((l) => l.on).length} ${lights.filter((l) => l.on).length === 1 ? "Licht" : "Lichter"} an` : lights.length ? "Licht aus" : "&nbsp;"}</div>
            </div>
          </div>
          ${
            c.temperature
              ? `<div class="temp" role="button" tabindex="0" data-more="${esc(c.temperature)}">
                  <div class="tv">${fmt(temp)}<small>°</small></div>
                  <div class="th">${hum !== null ? `${fmt(hum, 0)} % Feuchte` : ""}</div>
                </div>`
              : ""
          }
        </div>
        ${lights.length ? `<div class="row">${lightPills}</div>` : ""}
        <div class="chips">
          ${
            cl
              ? `<div class="chip ${heatOn ? "heat" : ""}" role="button" tabindex="0" data-more="${esc(c.climate)}">
                  <ha-icon icon="${heatOn ? "mdi:radiator" : "mdi:radiator-off"}"></ha-icon>
                  <span>${heatOn ? `${heating ? "Heizt" : "Heizung an"} · ${target !== null && target !== undefined ? fmt(Number(target)) + " °" : ""}` : "Heizung aus"}</span>
                </div>`
              : ""
          }
          ${
            winTotal
              ? `<div class="chip win ${openWins.length ? "open" : ""}" role="button" tabindex="0" data-more="${esc((openWins[0] || c.windows[0]).entity)}">
                  <ha-icon icon="${openWins.length ? "mdi:window-open-variant" : "mdi:window-closed-variant"}"></ha-icon>
                  <span>${winText}</span>
                  ${winTotal > 1 ? `<span class="wds">${winDots}</span>` : ""}
                </div>`
              : ""
          }
          ${
            playing
              ? `<div class="chip media" role="button" tabindex="0" data-more="${esc(c.media)}">
                  <ha-icon icon="${media.state === "playing" ? "mdi:play-circle" : "mdi:pause-circle"}"></ha-icon>
                  <span>${esc(media.attributes.media_title || "Läuft")}</span>
                </div>`
              : ""
          }
        </div>
      </ha-card>
    `;
    this._bind(lights);
  }

  _bind(lights) {
    const root = this.shadowRoot;
    root.querySelectorAll("[data-more]").forEach((el) => {
      const id = el.getAttribute("data-more");
      if (!id) return;
      const open = () => this._moreInfo(id);
      el.addEventListener("click", open);
      el.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          open();
        }
      });
    });
    root.querySelectorAll("[data-light]").forEach((el) => {
      const l = lights[Number(el.getAttribute("data-light"))];
      let timer = null;
      let held = false;
      const start = () => {
        held = false;
        timer = setTimeout(() => {
          held = true;
          this._moreInfo(l.entity);
        }, 500);
      };
      const cancel = () => clearTimeout(timer);
      el.addEventListener("pointerdown", start);
      el.addEventListener("pointerup", cancel);
      el.addEventListener("pointerleave", cancel);
      el.addEventListener("contextmenu", (e) => e.preventDefault());
      el.addEventListener("click", () => {
        if (held) return;
        this._hass.callService("light", "toggle", { entity_id: l.entity });
      });
    });
  }

  _moreInfo(entityId) {
    this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId }, bubbles: true, composed: true }));
  }
}

if (!customElements.get("lifeos-room-card")) {
  customElements.define("lifeos-room-card", LifeosRoomCard);
}

window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === "lifeos-room-card")) {
  window.customCards.push({
    type: "lifeos-room-card",
    name: "LifeOS Raumkarte",
    description: "Ein Raum auf einen Blick im LifeOS-Nordlicht-Design: Temperatur, Licht, Heizung, Fenster, Medien.",
    preview: false,
  });
}

console.info(`%c LIFEOS-ROOM-CARD %c ${VERSION} `, "background:#5BE7BD;color:#062018;font-weight:700", "background:#101214;color:#F3F2F4");
