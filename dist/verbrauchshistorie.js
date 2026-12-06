/*
 * Verbrauchshistorie – Lovelace-Karte für Home Assistant (HACS)
 *
 * Zeigt Verbrauch pro Woche / Monat / Jahr inkl. Trend zum Vorjahr.
 * Modi:
 *   level  – Füllstand (z. B. Heizöltank in L): Verbrauch = Abnahme, Nachfüllen wird ignoriert
 *   power  – Momentanleistung (W/kW): Verbrauch = Integral über die Zeit in kWh
 *   energy – Zählerstand (kWh/Wh, total_increasing): Verbrauch = Differenz
 */

const VERSION = "0.1.0";

const I18N = {
  de: {
    day: "Tag", week: "Woche", month: "Monat", year: "Jahr",
    cur_day: "Heute", last7: "letzte 7 Tage",
    cur_week: "Laufende Woche", cur_month: "Laufender Monat", cur_year: "Laufendes Jahr",
    trend: "Verbrauch / Trend zum Vorjahr",
    lower: "niedriger", higher: "höher",
    same_period: "als im gleichen Zeitraum des letzten Jahres",
    until: "bis", until_today: "bis heute", last4: "letzte 4 Wochen",
    kw: "KW", loading: "Lade Verlauf …",
    no_data: "Keine Verlaufsdaten gefunden. Die Entität braucht eine state_class (measurement / total_increasing), damit Langzeitstatistiken entstehen.",
    fallback: "Hinweis: Es sind nur die letzten Tage aus dem Recorder verfügbar (keine Langzeitstatistik – state_class fehlt).",
    no_entity: "Bitte eine Entität konfigurieren.",
    mode_level: "Füllstand (Tank)", mode_power: "Leistung (W)", mode_energy: "Zählerstand (kWh)",
    f_entity: "Entität", f_name: "Name (Chip)", f_title: "Titel", f_mode: "Modus", f_unit: "Einheit",
    add: "+ Entität hinzufügen", remove: "Entfernen", f_default_period: "Startansicht",
    f_decimals: "Nachkommastellen", f_min_drop: "Mindest-Abnahme (nur Füllstand)",
  },
  en: {
    day: "Day", week: "Week", month: "Month", year: "Year",
    cur_day: "Today", last7: "last 7 days",
    cur_week: "Current week", cur_month: "Current month", cur_year: "Current year",
    trend: "Consumption / trend vs. last year",
    lower: "lower", higher: "higher",
    same_period: "than in the same period last year",
    until: "until", until_today: "until today", last4: "last 4 weeks",
    kw: "W", loading: "Loading history …",
    no_data: "No history found. The entity needs a state_class (measurement / total_increasing) to produce long-term statistics.",
    fallback: "Note: only the last few days from the recorder are available (no long-term statistics – state_class missing).",
    no_entity: "Please configure an entity.",
    mode_level: "Fill level (tank)", mode_power: "Power (W)", mode_energy: "Meter reading (kWh)",
    f_entity: "Entity", f_name: "Name (chip)", f_title: "Title", f_mode: "Mode", f_unit: "Unit",
    add: "+ Add entity", remove: "Remove", f_default_period: "Start view",
    f_decimals: "Decimals", f_min_drop: "Minimum drop (fill level only)",
  },
};

/* ---------- reine Berechnungs-Funktionen ---------- */

const toMs = (v) => (typeof v === "number" ? v : Date.parse(v));

function bucketStart(ms, period) {
  const d = new Date(ms);
  if (period === "year") return new Date(d.getFullYear(), 0, 1).getTime();
  if (period === "month") return new Date(d.getFullYear(), d.getMonth(), 1).getTime();
  if (period === "day") return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const back = (d.getDay() + 6) % 7; // Montag = 0
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - back).getTime();
}

// gleicher Zeitraum ein Jahr früher
function prevYearStart(ms, period) {
  const d = new Date(ms);
  if (period === "year") return new Date(d.getFullYear() - 1, 0, 1).getTime();
  if (period === "month") return new Date(d.getFullYear() - 1, d.getMonth(), 1).getTime();
  if (period === "day") return new Date(d.getFullYear() - 1, d.getMonth(), d.getDate()).getTime();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - 364).getTime(); // 52 Wochen
}

function isoWeek(ms) {
  const d = new Date(ms);
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return Math.ceil(((t - y0) / 86400000 + 1) / 7);
}

/** Statistik-Zeilen (stündlich) -> Verbrauchs-Ereignisse [{t, v}] in der Anzeigeeinheit. */
function statsToEvents(mode, rows, opts) {
  const factor = opts.factor || 1;
  const sorted = rows
    .map((r) => ({ t: toMs(r.start), mean: r.mean, change: r.change }))
    .sort((a, b) => a.t - b.t);
  const out = [];
  if (mode === "power") {
    for (const r of sorted) if (r.mean != null) out.push({ t: r.t, v: (r.mean * factor) }); // 1 h => W*h
  } else if (mode === "energy") {
    for (const r of sorted) if (r.change != null && r.change >= 0) out.push({ t: r.t, v: r.change * factor });
  } else {
    let prev = null;
    for (const r of sorted) {
      if (r.mean == null) continue;
      if (prev != null) {
        const drop = prev - r.mean;
        if (drop > (opts.minDrop || 0)) out.push({ t: r.t, v: drop * factor });
      }
      prev = r.mean;
    }
  }
  return out;
}

/** Recorder-Zustände (minimal_response) -> Ereignisse. Fallback ohne Langzeitstatistik. */
function statesToEvents(mode, states, opts) {
  const factor = opts.factor || 1;
  const pts = states
    .map((s) => ({
      t: s.lu !== undefined ? s.lu * 1000 : toMs(s.last_updated || s.last_changed || s.lc * 1000),
      x: parseFloat(s.s !== undefined ? s.s : s.state),
    }))
    .filter((p) => Number.isFinite(p.x) && Number.isFinite(p.t))
    .sort((a, b) => a.t - b.t);
  const out = [];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    if (mode === "power") {
      out.push({ t: a.t, v: a.x * factor * ((b.t - a.t) / 3600000) });
    } else if (mode === "level") {
      const drop = a.x - b.x;
      if (drop > (opts.minDrop || 0)) out.push({ t: b.t, v: drop * factor });
    }
  }
  if (mode === "power" && pts.length) {
    const last = pts[pts.length - 1];
    const now = Date.now();
    if (now > last.t) out.push({ t: last.t, v: last.x * factor * ((now - last.t) / 3600000) });
  }
  return out;
}

/** Ereignisse -> Map(bucketStart -> Summe) */
function aggregate(events, period) {
  const m = new Map();
  for (const e of events) {
    const k = bucketStart(e.t, period);
    m.set(k, (m.get(k) || 0) + e.v);
  }
  return m;
}

function sumRange(events, from, to) {
  let s = 0;
  for (const e of events) if (e.t >= from && e.t < to) s += e.v;
  return s;
}

/** Baut das Anzeigemodell für eine Periode. */
function buildModel(events, period, now = Date.now()) {
  const agg = aggregate(events, period);
  const curKey = bucketStart(now, period);
  const cur = agg.get(curKey) || 0;
  const trendOf = (key) => {
    const p = agg.get(prevYearStart(key, period));
    const v = agg.get(key) || 0;
    if (!p || p <= 0) return null;
    return Math.round(((v - p) / p) * 100);
  };

  let keys = [...agg.keys()].filter((k) => k < curKey).sort((a, b) => b - a);
  const y = new Date(now).getFullYear();
  if (period === "month") keys = keys.filter((k) => new Date(k).getFullYear() >= y - 1);
  if (period === "week") keys = keys.slice(0, 12);
  if (period === "day") keys = keys.slice(0, 31);

  const rows = keys.map((k) => ({ key: k, value: agg.get(k), trend: trendOf(k) }));

  // Kopfzeile: Vergleich zum Vorjahreszeitraum
  let from, to, labelKey, labelAt;
  if (period === "day") {
    to = curKey; from = new Date(new Date(curKey).getFullYear(), new Date(curKey).getMonth(), new Date(curKey).getDate() - 7).getTime();
    labelKey = "last7";
  } else if (period === "week") {
    to = curKey; from = new Date(new Date(curKey).getFullYear(), new Date(curKey).getMonth(), new Date(curKey).getDate() - 28).getTime();
    labelKey = "last4";
  } else if (period === "month" && new Date(curKey).getMonth() > 0) {
    from = new Date(y, 0, 1).getTime(); to = curKey; labelKey = "until"; labelAt = to - 1;
  } else {
    from = new Date(y, 0, 1).getTime(); to = now; labelKey = "until_today";
  }
  const shift = (t) => (period === "week" ? t - 364 * 86400000 : new Date(new Date(t).getFullYear() - 1, new Date(t).getMonth(), new Date(t).getDate(), new Date(t).getHours()).getTime());
  const a = sumRange(events, from, to);
  const b = sumRange(events, shift(from), shift(to));
  const headPct = b > 0 ? Math.round(((a - b) / b) * 100) : null;

  return { cur, curKey, rows, headPct, labelKey, labelAt, max: Math.max(cur, ...rows.map((r) => r.value), 0) };
}

/* ---------- Karte ---------- */

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

class VerbrauchshistorieCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._period = "month";
    this._events = null;
    this._state = "idle"; // idle | loading | ready | empty | error
    this._fallback = false;
    this._loadedFor = null;
  }

  static getConfigElement() { return document.createElement("verbrauchshistorie-card-editor"); }
  static getStubConfig(hass) {
    const e = Object.keys(hass?.states || {}).find((id) => id.startsWith("sensor.")) || "";
    return { entity: e, mode: "power", name: "Strom" };
  }

  setConfig(config) {
    if (!config || (!config.entity && !config.entities?.length)) throw new Error("entity oder entities fehlt / entity or entities is required");
    const { entities, entity, name, mode, unit, decimals, min_drop, ...base } = config;
    const defaults = { mode: "power", decimals: 0, history_years: 3, min_drop: 0 };
    const list = entities?.length ? entities : [{ entity, name, mode, unit, decimals, min_drop }];
    this._items = list.map((e) => {
      const item = typeof e === "string" ? { entity: e } : { ...e };
      // gemeinsame Optionen der Karte dienen als Vorgabe für jeden Eintrag
      for (const k of ["mode", "unit", "decimals", "min_drop"]) if (item[k] === undefined && config[k] !== undefined) item[k] = config[k];
      Object.keys(item).forEach((k) => item[k] === undefined && delete item[k]);
      return { ...defaults, ...base, ...item };
    });
    this._cache = {};
    this._idx = 0;
    this._config = this._items[0];
    this._period = config.default_period || this._period;
    this._loadedFor = null;
    this._state = "idle";
    this._render();
    if (this._hass) this._load();
  }

  _select(i) {
    if (i === this._idx) return;
    this._idx = i;
    this._config = this._items[i];
    const c = this._cache[this._config.entity];
    if (c) { Object.assign(this, c); this._loadedFor = this._config.entity; this._render(); }
    else this._load();
  }

  getCardSize() { return 8; }

  set hass(hass) {
    const first = !this._hass;
    this._hass = hass;
    if (this._config && (first || this._loadedFor !== this._config.entity)) this._load();
    if (!this._timer) this._timer = setInterval(() => this._load(true), 10 * 60 * 1000);
  }

  disconnectedCallback() { clearInterval(this._timer); this._timer = null; }
  connectedCallback() { if (this._config && !this._timer && this._hass) this._timer = setInterval(() => this._load(true), 10 * 60 * 1000); }

  get _t() { const l = (this._hass?.language || "de").slice(0, 2); return I18N[l] || I18N.de; }
  get _lang() { return this._hass?.language || "de"; }

  _unitFactor(mode) {
    const u = this._hass?.states?.[this._config.entity]?.attributes?.unit_of_measurement;
    if (mode === "power") return u === "kW" ? 1 : 1 / 1000; // -> kWh
    if (mode === "energy") return u === "Wh" ? 1 / 1000 : u === "MWh" ? 1000 : 1;
    return 1;
  }

  async _load(silent) {
    const c = this._config;
    if (!c || !this._hass) return;
    this._loadedFor = c.entity;
    if (!silent) { this._state = "loading"; this._render(); }
    const now = new Date();
    const start = new Date(now.getFullYear() - (c.history_years - 1), 0, 1);
    const opts = { factor: this._unitFactor(c.mode), minDrop: Number(c.min_drop) || 0 };
    let res;
    try {
      const stats = await this._hass.callWS({
        type: "recorder/statistics_during_period",
        start_time: start.toISOString(),
        end_time: now.toISOString(),
        statistic_ids: [c.entity],
        period: "hour",
        types: c.mode === "energy" ? ["change"] : ["mean"],
      });
      const rows = stats?.[c.entity] || [];
      let events = rows.length ? statsToEvents(c.mode, rows, opts) : [];
      let fallback = false;
      if (!rows.length) {
        const hist = await this._hass.callWS({
          type: "history/history_during_period",
          start_time: new Date(now.getTime() - 30 * 86400000).toISOString(),
          end_time: now.toISOString(),
          entity_ids: [c.entity],
          minimal_response: true, no_attributes: true, significant_changes_only: false,
        });
        events = statesToEvents(c.mode, hist?.[c.entity] || [], opts);
        fallback = events.length > 0;
      }
      res = { _events: events, _state: events.length ? "ready" : "empty", _fallback: fallback, _error: "" };
    } catch (err) {
      console.error("verbrauchshistorie:", err);
      res = { _events: null, _state: "error", _fallback: false, _error: err?.message || String(err) };
    }
    this._cache[c.entity] = res;
    if (c !== this._config) return; // inzwischen anderer Eintrag gewählt
    Object.assign(this, res);
    this._render();
  }

  _fmt(v) {
    const d = Number(this._config.decimals) || 0;
    return v.toLocaleString(this._lang, { minimumFractionDigits: d, maximumFractionDigits: d });
  }

  get _unit() {
    const c = this._config;
    if (c.unit) return c.unit;
    if (c.mode === "level") return this._hass?.states?.[c.entity]?.attributes?.unit_of_measurement || "L";
    return "kWh";
  }

  _label(key) {
    const t = this._t;
    if (this._period === "year") return String(new Date(key).getFullYear());
    if (this._period === "day") return new Date(key).toLocaleDateString(this._lang, { weekday: "short", day: "numeric", month: "numeric" });
    if (this._period === "month") return new Date(key).toLocaleDateString(this._lang, { month: "short" }).replace(".", "");
    return `${t.kw} ${isoWeek(key)}`;
  }

  _chip(pct) {
    if (pct == null) return "";
    const down = pct <= 0;
    return `<span class="chip ${down ? "good" : "bad"}"><ha-icon icon="mdi:${down ? "menu-down" : "menu-up"}"></ha-icon>${Math.abs(pct)}%</span>`;
  }

  _render() {
    const c = this._config;
    if (!c) return;
    const t = this._t;
    const name = c.name || (this._items.length > 1 ? this._hass?.states?.[c.entity]?.attributes?.friendly_name || c.entity : "");
    let body = "";

    if (this._state === "loading" || this._state === "idle") body = `<div class="msg">${t.loading}</div>`;
    else if (this._state === "error") body = `<div class="msg">${esc(this._error)}</div>`;
    else if (this._state === "empty") body = `<div class="msg">${t.no_data}</div>`;
    else {
      const m = buildModel(this._events, this._period);
      const unit = esc(this._unit);
      const curTitle = { day: t.cur_day, week: t.cur_week, month: t.cur_month, year: t.cur_year }[this._period];
      const bar = (v) => `<div class="barwrap"><div class="bar" style="width:${Math.max(4, m.max ? (v / m.max) * 100 : 0)}%"></div></div>`;

      let head = "";
      if (m.headPct != null) {
        const down = m.headPct <= 0;
        const until = m.labelKey === "until"
          ? `${t.until} ${new Date(m.labelAt).toLocaleDateString(this._lang, { month: "long" })}`
          : t[m.labelKey];
        head = `<div class="head">
          <div class="pct ${down ? "good" : "bad"}"><ha-icon icon="mdi:arrow-${down ? "down" : "up"}-circle-outline"></ha-icon>${Math.abs(m.headPct)}%</div>
          <div class="sub">${down ? t.lower : t.higher} ${t.same_period} (${until}).</div></div>`;
      }

      let rows = "", lastYear = null;
      const grouped = this._period !== "year";
      for (const r of m.rows) {
        const dk = new Date(r.key);
        const yr = this._period === "day" ? dk.getFullYear() * 12 + dk.getMonth() : dk.getFullYear();
        if (grouped && yr !== lastYear) {
          if (lastYear !== null) rows += `</div>`;
          const h = this._period === "day" ? dk.toLocaleDateString(this._lang, { month: "long", year: "numeric" }) : dk.getFullYear();
          rows += `<h3>${h}</h3><div class="list">`;
          lastYear = yr;
        }
        if (!grouped && lastYear === null) { rows += `<div class="list">`; lastYear = 0; }
        rows += `<div class="row"><span class="lbl${this._period === 'day' ? ' wide' : ''}">${esc(this._label(r.key))}</span>${bar(r.value)}${this._chip(r.trend)}<span class="val">${this._fmt(r.value)} ${unit}</span></div>`;
      }
      if (lastYear !== null) rows += `</div>`;

      body = `${head}
        <h3>${curTitle}</h3>
        <div class="list"><div class="row"><span class="lbl${this._period === 'day' ? ' wide' : ''}">${esc(this._label(m.curKey))}</span><div class="barwrap"><div class="bar cur" style="width:${Math.max(4, m.max ? (m.cur / m.max) * 100 : 0)}%"></div></div><span class="val">${this._fmt(m.cur)} ${unit}</span></div></div>
        <h3 class="big">${t.trend}</h3>${rows}
        ${this._fallback ? `<div class="msg small">${t.fallback}</div>` : ""}`;
    }

    this.shadowRoot.innerHTML = `
      <style>
        :host { display:block; }
        ha-card { padding:16px; }
        .title { font-size:1.2em; font-weight:600; margin-bottom:12px; }
        .seg { display:flex; border:1px solid var(--divider-color); border-radius:18px; overflow:hidden; }
        .seg button { flex:1; border:0; background:transparent; color:var(--secondary-text-color); font:inherit; font-size:1.05em; padding:10px 0; cursor:pointer; }
        .seg button.on { background:var(--secondary-text-color); color:var(--card-background-color); }
        .top { display:flex; justify-content:space-between; align-items:flex-start; margin-top:14px; gap:8px; }
        .head { margin-top:2px; }
        .pct { display:flex; align-items:center; gap:6px; font-size:2em; font-weight:700; }
        .pct ha-icon { --mdc-icon-size:30px; }
        .sub { color:var(--secondary-text-color); margin-top:2px; }
        .good { color:var(--success-color,#43a047); } .bad { color:var(--error-color,#db4437); }
        .tags { display:flex; flex-wrap:wrap; gap:8px; margin-top:14px; }
        button.tag { background:transparent; color:var(--primary-text-color); font:inherit; cursor:pointer; }
        button.tag.on { background:var(--secondary-text-color); color:var(--card-background-color); border-color:var(--secondary-text-color); }
        .tags + .top { margin-top:6px; }
        .tag { border:1px solid var(--divider-color); border-radius:16px; padding:4px 14px; white-space:nowrap; }
        h3 { margin:20px 0 8px; font-size:1.15em; font-weight:600; }
        h3.big { font-size:1.25em; }
        .list { border:1px solid var(--divider-color); border-radius:18px; overflow:hidden; }
        .row { display:flex; align-items:center; gap:10px; padding:12px 14px; border-top:1px solid var(--divider-color); }
        .row:first-child { border-top:0; }
        .lbl { width:42px; flex:none; } .lbl.wide { width:84px; }
        .barwrap { flex:1; min-width:0; }
        .bar { height:28px; border-radius:9px; background:var(--disabled-color,#9aa0ac); }
        .bar.cur { background:var(--secondary-background-color); }
        .chip { display:inline-flex; align-items:center; padding:2px 8px 2px 2px; border-radius:7px; font-weight:500; }
        .chip ha-icon { --mdc-icon-size:22px; }
        .chip.good { background:color-mix(in srgb, var(--success-color,#43a047) 25%, transparent); }
        .chip.bad { background:color-mix(in srgb, var(--error-color,#db4437) 25%, transparent); }
        .val { min-width:64px; text-align:right; font-weight:500; white-space:nowrap; }
        .msg { padding:20px 4px; color:var(--secondary-text-color); } .msg.small { font-size:.85em; padding:12px 0 0; }
      </style>
      <ha-card>
        ${c.title ? `<div class="title">${esc(c.title)}</div>` : ""}
        <div class="seg">${["day", "week", "month", "year"].map((p) => `<button data-p="${p}" class="${p === this._period ? "on" : ""}">${t[p]}</button>`).join("")}</div>
        ${this._items.length > 1 ? `<div class="tags">${this._items.map((it, i) => `<button data-i="${i}" class="tag ${i === this._idx ? "on" : ""}">${esc(it.name || this._hass?.states?.[it.entity]?.attributes?.friendly_name || it.entity)}</button>`).join("")}</div>` : ""}
        <div class="top"><div style="flex:1"></div>${this._items.length === 1 && name ? `<span class="tag">${esc(name)}</span>` : ""}</div>
        ${body}
      </ha-card>`;

    // Kopfzeile (Prozent) neben den Namens-Chip legen
    const top = this.shadowRoot.querySelector(".top"), head = this.shadowRoot.querySelector(".head");
    if (head) { top.firstElementChild.replaceWith(head); head.style.flex = "1"; }

    this.shadowRoot.querySelectorAll(".seg button").forEach((b) =>
      b.addEventListener("click", () => { this._period = b.dataset.p; this._render(); }));
    this.shadowRoot.querySelectorAll("button.tag").forEach((b) =>
      b.addEventListener("click", () => this._select(Number(b.dataset.i))));
  }
}

/* ---------- Editor ---------- */

class VerbrauchshistorieCardEditor extends HTMLElement {
  setConfig(config) {
    const c = { ...config };
    if (!c.entities) { c.entities = c.entity ? [{ entity: c.entity, mode: c.mode, name: c.name, unit: c.unit, decimals: c.decimals, min_drop: c.min_drop }] : []; }
    for (const k of ["entity", "mode", "name", "unit", "decimals", "min_drop"]) delete c[k];
    c.entities = c.entities.map((e) => { const o = typeof e === "string" ? { entity: e } : { ...e }; Object.keys(o).forEach((k) => o[k] === undefined && delete o[k]); return o; });
    this._config = c;
    this._draw();
  }
  set hass(h) { this._hass = h; this._forms?.forEach((f) => (f.hass = h)); }
  _emit() { this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: this._config }, bubbles: true, composed: true })); }
  _draw() {
    const l = (this._hass?.language || "de").slice(0, 2);
    const t = I18N[l] || I18N.de;
    this.innerHTML = "";
    this._forms = [];
    const mk = (data, schema, cb) => {
      const f = document.createElement("ha-form");
      f.hass = this._hass; f.data = data; f.schema = schema;
      f.computeLabel = (s) => t["f_" + s.name] || s.name;
      f.addEventListener("value-changed", (e) => { e.stopPropagation(); cb(e.detail.value); });
      this._forms.push(f); this.appendChild(f); return f;
    };
    mk(this._config, [
      { name: "title", selector: { text: {} } },
      { name: "default_period", selector: { select: { mode: "dropdown", options: ["day", "week", "month", "year"].map((p) => ({ value: p, label: t[p] })) } } },
    ], (v) => { this._config = { ...this._config, ...v }; this._emit(); });
    this._config.entities.forEach((ent, i) => {
      const box = document.createElement("div");
      box.style.cssText = "border:1px solid var(--divider-color);border-radius:12px;padding:12px;margin-top:12px";
      this.appendChild(box);
      const f = document.createElement("ha-form");
      f.hass = this._hass; f.data = ent;
      f.computeLabel = (s) => t["f_" + s.name] || s.name;
      f.schema = [
        { name: "entity", required: true, selector: { entity: { domain: ["sensor", "input_number", "number"] } } },
        { name: "mode", selector: { select: { mode: "dropdown", options: [
          { value: "level", label: t.mode_level }, { value: "power", label: t.mode_power }, { value: "energy", label: t.mode_energy } ] } } },
        { name: "name", selector: { text: {} } },
        { name: "unit", selector: { text: {} } },
        { name: "decimals", selector: { number: { min: 0, max: 3, mode: "box" } } },
        { name: "min_drop", selector: { number: { min: 0, step: 0.1, mode: "box" } } },
      ];
      f.addEventListener("value-changed", (e) => {
        e.stopPropagation();
        const ents = [...this._config.entities]; ents[i] = e.detail.value;
        this._config = { ...this._config, entities: ents }; this._emit();
      });
      this._forms.push(f); box.appendChild(f);
      const rm = document.createElement("button");
      rm.textContent = t.remove; rm.style.cssText = "margin-top:8px;cursor:pointer";
      rm.onclick = () => { this._config = { ...this._config, entities: this._config.entities.filter((_, k) => k !== i) }; this._draw(); this._emit(); };
      box.appendChild(rm);
    });
    const add = document.createElement("button");
    add.textContent = t.add; add.style.cssText = "margin-top:12px;padding:8px 14px;cursor:pointer";
    add.onclick = () => { this._config = { ...this._config, entities: [...this._config.entities, { entity: "", mode: "power" }] }; this._draw(); };
    this.appendChild(add);
  }
}

customElements.define("verbrauchshistorie-card", VerbrauchshistorieCard);
customElements.define("verbrauchshistorie-card-editor", VerbrauchshistorieCardEditor);
window.customCards = window.customCards || [];
window.customCards.push({
  type: "verbrauchshistorie-card",
  name: "Verbrauchshistorie",
  description: "Verbrauch pro Woche/Monat/Jahr mit Trend zum Vorjahr (Heizöl, Strom, …)",
  preview: false,
});
console.info(`%c VERBRAUCHSHISTORIE %c ${VERSION} `, "background:#43a047;color:#fff", "");

if (typeof globalThis !== "undefined" && globalThis.__VH_TEST) {
  globalThis.__VH_TEST.fns = { statsToEvents, statesToEvents, buildModel, bucketStart, isoWeek, aggregate };
}
