# Source selection

Weather Sight matches exact station and helper entity IDs on first setup. Review Configure to change them. Clear unsupported sources. The panel can load without a station. Source changes affect the panel and leave existing template references unchanged.

- Choose a weather entity that supports hourly and daily forecasts. The weather provider supplies outdoor dew point when available.
- Keep the ESPHome entities for measurements, connectivity and hardware warnings. Supply a separate tide-corrected three-hour pressure change in hPa or another recognised pressure unit.
- Retain existing helpers for pressure tendency and forecast, extrema, comfort ratings, score, overnight summary, advice comparison and morning feedback. The overnight summary reads its attributes from last_night_sleep_score. The original 22:00–06:00 calculation remains in Home Assistant.
- Sleep controls edit your existing helpers. The supplied configuration resets the target range and tolerance on restart because it sets initial values.
- History requires Recorder and History, with at least 14 days retained for the full comparison. Missing periods may be blank.
- The optional wind map uses Weather Radar Card and the selected zone. Load its JavaScript resource in the frontend. Opening the map can reveal your general area to external tile services.
