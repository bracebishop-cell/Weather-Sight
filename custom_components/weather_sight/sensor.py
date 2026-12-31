"""Share one six-hour forecast across all panels."""

import asyncio
import logging
from datetime import timedelta

from homeassistant.components.sensor import SensorEntity
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers.update_coordinator import (
    CoordinatorEntity,
    DataUpdateCoordinator,
    UpdateFailed,
)
from homeassistant.util import dt

from .const import DOMAIN, SOURCES
from .forecast import outlook


async def async_setup_entry(hass, entry, async_add_entities):
    async_add_entities(
        [
            Comfort(entry, "quality", "estimated sleep quality"),
            Comfort(entry, "live", "sleep comfort"),
            Comfort(entry, "report", "last sleep session"),
        ]
    )
    source = entry.options.get("weather", SOURCES["weather"])
    if not source:
        return

    async def refresh():
        weather = hass.states.get(source)
        if not weather or weather.state in ("unavailable", "unknown"):
            raise UpdateFailed("Weather source unavailable")
        try:
            async with asyncio.timeout(15):
                response = await hass.services.async_call(
                    "weather",
                    "get_forecasts",
                    {"type": "hourly", "entity_id": source},
                    blocking=True,
                    return_response=True,
                )
        except (HomeAssistantError, TimeoutError) as exc:
            raise UpdateFailed("Hourly forecast unavailable") from exc
        now = dt.utcnow()
        data = outlook(
            (response or {}).get(source, {}).get("forecast") or [],
            now,
            weather.attributes.get("precipitation_unit"),
        )
        return dict(data, checked=now.isoformat())

    coordinator = DataUpdateCoordinator(
        hass,
        logging.getLogger(__name__),
        name=DOMAIN,
        config_entry=entry,
        update_method=refresh,
        update_interval=timedelta(minutes=15),
    )
    async_add_entities([Outlook(coordinator, entry)])
    entry.async_create_background_task(
        hass, coordinator.async_refresh(), "Initial weather refresh"
    )


class Outlook(CoordinatorEntity, SensorEntity):
    _attr_name = "Weather Sight six hour outlook"
    _attr_icon = "mdi:weather-partly-rainy"

    def __init__(self, coordinator, entry):
        super().__init__(coordinator)
        self._attr_unique_id = entry.entry_id + "_outlook"

    @property
    def available(self):
        return super().available and bool(self.coordinator.data)

    @property
    def extra_state_attributes(self):
        return self.coordinator.data or {}

    @property
    def native_value(self):
        d = self.coordinator.data or {}
        if d.get("thunder"):
            return "Thunder expected"
        if d.get("rain"):
            return "Rain expected"
        if d.get("rain") is None or d.get("thunder") is None:
            return "Incomplete forecast"
        return "No rain or thunder indicated"


class Comfort(CoordinatorEntity, SensorEntity):
    _attr_icon = "mdi:sleep"
    _attr_native_unit_of_measurement = "pts"
    _attr_suggested_display_precision = 2
    _unrecorded_attributes = frozenset({"recent"})

    def __init__(self, entry, key, name):
        super().__init__(entry.runtime_data)
        self.key = key
        self._attr_name = "Weather Sight " + name
        self._attr_unique_id = entry.entry_id + "_" + key

    @property
    def native_value(self):
        return self.coordinator.data[self.key].get(
            "estimate" if self.key == "quality" else "score"
        )

    @property
    def extra_state_attributes(self):
        return self.coordinator.data[self.key]
