export const hour = 3600000;
export function number(x) {
  return x == null || String(x).trim() === "" || !Number.isFinite(+x)
    ? null
    : +x;
}
export function pressure(x, u) {
  const factor = {
    hPa: 1,
    mbar: 1,
    Pa: 0.01,
    kPa: 10,
    inHg: 33.8638867,
    mmHg: 1.3332239,
  }[u];
  return number(x) != null && Number.isFinite(factor) ? x * factor : null;
}
export function band(x) {
  return x == null
    ? "Unavailable"
    : x < 990
      ? "Stormy"
      : x < 1005
        ? "Rain"
        : x < 1015
          ? "Change"
          : x < 1025
            ? "Fair"
            : "Very dry";
}
export function delta(rows, end) {
  // Equal-width trailing windows exactly three hours apart.
  function median(t) {
    const data = rows.filter(([time]) => time <= t && time > t - hour / 6);
    if (
      data.length < 3 ||
      data.at(-1)[0] < t - hour / 12 ||
      data.some(([, x]) => x == null)
    )
      return null;
    const vals = data.map(([, x]) => x).sort((a, b) => a - b),
      m = vals.length / 2;
    return (vals[Math.floor(m)] + vals[Math.ceil(m) - 1]) / 2;
  }
  const a = median(end),
    b = median(end - 3 * hour);
  return a == null || b == null ? null : a - b;
}
export function daily(rows, now, zone, days, mode) {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const key = (t) => fmt.format(t);
  const buckets = new Map();
  for (let i = days - 1; i >= 0; i--)
    buckets.set(key(now - i * 24 * hour), {
      sum: 0,
      span: 0,
      lo: Infinity,
      hi: -Infinity,
    });
  rows.forEach(([t, x], i) => {
    if (x == null || t > now) return;
    const b = buckets.get(key(t));
    if (b) {
      b.lo = Math.min(x, b.lo);
      b.hi = Math.max(x, b.hi);
    }
    if (mode !== "avg") return;
    const end = Math.min(now, rows[i + 1]?.[0] ?? now, t + hour / 2);
    let split = end;
    if (key(t) !== key(end)) {
      let low = t;
      while (split - low > 1) {
        const mid = Math.floor((low + split) / 2);
        if (key(mid) === key(t)) low = mid;
        else split = mid;
      }
    }
    for (const [left, right] of [
      [t, split],
      [split, end],
    ]) {
      const day = buckets.get(key(left));
      if (day) {
        day.sum += x * (right - left);
        day.span += right - left;
      }
    }
  });
  return [...buckets].map(([date, b]) => [
    date,
    mode === "avg"
      ? b.span
        ? b.sum / b.span
        : null
      : Number.isFinite(b.hi)
        ? b.hi
        : null,
    Number.isFinite(b.lo) ? b.lo : null,
    b.span / hour,
  ]);
}
// Same local clock offset and tide amplitude as the supplied station model.
export function tide(t, zone) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: zone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(t);
  const part = (k) => Number(parts.find((p) => p.type === k).value);
  return (
    0.8 *
    Math.cos((Math.PI * (part("hour") + part("minute") / 60 + 0.13 - 10)) / 6)
  );
}
export function watch(change, rain, thunder) {
  const points =
    (change <= -3.6 ? 3 : change <= -1.6 ? 2 : 0) +
    (rain === true ? 1 : 0) +
    (thunder === true ? 3 : 0);
  if (points >= 5) return "Watch the sky";
  if (points >= 3) return "Keep an eye out";
  if (change == null || rain == null || thunder == null)
    return "Incomplete data";
  return points ? "Monitor conditions" : "All clear";
}
export function advice(t, out, dew, od, low, high, rain, thunder) {
  if ([t, low, high].some((x) => x == null) || low > high)
    return "Check indoor temperature and sleep limits";
  if (t < low) return "Room below target";
  if (t <= high) return "Temperature within target";
  if (out == null) return "Above target · outdoor temperature unknown";
  if (out > t - 1.5) return "Little cooling benefit outside";
  if (rain || thunder) return "Keep windows closed · rain or thunder forecast";
  if (rain == null || thunder == null || od == null || dew == null)
    return "Check outdoor conditions before ventilating";
  if (od > dew) return "Cooler but more humid outside";
  return "Cooler outside · consider ventilating";
}
export function celsius(v, u) {
  return number(v) == null
    ? null
    : u === "°C"
      ? +v
      : u === "°F"
        ? (v - 32) / 1.8
        : null;
}
