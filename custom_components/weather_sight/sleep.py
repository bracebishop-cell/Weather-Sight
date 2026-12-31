"""Local bedroom comfort model. Times in storage are epoch seconds."""

from math import log
from statistics import median

FACTORS = {"temperature": 40, "dew_point": 25, "humidity": 15, "stability": 20}


def temp(v, u, difference=False):
    if u == "°F":
        return (v - (0 if difference else 32)) / 1.8
    return v if u == "°C" else None


def reading(t, h, d):
    if t is None or h is None or not (-40 <= t <= 60 and 0 < h <= 100):
        return None
    gamma = log(h / 100) + 17.62 * t / (243.12 + t)
    estimate = 243.12 * gamma / (17.62 - gamma)
    derived = d is None or d > t + 0.3 or abs(d - estimate) > 3
    return [t, estimate if derived else d, h, derived]


def clamp(x):
    return max(0, min(1, x))


def points(sample, target):
    t, d, h = sample[:3]
    low, high, tol = target
    return [
        40 * clamp(1 - max(low - t, t - high, 0) / tol),
        25 * clamp(1 - (d - 14) / 11),
        15 * clamp(min((h - 20) / 20, (90 - h) / 30)),
    ]


def describe(values):
    scores = dict(zip(FACTORS, values))
    score = round(sum(values) * 100 / sum(FACTORS[k] for k in scores), 2)
    weak = min(scores, key=lambda k: scores[k] / FACTORS[k])
    return dict(
        score=score,
        rating=["Very poor", "Poor", "Fair", "Good", "Excellent"][
            min(4, int(score // 20))
        ],
        weakest_factor=weak.replace("_", " ").capitalize()
        if scores[weak] < FACTORS[weak] - 1e-6
        else "None",
        **{k + "_points": round(v, 2) for k, v in scores.items()},
    )


def target(base, reports, learn):
    low, high, tol = base
    center = (low + high) / 2
    good = [
        r["avg_temperature"]
        for r in reports
        if r.get("feedback") == "Good"
        and r.get("score") is not None
        and r["coverage"] >= 90
        and r["duration"] >= 60
    ]
    shift = 0
    if learn and len(good) >= 3:
        shift = round(max(-1, min(1, (median(good) - center) * 0.5)), 2)
    return [low + shift, high + shift, tol], len(good), shift


def report(session, end):
    start = session["start"]
    duration = end - start
    spans = []
    samples = session["samples"]
    cursor = start
    gap = 0
    for i, (at, sample) in enumerate(samples):
        until = samples[i + 1][0] if i + 1 < len(samples) else end
        stop = min(end, at + 90, until)
        at = max(start, at)
        if sample and stop > at:
            gap = max(gap, at - cursor)
            cursor = stop
            spans.append((stop - at, sample))
    gap = max(gap, end - cursor)
    total = sum(s for s, _ in spans)
    out = {
        "start": start,
        "end": end,
        "duration": round(duration / 60, 2),
        "coverage": round(100 * total / max(1, duration), 2),
        "feedback": "Not rated",
        "target": session["target"],
        "manual": session["manual"],
        "score": None,
    }
    if duration < 900 or total < 0.85 * duration or gap > 1800:
        return dict(
            out,
            reason="Under 15 minutes" if duration < 900 else "Insufficient coverage",
        )

    def mean(items):
        return sum(s * v for s, v in items) / total

    # Filter isolated spikes from stability only. Keep their actual exposure.
    raw = [v[0] for _, v in spans]
    temps = [median(raw[max(0, i - 1) : i + 2]) for i in range(len(raw))]
    swing = max(temps) - min(temps)
    rise = temps[-1] - temps[0]
    components = [points(v, session["target"]) for _, v in spans]
    values = [
        mean((s, p) for (s, _), p in zip(spans, component))
        for component in zip(*components)
    ]
    values.append(max(0, 20 - 3 * max(0, swing - 1) - 2 * max(0, rise)))
    poor_seconds = sum(s for (s, _), p in zip(spans, components) if sum(p) < 32)
    extreme_seconds = sum(s for (s, _), p in zip(spans, components) if p[0] == 0)
    low, high, _ = session["target"]
    exposures = {"above target": 0, "below target": 0, "humid": 0, "dry": 0}
    for seconds, (t, d, h, _) in spans:
        if t > high:
            exposures["above target"] += seconds
        if t < low:
            exposures["below target"] += seconds
        if h > 60 or d > 14:
            exposures["humid"] += seconds
        if h < 40:
            exposures["dry"] += seconds
    notes = [
        f"{seconds / 60:.2f} min {label}"
        for label, seconds in exposures.items()
        if seconds >= max(600, total * 0.1)
    ]
    if swing > 2:
        notes.append(f"{swing:.2f} °C swing")
    return dict(
        out,
        extreme_fraction=extreme_seconds / total,
        poor_fraction=poor_seconds / total,
        conditions=" · ".join(notes)
        or "No sustained temperature or moisture issues detected",
        **describe(values),
        temperature_swing=round(swing, 2),
        temperature_rise=round(rise, 2),
        **{
            "avg_" + k: round(mean((s, v[i]) for s, v in spans), 2)
            for i, k in enumerate(["temperature", "dew_point", "humidity"])
        },
    )


def pattern(reports):
    """Contrast repeated observations without inferring sleep from the room."""
    groups = [
        [
            r
            for r in reports
            if r["feedback"] == label
            and r["duration"] >= 60
            and r["coverage"] >= 90
            and r["score"] is not None
        ]
        for label in ("Bad", "Good")
    ]
    if min(map(len, groups)) < 3:
        return "Rate at least three good and three bad sessions of an hour or more with 90% coverage to compare conditions."
    differences = []
    for key, scale, label, unit in (
        ("avg_temperature", 1, "room temperature", "°C"),
        ("avg_dew_point", 1, "dew point", "°C"),
        ("avg_humidity", 5, "humidity", "percentage points"),
        ("temperature_swing", 1, "temperature swing", "°C"),
    ):
        bad, good = [median(r[key] for r in group) for group in groups]
        diff = bad - good
        if abs(diff) >= scale:
            differences.append(
                (
                    abs(diff) / scale,
                    f"Median {label} was {abs(diff):.2f} {unit} {'higher' if diff > 0 else 'lower'} in sessions you rated Bad than in those you rated Good. This is an association only.",
                )
            )
    return (
        max(differences)[1]
        if differences
        else "Your good and bad sessions had similar room conditions."
    )


def estimate(result, reports, learn):
    """An environmental proxy, independent of clock time and personal routines."""
    if result["score"] is None:
        return {"estimate": None, "matches": 0, "quality": "Pending"}
    baseline = max(0, result["score"] - 15 * result["poor_fraction"])
    near = []
    if learn:
        for r in reports:
            if (
                r["score"] is None
                or r["feedback"] == "Not rated"
                or r["coverage"] < 90
                or r["duration"] < 60
            ):
                continue
            distance = sum(
                ((r[k] - result[k]) / scale) ** 2
                for k, scale in (
                    ("avg_temperature", 2),
                    ("avg_humidity", 10),
                    ("avg_dew_point", 2),
                    ("temperature_swing", 2),
                )
            )
            if distance <= 2:
                near.append(
                    (distance, {"Bad": 20, "OK": 55, "Good": 90}[r["feedback"]])
                )
    matches = sorted(near, key=lambda x: x[0])[:7]
    if len(matches) >= 3:
        adjustment = (median(v for _, v in matches) - baseline) * 0.3
        baseline += max(-10, min(10, adjustment))
    value = round(min(baseline, 100 - 75 * result["extreme_fraction"]), 2)
    return {
        "estimate": value,
        "matches": len(matches),
        "quality": ["Very poor", "Poor", "Fair", "Good", "Excellent"][
            min(4, int(value // 20))
        ],
    }
