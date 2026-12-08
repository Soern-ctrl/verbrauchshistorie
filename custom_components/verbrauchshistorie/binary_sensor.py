"""Binäre Sensoren: Nachbestellen (Heizöl) und ungewöhnlicher Verbrauch."""

from __future__ import annotations

from typing import Any

from homeassistant.components.binary_sensor import BinarySensorDeviceClass, BinarySensorEntity
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.entity_platform import AddEntitiesCallback

from .const import DOMAIN
from .entity import VHEntity, keys_for


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry, async_add_entities: AddEntitiesCallback) -> None:
    domain = hass.data[DOMAIN]

    @callback
    def sync() -> None:
        new = []
        known = domain["known"]["binary_sensor"]
        for eid, cfg in domain["entities"].items():
            if cfg.get("sensors") is False:
                continue
            for key in keys_for(cfg)["binary_sensor"]:
                if (eid, key) not in known:
                    known.add((eid, key))
                    new.append(VHBinarySensor(hass, domain["coordinator"], eid, cfg, key))
        if new:
            async_add_entities(new)

    domain["syncs"].append(sync)
    sync()


class VHBinarySensor(VHEntity, BinarySensorEntity):
    _attr_device_class = BinarySensorDeviceClass.PROBLEM

    @property
    def is_on(self) -> bool | None:
        r = self._res
        if not r:
            return None
        if self._key == "reorder":
            return r.get("reorder")
        a = r.get("anomaly")
        return None if a is None else a["on"]

    @property
    def extra_state_attributes(self) -> dict[str, Any] | None:
        r = self._res
        if not r:
            return None
        if self._key == "reorder":
            reach = r.get("reach") or {}
            return {"range_days": reach.get("days"), "level": r.get("level")}
        a = r.get("anomaly")
        if not a:
            return None
        return {"today_so_far": round(a["today"], 2), "typical_so_far": round(a["typical"], 2),
                "ratio": round(a["ratio"], 2) if a["ratio"] is not None else None}
