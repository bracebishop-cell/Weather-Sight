"""Run with Home Assistant installed in an isolated environment."""

import asyncio
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import AsyncMock, patch
from homeassistant.core import HomeAssistant, SupportsResponse
from homeassistant.components.frontend import DATA_PANELS
from datetime import datetime, timezone, timedelta
from homeassistant import bootstrap, config_entries
from homeassistant.setup import async_setup_component


async def main():
    with (
        TemporaryDirectory() as directory,
        patch(
            "homeassistant.components.http.async_get_source_ip",
            new=AsyncMock(return_value="127.0.0.1"),
        ),
    ):
        Path(directory, "custom_components").symlink_to(
            Path("custom_components").resolve()
        )
        hass = HomeAssistant(directory)
        bootstrap.loader.async_setup(hass)
        hass.config.skip_pip = True
        await bootstrap.async_from_config_dict(
            {
                "http": {"server_host": ["127.0.0.1"], "server_port": 18169},
                "frontend": {},
            },
            hass,
        )
        try:
            assert await async_setup_component(hass, "weather_sight", {})
            hass.states.async_set(
                "weather.forecast_home", "cloudy", {"precipitation_unit": "mm"}
            )

            async def forecast(call):
                now = datetime.now(timezone.utc).replace(
                    minute=0, second=0, microsecond=0
                )
                return {
                    "weather.forecast_home": {
                        "forecast": [
                            {
                                "datetime": (now + timedelta(hours=i)).isoformat(),
                                "condition": "lightning-rainy",
                            }
                            for i in range(7)
                        ]
                    }
                }

            hass.services.async_register(
                "weather",
                "get_forecasts",
                forecast,
                supports_response=SupportsResponse.ONLY,
            )
            flow = hass.config_entries.flow
            start = await flow.async_init(
                "weather_sight", context={"source": config_entries.SOURCE_USER}
            )
            entry = (await flow.async_configure(start["flow_id"], {}))["result"]
            await hass.async_block_till_done()
            assert entry.state == config_entries.ConfigEntryState.LOADED
            sources = hass.data[DATA_PANELS]["weather-sight"].config["sources"]
            assert hass.states.get(sources["outlook"]).attributes["thunder"] is True
            opts = hass.config_entries.options
            form = await opts.async_init(entry.entry_id)
            await opts.async_configure(form["flow_id"], {"weather": "weather.test"})
            await hass.async_block_till_done()
            assert entry.options["weather"] == "weather.test"
            assert entry.state == config_entries.ConfigEntryState.LOADED
            assert await hass.config_entries.async_unload(entry.entry_id)
            assert "weather-sight" not in hass.data[DATA_PANELS]
            print("Core setup, options, reload and unload passed")
        finally:
            await hass.async_stop(force=True)


asyncio.run(main())
