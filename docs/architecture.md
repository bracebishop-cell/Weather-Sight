# How readings are interpreted

One coordinator asks the configured weather provider for hourly forecasts every 15 minutes with a 15-second timeout. It checks timestamped hourly intervals intersecting the next six hours. Duplicate start times count once. A missing interval prevents a negative conclusion. Rain signals include wet conditions, probability of at least 60% or precipitation of at least 0.5 mm. Lightning alone signals thunder. Positive indications can survive incomplete coverage.

Storm watch combines a three-hour fall of at least 1.6 or 3.6 hPa (2 or 3 points), thunder (3) and rain (1). Five points trigger Watch the sky. Three prompt Keep an eye out. Lesser positive evidence prompts Monitor conditions. An incomplete input cannot produce All clear. The original station warning remains visible separately. This is a local heuristic. Use official alerts for safety decisions.

The independent barometer comparison normalises pressure units, then subtracts the original 0.8 hPa semidiurnal cosine tide using local time plus 0.13 hours. It compares medians in two trailing ten-minute windows separated by three hours. Each requires at least three numeric samples and a sample within five minutes of its endpoint. This fixed tide assumption comes from the original station and may need local calibration. The station change already includes the correction and is never corrected a second time.

Ventilation suggestions require a warm room, outdoor air at least 1.5 °C cooler, outdoor dew point no higher than indoor dew point and negative rain and thunder signals. Missing or old readings can suppress advice.

History requests run on demand per browser and cache results for five minutes. The daily comfort average weights each valid score by elapsed time up to 30 minutes, stopping at the next event. Coverage is shown because an unchanged sensor can be underrepresented. Daily maxima follow the original rating comparison. These are environmental comfort scores. No improvement in predictive accuracy has been measured against real observations.
