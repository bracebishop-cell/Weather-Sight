"""Only report availability counts."""

from .const import SOURCES, VERSION


async def async_get_config_entry_diagnostics(hass, entry):
    sources = SOURCES | dict(entry.options)
    return {
        "version": VERSION,
        "mapped": sum(map(bool, sources.values())),
        "available": sum(
            bool(
                v
                and (s := hass.states.get(v))
                and s.state not in ("unknown", "unavailable")
            )
            for v in sources.values()
        ),
    }
