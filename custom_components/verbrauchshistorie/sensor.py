"""Sensoren: Reichweite, Hochrechnung, Nachzahlung/Guthaben, Grundlast."""

from __future__ import annotations

from typing import Any

from homeassistant.components.sensor import SensorDeviceClass, SensorEntity
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import PERCENTAGE, UnitOfPower, UnitOfTime
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.entity_platform import AddEntitiesCallback

from .const import DOMAIN
from .entity import VHEntity, keys_for


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry, async_add_entities: AddEntitiesCallback) -> None:
    domain = hass.data[DOMAIN]

    @callback
    def sync() -> None:
        new = []
        known = domain["known"]["sensor"]
        for eid, cfg in domain["entities"].items():
            if cfg.get("sensors") is False:
                continue
            for key in keys_for(cfg)["sensor"]:
                if (eid, key) not in known:
                    known.add((eid, key))
                    new.append(VHSensor(hass, domain["coordinator"], eid, cfg, key))
        if new:
            async_add_entities(new)

    domain["syncs"].append(sync)
    sync()


class VHSensor(VHEntity, SensorEntity):
    """Ein berechneter Wert."""

    def __init__(self, hass, coordinator, eid, cfg, key) -> None:
        super().__init__(hass, coordinator, eid, cfg, key)
        unit = cfg.get("unit") or ("kWh" if key == "forecast_consumption" else None)
        if cfg.get("mode") == "level" and key == "reach_days":
            self._attr_native_unit_of_measurement = UnitOfTime.DAYS
        elif key == "tank_percent":
            self._attr_native_unit_of_measurement = PERCENTAGE
        elif key == "forecast_consumption":
            self._attr_native_unit_of_measurement = unit
        elif key in ("forecast_cost", "balance", "recommended_advance"):
            self._attr_native_unit_of_measurement = self._currency
            self._attr_device_class = SensorDeviceClass.MONETARY
        elif key == "baseload":
            self._attr_native_unit_of_measurement = UnitOfPower.WATT
            self._attr_device_class = SensorDeviceClass.POWER
        elif key == "reach_date":
            self._attr_device_class = SensorDeviceClass.DATE
        if key in ("forecast_cost", "balance", "baseload", "tank_percent", "forecast_consumption"):
            self._attr_suggested_display_precision = 0 if key in ("baseload", "tank_percent") else 2 if key != "forecast_consumption" else 0

    @property
    def native_value(self) -> Any:
        r = self._res
        if not r:
            return None
        k = self._key
        if k == "reach_days":
            return (r.get("reach") or {}).get("days")
        if k == "reach_date":
            return (r.get("reach") or {}).get("date")
        if k == "tank_percent":
            return r.get("tank_percent")
        f = r.get("forecast") or {}
        if k == "forecast_consumption":
            return round(f["consumption"], 1) if f.get("consumption") is not None else None
        if k == "forecast_cost":
            return round(f["cost"], 2) if f.get("cost") is not None else None
        if k == "balance":
            return round(f["balance"], 2) if f.get("balance") is not None else None
        if k == "recommended_advance":
            return r.get("recommended_advance")
        if k == "baseload":
            v = r.get("baseload")
            return round(v, 1) if v is not None else None
        return None

    @property
    def extra_state_attributes(self) -> dict[str, Any] | None:
        r = self._res
        if not r:
            return None
        k = self._key
        if k in ("reach_days", "reach_date"):
            reach = r.get("reach") or {}
            return {"method": reach.get("method"), "level": r.get("level"), "usable": r.get("usable")}
        f = r.get("forecast") or {}
        if k in ("forecast_consumption", "forecast_cost"):
            return {
                "method": f.get("method"),
                "period_start": f["start"].isoformat() if f.get("start") else None,
                "period_end": f["end"].isoformat() if f.get("end") else None,
                "consumption_so_far": round(f["ytd_consumption"], 1) if f.get("ytd_consumption") is not None else None,
            }
        if k == "recommended_advance" and (r.get("mode") == "level"):
            oy = r.get("oil_year") or {}
            return {"yearly_liters": round(oy["liters"]) if oy.get("liters") is not None else None,
                    "yearly_cost": round(oy["cost"], 2) if oy.get("cost") is not None else None,
                    "price_per_unit": oy.get("price"), "method": oy.get("method"), "buffer_percent": self._cfg.get("advance_buffer") or 0}
        if k == "recommended_advance":
            cur = f.get("advance")
            rec = r.get("recommended_advance")
            return {"current_advance": cur, "difference": (rec - cur) if cur is not None and rec is not None else None,
                    "buffer_percent": self._cfg.get("advance_buffer") or 0}
        if k == "balance":
            bal = f.get("balance")
            return {
                "advance_per_month": f.get("advance"),
                "type": None if bal is None else "back_payment" if bal > 0 else "credit",
            }
        if k == "baseload":
            w, price = r.get("baseload"), r.get("price")
            if w is None:
                return None
            kwh = w * 8.76
            return {"yearly_kwh": round(kwh), "yearly_cost": round(kwh * price, 2) if price is not None else None}
        return None
