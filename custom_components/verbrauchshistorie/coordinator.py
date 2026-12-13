"""Berechnet die Werte der Sensoren aus den Langzeitstatistiken."""

from __future__ import annotations

import logging
import math
from datetime import timedelta
from typing import Any

from homeassistant.components.recorder import get_instance
from homeassistant.components.recorder.statistics import statistics_during_period
from homeassistant.core import HomeAssistant
from homeassistant.helpers.update_coordinator import DataUpdateCoordinator
from homeassistant.util import dt as dt_util

from . import analytics as an
from .const import DOMAIN

_LOGGER = logging.getLogger(__name__)
HISTORY_YEARS = 3


def unit_factor(mode: str, unit: str | None) -> float:
    """Faktor von der Einheit der Quelle in kWh (wie in der Karte)."""
    if mode == "power":
        return 1.0 if unit == "kW" else 0.001
    if mode == "energy":
        return 0.001 if unit == "Wh" else 1000.0 if unit == "MWh" else 1.0
    return 1.0


class VHCoordinator(DataUpdateCoordinator[dict[str, dict[str, Any] | None]]):
    """Holt die Statistiken aller verfolgten Entitäten und rechnet die Sensorwerte aus."""

    def __init__(self, hass: HomeAssistant) -> None:
        super().__init__(hass, _LOGGER, name=DOMAIN, update_interval=timedelta(minutes=30))

    async def _async_update_data(self) -> dict[str, dict[str, Any] | None]:
        domain = self.hass.data[DOMAIN]
        out: dict[str, dict[str, Any] | None] = {}
        for eid, cfg in domain["entities"].items():
            if cfg.get("sensors") is False:
                continue
            try:
                out[eid] = await self._compute(eid, cfg, domain["prices"].get(eid, []))
            except Exception:  # noqa: BLE001 - ein Fehler darf die anderen Entitäten nicht stoppen
                _LOGGER.exception("Berechnung für %s fehlgeschlagen", eid)
                out[eid] = None
        return out

    async def _stats(self, ids: set[str], start, end) -> dict[str, list[dict]]:
        return await get_instance(self.hass).async_add_executor_job(
            statistics_during_period, self.hass, start, end, ids, "hour", None, {"mean", "change"}
        )

    async def _compute(self, eid: str, cfg: dict, entries: list[dict]) -> dict[str, Any]:
        tz = dt_util.get_default_time_zone()
        now = dt_util.now()
        mode = cfg.get("mode") or "power"
        state = self.hass.states.get(eid)
        unit = state.attributes.get("unit_of_measurement") if state else None
        power_eid = cfg.get("power_entity") if mode == "energy" else None
        ids = {eid} | ({power_eid} if power_eid else set())
        start = dt_util.as_utc(now.replace(year=now.year - (HISTORY_YEARS - 1), month=1, day=1, hour=0, minute=0, second=0, microsecond=0))
        stats = await self._stats(ids, start, dt_util.utcnow())
        rows = stats.get(eid, [])
        events = an.events_from_rows(mode, rows, unit_factor(mode, unit), float(cfg.get("min_drop") or 0))
        daily = an.daily_sums(events, tz)
        res: dict[str, Any] = {"mode": mode}
        if mode == "level":
            try:
                level = float(state.state) if state else None
            except (TypeError, ValueError):
                level = None
            reserve = max(0.0, float(cfg.get("tank_reserve") or 0))
            usable = max(0.0, level - reserve) if level is not None else None
            reach = an.range_forecast(daily, min(daily), usable, now.date()) if daily and usable is not None else None
            cap = float(cfg.get("tank_size") or 0) - reserve
            res.update(
                level=level,
                usable=usable,
                reach=reach,
                tank_percent=round(usable / cap * 100, 1) if cap > 0 and usable is not None else None,
            )
            oy = an.oil_year(daily, entries, now.date())
            res["oil_year"] = oy
            if oy and oy["cost"] is not None:
                buf = max(0.0, float(cfg.get("advance_buffer") or 0))
                res["recommended_advance"] = math.ceil(oy["cost"] * (1 + buf / 100) / 12)
            days = reach["days"] if reach else None
            res["reorder"] = (days is not None and days < float(cfg.get("reorder_days") or 45)) if reach else None
            return res
        res["forecast"] = an.forecast_year(daily, entries, now, int(cfg.get("billing_month") or 1))
        fc = res["forecast"]
        if fc and fc.get("cost") is not None:
            buf = max(0.0, float(cfg.get("advance_buffer") or 0))
            res["recommended_advance"] = math.ceil(fc["cost"] * (1 + buf / 100) / 12)
        # Preis heute (für die Kosten der Grundlast)
        es = an.prep_entries(entries)
        cur = an.entry_at(es, now.date())
        res["price"] = float(cur["price"]) / 100 if cur and cur.get("price") is not None else None
        p_rows = rows if mode == "power" else stats.get(power_eid, []) if power_eid else []
        if p_rows:
            p_unit = unit if mode == "power" else (self.hass.states.get(power_eid).attributes.get("unit_of_measurement") if self.hass.states.get(power_eid) else None)
            res["baseload"] = an.baseload(p_rows, 1000.0 if p_unit == "kW" else 1.0, tz, now.date())
        res["anomaly"] = an.anomaly(events, tz, now, float(cfg.get("anomaly_factor") or 1.5))
        return res
