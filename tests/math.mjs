import assert from "node:assert/strict";
import {
  number,
  pressure,
  delta,
  daily,
  watch,
  advice,
  band,
  hour,
  tide,
} from "../custom_components/weather_sight/frontend/math.js";
assert.equal(number("unavailable"), null);
assert.equal(number(""), null);
assert.equal(pressure(101325, "Pa"), 1013.25);
assert.equal(pressure(1013, "psi"), null);
assert.equal(band(1015), "Fair");
assert.equal(watch(-1.6, false, true), "Watch the sky");
assert.equal(watch(0, null, null), "Incomplete data");
assert.equal(watch(null, false, true), "Keep an eye out");
assert.equal(
  advice(27, 24, 17, null, 18, 22, false, false),
  "Check outdoor conditions before ventilating",
);
let now = Date.parse("2026-11-12T10:00:00Z");
const rows = [0, 1, 2]
  .flatMap((i) => [
    [now - 3 * hour - i * 60000, 1015],
    [now - i * 60000, i === 2 ? 1040 : 1012],
  ])
  .sort(([t], [u]) => t - u);
assert.equal(delta(rows, now), -3);
assert.equal(delta(rows, now + hour), null);
const zone = "Africa/Johannesburg";
assert.ok(Math.abs(tide(now, zone) - tide(now - 12 * hour, zone)) < 1e-8);
const d = daily(
  [
    [now - hour, 20],
    [now - hour / 2, 80],
    [now - hour / 4, 80],
  ],
  now,
  zone,
  7,
  "avg",
);
assert.equal(d.at(-1)[1], 50);
assert.equal(d.at(-1)[3], 1);
assert.equal(d[0][1], null);
