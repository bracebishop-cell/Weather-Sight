"""Register the dashboard once per configuration entry."""

from pathlib import Path

from homeassistant.components import frontend, panel_custom
from homeassistant.components.http import StaticPathConfig
from homeassistant.helpers import config_validation as cv

from .const import DOMAIN, PATH, SOURCES, VERSION

CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)
BASE = "/weather_sight_static"
ICON = f"{BASE}/icon.js?v={VERSION}"


async def async_setup(hass, config):
    root = Path(__file__).parent
    await hass.http.async_register_static_paths(
        [
            StaticPathConfig(BASE, str(root / "frontend"), False),
            StaticPathConfig("/weather_sight_brand", str(root / "brand"), False),
        ]
    )
    return True


async def async_setup_entry(hass, entry):
    from homeassistant.helpers import entity_registry as er

    from .engine import Engine

    entry.runtime_data = Engine(hass, entry)
    await entry.runtime_data.start(entry)
    await hass.config_entries.async_forward_entry_setups(
        entry, ["sensor", "switch", "select"]
    )
    roles = {k: entry.options.get(k, v) for k, v in SOURCES.items()}
    for k, platform in (
        ("live", "sensor"),
        ("quality", "sensor"),
        ("report", "sensor"),
        ("recording", "switch"),
        ("feedback", "select"),
    ):
        roles[k] = (
            er.async_get(hass).async_get_entity_id(
                platform, DOMAIN, entry.entry_id + "_" + k
            )
            or ""
        )

    outlook = er.async_get(hass).async_get_entity_id(
        "sensor", DOMAIN, entry.entry_id + "_outlook"
    )
    await panel_custom.async_register_panel(
        hass,
        PATH,
        "weather-sight-panel",
        sidebar_title="Weather Sight",
        sidebar_icon="weather-sight:eye",
        module_url=f"{BASE}/panel.js?v={VERSION}",
        config={
            "sources": roles
            | {"outlook": outlook or "sensor.weather_sight_six_hour_outlook"},
            "version": VERSION,
        },
    )
    frontend.add_extra_js_url(hass, ICON)
    entry.async_on_unload(entry.add_update_listener(_reload))
    return True


async def _reload(hass, entry):
    await hass.config_entries.async_reload(entry.entry_id)


async def async_unload_entry(hass, entry):
    if not await hass.config_entries.async_unload_platforms(
        entry, ["sensor", "switch", "select"]
    ):
        return False
    await entry.runtime_data.storage.async_save(entry.runtime_data.memory)
    frontend.async_remove_panel(hass, PATH)
    frontend.remove_extra_js_url(hass, ICON)
    return True


async def async_remove_entry(hass, entry):
    from .engine import store

    await store(hass, entry).async_remove()
