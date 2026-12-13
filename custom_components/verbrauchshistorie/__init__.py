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
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.storage import Store

from .const import CARD_FILE, DOMAIN, PLATFORMS, STORAGE_KEY, STORAGE_KEY_ENTITIES, STORAGE_VERSION, URL_BASE
from .coordinator import VHCoordinator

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

_NUM = vol.Any(None, vol.Coerce(float))
ENTITY_CFG = vol.Schema(
    {
        vol.Required("entity_id"): str,
        vol.Optional("mode"): vol.Any(None, vol.In(["power", "energy", "level"])),
        vol.Optional("name"): vol.Any(None, str),
        vol.Optional("unit"): vol.Any(None, str),
        vol.Optional("currency"): vol.Any(None, str),
        vol.Optional("power_entity"): vol.Any(None, str),
        vol.Optional("min_drop"): _NUM,
        vol.Optional("billing_month"): _NUM,
        vol.Optional("tank_size"): _NUM,
        vol.Optional("tank_reserve"): _NUM,
        vol.Optional("reorder_days"): _NUM,
        vol.Optional("anomaly_factor"): _NUM,
        vol.Optional("advance_buffer"): _NUM,
        vol.Optional("best_advance"): vol.Any(None, bool),
        vol.Optional("sensors"): vol.Any(None, bool),
    }
)


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Speicher, Websocket-API und Karte einrichten."""
    store: Store[dict[str, list[dict[str, Any]]]] = Store(hass, STORAGE_VERSION, STORAGE_KEY)
    data = await store.async_load() or {}
    ent_store: Store[dict[str, dict[str, Any]]] = Store(hass, STORAGE_VERSION, STORAGE_KEY_ENTITIES)
    ents = await ent_store.async_load() or {}
    coordinator = VHCoordinator(hass)
    hass.data[DOMAIN] = {
        "store": store, "prices": data, "ent_store": ent_store, "entities": ents,
        "coordinator": coordinator, "syncs": [], "known": {"sensor": set(), "binary_sensor": set()},
    }

    www = Path(__file__).parent / "www"
    await hass.http.async_register_static_paths(
        [StaticPathConfig(URL_BASE, str(www), cache_headers=False)]
    )
    version = (Path(__file__).parent / "manifest.json").stat().st_mtime_ns
    add_extra_js_url(hass, f"{URL_BASE}/{CARD_FILE}?v={version}")

    websocket_api.async_register_command(hass, ws_get_prices)
    websocket_api.async_register_command(hass, ws_set_prices)
    websocket_api.async_register_command(hass, ws_set_entities)
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    hass.async_create_task(coordinator.async_refresh())
    return True


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Entladen (Websocket-Befehle und Karte bleiben bis zum Neustart registriert)."""
    ok = await hass.config_entries.async_unload_platforms(entry, PLATFORMS)
    if ok:
        hass.data.pop(DOMAIN, None)
    return ok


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
    hass.async_create_task(domain["coordinator"].async_request_refresh())
    connection.send_result(msg["id"], domain["prices"])


@callback
def _prune(hass: HomeAssistant, domain: dict, eid: str) -> None:
    """Sensoren einer Quelle aus der Registry entfernen (Modus geändert oder abgeschaltet)."""
    reg = er.async_get(hass)
    for ent in list(reg.entities.values()):
        if ent.platform == DOMAIN and str(ent.unique_id).startswith(f"{eid}::"):
            reg.async_remove(ent.entity_id)
    for known in domain["known"].values():
        for k in [k for k in known if k[0] == eid]:
            known.discard(k)


@websocket_api.websocket_command(
    {vol.Required("type"): "verbrauchshistorie/entities/set", vol.Required("entities"): [ENTITY_CFG]}
)
@websocket_api.async_response
async def ws_set_entities(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict) -> None:
    """Einstellungen der Karte je Entität übernehmen; daraus entstehen die Sensoren."""
    domain = hass.data.get(DOMAIN)
    if domain is None:
        connection.send_error(msg["id"], "not_loaded", "Integration nicht geladen")
        return
    async_apply_entities(hass, msg["entities"])
    connection.send_result(msg["id"], {"count": len(domain["entities"])})


@callback
def async_apply_entities(hass: HomeAssistant, items: list[dict], *, force: bool = False) -> bool:
    """Einstellungen je Entität übernehmen (Karte oder Optionen); Sensoren anlegen/entfernen."""
    domain = hass.data[DOMAIN]
    changed = False
    for item in items:
        eid = item["entity_id"]
        if not force and hass.states.get(eid) is None and eid not in domain["entities"]:
            continue  # unbekannte Entität (z. B. Tippfehler im Editor) nicht übernehmen
        new = {k: v for k, v in item.items() if k != "entity_id" and v is not None}
        old = domain["entities"].get(eid)
        # Karte: nicht gesetzte Werte (None) behalten, was unter „Konfigurieren“ eingestellt wurde; `sensors` kommt immer von der Karte
        cfg = new if force or not old else {**{k: v for k, v in old.items() if k != "sensors"}, **new}
        cfg.setdefault("mode", "power")
        if old == cfg:
            continue
        if old and (old.get("mode") != cfg["mode"] or cfg.get("sensors") is False or old.get("power_entity") != cfg.get("power_entity") or bool(old.get("best_advance")) != bool(cfg.get("best_advance"))
                    or (float(old.get("tank_size") or 0) > 0) != (float(cfg.get("tank_size") or 0) > 0)):
            _prune(hass, domain, eid)
        domain["entities"][eid] = cfg
        changed = True
    if changed:
        _persist(hass, domain)
    return changed


@callback
def async_remove_entity(hass: HomeAssistant, eid: str) -> None:
    """Entität samt Sensoren entfernen."""
    domain = hass.data[DOMAIN]
    if eid in domain["entities"]:
        _prune(hass, domain, eid)
        domain["entities"].pop(eid)
        _persist(hass, domain)


def _persist(hass: HomeAssistant, domain: dict) -> None:
    domain["ent_store"].async_delay_save(lambda: domain["entities"], 1)
    for sync in domain["syncs"]:
        sync()
    hass.async_create_task(domain["coordinator"].async_request_refresh())
