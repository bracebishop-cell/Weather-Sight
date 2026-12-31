"""Allow manual sessions from the panel or automations."""

from homeassistant.components.switch import SwitchEntity
from homeassistant.helpers.update_coordinator import CoordinatorEntity


async def async_setup_entry(hass, entry, async_add_entities):
    async_add_entities([Recording(entry)])


class Recording(CoordinatorEntity, SwitchEntity):
    _attr_name = "Weather Sight sleep session"
    _attr_icon = "mdi:bed-clock"

    def __init__(self, entry):
        super().__init__(entry.runtime_data)
        self._attr_unique_id = entry.entry_id + "_recording"

    @property
    def is_on(self):
        return bool(self.coordinator.memory.get("session"))

    async def async_turn_on(self, **kwargs):
        self.coordinator.tick(record=True)

    async def async_turn_off(self, **kwargs):
        self.coordinator.tick(record=False)
