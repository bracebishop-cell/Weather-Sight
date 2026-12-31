"""Interpret hourly intervals conservatively. Missing weather is not dry weather."""

from datetime import datetime, timedelta
from math import isfinite


def numeric(x):
    try:
        value = float(x)
    except (TypeError, ValueError):
        return None
    return value if isfinite(value) else None


def outlook(items, now, unit):
    slots = {}
    for item in items:
        try:
            t = datetime.fromisoformat(item["datetime"])
            if t.tzinfo is None or not now - timedelta(hours=1) < t < now + timedelta(
                hours=6
            ):
                continue
        except (KeyError, ValueError, TypeError):
            continue
        slots[t] = item
    times = sorted(slots)
    complete = bool(
        times
        and times[0] <= now
        and times[-1] + timedelta(hours=1) >= now + timedelta(hours=6)
        and all(b - a <= timedelta(hours=1) for a, b in zip(times, times[1:]))
    )
    rain = thunder = False
    for t in times:
        item = slots[t]
        cond = item.get("condition")
        if not cond or cond in ("unknown", "unavailable", "exceptional"):
            complete = False
        thunder |= cond in ("lightning", "lightning-rainy")
        amount = numeric(item.get("precipitation"))
        prob = numeric(item.get("precipitation_probability"))
        factor = {"mm": 1, "in": 25.4}.get(unit)
        rain |= (
            cond in ("rainy", "pouring", "lightning-rainy", "hail", "snowy-rainy")
            or (prob is not None and 60 <= prob <= 100)
            or (amount is not None and factor is not None and amount * factor >= 0.5)
        )
    return {
        "rain": rain if complete or rain else None,
        "thunder": thunder if complete or thunder else None,
        "hours": len(times),
    }
