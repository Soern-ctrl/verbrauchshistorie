"""Reine Rechenfunktionen (ohne Home Assistant) für Hochrechnung, Reichweite, Grundlast, Auffälligkeiten.

Sie entsprechen der Logik der Karte (verbrauchshistorie.js), arbeiten aber auf Tagesbasis.
Preise in ct je Einheit, Grundgebühr und Abschlag in Währung.
"""

from __future__ import annotations

import calendar
from datetime import date, datetime, time, timedelta, tzinfo
from statistics import median
from typing import Any

Event = tuple[float, float]  # (Unix-Zeit in s, Wert)


def row_ts(value: Any) -> float:
    """Zeitstempel einer Statistik-Zeile (Sekunden, datetime oder ISO-Text) in Sekunden."""
    if isinstance(value, (int, float)):
        return float(value)
    if isinstance(value, datetime):
        return value.timestamp()
    return datetime.fromisoformat(str(value)).timestamp()


def events_from_rows(mode: str, rows: list[dict], factor: float = 1.0, min_drop: float = 0.0) -> list[Event]:
    """Stündliche Statistik -> Verbrauchs-Ereignisse in der Anzeigeeinheit (wie statsToEvents)."""
    srt = sorted(((row_ts(r["start"]), r.get("mean"), r.get("change")) for r in rows), key=lambda x: x[0])
    out: list[Event] = []
    if mode == "power":
        out = [(t, mean * factor) for t, mean, _ in srt if mean is not None]
    elif mode == "energy":
        out = [(t, change * factor) for t, _, change in srt if change is not None and change >= 0]
    else:
        prev = None
        for t, mean, _ in srt:
            if mean is None:
                continue
            if prev is not None and prev - mean > min_drop:
                out.append((t, (prev - mean) * factor))
            prev = mean
    return out


def daily_sums(events: list[Event], tz: tzinfo) -> dict[date, float]:
    out: dict[date, float] = {}
    for t, v in events:
        d = datetime.fromtimestamp(t, tz).date()
        out[d] = out.get(d, 0.0) + v
    return out


def shift_year(d: date, n: int) -> date:
    try:
        return d.replace(year=d.year + n)
    except ValueError:  # 29.2.
        return d.replace(year=d.year + n, day=28)


def _day(s: str) -> date:
    return date.fromisoformat(str(s)[:10])


def prep_entries(entries: list[dict] | None) -> list[tuple[date, date | None, dict]]:
    """Preiseinträge nach Beginn sortiert: (von, bis exklusiv, Eintrag)."""
    out = []
    for e in entries or []:
        try:
            end = _day(e["to"]) + timedelta(days=1) if e.get("to") else None
            out.append((_day(e["from"]), end, e))
        except (KeyError, ValueError):
            continue
    return sorted(out, key=lambda x: x[0])


def entry_at(es: list[tuple[date, date | None, dict]], d: date) -> dict | None:
    """Eintrag, der an einem Tag gilt (vor dem ersten Eintrag gilt dieser)."""
    hit = None
    for f, t, e in es:
        if f <= d and (t is None or d < t):
            hit = e
    if hit is None and es and d < es[0][0]:
        hit = es[0][2]
    return hit


def _price(es, d: date) -> float:
    e = entry_at(es, d)
    return float(e["price"]) / 100 if e and e.get("price") is not None else 0.0


def _base(es, d: date) -> float:
    e = entry_at(es, d)
    if not e or not (float(e.get("base") or 0) > 0):
        return 0.0
    if e.get("base_period") == "year":
        days = 366 if calendar.isleap(d.year) else 365
    else:
        days = calendar.monthrange(d.year, d.month)[1]
    return float(e["base"]) / days


def billing_start(today: date, month: int) -> date:
    month = month if 1 <= month <= 12 else 1
    s = date(today.year, month, 1)
    return s if s <= today else date(today.year - 1, month, 1)


def _days(a: date, b: date):
    """Alle Tage von a bis b (b ausgeschlossen)."""
    d = a
    while d < b:
        yield d
        d += timedelta(days=1)


def forecast_year(daily: dict[date, float], entries: list[dict] | None, now: datetime, billing_month: int = 1) -> dict | None:
    """Hochrechnung bis zum Ende des Abrechnungsjahres (Verbrauch, Kosten, Abschlag-Vergleich)."""
    if not daily:
        return None
    today = now.date()
    S = billing_start(today, billing_month)
    E, P, now_prev = shift_year(S, 1), shift_year(S, -1), shift_year(today, -1)
    tomorrow = today + timedelta(days=1)
    t0 = min(daily)
    ytd = sum(v for d, v in daily.items() if S <= d <= today)
    start = datetime.combine(max(S, t0), time.min, tzinfo=now.tzinfo)
    elapsed = (now - start).total_seconds() / 86400
    future: dict[date, float] = {}
    if t0 <= P + timedelta(days=30):
        prior = sum(v for d, v in daily.items() if P <= d <= now_prev)
        factor = min(1.5, max(0.5, ytd / prior)) if prior > 0 else 1.0
        for d, v in daily.items():
            if now_prev < d < S:
                future[shift_year(d, 1)] = v * factor
        method = "seasonal"
    elif elapsed >= 7:
        avg = ytd / elapsed
        midnight = datetime.combine(today, time.min, tzinfo=now.tzinfo)
        frac = (now - midnight).total_seconds() / 86400
        future[today] = avg * (1 - frac)
        for d in _days(tomorrow, E):
            future[d] = avg
        for d in _days(S, t0):  # Tage vor dem Datenbeginn im Abrechnungsjahr
            future[d] = avg
        method = "linear"
    else:
        return None
    fore_cons = ytd + sum(future.values())
    fore_cost = advance = diff = None
    es = prep_entries(entries)
    if es:
        first_day = max(S, t0)
        past = sum(v * _price(es, d) for d, v in daily.items() if S <= d <= today)
        past += sum(_base(es, d) for d in _days(first_day, tomorrow))
        fut = sum(v * _price(es, d) for d, v in future.items())
        base_rest = sum(_base(es, d) for d in _days(tomorrow, E))
        missing_base = sum(_base(es, d) for d in _days(S, t0)) if method == "linear" else 0.0
        fore_cost = past + fut + base_rest + missing_base
        cur = entry_at(es, today)
        if cur and float(cur.get("advance") or 0) > 0:
            advance = float(cur["advance"])
            diff = fore_cost - advance * 12
    return {
        "start": S, "end": E, "method": method, "ytd_consumption": ytd, "consumption": fore_cons,
        "cost": fore_cost, "advance": advance, "balance": diff,
    }


def range_forecast(daily: dict[date, float], data_start: date, level: float, today: date) -> dict | None:
    """Reichweite eines Tanks: saisonal nach Vorjahr, sonst nach dem Verbrauch der letzten Wochen."""
    if not level > 0:
        return {"days": 0, "date": today, "method": "empty"}

    def window(a: date, n: int) -> float:  # n volle Tage vor a
        return sum(daily.get(a - timedelta(days=k), 0.0) for k in range(1, n + 1))

    if (today - data_start).days >= 330:
        recent = window(today, 30)
        prev_now = shift_year(today, -1)
        prev = window(prev_now, 30)
        factor = min(1.5, max(0.5, recent / prev)) if prev > 0 else 1.0
        cum = 0.0
        for i in range(1095):
            d = today + timedelta(days=i)
            p = shift_year(d, -1)
            while p > today:
                p = shift_year(p, -1)
            cum += sum(daily.get(p + timedelta(days=k), 0.0) for k in range(-3, 4)) / 7 * factor
            if cum >= level:
                return {"days": i, "date": d, "method": "seasonal"}
        return {"days": None, "date": None, "method": "seasonal"}
    if (today - data_start).days >= 7:
        w = min(30, (today - data_start).days)
        avg = window(today, w) / w
        if avg < 1e-6:
            return {"days": None, "date": None, "method": "recent"}
        days = level / avg
        return {"days": round(days), "date": today + timedelta(days=round(days)), "method": "recent"}
    return None


def oil_year(daily: dict[date, float], entries: list[dict] | None, today: date) -> dict | None:
    """Jahresverbrauch und -kosten für Tankfüllungen (letzter Preis): Basis für die monatliche Rücklage."""
    if not daily:
        return None
    span = (today - min(daily)).days
    if span >= 330:
        liters = sum(v for d, v in daily.items() if today - timedelta(days=365) <= d < today)
        method = "last_year"
    elif span >= 14:
        liters = sum(v for d, v in daily.items() if d < today) / span * 365
        method = "linear"
    else:
        return None
    es = prep_entries(entries)
    cost = price = None
    if es:
        last = es[-1][2]
        price = float(last["price"]) / 100
        base = float(last.get("base") or 0) * (1 if last.get("base_period") == "year" else 12)
        cost = liters * price + base
    return {"liters": liters, "cost": cost, "price": price, "method": method}


def baseload(rows: list[dict], to_watt: float, tz: tzinfo, today: date) -> float | None:
    """Grundlast in W: Median der nächtlichen (0-5 Uhr) Minimal-Leistung der letzten 14 Tage."""
    mins: dict[date, float] = {}
    for r in rows:
        mean = r.get("mean")
        if mean is None:
            continue
        dt = datetime.fromtimestamp(row_ts(r["start"]), tz)
        if dt.hour < 5 and 1 <= (today - dt.date()).days <= 14:
            mins[dt.date()] = min(mins.get(dt.date(), mean), mean)
    if len(mins) < 3:
        return None
    return max(0.0, median(mins.values()) * to_watt)


def anomaly(events: list[Event], tz: tzinfo, now: datetime, factor: float = 1.5) -> dict | None:
    """Verbrauch heute bisher gegenüber dem Median der letzten 28 Tage zur gleichen Tageszeit."""
    today = now.date()
    cut = now.hour - 1  # die laufende und die zuletzt abgeschlossene Stunde sind noch nicht in der Statistik
    if cut < 3:
        return None
    per_day: dict[date, list[float]] = {}  # [bis Stunde cut, ganzer Tag]
    for t, v in events:
        dt = datetime.fromtimestamp(t, tz)
        age = (today - dt.date()).days
        if age < 0 or age > 28:
            continue
        acc = per_day.setdefault(dt.date(), [0.0, 0.0])
        acc[1] += v
        if dt.hour < cut:
            acc[0] += v
    hist = [v for d, v in per_day.items() if d != today]
    if len(hist) < 7:
        return None
    typical = median(v[0] for d, v in per_day.items() if d != today)
    full = median(v[1] for d, v in per_day.items() if d != today)
    so_far = per_day.get(today, [0.0, 0.0])[0]
    on = full > 0 and so_far > factor * typical and so_far - typical >= 0.25 * full
    return {"on": bool(on), "today": so_far, "typical": typical, "ratio": (so_far / typical) if typical > 0 else None}
