# Installation and updates

1. Back up Home Assistant. Keep your existing dashboard and configuration in place.
2. Extract Weather-Sight-v0.4.0.zip. Copy the entire weather_sight directory to /config/custom_components/ so that /config/custom_components/weather_sight/manifest.json exists.
3. Restart Home Assistant. Go to Settings → Devices & services → Add integration → Weather Sight. Confirm the match count.
4. Refresh the browser or reopen the companion app. Select Weather Sight in the sidebar. Use Configure under Devices & services to change mappings.
5. Check your pressure and sleep results against the original dashboard before retiring the old view. Keep the helpers and templates.

For a manual update replace only the weather_sight folder and restart. Keep the config entry to retain assignments. Removing the entry removes the panel. Remove the folder and restart to uninstall.

HACS metadata is included. Add https://github.com/bracebishop-cell/Weather-Sight as a custom repository in the Integration category. The Marketplace listing has not been verified.
