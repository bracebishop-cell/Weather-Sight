import runpy
from datetime import UTC, datetime, timedelta

outlook = runpy.run_path("custom_components/weather_sight/forecast.py")["outlook"]
now = datetime(2026, 1, 1, 10, tzinfo=UTC)
items = [
    {"datetime": (now + timedelta(hours=i)).isoformat(), "condition": "sunny"}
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

# Exercise the production model without Home Assistant or any external services.
sleep = runpy.run_path("custom_components/weather_sight/sleep.py")
read, estimate = sleep["reading"], sleep["estimate"]
assert sleep["temp"](68, "°F") == 20 and sleep["temp"](9, "°F", True) == 5
assert sleep["temp"](20, "K") is None
assert read(20, 0, None) is None and read(None, 55, 12) is None
assert read(20, 50, 30)[3] and abs(read(20, 50, None)[1] - 9.26) < 0.02
ideal = read(20, 50, None)
hot = read(34, 80, None)
cold = read(10, 50, None)


def session(series, offset=0):
    samples = [[offset + i * 60, v] for i, v in enumerate(series)]
    return sleep["report"](
        {"start": offset, "samples": samples, "target": [18, 22, 6], "manual": True},
        offset + len(series) * 60,
    )


good = session([ideal] * 60)
assert good["score"] == 100 and estimate(good, [], False)["estimate"] == 100
assert session([ideal] * 60, 43200)["score"] == good["score"]
assert session([ideal] * 14)["score"] is None
assert session([ideal] * 51 + [None] * 9)["coverage"] == 85
assert session([ideal] * 50 + [None] * 10)["score"] is None
assert session([ideal] * 300 + [None] * 31)["score"] is None
assert session([cold] * 30 + [read(30, 50, None)] * 30)["temperature_points"] == 0
assert session([ideal] * 59 + [cold])["temperature_points"] == 39.33
for extreme in (hot, cold):
    assert estimate(session([extreme] * 60), [], False)["estimate"] <= 25
assert session([ideal] * 30 + [hot] + [ideal] * 29)["score"] > 97
bad = [dict(good, feedback="Bad")] * 3
assert estimate(good, bad, False)["estimate"] == 100
assert estimate(good, bad[:2], True)["estimate"] == 100
assert estimate(good, bad, True)["estimate"] == 90
warm = [dict(session([hot] * 60), feedback="Good")] * 3
assert sleep["target"]([18, 22, 6], warm, True)[2] == 1
assert estimate(good, warm, True)["matches"] == 0
assert "Median" in sleep["pattern"](bad + warm)
print("Sleep comfort, exposures, coverage and personalisation passed")
