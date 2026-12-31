<p align="center"><img src="custom_components/weather_sight/brand/icon@2x.png" width="88" alt="Weather Sight"></p>
<h1 align="center">Weather Sight</h1>
<p align="center">Home weather, indoor comfort and pressure trends in one Home Assistant sidebar panel.</p>
<p align="center">
<img alt="Target" src="https://img.shields.io/badge/Home_Assistant-2025.12.5%2B-blue">
<img alt="Licence" src="https://img.shields.io/badge/license-MIT-teal">
<img alt="Build" src="https://github.com/bracebishop-cell/Weather-Sight/actions/workflows/release.yml/badge.svg">
<img alt="Release" src="https://img.shields.io/github/v/release/bracebishop-cell/Weather-Sight">
</p>

## Quick start

[Add to HACS](https://my.home-assistant.io/redirect/hacs_repository/?owner=bracebishop-cell&repository=Weather-Sight&category=integration) · [Latest release](https://github.com/bracebishop-cell/Weather-Sight/releases/latest) · [Add integration after restart](https://my.home-assistant.io/redirect/config_flow_start/?domain=weather_sight)

Install the [manual package](docs/installation.md), restart Home Assistant and add **Weather Sight** in Devices & services. Keep your existing station and helpers running. The dashboard needs no additional Lovelace YAML.

## What you can see

- **Overview** combines the daily forecast, station warnings, indoor and outdoor readings, astronomy and an optional wind map.
- **Indoor** shows temperature, moisture, sleep comfort, overnight factors and existing helper controls.
- **Barometer** compares the station trend with a separate pressure calculation.
- **History** tracks seven days of conditions and compares overnight scores with personal ratings for 14 days.
- **Device** shows connectivity, Wi-Fi history, update ages and source availability.

![Overview with simulated data and a sample forecast](assets/screenshots/overview.png)

The preview uses synthetic readings. The daily forecast and helper controls use Home Assistant cards at runtime.

## Resources

[Installation and updates](docs/installation.md) · [Configuration](docs/configuration.md) · [Calculations](docs/architecture.md) · [Troubleshooting](docs/troubleshooting.md) · [Version history](CHANGELOG.md) · [Support](CONTRIBUTING.md) · [MIT](LICENSE)
