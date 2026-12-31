<div align="center">

<img src="https://raw.githubusercontent.com/bracebishop-cell/Weather-Sight/main/custom_components/weather_sight/brand/icon@2x.png" width="88" height="88" alt="Weather Sight icon">

# Weather Sight

**Track approaching storms, compare indoor and outdoor conditions, and estimate sleep quality from bedroom conditions at any hour.**

[![Latest release](https://img.shields.io/github/v/release/bracebishop-cell/Weather-Sight?color=14aa95&label=release)](https://github.com/bracebishop-cell/Weather-Sight/releases/latest)
[![Home Assistant](https://img.shields.io/badge/Home_Assistant-2025.12.5%2B-168abb)](https://www.home-assistant.io/)
[![Integration checks](https://github.com/bracebishop-cell/Weather-Sight/actions/workflows/release.yml/badge.svg?branch=main)](https://github.com/bracebishop-cell/Weather-Sight/actions/workflows/release.yml)
[![MIT license](https://img.shields.io/badge/license-MIT-228666)](LICENSE)

[![Open repository in Home Assistant Marketplace](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=bracebishop-cell&repository=Weather-Sight&category=integration)
[![Open in HACS](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=bracebishop-cell&repository=Weather-Sight&category=integration)

[Quick start](#quick-start) · [Configure sensors](docs/configuration.md) · [Calculations](docs/architecture.md) · [Troubleshooting](docs/troubleshooting.md) · [Releases](https://github.com/bracebishop-cell/Weather-Sight/releases)

</div>

![Weather Sight overview showing indoor and outdoor temperatures, storm watch, daily forecast, warnings and temperature charts](https://raw.githubusercontent.com/bracebishop-cell/Weather-Sight/main/assets/screenshots/overview.png)

*Overview with simulated readings. The daily forecast uses your Home Assistant weather provider. Preview icons by [Pictogrammers](https://pictogrammers.com/library/mdi/) under [Apache 2.0](https://www.apache.org/licenses/LICENSE-2.0).*

On a phone, use the five icons along the top to switch views. Tap the three dots to see the version and station status. On desktop, the same views show labels and place related cards side by side.

## Quick start

Weather Sight adds a sidebar panel to Home Assistant. It reads your existing weather entity, station sensors and helpers. The built-in sleep engine works without a timetable or overnight templates. Keep your pressure helpers enabled. The panel needs no additional dashboard YAML.

1. Open the repository using a button above. In HACS you can also add `https://github.com/bracebishop-cell/Weather-Sight` as a custom repository in the **Integration** category.
2. Download **Weather Sight** and restart Home Assistant.
3. [Add Weather Sight](https://my.home-assistant.io/redirect/config_flow_start/?domain=weather_sight) under **Settings → Devices & services**. Confirm the detected sources, then refresh your browser or reopen the companion app.
4. Open **Weather Sight** in the sidebar. Check **Device** for missing readings. To change assignments, go to **Settings → Devices & services → Weather Sight → Configure**.

Prefer a manual install? Download the versioned **Weather Sight** ZIP from the [latest release](https://github.com/bracebishop-cell/Weather-Sight/releases/latest), extract the `weather_sight` folder into `/config/custom_components/`, then restart and continue at step 3. [Full installation guide](docs/installation.md)

## Explore the dashboard

**Tap a reading to open the Home Assistant More Info popup.** Close it to stay on the same dashboard view. Tap an individual chart label for that sensor, or tap a multi-sensor plot to compare its sources on the History page. The daily forecast opens your weather entity. Rain and thunder open the six-hour outlook. Calculated summaries open their primary available source.

| View | What you can check |
| --- | --- |
| **Overview** | Compare indoor and outdoor temperatures, check the next six hours for rain or thunder, and open the optional wind map. |
| **Indoor** | See the rolling sleep estimate, room score, advice and temperature targets. Record and rate sessions of your choice. |
| **Barometer** | Follow sea-level pressure over 48 hours and compare the station’s three-hour change with an independent estimate. |
| **History** | Review seven days of weather and comfort trends. |
| **Device** | Check connectivity, Wi-Fi history, uptime and the last update for each source. |

## How Weather Sight handles incomplete data

**Storm watch** checks the timestamps of hourly forecasts alongside local pressure changes. A gap in coverage prevents an all-clear result. Positive rain or thunder indications can still appear. Follow official weather alerts for safety decisions.

**Pressure comparison** uses two ten-minute windows, three hours apart. It corrects for the atmospheric tide and compares median readings to reduce the effect of isolated spikes. If either window lacks enough readings, the panel reports insufficient data.

**Indoor comfort** checks outdoor dew point as well as temperature before suggesting ventilation. The daily comfort average weights readings by elapsed time and shows how many hours contributed to the result.

[Read the calculation rules and limitations](docs/architecture.md)

## Connect your sources

Weather Sight checks 43 predefined entity IDs. Use **Configure** to select equivalent entities or clear unused fields. Missing sensors leave the other views available.

- Choose a weather provider with **hourly and daily forecasts**. Outdoor dew point is needed for ventilation advice.
- Enable **History** and **Recorder** and retain at least 7 days for the weekly charts.
- Install **Weather Radar Card** only if you want the wind map. Opening the map can share the selected area with external map services.

[Source requirements and helper settings](docs/configuration.md)

## Updates and support

Update through HACS or replace only the `weather_sight` folder with the latest manual package. Keep the integration entry to retain assignments, restart Home Assistant and refresh the app.

If the panel is missing or charts are blank, start with the [troubleshooting guide](docs/troubleshooting.md). When reporting a problem, include your Home Assistant and Weather Sight versions and remove personal details from screenshots and logs.

[Report a bug](https://github.com/bracebishop-cell/Weather-Sight/issues/new?template=bug_report.yml) · [Request a feature](https://github.com/bracebishop-cell/Weather-Sight/issues/new?template=feature_request.yml) · [Changelog](CHANGELOG.md) · [Security](SECURITY.md) · [MIT license](LICENSE)

## Sleep comfort

Open **Indoor** to see how suitable the bedroom is for sleep right now. The estimated sleep quality uses the latest hour of conditions after a 15-minute warm-up. It runs day and night without requiring a schedule or a session. It cannot tell whether someone slept or measure sleep stages.

Use **Record session** to save a specific period and rate it afterwards. Enable personalisation in **Configure** to use ratings from similar conditions. [How the estimates work](docs/architecture.md#sleep-estimates)
