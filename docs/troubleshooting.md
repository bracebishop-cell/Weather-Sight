# Troubleshooting

- If the panel is absent, verify the installation path, restart, add the integration and refresh the app.
- For unavailable readings check Device, Configure and Developer Tools → States. A dash means no usable value. The age may reflect the last state change for stable sensors.
- For incomplete forecasts check weather.get_forecasts with the hourly option. A provider beginning at the next full hour may leave the first interval uncovered.
- For empty charts check recorder retention and access. For missing card resources open the default dashboard once, then refresh. Only the map needs Weather Radar Card.
- If controls disappear, check the Weather Sight switch and select permissions. The rating selector appears after a valid session. Temperature tuning needs input_number helpers.
- For a pending estimate check indoor temperature and humidity units, station connectivity and report freshness. Allow 15 minutes after setup and up to an hour after a long data gap.
