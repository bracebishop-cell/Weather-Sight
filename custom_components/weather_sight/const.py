"""Dashboard roles and exact name matches for the original weather station."""

DOMAIN = "weather_sight"
VERSION = "0.1.0"
PATH = "weather-sight"
STATION = "weather_base_station_"
SOURCES = {
    "weather": "weather.forecast_home",
    "sun": "sun.sun",
    "moon": "sensor.moon_phase",
    "home": "zone.home",
    "morning": "input_select.sleep_morning_rating",
    "rapid": "binary_sensor.rapid_pressure_fall_warning",
    "status": "binary_sensor.weather_base_station_status",
}
for key in ("high_temperature", "high_humidity", "high_heat_index"):
    SOURCES[key] = "binary_sensor." + STATION + key + "_warning"
for key in ("ideal_low", "ideal_high", "tolerance"):
    SOURCES[key] = "input_number.sleep_temp_" + key
for key in (
    "outdoor_temperature",
    "aht20_temperature",
    "relative_humidity",
    "dew_point",
    "wet_bulb_temperature",
    "heat_index",
    "absolute_humidity",
    "atmospheric_pressure",
    "sea_level_pressure",
    "wifi_signal",
    "uptime",
    "last_restart",
    "ip_address",
):
    SOURCES[key] = "sensor." + STATION + key
for key in (
    "storm_watch",
    "pressure_forecast",
    "pressure_tendency",
    "pressure_change_3h",
    "room_comfort",
    "sleep_comfort_rating",
    "sleep_advice",
    "sleep_comfort_score",
    "last_night_sleep_score",
    "sleep_rating_value",
    "barometer_reading",
    "room_temperature_24h_high",
    "room_temperature_24h_low",
    "room_humidity_24h_high",
    "room_humidity_24h_low",
    "sea_level_pressure_24h_high",
    "sea_level_pressure_24h_low",
):
    SOURCES[key] = "sensor." + key
