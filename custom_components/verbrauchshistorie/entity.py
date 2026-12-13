"""Gemeinsame Basis und Beschreibung der Sensoren."""

from __future__ import annotations

from typing import Any

from homeassistant.core import HomeAssistant
from homeassistant.helpers.device_registry import DeviceInfo
from homeassistant.helpers.update_coordinator import CoordinatorEntity

from .const import DOMAIN
from .coordinator import VHCoordinator

# key -> (Name de, Name en)
NAMES = {
    "reach_days": ("Reichweite", "Range"),
    "reach_date": ("Reicht bis", "Lasts until"),
    "tank_percent": ("Tankfüllung", "Tank level"),
    "reorder": ("Nachbestellen", "Reorder"),
    "forecast_consumption": ("Hochrechnung Verbrauch", "Forecast consumption"),
    "forecast_cost": ("Hochrechnung Kosten", "Forecast cost"),
    "balance": ("Nachzahlung/Guthaben", "Back payment / credit"),
    "baseload": ("Grundlast", "Base load"),
    "recommended_advance": ("Empfohlener Abschlag", "Recommended advance payment"),
    "recommended_budget": ("Empfohlene Rücklage", "Recommended monthly budget"),
    "anomaly": ("Ungewöhnlicher Verbrauch", "Unusual consumption"),
}


def keys_for(cfg: dict) -> dict[str, list[str]]:
    """Welche Sensoren je Plattform zu einer Entität gehören."""
    if (cfg.get("mode") or "power") == "level":
        sens = ["reach_days", "reach_date"] + (["tank_percent"] if float(cfg.get("tank_size") or 0) > 0 else [])
        if cfg.get("best_advance"):
            sens.append("recommended_advance")
        return {"sensor": sens, "binary_sensor": ["reorder"]}
    sens = ["forecast_consumption", "forecast_cost", "balance"]
    if cfg.get("best_advance"):
        sens.append("recommended_advance")
    if cfg.get("mode") == "power" or cfg.get("power_entity"):
        sens.append("baseload")
    return {"sensor": sens, "binary_sensor": ["anomaly"]}


class VHEntity(CoordinatorEntity[VHCoordinator]):
    """Basis: Name, Geräte-Zuordnung und Zugriff auf das Ergebnis der Quelle."""

    _attr_has_entity_name = False

    def __init__(self, hass: HomeAssistant, coordinator: VHCoordinator, eid: str, cfg: dict, key: str) -> None:
        super().__init__(coordinator)
        self._eid, self._key, self._cfg = eid, key, cfg
        state = hass.states.get(eid)
        label = cfg.get("name") or (state.attributes.get("friendly_name") if state else None) or eid
        de = str(hass.config.language).startswith("de")
        if key == "recommended_advance" and cfg.get("mode") == "level":
            key = "recommended_budget"  # Heizöl: Rücklage statt Abschlag (eigener Name, gleiche Daten)
        self._attr_unique_id = f"{eid}::{self._key}"
        self._attr_name = f"{label} {NAMES[key][0 if de else 1]}"
        self._attr_device_info = DeviceInfo(identifiers={(DOMAIN, eid)}, name=f"Verbrauchshistorie {label}", manufacturer="Verbrauchshistorie")
        self._source_unit = state.attributes.get("unit_of_measurement") if state else None
        self._currency = cfg.get("currency") or hass.config.currency

    @property
    def _res(self) -> dict[str, Any] | None:
        return (self.coordinator.data or {}).get(self._eid)
