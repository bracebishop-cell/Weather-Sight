import runpy
from datetime import datetime, timezone, timedelta

outlook = runpy.run_path("custom_components/weather_sight/forecast.py")["outlook"]
now = datetime(2026, 1, 1, 10, tzinfo=timezone.utc)
items = [
    dict(datetime=(now + timedelta(hours=i)).isoformat(), condition="sunny")
    for i in range(6)
]
assert outlook([], now, "mm")["rain"] is None
assert outlook(items, now, "mm")["rain"] is False
assert outlook(items[1:], now, "mm")["thunder"] is None
assert outlook(items + items, now, "mm")["hours"] == 6
items[0]["condition"] = "lightning"
assert outlook(items, now, "mm")["thunder"]
assert not outlook(items, now, "mm")["rain"]
items[2]["precipitation"] = 0.02
assert outlook(items, now, "in")["rain"]
assert not outlook(items, now, "mm")["rain"]
items[4]["precipitation_probability"] = 60
assert outlook(items, now, "mm")["rain"]
