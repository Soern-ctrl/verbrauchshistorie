/*
 * Verbrauchshistorie – Lovelace-Karte für Home Assistant (HACS)
 *
 * Zeigt Verbrauch pro Woche / Monat / Jahr inkl. Trend zum Vorjahr.
 * Modi:
 *   level  – Füllstand (z. B. Heizöltank in L): Verbrauch = Abnahme, Nachfüllen wird ignoriert
 *   power  – Momentanleistung (W/kW): Verbrauch = Integral über die Zeit in kWh
 *   energy – Zählerstand (kWh/Wh, total_increasing): Verbrauch = Differenz
 */

const VERSION = "0.5.1";
const PRICE_KEY = "verbrauchshistorie_prices";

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
    user_only: "Die Integration „Verbrauchshistorie“ ist nicht eingerichtet – Preise werden nur für diesen Benutzer gespeichert.",
    base_fee: "Grundgebühr (optional)", per_month: "pro Monat", per_year: "pro Jahr", base_word: "Grundgebühr", base_hint: "Die Grundgebühr wird tageweise auf die Kosten umgelegt.",
    fc_title: "Hochrechnung Abrechnungsjahr", fc_until: "bis", fc_cons: "Verbrauch", fc_cost: "Kosten", fc_advance: "Abschlag", fc_back: "Nachzahlung", fc_credit: "Guthaben",
    oil_year: "Verbrauch pro Jahr (Schätzung)", oil_cost: "Kosten pro Jahr (letzter Preis)", oil_budget: "Empfohlene Rücklage",
    fc_best: "Empfohlener Abschlag", fc_best_more: "mehr nötig", fc_best_less: "weniger reicht", fc_best_ok: "passt", fc_best_buf: "inkl. {b} % Puffer", f_best_advance: "Besten Abschlag anzeigen", f_advance_buffer: "Puffer auf den Abschlag in % (optional)",
    fc_seasonal: "nach Vorjahresverlauf", fc_linear: "linear aus dem bisherigen Verbrauch", fc_since: "Abrechnungsjahr ab",
    range_title: "Reichweite", range_days: "Tage", range_until: "bis etwa", range_about: "ca.", range_reach: "Tank reicht bis", range_tank: "Tank", range_usable: "nutzbar", range_reorder: "Bald nachbestellen", range_empty: "Tank leer", range_far: "mehr als 3 Jahre",
    range_seasonal: "nach Verbrauch im Vorjahr", range_recent: "nach dem Verbrauch der letzten Wochen", range_of: "von",
    f_advance: "Abschlag pro Monat (optional)", advance_hint: "Für den Vergleich mit der Hochrechnung (Nachzahlung / Guthaben).",
    f_billing_month: "Abrechnungsjahr beginnt im Monat (1–12)", f_tank_size: "Tankgröße gesamt (optional)", f_tank_reserve: "Nicht nutzbare Restmenge im Tank (optional)", f_reorder_days: "Nachbestellen ab (Tage Reichweite)",
    live_now: "Aktuell", live_meter: "Zählerstand", live_level: "Füllstand", save_failed: "Speichern fehlgeschlagen",
    f_power_entity: "Leistung (aktuell, optional)", f_meter_entity: "Zählerstand-Sensor (optional)",
    det_then: "damals", det_now: "heute", det_cons: "Verbrauch", det_temp: "Ø Temperatur", det_hgt: "Heizgradtage", det_per_hgt: "je Heizgradtag", det_adj: "temperaturbereinigt", det_colder: "kälter", det_warmer: "wärmer", det_hint: "Tipp: Mit „temperature_entity“ (Außentemperatur-Sensor) siehst du hier die Temperaturen im Vergleich.", det_no_prev: "Kein Vergleichszeitraum im Vorjahr vorhanden.", det_note_cold: "Es war {d} °C kälter – das erklärt einen Teil des Mehrverbrauchs.", det_note_warm: "Es war {d} °C wärmer – das erklärt einen Teil des geringeren Verbrauchs.", det_note_same: "Die Temperatur war ähnlich.", f_temperature_entity: "Außentemperatur-Sensor (optional)",
    edit: "Bearbeiten", dlg_save: "Speichern", cancel: "Abbrechen", edit_price: "Preis bearbeiten",
    set_price: "Preis anlegen", prices: "Preise", valid_from: "Gültig ab", valid_to: "Gültig bis (optional)",
    price_in: "Preis in ct pro", amount: "Menge (optional)", dlg_add: "Hinzufügen", del: "Löschen", open_end: "offen",
    detected: "Erkannte Befüllungen – antippen zum Übernehmen", none_yet: "Noch keine Preise angelegt.", close: "Schließen",
    refill: "Tankung", hint_level: "Bei jeder Tankung wird der Preis mit dem Restbestand im Tank gemischt (gewichteter Durchschnitt). Menge leer lassen, dann wird sie aus dem Füllstandsanstieg erkannt.",
    hint_range: "Jeder Preis gilt in seinem Zeitraum. Ohne „Gültig bis“ gilt er bis zum nächsten Eintrag. Vor dem ersten Eintrag gilt dessen Preis.", bad_input: "Bitte Datum und Preis eingeben.", cost: "Kosten",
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
    user_only: "The \"Verbrauchshistorie\" integration is not set up – prices are stored for this user only.",
    base_fee: "Base fee (optional)", per_month: "per month", per_year: "per year", base_word: "base fee", base_hint: "The base fee is spread over the days and added to the costs.",
    fc_title: "Billing year forecast", fc_until: "until", fc_cons: "Consumption", fc_cost: "Cost", fc_advance: "Advance payment", fc_back: "Back payment", fc_credit: "Credit",
    fc_seasonal: "based on last year's pattern", fc_linear: "linear from consumption so far", fc_since: "Billing year from",
    range_title: "Range", range_days: "days", range_until: "until about", range_about: "about", range_reach: "Tank lasts until", range_tank: "Tank", range_usable: "usable", range_reorder: "Order soon", range_empty: "Tank empty", range_far: "more than 3 years",
    range_seasonal: "based on last year's consumption", range_recent: "based on recent weeks", range_of: "of",
    f_advance: "Advance payment per month (optional)", advance_hint: "Used to compare with the forecast (back payment / credit).",
    f_billing_month: "Billing year starts in month (1–12)", f_tank_size: "Total tank size (optional)", f_tank_reserve: "Unusable remaining volume (optional)", f_reorder_days: "Reorder at (days of range)",
    det_then: "then", det_now: "now", det_cons: "Consumption", det_temp: "Avg. temperature", det_hgt: "Heating degree days", det_per_hgt: "per degree day", det_adj: "temperature-adjusted", det_colder: "colder", det_warmer: "warmer", det_hint: "Tip: set \"temperature_entity\" (outdoor temperature sensor) to compare temperatures here.", det_no_prev: "No comparison period last year.", det_note_cold: "It was {d} °C colder – this explains part of the higher consumption.", det_note_warm: "It was {d} °C warmer – this explains part of the lower consumption.", det_note_same: "The temperature was similar.", f_temperature_entity: "Outdoor temperature sensor (optional)",
    oil_year: "Consumption per year (estimate)", oil_cost: "Cost per year (last price)", oil_budget: "Recommended monthly budget",
    fc_best: "Recommended advance payment", fc_best_more: "more needed", fc_best_less: "less is enough", fc_best_ok: "fits", fc_best_buf: "incl. {b} % buffer", f_best_advance: "Show best advance payment", f_advance_buffer: "Buffer on the advance payment in % (optional)",
    live_now: "Now", live_meter: "Meter reading", live_level: "Level", save_failed: "Saving failed",
    f_power_entity: "Power (current, optional)", f_meter_entity: "Meter reading sensor (optional)",
    edit: "Edit", dlg_save: "Save", cancel: "Cancel", edit_price: "Edit price",
    set_price: "Add price", prices: "Prices", valid_from: "Valid from", valid_to: "Valid until (optional)",
    price_in: "Price in ct per", amount: "Amount (optional)", dlg_add: "Add", del: "Delete", open_end: "open",
    detected: "Detected refills – tap to use", none_yet: "No prices yet.", close: "Close",
    refill: "Refill", hint_level: "Each refill's price is blended with the remaining tank content (weighted average). Leave the amount empty to detect it from the level rise.",
    hint_range: "Each price applies to its period. Without 'valid until' it applies until the next entry. Before the first entry, its price applies.", bad_input: "Please enter date and price.", cost: "Cost",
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

/** Füllstandspunkte [{t, x}] (für Befüllungs-Erkennung und Mischpreis). */
function levelsFromStats(rows) {
  return rows.filter((r) => r.mean != null).map((r) => ({ t: toMs(r.start), x: r.mean })).sort((a, b) => a.t - b.t);
}
function levelsFromStates(states) {
  return states
    .map((s) => ({ t: s.lu !== undefined ? s.lu * 1000 : toMs(s.last_updated || s.last_changed || s.lc * 1000), x: parseFloat(s.s !== undefined ? s.s : s.state) }))
    .filter((p) => Number.isFinite(p.x) && Number.isFinite(p.t)).sort((a, b) => a.t - b.t);
}

/** Verlaufspunkte [{t, x}] -> SVG-Pfade (viewBox 100x40) für die Hintergrundgrafik einer Kachel. */
function sparkPaths(pts, t0, t1, zeroBase) {
  const N = 96, W = 100, H = 40;
  const inRange = pts.filter((p) => p.t <= t1);
  if (inRange.length < 2) return null;
  const vals = [];
  let carry = null, j = 0;
  for (let i = 0; i < N; i++) {
    const a = t0 + ((t1 - t0) * i) / N, b = t0 + ((t1 - t0) * (i + 1)) / N;
    while (j < inRange.length && inRange[j].t < a) { carry = inRange[j].x; j++; }
    let sum = 0, n = 0, k = j;
    while (k < inRange.length && inRange[k].t < b) { sum += inRange[k].x; n++; k++; }
    if (n) { carry = sum / n; j = k; }
    vals.push(carry);
  }
  const first = vals.findIndex((v) => v != null);
  if (first < 0) return null;
  const xs = vals.map((v, i) => (v == null ? null : [(i / (N - 1)) * W, v])).filter(Boolean);
  let min = Math.min(...xs.map((p) => p[1])), max = Math.max(...xs.map((p) => p[1]));
  if (zeroBase) min = Math.min(0, min);
  if (max - min < 1e-9) { max += 1; min -= 0 ; }
  const y = (v) => (H - 3 - ((v - min) / (max - min)) * (H - 8)).toFixed(2);
  const line = xs.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(2)},${y(p[1])}`).join(" ");
  const area = `${line} L${xs[xs.length - 1][0].toFixed(2)},${H} L${xs[0][0].toFixed(2)},${H} Z`;
  return { line, area };
}

/** Erkennt Befüllungen: zusammenhängende Anstiege >= 5 % des Maximalstands. [{t, amount}] neueste zuerst */
function detectRefills(levels) {
  if (levels.length < 2) return [];
  const thr = Math.max(...levels.map((l) => l.x)) * 0.05;
  const out = [];
  let start = null;
  for (let i = 1; i < levels.length; i++) {
    const up = levels[i].x > levels[i - 1].x;
    if (up && start == null) start = i - 1;
    if ((!up || i === levels.length - 1) && start != null) {
      const end = up ? i : i - 1;
      const amount = levels[end].x - levels[start].x;
      if (amount >= thr) out.push({ t: levels[start].t, amount: Math.round(amount) });
      start = null;
    }
  }
  return out.reverse();
}

const dayMs = (str) => { const [y, m, d] = str.split("-").map(Number); return new Date(y, m - 1, d).getTime(); };
const ymd = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

/** Kosten-Ereignisse bei Preisen mit Gültigkeitszeitraum (Strom, Gas, Wasser). Preise in ct. */
function costEventsRange(events, entries) {
  const es = entries.map((e) => ({ f: dayMs(e.from), t: e.to ? dayMs(e.to) + 86400000 : Infinity, p: e.price / 100 })).sort((a, b) => a.f - b.f);
  return events.map((ev) => {
    let p = null;
    for (const e of es) if (e.f <= ev.t && ev.t < e.t) p = e.p;
    if (p == null && es.length && ev.t < es[0].f) p = es[0].p; // vor dem ersten Eintrag gilt dessen Preis
    return { t: ev.t, v: p == null ? 0 : ev.v * p };
  });
}

/** Grundgebühr: wird tageweise auf die Zeit von der ersten Messung bis heute umgelegt. Betrag in Währung. */
function baseFeeEvents(events, entries, now = Date.now()) {
  const es = entries.map((e) => ({
    f: dayMs(e.from), t: e.to ? dayMs(e.to) + 86400000 : Infinity,
    base: Number(e.base) > 0 ? Number(e.base) : 0, per: e.base_period === "year" ? "year" : "month",
  })).sort((a, b) => a.f - b.f);
  if (!events.length || !es.length || !es.some((e) => e.base > 0)) return [];
  let t0 = Infinity;
  for (const ev of events) if (ev.t < t0) t0 = ev.t;
  const out = [];
  const d0 = new Date(t0);
  for (let d = new Date(d0.getFullYear(), d0.getMonth(), d0.getDate()); d.getTime() <= now; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) {
    const ms = d.getTime();
    let e = null;
    for (const x of es) if (x.f <= ms && ms < x.t) e = x;
    if (!e && ms < es[0].f) e = es[0]; // vor dem ersten Eintrag gilt dessen Grundgebühr
    if (!e || !e.base) continue;
    const days = e.per === "year" ? (new Date(d.getFullYear() + 1, 0, 1) - new Date(d.getFullYear(), 0, 1)) / 86400000
                                  : new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    out.push({ t: ms, v: e.base / days });
  }
  return out;
}

const yearShift = (ms, n) => { const d = new Date(ms); return new Date(d.getFullYear() + n, d.getMonth(), d.getDate(), d.getHours(), d.getMinutes()).getTime(); };
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const sumEv = (arr, a, b) => { let s = 0; for (const e of arr) if (e.t >= a && e.t < b) s += e.v; return s; };

/** Beginn des laufenden Abrechnungsjahres (Monat 1-12). */
function billingStart(now, month) {
  const y = new Date(now).getFullYear();
  const s = new Date(y, (month || 1) - 1, 1).getTime();
  return s <= now ? s : new Date(y - 1, (month || 1) - 1, 1).getTime();
}

/** Preiseintrag, der an einem Tag gilt (vor dem ersten Eintrag: der erste). */
function entryAt(entries, ms) {
  const es = entries.map((e) => ({ e, f: dayMs(e.from), t: e.to ? dayMs(e.to) + 86400000 : Infinity })).sort((a, b) => a.f - b.f);
  let hit = null;
  for (const x of es) if (x.f <= ms && ms < x.t) hit = x.e;
  if (!hit && es.length && ms < es[0].f) hit = es[0].e;
  return hit;
}

/** Hochrechnung bis zum Ende des Abrechnungsjahres (Verbrauch, Kosten, Abschlag-Vergleich). */
function forecastYear(events, entries, now, billingMonth) {
  if (!events.length) return null;
  const DAY = 86400000;
  const S = billingStart(now, billingMonth), E = yearShift(S, 1), P = yearShift(S, -1), nowPrev = yearShift(now, -1);
  const today0 = bucketStart(now, "day"), t = new Date(today0);
  const tomorrow0 = new Date(t.getFullYear(), t.getMonth(), t.getDate() + 1).getTime();
  let t0 = Infinity;
  for (const e of events) if (e.t < t0) t0 = e.t;
  const ytdCons = sumEv(events, S, now + 1);
  const elapsed = (now - Math.max(S, t0)) / DAY;
  let future, method, missingBase = 0;
  if (t0 <= P + 30 * DAY) {
    const priorYtd = sumEv(events, P, nowPrev);
    const factor = priorYtd > 0 ? clamp(ytdCons / priorYtd, 0.5, 1.5) : 1;
    future = events.filter((e) => e.t >= nowPrev && e.t < S).map((e) => ({ t: yearShift(e.t, 1), v: e.v * factor }));
    method = "seasonal";
  } else if (elapsed >= 7) {
    const daily = ytdCons / elapsed;
    future = [{ t: now, v: (daily * (tomorrow0 - now)) / DAY }];
    for (let d = tomorrow0; d < E; d = new Date(new Date(d).getFullYear(), new Date(d).getMonth(), new Date(d).getDate() + 1).getTime()) future.push({ t: d + 43200000, v: daily });
    method = "linear";
    // Beginnen die Daten erst nach dem Start des Abrechnungsjahres: fehlende Tage mit dem Tagesschnitt auffüllen
    const firstDay = bucketStart(t0, "day");
    for (let d = bucketStart(S, "day"); d < firstDay; d = new Date(new Date(d).getFullYear(), new Date(d).getMonth(), new Date(d).getDate() + 1).getTime()) future.push({ t: d + 43200000, v: daily });
    if (firstDay > S && entries.length) missingBase = sumEv(baseFeeEvents([{ t: S, v: 0 }], entries, firstDay - 1), 0, Infinity);
  } else return null;
  const foreCons = ytdCons + sumEv(future, 0, Infinity);
  let foreCost = null, advance = null, diff = null;
  if (entries.length) {
    const past = [...costEventsRange(events, entries), ...baseFeeEvents(events, entries, now)];
    const ytdCost = sumEv(past, S, now + 1);
    const futCost = sumEv(costEventsRange(future, entries), 0, Infinity);
    const baseRest = sumEv(baseFeeEvents([{ t: tomorrow0, v: 0 }], entries, E - 1), 0, Infinity);
    foreCost = ytdCost + futCost + baseRest + missingBase;
    const cur = entryAt(entries, today0);
    if (cur && Number(cur.advance) > 0) { advance = Number(cur.advance); diff = foreCost - advance * 12; }
  }
  return { S, E, method, ytdCons, foreCons, foreCost, advance, diff };
}

/** Jahresverbrauch und -kosten bei Tankfüllungen (letzter Preis) für die monatliche Rücklage. */
function oilYear(events, dataStart, entries, now = Date.now()) {
  const DAY = 86400000;
  const span = (now - dataStart) / DAY;
  let liters, method;
  if (span >= 330) { liters = sumEv(events, now - 365 * DAY, now); method = "last_year"; }
  else if (span >= 14) { liters = (sumEv(events, 0, now) / span) * 365; method = "linear"; }
  else return null;
  let cost = null, price = null;
  if (entries.length) {
    const last = [...entries].sort((a, b) => dayMs(a.from) - dayMs(b.from)).pop();
    price = last.price / 100;
    const base = (Number(last.base) > 0 ? Number(last.base) : 0) * (last.base_period === "year" ? 1 : 12);
    cost = liters * price + base;
  }
  return { liters, cost, price, method };
}

/** Reichweite eines Tanks: saisonal nach Vorjahr, sonst nach dem Verbrauch der letzten Wochen. */
function rangeForecast(events, dataStart, level, now = Date.now()) {
  const DAY = 86400000;
  if (!(level > 0)) return { days: 0, date: now, method: "empty" };
  const recent30 = sumEv(events, now - 30 * DAY, now);
  if (dataStart <= now - 330 * DAY) {
    const daily = new Map();
    for (const e of events) { const k = bucketStart(e.t, "day"); daily.set(k, (daily.get(k) || 0) + e.v); }
    const prevNow = yearShift(now, -1);
    const prev30 = sumEv(events, prevNow - 30 * DAY, prevNow);
    const factor = prev30 > 0 ? clamp(recent30 / prev30, 0.5, 1.5) : 1;
    const today = new Date(now);
    let cum = 0;
    for (let i = 0; i < 1095; i++) {
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i);
      let p = new Date(d.getFullYear() - 1, d.getMonth(), d.getDate());
      while (p.getTime() > now) p = new Date(p.getFullYear() - 1, p.getMonth(), p.getDate());
      let sum = 0;
      for (let k = -3; k <= 3; k++) sum += daily.get(new Date(p.getFullYear(), p.getMonth(), p.getDate() + k).getTime()) || 0;
      cum += (sum / 7) * factor;
      if (cum >= level) return { days: i, date: d.getTime(), method: "seasonal" };
    }
    return { days: null, date: null, method: "seasonal" };
  }
  if (dataStart <= now - 7 * DAY) {
    const w = Math.min(30, (now - dataStart) / DAY);
    const avg = sumEv(events, now - w * DAY, now) / w;
    if (avg < 1e-6) return { days: null, date: null, method: "recent" };
    const days = level / avg;
    return { days: Math.round(days), date: now + days * DAY, method: "recent" };
  }
  return null;
}

/** Kosten-Ereignisse für Tankfüllstände: gewichteter Durchschnittspreis aus Restbestand + Tankung. */
function costEventsLevel(events, levels, entries) {
  if (!entries.length) return [];
  const es = entries.map((e) => ({ f: dayMs(e.from), p: e.price / 100, a: e.amount })).sort((a, b) => a.f - b.f);
  const levelAt = (t) => { let x = null; for (const l of levels) { if (l.t <= t) x = l.x; else break; } return x == null ? (levels[0]?.x ?? 0) : x; };
  const maxAfter = (t) => { let m = -Infinity; for (const l of levels) if (l.t >= t && l.t < t + 3 * 86400000) m = Math.max(m, l.x); return m; };
  let avg = es[0].p, i = 0;
  const apply = (e) => {
    const L0 = levelAt(e.f);
    let a = e.a > 0 ? e.a : Math.max(0, maxAfter(e.f) - L0);
    avg = a <= 0 || L0 <= 0 ? e.p : (L0 * avg + a * e.p) / (L0 + a);
  };
  const sorted = [...events].sort((a, b) => a.t - b.t);
  return sorted.map((ev) => {
    while (i < es.length && es[i].f <= ev.t) apply(es[i++]);
    return { t: ev.t, v: ev.v * avg };
  });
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
function buildModel(events, period, now = Date.now(), costEvents = null) {
  const agg = aggregate(events, period);
  const costAgg = costEvents && costEvents.length ? aggregate(costEvents, period) : null;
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

  const rows = keys.map((k) => ({ key: k, value: agg.get(k), trend: trendOf(k), cost: costAgg ? costAgg.get(k) || 0 : null }));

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

  return { cur, curCost: costAgg ? costAgg.get(curKey) || 0 : null, curKey, rows, headPct, labelKey, labelAt, max: Math.max(cur, ...rows.map((r) => r.value), 0) };
}

/** Ende (exklusiv) einer Periode, die bei key beginnt. */
function periodEnd(key, period) {
  const d = new Date(key);
  if (period === "day") return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime();
  if (period === "week") return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 7).getTime();
  if (period === "month") return new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime();
  return new Date(d.getFullYear() + 1, 0, 1).getTime();
}

/** Temperaturen [{t, x}] (stündlich) im Zeitraum: Tagesmittel, Ø, Heizgradtage (Grenze `limit` °C). */
function tempStats(pts, a, b, limit) {
  const days = new Map();
  for (const p of pts) {
    if (p.t < a || p.t >= b) continue;
    const k = bucketStart(p.t, "day"), d = days.get(k) || { s: 0, n: 0 };
    d.s += p.x; d.n++; days.set(k, d);
  }
  if (!days.size) return null;
  let sum = 0, hgt = 0;
  for (const d of days.values()) { const m = d.s / d.n; sum += m; hgt += Math.max(0, limit - m); }
  return { avg: sum / days.size, hgt, days: days.size };
}

/** Reihen für das Diagramm: Tag = Stundenwerte (x = Stunde), sonst Tagesmittel (x = Tag der Periode). */
function tempSeries(pts, a, b, period) {
  const out = [];
  if (period === "day") {
    for (const p of pts) if (p.t >= a && p.t < b) out.push({ i: new Date(p.t).getHours(), x: p.x });
    return out;
  }
  const days = new Map();
  for (const p of pts) {
    if (p.t < a || p.t >= b) continue;
    const k = bucketStart(p.t, "day"), d = days.get(k) || { s: 0, n: 0 };
    d.s += p.x; d.n++; days.set(k, d);
  }
  for (const [k, d] of [...days].sort((x, y) => x[0] - y[0])) out.push({ i: Math.round((k - a) / 86400000), x: d.s / d.n });
  return out;
}

/** Vergleich einer Periode mit dem gleichen Zeitraum des Vorjahres (Verbrauch + Temperatur). */
function detailModel(events, temps, period, key, now = Date.now(), limit = 15) {
  const prevKey = prevYearStart(key, period);
  const end = periodEnd(key, period);
  const cur = end > now;
  const to = cur ? now : end;
  const shiftBack = (t) => (period === "week" ? t - 364 * 86400000 : yearShift(t, -1));
  const pFrom = prevKey, pTo = cur ? shiftBack(now) : periodEnd(prevKey, period);
  const cons = sumRange(events, key, to), pCons = sumRange(events, pFrom, pTo);
  const hasPrev = events.some((e) => e.t < pTo);
  const ts = temps && temps.length ? tempStats(temps, key, to, limit) : null;
  const pts = temps && temps.length ? tempStats(temps, pFrom, pTo, limit) : null;
  const m = { period, key, prevKey, from: key, to, pFrom, pTo, cur, cons, pCons, hasPrev, consPct: pCons > 0 ? Math.round(((cons - pCons) / pCons) * 100) : null, t: ts, pt: pts };
  if (ts && pts) {
    m.dTemp = ts.avg - pts.avg;
    if (ts.hgt >= 1 && pts.hgt >= 1) {
      m.perHgt = cons / ts.hgt; m.pPerHgt = pCons / pts.hgt;
      m.adjPct = m.pPerHgt > 0 ? Math.round(((m.perHgt - m.pPerHgt) / m.pPerHgt) * 100) : null;
    }
  }
  if (temps && temps.length) m.series = { now: tempSeries(temps, key, to, period), prev: tempSeries(temps, pFrom, pTo, period) };
  return m;
}

/** SVG-Pfade (viewBox 100x40) für zwei Temperaturreihen auf gemeinsamer Skala. */
function tempPaths(a, b) {
  const all = [...a, ...b];
  if (all.length < 2) return null;
  let lo = Math.min(...all.map((p) => p.x)), hi = Math.max(...all.map((p) => p.x));
  if (hi - lo < 1) { lo -= 0.5; hi += 0.5; }
  const maxI = Math.max(1, ...all.map((p) => p.i));
  const xy = (p) => [(p.i / maxI) * 100, 38 - ((p.x - lo) / (hi - lo)) * 36];
  const line = (arr) => arr.length < 2 ? "" : arr.map((p, k) => { const [x, y] = xy(p); return `${k ? "L" : "M"}${x.toFixed(2)},${y.toFixed(2)}`; }).join(" ");
  const zero = lo < 0 && hi > 0 ? 38 - ((0 - lo) / (hi - lo)) * 36 : null;
  return { now: line(a), prev: line(b), lo, hi, zero };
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
    this._prices = {};
    this._spark = {};
  }

  static getConfigElement() { return document.createElement("verbrauchshistorie-card-editor"); }
  static getStubConfig(hass) {
    const e = Object.keys(hass?.states || {}).find((id) => id.startsWith("sensor.")) || "";
    return { entity: e, mode: "power", name: "Strom" };
  }

  setConfig(config) {
    if (!config || (!config.entity && !config.entities?.length)) throw new Error("entity oder entities fehlt / entity or entities is required");
    const { entities, entity, name, mode, unit, decimals, min_drop, billing_month, tank_size, tank_reserve, reorder_days, temperature_entity, ...base } = config;
    const defaults = { mode: "power", decimals: 0, history_years: 3, min_drop: 0 };
    const list = entities?.length ? entities : [{ entity, name, mode, unit, decimals, min_drop, billing_month, tank_size, tank_reserve, reorder_days, temperature_entity }];
    this._items = list.map((e) => {
      const item = typeof e === "string" ? { entity: e } : { ...e };
      // gemeinsame Optionen der Karte dienen als Vorgabe für jeden Eintrag
      for (const k of ["mode", "unit", "decimals", "min_drop", "billing_month", "tank_size", "tank_reserve", "reorder_days", "temperature_entity"]) if (item[k] === undefined && config[k] !== undefined) item[k] = config[k];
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
    if (this._hass) { this._load(); this._syncSensors(); }
  }

  /** Einstellungen an die Integration melden: daraus entstehen Sensoren (Reichweite, Hochrechnung, Grundlast ...). */
  _syncSensors() {
    const list = (this._items || []).filter((i) => i.entity).map((i) => ({
      entity_id: i.entity, mode: i.mode, name: i.name ?? null, unit: i.unit ?? null, currency: i.currency ?? null,
      power_entity: i.power_entity ?? null, min_drop: Number(i.min_drop) || 0, billing_month: Number(i.billing_month) || null,
      tank_size: Number(i.tank_size) || null, tank_reserve: Number(i.tank_reserve) || null, reorder_days: Number(i.reorder_days) || null,
      anomaly_factor: Number(i.anomaly_factor) || null, sensors: i.sensors === false ? false : null,
      best_advance: i.best_advance === true ? true : null, advance_buffer: Number(i.advance_buffer) || null,
    }));
    const sig = JSON.stringify(list);
    if (!list.length || sig === this._syncSig) return;
    this._syncSig = sig;
    this._hass.callWS({ type: "verbrauchshistorie/entities/set", entities: list }).catch(() => { this._syncSig = null; }); // Integration nicht eingerichtet: still ignorieren
  }

  /** Preise laden: bevorzugt zentral über die Integration (für alle Benutzer), sonst Benutzerdaten. */
  async _loadPrices() {
    let shared = null, user = {};
    try { shared = await this._hass.callWS({ type: "verbrauchshistorie/prices/get" }); } catch (e) { shared = null; }
    try { user = (await this._hass.callWS({ type: "frontend/get_user_data", key: PRICE_KEY }))?.value || {}; } catch (e) { user = {}; }
    if (shared) {
      this._backend = "shared";
      // einmalige Übernahme früher lokal gespeicherter Preise in den zentralen Speicher
      const mig = Object.keys(user).filter((k) => Array.isArray(user[k]) && user[k].length && !(shared[k] && shared[k].length));
      try {
        for (const k of mig) shared = await this._hass.callWS({ type: "verbrauchshistorie/prices/set", entity_id: k, entries: user[k] });
        if (mig.length) await this._hass.callWS({ type: "frontend/set_user_data", key: PRICE_KEY, value: {} });
      } catch (e) { console.error("verbrauchshistorie: Migration fehlgeschlagen", e); }
      this._prices = shared;
    } else {
      this._backend = "user";
      this._prices = user;
    }
    this._pricesLoaded = true;
    this._render();
  }

  async _savePrices(entity) {
    try {
      if (this._backend === "shared") {
        this._prices = await this._hass.callWS({ type: "verbrauchshistorie/prices/set", entity_id: entity, entries: this._prices[entity] || [] });
      } else {
        await this._hass.callWS({ type: "frontend/set_user_data", key: PRICE_KEY, value: this._prices });
      }
    } catch (e) { console.error("verbrauchshistorie: Preise konnten nicht gespeichert werden", e); throw e; }
  }

  _entries() { return (this._prices && this._prices[this._config.entity]) || []; }

  _costEvents() {
    const en = this._entries();
    if (!en.length || !this._events) return null;
    const m = this._costMemo;
    if (m && m.ev === this._events && m.en === en) return m.out;
    const out = this._config.mode === "level"
      ? [...costEventsLevel(this._events, this._levels || [], en), ...baseFeeEvents(this._events, en)]
      : [...costEventsRange(this._events, en), ...baseFeeEvents(this._events, en)];
    this._costMemo = { ev: this._events, en, out };
    return out;
  }

  _money(v) {
    return v.toLocaleString(this._lang, { style: "currency", currency: this._config.currency || "EUR" });
  }

  async _openDialog() {
    this._closeDialog();
    await this._loadPrices(); // aktuellen Stand holen (andere Geräte/Benutzer)
    this._closeDialog();
    const host = document.createElement("div");
    host.attachShadow({ mode: "open" });
    // Karten in Pop-ups (z. B. Bubble Card, browser_mod) schließen sich bei Klicks „außerhalb“.
    // Das Preis-Popup hängt am <body>, daher Ereignisse hier stoppen, damit das umgebende Pop-up offen bleibt.
    for (const ev of ["click", "mousedown", "mouseup", "pointerdown", "pointerup", "touchstart", "touchend", "focusin", "focusout"]) {
      host.addEventListener(ev, (e) => e.stopPropagation());
    }
    document.body.appendChild(host);
    this._dlg = host;
    this._dlgEntity = this._config.entity;
    this._drawDialog();
  }
  _closeDialog() { this._dlg?.remove(); this._dlg = null; }

  _drawDialog(prefill = {}) {
    if (!this._dlg) return;
    const t = this._t, c = this._config, level = c.mode === "level";
    const list = [...this._entries()].sort((a, b) => b.from.localeCompare(a.from));
    const dfmt = (s) => dayMs(s) ? new Date(dayMs(s)).toLocaleDateString(this._lang) : s;
    const unit = esc(this._unit);
    const refills = level ? detectRefills(this._levels || []).slice(0, 6) : [];
    const last = list[0];
    const rows = list.length ? list.map((e, i) => `<div class="it${e.id === prefill.id ? " editing" : ""}">
        <div><b>${level ? `${t.refill} ${dfmt(e.from)}` : `${dfmt(e.from)} – ${e.to ? dfmt(e.to) : t.open_end}`}</b>
        <div class="s">${level && e.amount ? `${this._fmt(Number(e.amount))} ${unit} · ` : ""}${e.price.toLocaleString(this._lang, { maximumFractionDigits: 3 })} ct / ${unit}${e.advance > 0 ? ` · ${t.fc_advance} ${this._money(Number(e.advance))} ${t.per_month}` : ""}${e.base > 0 ? ` · ${this._money(Number(e.base))} ${e.base_period === "year" ? t.per_year : t.per_month} ${t.base_word}` : ""}</div></div>
        <div class="ac"><button class="x" data-edit="${esc(e.id)}" title="${t.edit}">✎</button><button class="x" data-del="${esc(e.id)}" title="${t.del}">✕</button></div></div>`).join("") : `<div class="s">${t.none_yet}</div>`;
    this._dlg.shadowRoot.innerHTML = `
      <style>
        .ov { position:fixed; inset:0; background:rgba(0,0,0,.5); z-index:9999; display:flex; align-items:center; justify-content:center; font-family:var(--paper-font-body1_-_font-family, Roboto, sans-serif); }
        .pn { background:var(--card-background-color,#fff); color:var(--primary-text-color,#111); width:min(440px,94vw); max-height:88vh; overflow:auto; border-radius:18px; padding:18px; box-sizing:border-box; }
        h2 { margin:0 0 12px; font-size:1.25em; display:flex; justify-content:space-between; align-items:center; }
        h4 { margin:16px 0 6px; font-size:1em; }
        .it { display:flex; justify-content:space-between; align-items:center; padding:10px 12px; border:1px solid var(--divider-color,#ddd); border-radius:12px; margin-bottom:8px; }
        .s { color:var(--secondary-text-color,#666); font-size:.9em; }
        label { display:block; font-size:.85em; color:var(--secondary-text-color,#666); margin:10px 0 3px; }
        input, select { width:100%; box-sizing:border-box; padding:10px; font:inherit; border-radius:10px; border:1px solid var(--divider-color,#ccc); background:var(--secondary-background-color,#f4f4f4); color:inherit; }
        .two { display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1fr); gap:10px; }
        .two > div { min-width:0; }
        input[type=date] { min-width:0; max-width:100%; min-height:42px; -webkit-appearance:none; appearance:none; text-align:left; }
        button { font:inherit; cursor:pointer; color:inherit; }
        .ac { display:flex; gap:2px; flex:none; } .ver { margin-top:14px; text-align:center; font-size:.75em; color:var(--secondary-text-color,#666); opacity:.7; }
        .it.editing { border-color:var(--primary-color,#03a9f4); }
        .ghost { margin-top:8px; width:100%; padding:10px; border-radius:12px; border:1px solid var(--divider-color,#ccc); background:none; }
        .x { background:none; border:0; font-size:1.1em; color:var(--secondary-text-color,#666); }
        .add { margin-top:14px; width:100%; padding:12px; border-radius:12px; border:0; background:var(--primary-color,#03a9f4); color:var(--text-primary-color,#fff); font-weight:600; }
        .chips { display:flex; flex-wrap:wrap; gap:6px; } .chips button { border:1px solid var(--divider-color,#ccc); background:none; border-radius:14px; padding:4px 10px; }
        .err { color:var(--error-color,#d32f2f); margin-top:8px; min-height:1em; font-size:.9em; }
      </style>
      <div class="ov"><div class="pn">
        <h2><span>${t.prices}${c.name ? ` – ${esc(c.name)}` : ""}</span><button class="x" data-close>✕</button></h2>
        ${rows}
        <h4>${prefill.id ? t.edit_price : t.set_price}</h4>
        <div class="s">${level ? t.hint_level : t.hint_range}</div>
        ${this._backend === "user" ? `<div class="s" style="margin-top:6px">⚠ ${t.user_only}</div>` : ""}
        ${refills.length ? `<label>${t.detected}</label><div class="chips">${refills.map((f) => `<button data-fill="${ymd(f.t)}|${f.amount}">${new Date(f.t).toLocaleDateString(this._lang)} · +${this._fmt(f.amount)} ${unit}</button>`).join("")}</div>` : ""}
        <div class="two">
          <div><label>${level ? t.refill : t.valid_from}</label><input type="date" id="f_from" value="${prefill.from || ymd(Date.now())}"></div>
          ${level ? `<div><label>${t.amount} (${unit})</label><input type="number" id="f_amount" min="0" step="1" value="${prefill.amount || ""}"></div>`
                  : `<div><label>${t.valid_to}</label><input type="date" id="f_to" value="${prefill.to || ""}"></div>`}
        </div>
        <label>${t.price_in} ${unit}</label>
        <input type="number" id="f_price" min="0" step="0.01" inputmode="decimal" value="${prefill.price ?? (last ? last.price : "")}">
        <label>${t.base_fee}</label>
        <div class="two">
          <input type="number" id="f_base" min="0" step="0.01" inputmode="decimal" placeholder="€" value="${prefill.base ?? (last && last.base ? last.base : "")}">
          <select id="f_base_p"><option value="month"${(prefill.base_period ?? last?.base_period) === "year" ? "" : " selected"}>${t.per_month}</option><option value="year"${(prefill.base_period ?? last?.base_period) === "year" ? " selected" : ""}>${t.per_year}</option></select>
        </div>
        <div class="s" style="margin-top:4px">${t.base_hint}</div>
        ${level ? "" : `<label>${t.f_advance}</label>
        <input type="number" id="f_adv" min="0" step="0.01" inputmode="decimal" placeholder="€" value="${prefill.advance ?? (last && last.advance ? last.advance : "")}">
        <div class="s" style="margin-top:4px">${t.advance_hint}</div>`}
        <div class="err" id="err"></div>
        <button class="add" data-add>${prefill.id ? t.dlg_save : t.dlg_add}</button>
        ${prefill.id ? `<button class="ghost" data-cancel>${t.cancel}</button>` : ""}
        <div class="ver">Verbrauchshistorie v${VERSION}</div>
      </div></div>`;
    const root = this._dlg.shadowRoot;
    root.querySelector(".ov").addEventListener("click", (e) => { if (e.target.classList.contains("ov")) this._closeDialog(); });
    root.querySelector("[data-close]").onclick = () => this._closeDialog();
    root.querySelectorAll("[data-del]").forEach((b) => (b.onclick = async () => {
      this._prices[this._dlgEntity] = this._entries().filter((e) => e.id !== b.dataset.del);
      try { await this._savePrices(this._dlgEntity); } catch (e) { /* Fehler steht in der Konsole */ }
      this._drawDialog(); this._render();
    }));
    root.querySelectorAll("[data-edit]").forEach((b) => (b.onclick = () => {
      const e = this._entries().find((x) => x.id === b.dataset.edit);
      if (e) this._drawDialog({ id: e.id, from: e.from, to: e.to || "", amount: e.amount || "", price: e.price, base: e.base || "", base_period: e.base_period || "month", advance: e.advance || "" });
    }));
    root.querySelector("[data-cancel]")?.addEventListener("click", () => this._drawDialog());
    root.querySelectorAll("[data-fill]").forEach((b) => (b.onclick = () => {
      const [from, amount] = b.dataset.fill.split("|");
      this._drawDialog({ from, amount, price: root.getElementById("f_price").value });
    }));
    root.querySelector("[data-add]").onclick = async () => {
      try {
        const from = root.getElementById("f_from").value;
        const price = parseFloat(String(root.getElementById("f_price").value).replace(",", "."));
        if (!from || !Number.isFinite(price) || price < 0) { root.getElementById("err").textContent = t.bad_input; return; }
        const entry = { id: prefill.id || String(Date.now()), from, price };
        if (level) { const a = parseFloat(root.getElementById("f_amount").value); if (a > 0) entry.amount = a; }
        else { const to = root.getElementById("f_to").value; if (to) entry.to = to; }
        const base = parseFloat(String(root.getElementById("f_base").value).replace(",", "."));
        if (base > 0) { entry.base = base; entry.base_period = root.getElementById("f_base_p").value; }
        if (!level) { const adv = parseFloat(String(root.getElementById("f_adv").value).replace(",", ".")); if (adv > 0) entry.advance = adv; }
        this._prices[this._dlgEntity] = prefill.id ? this._entries().map((x) => (x.id === prefill.id ? entry : x)) : [...this._entries(), entry];
        await this._savePrices(this._dlgEntity); this._drawDialog(); this._render();
      } catch (e) {
        console.error("verbrauchshistorie:", e);
        const el = root.getElementById("err"); if (el) el.textContent = `${t.save_failed}: ${e?.message || e}`;
      }
    };
  }

  _select(i) {
    if (i === this._idx) return;
    this._idx = i;
    this._open = null;
    this._config = this._items[i];
    const c = this._cache[this._config.entity];
    if (c) { Object.assign(this, c); this._loadedFor = this._config.entity; this._render(); }
    else this._load();
  }

  getCardSize() { return 8; }

  set hass(hass) {
    const first = !this._hass;
    this._hass = hass;
    this._updateLive(); // nur Kacheln aktualisieren, kein komplettes Neuzeichnen
    if (first) { this._loadPrices(); this._syncSensors(); }
    if (this._config && (first || this._loadedFor !== this._config.entity)) this._load();
    if (!this._timer) this._timer = setInterval(() => this._tick(), 10 * 60 * 1000);
  }

  disconnectedCallback() { clearInterval(this._timer); this._timer = null; } // Popup bleibt offen, auch wenn ein Pop-up die Karte kurz entfernt
  connectedCallback() { if (this._config && !this._timer && this._hass) this._timer = setInterval(() => this._tick(), 10 * 60 * 1000); }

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
      let levels = c.mode === "level" ? levelsFromStats(rows) : [];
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
        if (c.mode === "level") levels = levelsFromStates(hist?.[c.entity] || []);
        fallback = events.length > 0;
      }
      let temps = [];
      if (c.temperature_entity) {
        try {
          const tr = await this._hass.callWS({
            type: "recorder/statistics_during_period", start_time: start.toISOString(), end_time: now.toISOString(),
            statistic_ids: [c.temperature_entity], period: "hour", types: ["mean"],
          });
          temps = (tr?.[c.temperature_entity] || []).filter((r) => r.mean != null).map((r) => ({ t: toMs(r.start), x: r.mean })).sort((a, b) => a.t - b.t);
        } catch (e) { temps = []; }
      }
      res = { _levels: levels, _events: events, _temps: temps, _state: events.length ? "ready" : "empty", _fallback: fallback, _error: "" };
    } catch (err) {
      console.error("verbrauchshistorie:", err);
      res = { _levels: [], _events: null, _temps: [], _state: "error", _fallback: false, _error: err?.message || String(err) };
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

  /** Live-Kacheln: aktueller Bezug / Zählerstand / Füllstand */
  _liveTiles() {
    const c = this._config, t = this._t, out = [];
    if (c.mode === "power") {
      out.push({ label: t.live_now, entity: c.entity });
      if (c.meter_entity) out.push({ label: t.live_meter, entity: c.meter_entity, meter: true });
    } else if (c.mode === "energy") {
      if (c.power_entity) out.push({ label: t.live_now, entity: c.power_entity });
      out.push({ label: t.live_meter, entity: c.entity, meter: true });
    } else {
      const reserve = Math.max(0, Number(c.tank_reserve) || 0);
      out.push({ label: reserve ? `${t.live_level} (${t.range_usable})` : t.live_level, entity: c.entity, reserve });
    }
    return out;
  }

  _fmtState(id, reserve = 0) {
    const h = this._hass, st = h?.states?.[id];
    if (!st) return "–";
    if (reserve > 0) { // nutzbarer Füllstand = Messwert minus nicht nutzbare Restmenge
      const n = parseFloat(st.state);
      if (Number.isFinite(n)) {
        const d = Math.min(2, (String(st.state).split(".")[1] || "").length), u = st.attributes?.unit_of_measurement || "";
        return `${Math.max(0, n - reserve).toLocaleString(this._lang, { minimumFractionDigits: d, maximumFractionDigits: d })} ${u}`.trim();
      }
    }
    try { if (typeof h.formatEntityState === "function") return h.formatEntityState(st); } catch (e) { /* Fallback unten */ }
    const n = parseFloat(st.state), u = st.attributes?.unit_of_measurement || "";
    return Number.isFinite(n) ? `${n.toLocaleString(this._lang, { maximumFractionDigits: 2 })} ${u}`.trim() : st.state;
  }

  _tick() { this._load(true); this._loadSparks(true); }

  /** Verlauf (24 h) für die Kachel-Hintergrundgrafiken laden; Zähler (total) bekommen keine Grafik. */
  async _loadSparks(force) {
    if (!this._hass || !this._config) return;
    const now = Date.now();
    await Promise.all(this._liveTiles().map(async (tile) => {
      const cur = this._spark[tile.entity];
      if (!force && cur && now - cur.at < 5 * 60000) return;
      this._spark[tile.entity] = { at: now, pts: cur ? cur.pts : null };
      // Zählerstände steigen nur – dafür keine Grafik
      const cls = this._hass.states?.[tile.entity]?.attributes?.state_class;
      if (tile.meter || cls === "total_increasing" || cls === "total") { this._spark[tile.entity].pts = null; return; }
      try {
        const h = await this._hass.callWS({
          type: "history/history_during_period",
          start_time: new Date(now - 24 * 3600000).toISOString(),
          end_time: new Date(now).toISOString(),
          entity_ids: [tile.entity],
          minimal_response: true, no_attributes: true, significant_changes_only: false,
        });
        this._spark[tile.entity].pts = levelsFromStates(h?.[tile.entity] || []);
      } catch (e) { /* ohne Grafik weiter */ }
    }));
    this._drawSparks();
  }

  _drawSparks() {
    const root = this.shadowRoot;
    if (!root || !this._config) return;
    const tiles = this._liveTiles(), now = Date.now();
    root.querySelectorAll("[data-spark]").forEach((el) => {
      const tile = tiles[Number(el.dataset.spark)];
      const d = tile && this._spark[tile.entity];
      const unit = this._hass?.states?.[tile?.entity]?.attributes?.unit_of_measurement;
      const g = d && d.pts ? sparkPaths(d.pts, now - 24 * 3600000, now, unit === "W" || unit === "kW") : null;
      el.innerHTML = g ? `<svg viewBox="0 0 100 40" preserveAspectRatio="none"><path class="a" d="${g.area}"/><path class="l" d="${g.line}"/></svg>` : "";
    });
  }

  _updateLive() {
    const root = this.shadowRoot;
    if (!root || !this._config) return;
    const tiles = this._liveTiles();
    root.querySelectorAll("[data-live]").forEach((el) => {
      const tile = tiles[Number(el.dataset.live)];
      if (tile) { const v = this._fmtState(tile.entity, tile.reserve); if (el.textContent !== v) el.textContent = v; }
    });
  }

  _isOpen(key) { return !!this._open && this._open.period === this._period && this._open.key === key; }

  _rangeName(key, period) {
    const d = new Date(key);
    if (period === "year") return String(d.getFullYear());
    if (period === "month") return d.toLocaleDateString(this._lang, { month: "short", year: "numeric" }).replace(".", "");
    if (period === "week") return `${this._t.kw} ${isoWeek(key)} ${d.getFullYear()}`;
    return d.toLocaleDateString(this._lang, { day: "numeric", month: "numeric", year: "numeric" });
  }

  /** Aufgeklappte Detailansicht einer Periode: Verbrauch und Temperatur gegenüber dem Vorjahr. */
  _detailHtml(key) {
    const t = this._t, c = this._config, unit = this._unit;
    const hasTemp = !!c.temperature_entity;
    const m = detailModel(this._events || [], this._temps || [], this._period, key, Date.now(), Number(c.heating_limit) || 15);
    const f1 = (v) => v.toLocaleString(this._lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    const f2 = (v) => v.toLocaleString(this._lang, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const sgn = (v, f) => (v > 0 ? "+" : v < 0 ? "−" : "") + f(Math.abs(v));
    const delta = (pct) => (pct == null ? "" : `<span class="${pct <= 0 ? "good" : "bad"}">${sgn(pct, (x) => x)}%</span>`);
    const nowName = this._rangeName(m.key, m.period), prevName = this._rangeName(m.prevKey, m.period);
    if (!m.hasPrev) return `<div class="det"><div class="dn">${t.det_no_prev}</div></div>`;
    let rows = `<div class="dr"><span></span><b>${esc(prevName)}</b><b>${esc(nowName)}</b><b></b></div>
      <div class="dr"><span>${t.det_cons}</span><span>${this._fmt(m.pCons)} ${unit}</span><span>${this._fmt(m.cons)} ${unit}</span>${delta(m.consPct)}</div>`;
    let note = "", chart = "";
    if (m.t && m.pt) {
      rows += `<div class="dr"><span>${t.det_temp}</span><span>${f1(m.pt.avg)} °C</span><span>${f1(m.t.avg)} °C</span><span>${sgn(m.dTemp, f1)} °</span></div>`;
      if (m.perHgt != null) {
        rows += `<div class="dr"><span>${t.det_hgt}</span><span>${Math.round(m.pt.hgt)}</span><span>${Math.round(m.t.hgt)}</span><span></span></div>
          <div class="dr"><span>${t.det_cons} ${t.det_per_hgt}</span><span>${f2(m.pPerHgt)} ${unit}</span><span>${f2(m.perHgt)} ${unit}</span>${delta(m.adjPct)}</div>`;
      }
      const d = Math.abs(m.dTemp);
      note = d < 0.5 ? t.det_note_same : (m.dTemp < 0 ? t.det_note_cold : t.det_note_warm).replace("{d}", f1(d));
      const tp = m.series ? tempPaths(m.series.now, m.series.prev) : null;
      if (tp) {
        const lab = (v) => `${Math.round(v)} °C`;
        chart = `<div class="tc"><svg viewBox="0 0 100 40" preserveAspectRatio="none">
          ${tp.zero != null ? `<line class="z" x1="0" x2="100" y1="${tp.zero.toFixed(2)}" y2="${tp.zero.toFixed(2)}"></line>` : ""}
          <path class="p" d="${tp.prev}"></path><path class="n" d="${tp.now}"></path></svg>
          <span class="tmax">${lab(tp.hi)}</span><span class="tmin">${lab(tp.lo)}</span></div>
          <div class="tleg"><span class="ln"></span>${esc(nowName)} <span class="ln p"></span>${esc(prevName)}</div>`;
      }
    } else if (!hasTemp) note = t.det_hint;
    return `<div class="det">${rows}${chart}${note ? `<div class="dn">${note}</div>` : ""}</div>`;
  }

  /** Hochrechnung (Strom/Gas) bzw. Reichweite (Füllstand) als Box unter den Live-Kacheln. */
  _forecastHtml() {
    if (this._state !== "ready" || !this._events) return "";
    const c = this._config, t = this._t, unit = esc(this._unit);
    const dfmt = (ms) => new Date(ms).toLocaleDateString(this._lang);
    if (c.mode === "level") {
      const st = this._hass?.states?.[c.entity];
      const level = parseFloat(st?.state);
      if (!Number.isFinite(level)) return "";
      const ds = (this._levels && this._levels[0] ? this._levels[0].t : null) ?? (this._events[0] ? this._events[0].t : Date.now());
      const reserve = Math.max(0, Number(c.tank_reserve) || 0);
      const usable = Math.max(0, level - reserve); // nutzbarer Inhalt
      const rf = rangeForecast(this._events, ds, usable);
      if (!rf) return "";
      const soon = rf.days != null && rf.days < (Number(c.reorder_days) || 45);
      const cap = Number(c.tank_size) - reserve;
      const tank = cap > 0 ? `<div class="fl"><span>${t.range_tank}</span><b>${Math.round((usable / cap) * 100)} % (${this._fmt(usable)} ${t.range_of} ${this._fmt(cap)} ${unit}${reserve ? " " + t.range_usable : ""})</b></div>` : "";
      let best = "";
      if (c.best_advance) {
        const oy = oilYear(this._events, ds, this._entries());
        if (oy && oy.cost != null) {
          const buf = Math.max(0, Number(c.advance_buffer) || 0);
          const rec = Math.ceil((oy.cost * (1 + buf / 100)) / 12);
          best = `<div class="fl"><span>${t.oil_year}</span><b>≈ ${this._fmt(oy.liters)} ${unit}</b></div>
            <div class="fl"><span>${t.oil_cost}</span><b>≈ ${this._money(oy.cost)}</b></div>
            <div class="fl"><span>${t.oil_budget}</span><b>≈ ${this._money(rec)} ${t.per_month}${buf ? `<br><small>${t.fc_best_buf.replace("{b}", buf)}</small>` : ""}</b></div>`;
        }
      }
      const main = rf.method === "empty" ? t.range_empty : rf.days == null || !rf.date ? t.range_far : `${t.range_about} ${dfmt(rf.date)}`;
      return `<div class="fc${soon ? " warn" : ""}"><div class="fh">${t.range_title}</div>
        <div class="fl"><span>${t.range_reach}</span><b>${main}</b></div>
        ${tank}
        ${best}
        ${soon ? `<div class="fl"><b class="bad">⚠ ${t.range_reorder}</b></div>` : ""}
        ${rf.method !== "empty" ? `<div class="fs">${rf.method === "seasonal" ? t.range_seasonal : t.range_recent}</div>` : ""}</div>`;
    }
    const f = forecastYear(this._events, this._entries(), Date.now(), Number(c.billing_month) || 1);
    if (!f) return "";
    let adv = "";
    if (f.advance != null && f.diff != null) {
      const back = f.diff > 0;
      adv = `<div class="fl"><span>${t.fc_advance} ${this._money(f.advance)} ${t.per_month}</span><b class="${back ? "bad" : "good"}">${back ? t.fc_back : t.fc_credit} ≈ ${this._money(Math.abs(f.diff))}</b></div>`;
    }
    if (c.best_advance && f.foreCost != null) {
      const buf = Math.max(0, Number(c.advance_buffer) || 0);
      const best = Math.ceil((f.foreCost * (1 + buf / 100)) / 12);
      let sub = buf ? `<br><small>${t.fc_best_buf.replace("{b}", buf)}</small>` : "";
      if (f.advance != null) {
        const d = Math.round(best - f.advance);
        sub += d === 0 ? `<br><small class="good">${t.fc_best_ok}</small>` : `<br><small class="${d > 0 ? "bad" : "good"}">${this._money(Math.abs(d))} ${d > 0 ? t.fc_best_more : t.fc_best_less}</small>`;
      }
      adv += `<div class="fl"><span>${t.fc_best}</span><b>≈ ${this._money(best)} ${t.per_month}${sub}</b></div>`;
    }
    return `<div class="fc"><div class="fh">${t.fc_title} (${t.fc_until} ${dfmt(f.E - 1)})</div>
      <div class="fl"><span>${t.fc_cons}</span><b>≈ ${this._fmt(f.foreCons)} ${unit}</b></div>
      ${f.foreCost != null ? `<div class="fl"><span>${t.fc_cost}</span><b>≈ ${this._money(f.foreCost)}</b></div>` : ""}
      ${adv}
      <div class="fs">${f.method === "seasonal" ? t.fc_seasonal : t.fc_linear} · ${t.fc_since} ${dfmt(f.S)}</div></div>`;
  }

  _costHtml(c) { return c != null && c > 0 ? `<small>${this._money(c)}</small>` : ""; }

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
      const m = buildModel(this._events, this._period, Date.now(), this._costEvents());
      const unit = esc(this._unit);
      const curTitle = { day: t.cur_day, week: t.cur_week, month: t.cur_month, year: t.cur_year }[this._period];
      // Balken je nach Trend zum Vorjahr eingefärbt, die Prozent stehen im Balken
      const bar = (v, trend) => {
        const cls = trend == null ? "t" : trend <= 0 ? "t good" : "t bad";
        const txt = trend == null ? "–" : `${trend <= 0 ? "▼" : "▲"} ${Math.abs(trend)}%`;
        return `<div class="barwrap"><div class="bar ${cls}" style="width:${Math.max(4, m.max ? (v / m.max) * 100 : 0)}%">${txt}</div></div>`;
      };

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
        rows += `<div class="row click${this._isOpen(r.key) ? " open" : ""}" data-key="${r.key}"><span class="lbl${this._period === 'day' ? ' wide' : ''}">${esc(this._label(r.key))}</span>${bar(r.value, r.trend)}<span class="val">${this._fmt(r.value)} ${unit}${this._costHtml(r.cost)}</span></div>${this._isOpen(r.key) ? this._detailHtml(r.key) : ""}`;
      }
      if (lastYear !== null) rows += `</div>`;

      body = `${head}
        <h3>${curTitle}</h3>
        <div class="list"><div class="row click${this._isOpen(m.curKey) ? " open" : ""}" data-key="${m.curKey}"><span class="lbl${this._period === 'day' ? ' wide' : ''}">${esc(this._label(m.curKey))}</span><div class="barwrap"><div class="bar cur" style="width:${Math.max(4, m.max ? (m.cur / m.max) * 100 : 0)}%"></div></div><span class="val">${this._fmt(m.cur)} ${unit}${this._costHtml(m.curCost)}</span></div>${this._isOpen(m.curKey) ? this._detailHtml(m.curKey) : ""}</div>
        <h3 class="big">${t.trend}</h3>${rows}
        ${this._fallback ? `<div class="msg small">${t.fallback}</div>` : ""}
        <div class="ver">v${VERSION}</div>`;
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
        .bar.t { display:flex; align-items:center; box-sizing:border-box; min-width:76px; padding:0 9px; white-space:nowrap; overflow:hidden; font-weight:600; font-size:.88em; color:var(--secondary-text-color); }
        .bar.t.good { background:color-mix(in srgb, var(--success-color,#43a047) 38%, transparent); color:var(--success-color,#43a047); }
        .bar.t.bad { background:color-mix(in srgb, var(--error-color,#db4437) 38%, transparent); color:var(--error-color,#db4437); }
        .chip { display:inline-flex; align-items:center; padding:2px 8px 2px 2px; border-radius:7px; font-weight:500; }
        .chip ha-icon { --mdc-icon-size:22px; }
        .chip.good { background:color-mix(in srgb, var(--success-color,#43a047) 25%, transparent); }
        .chip.bad { background:color-mix(in srgb, var(--error-color,#db4437) 25%, transparent); }
        .row.click { cursor:pointer; } .row.click:hover { background:color-mix(in srgb, var(--primary-text-color) 5%, transparent); }
        .row.open { background:color-mix(in srgb, var(--primary-text-color) 6%, transparent); }
        .det { padding:6px 14px 14px; border-top:1px dashed var(--divider-color); font-size:.92em; }
        .dr { display:grid; grid-template-columns:1.5fr 1fr 1fr .6fr; gap:6px; padding:3px 0; align-items:baseline; }
        .dr > :nth-child(n+2) { text-align:right; } .dr > span:first-child { color:var(--secondary-text-color); }
        .tc { position:relative; height:70px; margin-top:8px; border-left:1px solid var(--divider-color); border-bottom:1px solid var(--divider-color); }
        .tc svg { width:100%; height:100%; display:block; }
        .tc path { fill:none; stroke-width:1.8; vector-effect:non-scaling-stroke; }
        .tc .n { stroke:var(--primary-color,#03a9f4); } .tc .p { stroke:var(--secondary-text-color); stroke-dasharray:4 3; opacity:.8; }
        .tc .z { stroke:var(--divider-color); stroke-width:1; vector-effect:non-scaling-stroke; }
        .tmax, .tmin { position:absolute; left:4px; font-size:.7em; color:var(--secondary-text-color); }
        .tmax { top:0; } .tmin { bottom:0; }
        .tleg { margin-top:6px; font-size:.8em; color:var(--secondary-text-color); }
        .tleg .ln { display:inline-block; width:18px; height:0; border-top:2px solid var(--primary-color,#03a9f4); vertical-align:middle; margin:0 4px 0 6px; }
        .tleg .ln.p { border-top:2px dashed var(--secondary-text-color); margin-left:14px; }
        .dn { margin-top:8px; color:var(--secondary-text-color); font-size:.9em; }
        .val small { display:block; font-weight:400; font-size:.8em; color:var(--secondary-text-color); }
        .ver { margin-top:14px; text-align:center; font-size:.75em; color:var(--secondary-text-color); opacity:.6; }
        .live { display:flex; gap:10px; margin-top:14px; }
        .tile { position:relative; overflow:hidden; cursor:pointer; flex:1; min-width:0; border:1px solid var(--divider-color); border-radius:14px; padding:10px 12px; }
        .tile > .tl, .tile > .tv { position:relative; z-index:1; }
        .spark { position:absolute; left:0; right:0; bottom:0; height:78%; pointer-events:none; }
        .spark svg { width:100%; height:100%; display:block; }
        .spark .a { fill:var(--primary-color,#03a9f4); opacity:.18; }
        .spark .l { fill:none; stroke:var(--primary-color,#03a9f4); stroke-width:1.5; opacity:.7; vector-effect:non-scaling-stroke; }
        .tl { font-size:.8em; color:var(--secondary-text-color); }
        .tv { font-size:1.3em; font-weight:600; margin-top:2px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
        .fc { margin-top:10px; border:1px solid var(--divider-color); border-radius:14px; padding:10px 12px; }
        .fc.warn { border-color:var(--error-color,#db4437); }
        .fh { font-size:.8em; color:var(--secondary-text-color); margin-bottom:4px; }
        .fl { display:flex; justify-content:space-between; gap:10px; padding:2px 0; }
        .fl span { color:var(--secondary-text-color); } .fl b { text-align:right; }
        .fl b small { font-weight:400; font-size:.8em; }
        .fs { font-size:.75em; color:var(--secondary-text-color); margin-top:4px; opacity:.8; }
        .actions { display:flex; justify-content:flex-end; margin-top:10px; }
        .pbtn { display:inline-flex; align-items:center; gap:4px; border:1px solid var(--divider-color); background:transparent; color:var(--primary-text-color); font:inherit; font-size:.9em; border-radius:16px; padding:4px 12px; cursor:pointer; }
        .val { min-width:64px; text-align:right; font-weight:500; white-space:nowrap; }
        .msg { padding:20px 4px; color:var(--secondary-text-color); } .msg.small { font-size:.85em; padding:12px 0 0; }
      </style>
      <ha-card>
        ${c.title ? `<div class="title">${esc(c.title)}</div>` : ""}
        <div class="seg">${["day", "week", "month", "year"].map((p) => `<button data-p="${p}" class="${p === this._period ? "on" : ""}">${t[p]}</button>`).join("")}</div>
        <div class="actions"><button class="pbtn" data-prices><ha-icon icon="mdi:currency-eur" style="--mdc-icon-size:18px"></ha-icon>${this._entries().length ? `${t.prices} (${this._entries().length})` : t.set_price}</button></div>
        ${this._items.length > 1 ? `<div class="tags">${this._items.map((it, i) => `<button data-i="${i}" class="tag ${i === this._idx ? "on" : ""}">${esc(it.name || this._hass?.states?.[it.entity]?.attributes?.friendly_name || it.entity)}</button>`).join("")}</div>` : ""}
        <div class="live">${this._liveTiles().map((x, i) => `<div class="tile" data-entity="${esc(x.entity)}"><div class="spark" data-spark="${i}"></div><div class="tl">${esc(x.label)}</div><div class="tv" data-live="${i}"></div></div>`).join("")}</div>
        ${this._forecastHtml()}
        <div class="top"><div style="flex:1"></div>${this._items.length === 1 && name ? `<span class="tag">${esc(name)}</span>` : ""}</div>
        ${body}
      </ha-card>`;

    // Kopfzeile (Prozent) neben den Namens-Chip legen
    const top = this.shadowRoot.querySelector(".top"), head = this.shadowRoot.querySelector(".head");
    if (head) { top.firstElementChild.replaceWith(head); head.style.flex = "1"; }

    this.shadowRoot.querySelectorAll(".seg button").forEach((b) =>
      b.addEventListener("click", () => { this._period = b.dataset.p; this._open = null; this._render(); }));
    this._updateLive();
    this._drawSparks();
    this._loadSparks();
    this.shadowRoot.querySelectorAll(".tile").forEach((el) => el.addEventListener("click", () =>
      this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId: el.dataset.entity }, bubbles: true, composed: true }))));
    this.shadowRoot.querySelector("[data-prices]").addEventListener("click", () => this._openDialog());
    this.shadowRoot.querySelectorAll(".row.click").forEach((el) => el.addEventListener("click", () => {
      const key = Number(el.dataset.key);
      this._open = this._isOpen(key) ? null : { period: this._period, key };
      this._render();
    }));
    this.shadowRoot.querySelectorAll("button.tag").forEach((b) =>
      b.addEventListener("click", () => this._select(Number(b.dataset.i))));
  }
}

/* ---------- Editor ---------- */

class VerbrauchshistorieCardEditor extends HTMLElement {
  setConfig(config) {
    const c = { ...config };
    if (!c.entities) { c.entities = c.entity ? [{ entity: c.entity, mode: c.mode, name: c.name, unit: c.unit, decimals: c.decimals, min_drop: c.min_drop, billing_month: c.billing_month, tank_size: c.tank_size, tank_reserve: c.tank_reserve, reorder_days: c.reorder_days }] : []; }
    for (const k of ["entity", "mode", "name", "unit", "decimals", "min_drop", "billing_month", "tank_size", "tank_reserve", "reorder_days"]) delete c[k];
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
        { name: "power_entity", selector: { entity: { domain: "sensor" } } },
        { name: "temperature_entity", selector: { entity: { domain: "sensor", device_class: "temperature" } } },
        { name: "meter_entity", selector: { entity: { domain: "sensor" } } },
        { name: "unit", selector: { text: {} } },
        { name: "decimals", selector: { number: { min: 0, max: 3, mode: "box" } } },
        { name: "min_drop", selector: { number: { min: 0, step: 0.1, mode: "box" } } },
        { name: "billing_month", selector: { number: { min: 1, max: 12, mode: "box" } } },
        { name: "tank_size", selector: { number: { min: 0, step: 1, mode: "box" } } },
        { name: "tank_reserve", selector: { number: { min: 0, step: 1, mode: "box" } } },
        { name: "reorder_days", selector: { number: { min: 0, step: 1, mode: "box" } } },
        { name: "best_advance", selector: { boolean: {} } },
        { name: "advance_buffer", selector: { number: { min: 0, max: 50, step: 1, mode: "box" } } },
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
  globalThis.__VH_TEST.fns = { oilYear, forecastYear, rangeForecast, baseFeeEvents, sparkPaths, costEventsRange, costEventsLevel, detectRefills, levelsFromStats, statsToEvents, statesToEvents, buildModel, bucketStart, isoWeek, aggregate, detailModel, tempPaths, tempStats };
}
