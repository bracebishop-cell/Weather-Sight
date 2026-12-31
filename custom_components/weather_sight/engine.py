"""One local sleep recorder per entry, independent of weather availability."""

import logging
from datetime import timedelta
from math import isfinite

from homeassistant.helpers.event import async_track_time_interval
from homeassistant.helpers.storage import Store
from homeassistant.helpers.update_coordinator import DataUpdateCoordinator
from homeassistant.util import dt

from . import sleep
from .const import DOMAIN, SOURCES


def store(hass, entry):
    return Store(hass, 1, f"{DOMAIN}.sleep.{entry.entry_id}", private=True)


class Engine(DataUpdateCoordinator):
    def __init__(self, hass, entry):
        super().__init__(
            hass, logging.getLogger(__name__), name="Sleep comfort", config_entry=entry
        )
        self.storage = store(hass, entry)
        self.sources = {k: entry.options.get(k, v) for k, v in SOURCES.items()}
        self.learn = entry.options.get("learn", False)

    async def start(self, entry):
        self.memory = await self.storage.async_load() or {}
        identity = [
            self.sources[k]
            for k in ("aht20_temperature", "relative_humidity", "dew_point")
        ]
        if self.memory.get("identity") != identity:
            self.memory = {"identity": identity, "reports": []}
        self.tick()
        entry.async_on_unload(
            async_track_time_interval(self.hass, self.refresh, timedelta(minutes=1))
        )

    async def refresh(self, now):
        self.tick()

    def state(self, key):
        return self.hass.states.get(self.sources[key]) if self.sources[key] else None

    def read(self, key, now, helper=False):
        s = self.state(key)
        if s is None or (
            not helper and not 0 <= now - s.last_reported.timestamp() <= 900
        ):
            return None
        try:
            v = float(s.state)
        except ValueError:
            return None
        if not isfinite(v):
            return None
        unit = s.attributes.get("unit_of_measurement")
        if key == "relative_humidity":
            return v if unit == "%" else None
        return sleep.temp(v, unit or ("°C" if helper else None), key == "tolerance")

    def tick(self, record=None, feedback=None):
        local = dt.now()
        now = local.timestamp()
        mem = self.memory
        reports = mem["reports"]
        active = mem.get("session")
        if active and (now >= active["end"] or record is False):
            result = sleep.report(active, min(now, active["end"]))
            result.update(sleep.estimate(result, reports, self.learn))
            reports.append(result)
            del reports[:-28]
            active = None
        elif feedback and reports and reports[-1]["score"] is not None:
            reports[-1]["feedback"] = feedback

        low, high, tol = [
            self.read(k, now, True) for k in ("ideal_low", "ideal_high", "tolerance")
        ]
        fallback = low is None or high is None or not 5 <= low < high <= 40
        if fallback:
            low, high = 18, 22
        if tol is None or not 0.5 <= tol <= 20:
            tol = 6
        target, count, shift = sleep.target([low, high, tol], reports, self.learn)
        if not active and record is True:
            active = {
                "start": now,
                "end": now + 64800,
                "manual": True,
                "target": target,
                "samples": [],
                "shift": shift,
            }
        status = self.state("status")
        sample = sleep.reading(
            *(
                self.read(k, now)
                for k in ("aht20_temperature", "relative_humidity", "dew_point")
            )
        )
        if status and status.state == "off":
            sample = None
        mem["session"] = active
        if active:
            target = active["target"]
            shift = active["shift"]
            samples = active["samples"]
            if not samples or now > samples[-1][0]:
                samples.append([now, sample])
        history = mem.setdefault("history", [])
        if not history or now > history[-1][0]:
            history.append([now, sample])
        while history and history[0][0] < now - 3690:
            history.pop(0)
        rolling = sleep.report(
            {
                "start": max(now - 3600, mem.setdefault("since", now)),
                "manual": False,
                "samples": history,
                "target": target,
            },
            now,
        )
        prediction = sleep.estimate(rolling, reports, self.learn)
        prediction.update(
            coverage=rolling["coverage"],
            minutes=rolling["duration"],
            conditions=rolling.get("conditions", rolling.get("reason")),
        )
        if not sample:
            prediction.update(
                estimate=None,
                quality="Pending",
                conditions="Waiting for fresh readings",
            )
        if (
            record is not None
            or feedback
            or len(reports) != getattr(self, "saved_count", 0)
            or now - getattr(self, "last_save", 0) >= 300
        ):
            self.storage.async_delay_save(lambda: self.memory, 5)
            self.last_save = now
            self.saved_count = len(reports)
        current = {
            "low": round(target[0], 2),
            "high": round(target[1], 2),
            "tolerance": round(target[2], 2),
            "fallback": fallback,
            "learning": self.learn,
            "examples": count,
            "shift": shift,
            "started": active["start"] if active else None,
            "until": active["end"] if active else None,
            "manual": bool(active and active["manual"]),
        }
        if sample:
            current.update(
                sleep.describe(sleep.points(sample, target)),
                temperature=round(sample[0], 2),
                dew=round(sample[1], 2),
                humidity=round(sample[2], 2),
                estimated=sample[3],
            )
        recent = [
            {
                k: r[k]
                for k in ("start", "end", "score", "feedback", "coverage", "estimate")
            }
            for r in reversed(reports[-14:])
        ]
        self.async_set_updated_data(
            {
                "live": current,
                "quality": prediction,
                "report": dict(
                    reports[-1] if reports else {},
                    recent=recent,
                    pattern=sleep.pattern(reports),
                ),
            }
        )
