"""Entity selection with optional, independently recoverable sources."""

import voluptuous as vol
from homeassistant import config_entries
from homeassistant.core import callback
from homeassistant.helpers.selector import EntitySelector, EntitySelectorConfig

from .const import DOMAIN, SOURCES


class Flow(config_entries.ConfigFlow, domain=DOMAIN):
    VERSION = 1

    async def async_step_user(self, user_input=None):
        await self.async_set_unique_id(DOMAIN)
        self._abort_if_unique_id_configured()
        if user_input is not None:
            return self.async_create_entry(title="Weather Sight", data={})
        count = sum(self.hass.states.get(v) is not None for v in SOURCES.values())
        return self.async_show_form(
            step_id="user",
            data_schema=vol.Schema({}),
            description_placeholders={"count": str(count)},
        )

    @staticmethod
    @callback
    def async_get_options_flow(config_entry):
        return Options()


class Options(config_entries.OptionsFlow):
    async def async_step_init(self, user_input=None):
        values = self.config_entry.options if user_input is None else user_input
        if user_input is not None:
            return self.async_create_entry(
                title="",
                data={k: values.get(k, "") for k in SOURCES}
                | {"learn": values.get("learn", False)},
            )
        schema = {
            vol.Required("learn", default=values.get("learn", False)): bool,
        }
        for key, base in SOURCES.items():
            value = values.get(key, base)
            field = vol.Optional(
                key, description={"suggested_value": value} if value else {}
            )
            schema[field] = EntitySelector(
                EntitySelectorConfig(domain=base.split(".")[0])
            )
        return self.async_show_form(step_id="init", data_schema=vol.Schema(schema))
