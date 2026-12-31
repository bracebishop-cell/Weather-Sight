"""Feedback belongs to the latest completed sleep session."""

from typing import ClassVar

from homeassistant.components.select import SelectEntity
from homeassistant.helpers.update_coordinator import CoordinatorEntity


async def async_setup_entry(hass, entry, async_add_entities):
    async_add_entities([Rating(entry)])


class Rating(CoordinatorEntity, SelectEntity):
    _attr_name = "Weather Sight session rating"
    _attr_options: ClassVar[list[str]] = ["Not rated", "Good", "OK", "Bad"]
    _attr_icon = "mdi:star-outline"

    def __init__(self, entry):
        super().__init__(entry.runtime_data)
        self._attr_unique_id = entry.entry_id + "_feedback"

    @property
    def available(self):
        return (
            super().available
            and self.coordinator.data["report"].get("score") is not None
        )

    @property
    def current_option(self):
        return self.coordinator.data["report"].get("feedback", "Not rated")

    async def async_select_option(self, option):
        self.coordinator.tick(feedback=option)
