# Source selection

Weather Sight matches exact station and helper entity IDs on first setup. Review Configure to change them. Clear unsupported sources. The panel can load without a station. Source changes affect the panel and leave existing template references unchanged.

- Choose a weather entity that supports hourly and daily forecasts. The weather provider supplies outdoor dew point when available.
- Keep the ESPHome entities for measurements, connectivity and hardware warnings. Supply a separate tide-corrected three-hour pressure change in hPa or another recognised pressure unit.
- Keep existing pressure and extrema helpers. Legacy sleep templates can continue serving the old dashboard. Weather Sight uses its own sensors and rating selector. Legacy ratings are not imported.
- Enable Recorder and History with seven days of retention for weekly charts.
- The optional wind map uses Weather Radar Card and the selected zone. Load its JavaScript resource in the frontend. Opening the map can reveal your general area to external tile services.

## Sleep controls

Assign indoor temperature (°C or °F), relative humidity (%) and optionally indoor dew point. Target helpers are optional. Indoor → Temperature targets edits the existing input numbers directly. Without a valid band Weather Sight uses 18–22 °C. The default tolerance is 6 °C. Unitless helpers are treated as Celsius. Templates with initial values can reset helpers on restart.

The **Weather Sight sleep comfort** sensor describes current room conditions. **Weather Sight estimated sleep quality** runs continuously, even without a weather provider. Neither requires a bedtime. **Weather Sight sleep session** is a switch that can be toggled in Indoor or by an automation, for example from a bed occupancy sensor. Starting locks the targets for the session. Stopping creates a **Weather Sight last sleep session** room score with a separate estimate in its attributes. Sessions end automatically at 18 hours. **Weather Sight session rating** rates the latest valid report until another session ends. Change the rating or select Not rated to withdraw it.

The integration stores the rolling buffer, active recording and last 28 reports locally. Indoor shows the latest 14. Changing the indoor temperature, humidity or dew point assignment resets this data to avoid combining different rooms. Removing the integration deletes its store. Home Assistant Recorder retains its own entity history according to your settings. Anyone with access to the report entity may see recorded times and feedback.
