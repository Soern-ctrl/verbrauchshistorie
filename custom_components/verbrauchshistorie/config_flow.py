"""Config Flow: ein Klick zum Einrichten; Entitäten lassen sich danach über „Konfigurieren“ hinzufügen."""

from __future__ import annotations

from typing import Any

import voluptuous as vol

from homeassistant.config_entries import ConfigEntry, ConfigFlow, ConfigFlowResult, OptionsFlow
from homeassistant.core import callback
from homeassistant.helpers import selector as sel

from .const import DOMAIN


def _num(minimum: float = 0, maximum: float | None = None, step: float | str = "any"):
    return sel.NumberSelector(sel.NumberSelectorConfig(min=minimum, max=maximum or 1_000_000, step=step, mode=sel.NumberSelectorMode.BOX))


class VerbrauchshistorieConfigFlow(ConfigFlow, domain=DOMAIN):
    """Einrichtung der Integration."""

    VERSION = 1

    @staticmethod
    @callback
    def async_get_options_flow(config_entry: ConfigEntry) -> OptionsFlow:
        return VerbrauchshistorieOptionsFlow()

    async def async_step_user(self, user_input=None) -> ConfigFlowResult:
        if self._async_current_entries():
            return self.async_abort(reason="single_instance_allowed")
        if user_input is not None:
            return self.async_create_entry(title="Verbrauchshistorie", data={})
        return self.async_show_form(step_id="user")


class VerbrauchshistorieOptionsFlow(OptionsFlow):
    """Entitäten hinzufügen/ändern/entfernen: daraus entstehen die Sensoren."""

    def __init__(self) -> None:
        self._eid: str | None = None

    async def async_step_init(self, user_input=None) -> ConfigFlowResult:
        has = bool(self.hass.data.get(DOMAIN, {}).get("entities"))
        return self.async_show_menu(step_id="init", menu_options=["add", "remove"] if has else ["add"])

    async def async_step_add(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        from . import async_apply_entities  # noqa: PLC0415 - Zirkelimport vermeiden

        errors: dict[str, str] = {}
        if user_input is not None:
            item = {k: v for k, v in user_input.items() if v not in (None, "")}
            item["entity_id"] = item.pop("entity")
            if item.get("mode") == "level" and item.get("power_entity"):
                item.pop("power_entity")
            for k in ("tank_size", "tank_reserve", "reorder_days", "billing_month", "anomaly_factor", "advance_buffer"):
                if k in item and not float(item[k]) > 0:
                    item.pop(k)
            async_apply_entities(self.hass, [item], force=True)
            return self.async_create_entry(title="", data=self.config_entry.options)
        old = (self.hass.data.get(DOMAIN, {}).get("entities", {}))
        schema = vol.Schema(
            {
                vol.Required("entity"): sel.EntitySelector(sel.EntitySelectorConfig(domain="sensor")),
                vol.Required("mode", default="power"): sel.SelectSelector(
                    sel.SelectSelectorConfig(options=["power", "energy", "level"], translation_key="mode", mode=sel.SelectSelectorMode.DROPDOWN)
                ),
                vol.Optional("name"): sel.TextSelector(),
                vol.Optional("unit"): sel.TextSelector(),
                vol.Optional("power_entity"): sel.EntitySelector(sel.EntitySelectorConfig(domain="sensor")),
                vol.Optional("tank_size"): _num(),
                vol.Optional("tank_reserve"): _num(),
                vol.Optional("reorder_days"): _num(1, 365, 1),
                vol.Optional("billing_month"): _num(1, 12, 1),
                vol.Optional("anomaly_factor"): _num(1, 10, 0.1),
                vol.Optional("best_advance", default=False): sel.BooleanSelector(),
                vol.Optional("advance_buffer"): _num(0, 50, 1),
            }
        )
        return self.async_show_form(step_id="add", data_schema=schema, errors=errors, description_placeholders={"count": str(len(old))})

    async def async_step_remove(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        from . import async_remove_entity  # noqa: PLC0415

        ents = list(self.hass.data.get(DOMAIN, {}).get("entities", {}))
        if user_input is not None:
            for eid in user_input["entities"]:
                async_remove_entity(self.hass, eid)
            return self.async_create_entry(title="", data=self.config_entry.options)
        schema = vol.Schema(
            {vol.Required("entities"): sel.SelectSelector(sel.SelectSelectorConfig(options=ents, multiple=True, mode=sel.SelectSelectorMode.LIST))}
        )
        return self.async_show_form(step_id="remove", data_schema=schema)
