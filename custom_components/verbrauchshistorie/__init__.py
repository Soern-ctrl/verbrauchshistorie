"""Verbrauchshistorie: zentrale Preis-Speicherung je Entität + Auslieferung der Karte."""

from __future__ import annotations

from pathlib import Path
from typing import Any

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.components.frontend import add_extra_js_url
from homeassistant.components.http import StaticPathConfig
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.storage import Store

from .const import CARD_FILE, DOMAIN, STORAGE_KEY, STORAGE_VERSION, URL_BASE

PRICE_ENTRY = vol.Schema(
    {
        vol.Required("id"): str,
        vol.Required("from"): str,  # YYYY-MM-DD
        vol.Optional("to"): vol.Any(None, str),
        vol.Required("price"): vol.Coerce(float),  # ct pro Einheit
        vol.Optional("amount"): vol.Any(None, vol.Coerce(float)),  # Tankung (Menge)
        vol.Optional("base"): vol.Any(None, vol.Coerce(float)),  # Grundgebühr in Währung pro Periode
        vol.Optional("base_period"): vol.Any(None, vol.In(["month", "year"])),
        vol.Optional("advance"): vol.Any(None, vol.Coerce(float)),  # Abschlag pro Monat
    }
)


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Speicher, Websocket-API und Karte einrichten."""
    store: Store[dict[str, list[dict[str, Any]]]] = Store(hass, STORAGE_VERSION, STORAGE_KEY)
    data = await store.async_load() or {}
    hass.data[DOMAIN] = {"store": store, "prices": data}

    www = Path(__file__).parent / "www"
    await hass.http.async_register_static_paths(
        [StaticPathConfig(URL_BASE, str(www), cache_headers=False)]
    )
    version = (Path(__file__).parent / "manifest.json").stat().st_mtime_ns
    add_extra_js_url(hass, f"{URL_BASE}/{CARD_FILE}?v={version}")

    websocket_api.async_register_command(hass, ws_get_prices)
    websocket_api.async_register_command(hass, ws_set_prices)
    return True


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Entladen (Websocket-Befehle und Karte bleiben bis zum Neustart registriert)."""
    hass.data.pop(DOMAIN, None)
    return True


@websocket_api.websocket_command({vol.Required("type"): "verbrauchshistorie/prices/get"})
@callback
def ws_get_prices(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict) -> None:
    """Alle Preise liefern: {entity_id: [Einträge]}."""
    domain = hass.data.get(DOMAIN)
    connection.send_result(msg["id"], domain["prices"] if domain else {})


@websocket_api.websocket_command(
    {
        vol.Required("type"): "verbrauchshistorie/prices/set",
        vol.Required("entity_id"): str,
        vol.Required("entries"): [PRICE_ENTRY],
    }
)
@websocket_api.async_response
async def ws_set_prices(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict) -> None:
    """Preise einer Entität ersetzen (leere Liste = löschen)."""
    domain = hass.data.get(DOMAIN)
    if domain is None:
        connection.send_error(msg["id"], "not_loaded", "Integration nicht geladen")
        return
    if msg["entries"]:
        domain["prices"][msg["entity_id"]] = msg["entries"]
    else:
        domain["prices"].pop(msg["entity_id"], None)
    domain["store"].async_delay_save(lambda: domain["prices"], 1)
    connection.send_result(msg["id"], domain["prices"])
