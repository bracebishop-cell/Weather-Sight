# Troubleshooting

- If the panel is absent, verify the installation path, restart, add the integration and refresh the app.
- For unavailable readings check Device, Configure and Developer Tools → States. A dash means no usable value. The age may reflect the last state change for stable sensors.
- For incomplete forecasts check weather.get_forecasts with the hourly option. A provider beginning at the next full hour may leave the first interval uncovered.
- For empty charts check recorder retention and access. For missing card resources open the default dashboard once, then refresh. Only the map needs Weather Radar Card.
- If controls disappear, verify the input_number and input_select entities and their permissions.
