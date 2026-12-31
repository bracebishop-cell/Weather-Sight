import {
  hour,
  number,
  pressure,
  tide,
  watch as assess,
  advice,
  celsius,
  band,
  delta,
  daily,
} from "./math.js?v=0.1.0";
const esc = (x) =>
  String(x ?? "—")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const fmt = (x) => (x == null ? "—" : x.toFixed(1));
const indoor = "aht20_temperature",
  outside = "outdoor_temperature",
  rh = "relative_humidity",
  slp = "sea_level_pressure",
  score = "sleep_comfort_score",
  last = "last_night_sleep_score",
  wifi = "wifi_signal";
const views = ["Overview", "Indoor", "Barometer", "History", "Device"];
const queries = [
  [24, indoor, outside, rh],
  [24, indoor, rh, "dew_point", score],
  [48, slp],
  [336, last, "sleep_rating_value"],
  [24, wifi],
];
const card = (title, body, cls = "") =>
  `<section class="${cls}"><h3>${title}</h3>${body}</section>`;
const row = (l, v) => `<div class="row"><span>${l}</span><b>${v}</b></div>`;
const slot = (id) => `<div data-slot="${id}"></div>`;
function graph(data, labels, zone) {
  if (data.length > 500) {
    const size = Math.ceil(data.length / 400),
      points = [];
    for (let i = 0; i < data.length; i += size) {
      const block = data.slice(i, i + size);
      points.push([
        block[0][0],
        ...labels.map((_, j) => {
          const a = block.map((r) => r[j + 1]).filter(Number.isFinite);
          return a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
        }),
      ]);
    }
    data = points;
  }
  const values = data.flatMap((a) => a.slice(1)).filter(Number.isFinite);
  if (!values.length) return "<small>No recorded samples available</small>";
  let lo = Math.min(...values),
    hi = Math.max(...values);
  const time = (t) =>
    typeof t === "string"
      ? t
      : new Date(t).toLocaleTimeString("en-GB", {
          timeZone: zone,
          hour: "2-digit",
          minute: "2-digit",
        });
  const first = data[0][0],
    end = data.at(-1)[0];
  const x = (t, i) =>
    8 +
    384 *
      (typeof t === "string"
        ? i / Math.max(1, data.length - 1)
        : (t - first) / (end - first || 1));
  const y = (v) => 99 - (hi === lo ? 44 : (90 * (v - lo)) / (hi - lo));
  const paths = labels
    .map((l, j) => {
      let d = "",
        pen = false,
        dots = "";
      data.forEach(([t, ...vs], i) => {
        const v = vs[j];
        if (v == null) {
          if (typeof t === "string" || labels.length === 1) pen = false;
          return;
        }
        const point = `${x(t, i).toFixed(1)} ${y(v).toFixed(1)}`;
        d += (pen ? "L" : "M") + point;
        pen = true;
        dots += `<circle cx="${x(t, i)}" cy="${y(v)}" r="${data.length < 20 ? 4 : 1.6}"><title>${time(t)} · ${l} ${fmt(v)}</title></circle>`;
      });
      return `<g color="${j ? "#f79750" : "var(--sky)"}" fill="currentColor"><path stroke="currentColor" stroke-width="2" fill="none" d="${d}"/>${dots}</g>`;
    })
    .join("");
  return `<small>${labels.join("  /  ")} · ${fmt(lo)} – ${fmt(hi)}</small><svg viewBox="0 0 400 108" role="img" aria-label="${labels.join(" and ")}"><path stroke="currentColor" opacity=".12" d="M0 10H400M0 55H400M0 100H400"/>${paths}</svg><small class="ends">${time(first)}<span>${time(end)}</span></small>`;
}
class WeatherSight extends HTMLElement {
  page = 0;
  cache = new Map();
  cards = new Map();
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
  }
  set panel(p) {
    if (this.cfg === p?.config) return;
    this.cfg = p?.config;
    this.cache.clear();
    this.cards.clear();
    this.start();
  }
  set narrow(n) {
    this.small = n;
    this.menu();
  }
  menu() {
    const b = this.shadowRoot.querySelector("ha-menu-button");
    if (b) {
      b.hass = this.h;
      b.narrow = this.small ?? true;
    }
  }
  set hass(h) {
    const prior = this.h;
    this.h = h;
    this.menu();
    for (const c of this.cards.values()) c.hass = h;
    if (!this.ready) return this.start();
    if (
      Object.values(this.ids).some((id) => prior?.states[id] !== h.states[id])
    )
      this.draw();
  }
  connectedCallback() {
    this.start();
  }
  disconnectedCallback() {
    clearInterval(this.timer);
    this.ready = false;
    this.cards.clear();
    this.cache.clear();
  }
  start() {
    if (!this.isConnected || !this.h || !this.cfg?.sources) return;
    this.ids = this.cfg.sources;
    this.ready = true;
    this.shadowRoot.innerHTML = `<link rel="stylesheet" href="${new URL("./style.css?v=0.1.0", import.meta.url)}"><header><ha-menu-button></ha-menu-button><img src="/weather_sight_brand/icon.png" alt=""><strong>Weather Sight</strong><small></small></header><nav>${views.map((v, i) => `<button data-page="${i}">${v}</button>`).join("")}</nav><main></main>`;
    this.menu();
    this.shadowRoot.removeEventListener("click", this.clickHandler);
    this.clickHandler = (e) => {
      const b = e.target.closest?.("button");
      if (!b) return;
      if (b.dataset.page != null) {
        this.page = +b.dataset.page;
        this.draw();
        this.scrollTop = 0;
      }
      if (b.id === "map") {
        this.map = true;
        this.draw();
      }
      if (b.id === "retry") {
        this.cache.clear();
        this.draw();
      }
    };
    this.shadowRoot.addEventListener("click", this.clickHandler);
    clearInterval(this.timer);
    this.timer = setInterval(() => {
      if (!document.hidden) this.draw();
    }, 60000);
    this.draw();
  }
  get zone() {
    return this.h.config.time_zone || "UTC";
  }
  state(k) {
    const s = this.h.states[this.ids[k]];
    return s && !["unavailable", "unknown", ""].includes(s.state) ? s : null;
  }
  unit(k) {
    return this.state(k)?.attributes.unit_of_measurement || "";
  }
  series(k, hours) {
    const id = this.ids[k];
    if (!id || !this.h.states[id]) return [];
    const key = id + "-" + hours;
    let item = this.cache.get(key);
    if (!item || Date.now() - item.at > (item.error ? 60000 : 300000)) {
      item = { at: Date.now(), rows: item?.rows || [], busy: true };
      this.cache.set(key, item);
      const start = new Date(item.at - hours * hour).toISOString();
      const timeout = new Promise((_, reject) => {
        item.timer = setTimeout(reject, 20000);
      });
      Promise.race([
        this.h.callApi(
          "GET",
          `history/period/${start}?filter_entity_id=${encodeURIComponent(id)}&significant_changes_only=0&end_time=${new Date(item.at).toISOString()}`,
        ),
        timeout,
      ])
        .then((res) => {
          item.rows = (res[0] || [])
            .map((s) => {
              const u = s.attributes?.unit_of_measurement || "";
              return [
                Date.parse(s.last_updated || s.last_changed),
                k === slp
                  ? pressure(s.state, u)
                  : u === this.unit(k) || !this.state(k)
                    ? number(s.state)
                    : null,
              ];
            })
            .filter(([t]) => Number.isFinite(t));
        })
        .catch(() => {
          item.rows = [];
          item.error = true;
        })
        .finally(() => {
          clearTimeout(item.timer);
          item.busy = false;
          if (this.ready && this.cache.get(key) === item) this.draw();
        });
    }
    this.loading ||= item.busy;
    this.error ||= item.error;
    return item.rows;
  }
  async mount(name, config) {
    const node = this.shadowRoot.querySelector(`[data-slot="${name}"]`);
    if (!node) return;
    if (!node.firstChild) node.textContent = "Loading…";
    try {
      const key = JSON.stringify(config);
      let c = this.cards.get(name);
      if (!c || c.key !== key) {
        if (!window.loadCardHelpers) throw Error();
        const helpers = await window.loadCardHelpers();
        if (!node.isConnected) return;
        c = helpers.createCardElement(config);
        c.key = key;
        this.cards.set(name, c);
      }
      c.hass = this.h;
      if (node.firstChild !== c) node.replaceChildren(c);
    } catch {
      node.textContent = "Card unavailable. Check your dashboard resources.";
    }
  }
  draw() {
    const p = this.page,
      now = Date.now(),
      zone = this.zone;
    this.loading = this.error = false;
    const data = {};
    for (const [hours, ...keys] of [
      queries[p],
      ...(p === 3 ? [[168, indoor, slp, rh, score]] : []),
    ])
      for (const k of keys) data[k] = this.series(k, hours);
    const state = (k) => this.state(k)?.state,
      attr = (k, a) => this.state(k)?.attributes[a];
    const value = (k) =>
      k === "sleep_advice"
        ? tip
        : state(k) == null
          ? "—"
          : esc(
              state(k)
                .replace("partlycloudy", "Partly cloudy")
                .replaceAll("_", " "),
            ) +
            " " +
            esc(this.unit(k));
    const rows = (items) =>
      Object.entries(items)
        .map(([k, l]) => row(l, value(k)))
        .join("");
    const time = (a) =>
      Number.isFinite(Date.parse(a))
        ? new Date(a).toLocaleString("en-GB", {
            timeZone: zone,
            weekday: "short",
            hour: "2-digit",
            minute: "2-digit",
          })
        : "—";
    const st = state("status");
    const ageMs = (k) =>
      now -
      Date.parse(this.state(k)?.last_reported || this.state(k)?.last_updated);
    const fresh =
      ageMs("outlook") < 30 * 60000 &&
      now - Date.parse(attr("outlook", "checked")) < 30 * 60000 &&
      this.state("weather");
    const rain = fresh ? attr("outlook", "rain") : null,
      thunder = fresh ? attr("outlook", "thunder") : null;
    const trusted =
      ageMs("pressure_change_3h") < 30 * 60000 &&
      st !== "off" &&
      ageMs(slp) < 30 * 60000;
    const change = trusted
      ? pressure(state("pressure_change_3h"), this.unit("pressure_change_3h"))
      : null;
    const assessment = assess(change, rain, thunder);
    const storm =
      state("rapid") === "on" && assessment === "All clear"
        ? "Pressure warning"
        : assessment;
    const temp = (k) => celsius(state(k), this.unit(k));
    const tip =
      st === "off" ||
      ![indoor, outside, "dew_point"].every((k) => ageMs(k) < 1800000)
        ? "Recent station readings required"
        : advice(
            temp(indoor),
            temp(outside),
            temp("dew_point"),
            celsius(
              ageMs("weather") < hour ? attr("weather", "dew_point") : null,
              attr("weather", "temperature_unit"),
            ),
            temp("ideal_low"),
            temp("ideal_high"),
            rain,
            thunder,
          );

    const warnings = {
      rapid: "Rapid pressure fall",
      high_heat_index: "High heat index",
      high_temperature: "High temperature",
      high_humidity: "High humidity",
    };
    const alerts = Object.keys(warnings)
      .filter((k) => state(k) === "on")
      .map((k) => warnings[k]);
    if (storm === "Watch the sky") alerts.push("Storm watch");
    else if (state("storm_watch") === "Watch the sky")
      alerts.push("Original station warning · watch the sky");
    if (st === "off") alerts.unshift("Station offline · readings may be stale");
    const watch = card(
      "Storm watch",
      `<h2 class="${storm === "All clear" ? "good" : storm ? "warn" : ""}">${storm}</h2>` +
        rows({
          pressure_forecast: "Outlook",
          pressure_tendency: "Trend",
          pressure_change_3h: "Change · 3 h",
        }) +
        Object.entries({
          pressure_falling: "Pressure falling",
          rain_expected: "Rain · 6 h",
          thunder_expected: "Thunder · 6 h",
        })
          .map(([k, l]) => {
            const a =
              k === "pressure_falling"
                ? change == null
                  ? null
                  : change <= -1.6
                : k === "rain_expected"
                  ? rain
                  : thunder;
            return row(l, a === true ? "Yes" : a === false ? "No" : "—");
          })
          .join(""),
    );
    const chart = (k, label, hours) =>
      card(
        label + " · " + hours + " h",
        graph(data[k], [esc(this.unit(k)) || label], zone),
      );
    const gauge = (k, lo, hi) => {
      const n = number(state(k));
      return n == null
        ? ""
        : `<meter min="${lo}" max="${hi}" value="${n}" aria-label="${k}"></meter>`;
    };
    const age = (k) => {
      const s = this.state(k),
        m = Math.floor(
          (now - Date.parse(s?.last_reported || s?.last_updated)) / 60000,
        );
      return Number.isFinite(m)
        ? m < 1
          ? "Just updated"
          : m + " min since update"
        : "Unavailable";
    };
    let body = "";
    if (p === 0) {
      body =
        card(
          "Outdoor temperature",
          `<div class="big">${value(outside)}</div><b>${value("weather")}</b> · ${age(outside)}` +
            rows({
              aht20_temperature: "Indoors",
              relative_humidity: "Humidity",
              room_comfort: "Comfort",
              sleep_comfort_rating: "Sleep",
              sleep_advice: "Advice",
            }),
          "hero " + (state("sun") === "below_horizon" ? "night" : ""),
        ) +
        watch +
        card(
          "Daily forecast",
          slot("forecast") +
            rows({ sun: "Sun", moon: "Moon phase" }) +
            row("Next sunrise", time(attr("sun", "next_rising"))) +
            row("Next sunset", time(attr("sun", "next_setting"))),
        );
      const merged = new Map();
      [outside, indoor].forEach((k, i) => {
        for (const [t, v] of data[k])
          if (t >= now - 4 * hour) {
            const bin = Math.floor(t / 30000) * 30000;
            if (!merged.has(bin)) merged.set(bin, [[], []]);
            merged.get(bin)[i].push(v);
          }
      });
      const avg = (a) =>
        !a.length || a.includes(null)
          ? null
          : a.reduce((x, y) => x + y, 0) / a.length;
      const same = this.unit(indoor) === this.unit(outside);
      body +=
        card(
          "Temperature · 4 h",
          same
            ? graph(
                [...merged]
                  .sort(([a], [b]) => a - b)
                  .map(([t, [a, b]]) => [t, avg(a), avg(b)]),
                ["Outdoor", "Indoor"],
                zone,
              )
            : "Check temperature units",
        ) +
        card(
          "Station warnings",
          Object.entries(warnings)
            .map(([k, l]) =>
              row(
                l,
                state(k) === "on"
                  ? "Active"
                  : state(k) === "off"
                    ? "Clear"
                    : "—",
              ),
            )
            .join(""),
        ) +
        card(
          "Wind map",
          this.map
            ? slot("map")
            : '<p>Uses your selected zone and Weather Radar Card. External map services may receive the map area.</p><button id="map">Load wind map</button>',
        ) +
        chart(outside, "Outdoor", 24) +
        chart(indoor, "Indoor", 24) +
        chart(rh, "Humidity", 24);
    }
    if (p === 1) {
      const a = (k) => esc(attr(last, k));
      body =
        card(
          "Indoor conditions",
          `<h2>${value("room_comfort")}</h2>` +
            rows({
              aht20_temperature: "Temperature",
              relative_humidity: "Humidity",
              dew_point: "Dew point",
              wet_bulb_temperature: "Wet bulb",
              heat_index: "Heat index",
              absolute_humidity: "Absolute humidity",
            }) +
            gauge(rh, 0, 100),
          "hero",
        ) +
        card(
          "Sleep comfort",
          `<h2>${value(score)} / 100</h2>${gauge(score, 0, 100)}<p>${value("sleep_comfort_rating")}</p>${value("sleep_advice")}` +
            rows({
              room_temperature_24h_high: "24 h high",
              room_temperature_24h_low: "24 h low",
              room_humidity_24h_high: "Humidity high",
              room_humidity_24h_low: "Humidity low",
            }),
        ) +
        card(
          "Last night",
          number(state(last)) == null
            ? "Waiting for the overnight score."
            : `<h2>${value(last)} / 100</h2>${gauge(last, 0, 100)}${a("rating")}` +
                row("Weakest factor", a("weakest_factor")) +
                Object.entries({
                  avg_temperature: "Mean °C",
                  avg_dew_point: "Mean dew point °C",
                  avg_humidity: "Mean RH %",
                  temperature_swing: "Swing °C",
                  temperature_rise: "Change °C",
                  temperature_points: "Temperature / 40",
                  dew_point_points: "Dew point / 25",
                  humidity_points: "Humidity / 15",
                  stability_points: "Stability / 20",
                })
                  .map(([k, l]) => row(l, a(k)))
                  .join(""),
        ) +
        card("Rating and sleep settings", slot("helpers")) +
        chart(score, "Sleep comfort", 24) +
        chart(indoor, "Temperature", 24) +
        chart("dew_point", "Dew point", 24) +
        chart(rh, "Humidity", 24);
    }
    if (p === 2) {
      const v = pressure(state(slp), this.unit(slp)),
        d =
          st === "off" || v === null
            ? null
            : delta(
                data[slp]
                  .filter(([t]) =>
                    [0, 3].some(
                      (h) =>
                        t <= now - h * hour && t > now - h * hour - hour / 6,
                    ),
                  )
                  .map(([t, x]) => [t, x == null ? null : x - tide(t, zone)]),
                now,
              );
      body =
        card(
          "Sea level pressure",
          `<h2>${v === null ? value(slp) : fmt(v) + " hPa"}</h2>${v == null ? "" : `<meter min="980" max="1040" value="${v}" aria-label="Sea level pressure"></meter>`}${row("Pressure band", band(v))}` +
            rows({
              barometer_reading: "Station reading",
              atmospheric_pressure: "Absolute pressure",
              sea_level_pressure_24h_high: "24 h high",
              sea_level_pressure_24h_low: "24 h low",
            }),
          "hero",
        ) +
        watch +
        card(
          "Pressure cross-check",
          d == null
            ? "Insufficient recent samples for a three-hour comparison."
            : `<h2>${d > 0 ? "+" : ""}${fmt(d)} hPa</h2>${row("Station · 3 h", value("pressure_change_3h"))}<p>Difference between two tide-corrected 10-minute medians, three hours apart. Isolated spikes have less influence.</p>`,
        ) +
        card("Sea level · 48 h", graph(data[slp], ["hPa"], zone), "wide");
    }
    if (p === 3) {
      const days = (k, m = "range") => daily(data[k], now, zone, 7, m);
      for (const [k, l] of [
        [indoor, "Indoor temperature"],
        [rh, "Humidity"],
        [slp, "Sea level pressure"],
      ]) {
        const unit = k === slp ? "hPa" : esc(this.unit(k));
        body += card(
          l + " · 7 days",
          graph(
            days(k).map(([t, h, l]) => [t, h, l]),
            ["High " + unit, "Low " + unit],
            zone,
          ),
        );
      }
      const sleep = days(score, "avg");
      body += card(
        "Sleep comfort · 7 days",
        graph(
          sleep.map(([t, v]) => [t, v]),
          ["Time-weighted mean"],
          zone,
        ) +
          sleep
            .map(([t, v, , span]) =>
              row(t, fmt(v) + " · " + fmt(span) + " h covered"),
            )
            .join(""),
      );
      const rates = daily(data.sleep_rating_value, now, zone, 14, "max");
      body += card(
        "Overnight score and personal rating · 14 days",
        row("Date", "Score / 100 · Rating / 3") +
          daily(data[last], now, zone, 14, "max")
            .map(([t, v], i) => row(t, fmt(v) + " · " + fmt(rates[i][1])))
            .reverse()
            .join(""),
        "wide",
      );
    }
    if (p === 4) {
      body =
        card(
          "Weather station",
          `<h2>${st === "on" ? "Connected" : st === "off" ? "Offline" : "Unknown"}</h2>` +
            rows({
              wifi_signal: "Wi-Fi signal",
              uptime: "Uptime",
              last_restart: "Last restart",
              ip_address: "IP address",
            }) +
            gauge(wifi, -100, -30),
          "hero",
        ) +
        chart(wifi, "Signal", 24) +
        card(
          "Sources",
          `<h2>${Object.keys(this.ids).filter((k) => this.state(k)).length} / ${Object.keys(this.ids).length}</h2><p>Available sources · v${esc(this.cfg.version)}</p>${this.h.user?.is_admin ? '<a href="/config/integrations/integration/weather_sight">Configure entities ↗</a>' : ""}`,
        ) +
        card(
          "Existing helpers",
          rows({ storm_watch: "Original watch" }) +
            row("Original advice", esc(state("sleep_advice"))),
        ) +
        card(
          "Last reported or changed",
          Object.keys(this.ids)
            .map((k) => row(esc(k.replaceAll("_", " ")), age(k)))
            .join(""),
          "wide",
        );
    }
    this.shadowRoot.querySelector("header small").textContent =
      st === "on"
        ? "Station online"
        : st === "off"
          ? "Offline"
          : "Status unknown";
    this.shadowRoot
      .querySelectorAll("nav button")
      .forEach((b, i) => b.setAttribute("aria-pressed", i === p));
    const main = this.shadowRoot.querySelector("main");
    const template = document.createElement("template");
    template.innerHTML =
      alerts.map((a) => `<aside role="alert">${a}</aside>`).join("") +
      body +
      (this.error
        ? '<aside>History unavailable. Check Recorder and permissions. <button id="retry">Retry</button></aside>'
        : this.loading
          ? "<small>Loading history…</small>"
          : "");
    // Preserve focused controls and live card subscriptions during sensor updates.
    for (const n of template.content.querySelectorAll("[data-slot]")) {
      const old = main.querySelector(`[data-slot="${n.dataset.slot}"]`);
      if (old && old.closest("section")?.parentNode === main)
        n.closest("section").dataset.keep = n.dataset.slot;
    }
    let i = 0;
    for (const child of [...template.content.children]) {
      const old = main.children[i++];
      if (
        old &&
        child.dataset.keep &&
        old.querySelector(`[data-slot="${child.dataset.keep}"]`)
      ) {
        for (const r of old.querySelectorAll(".row")) r.remove();
        old.append(...child.querySelectorAll(".row"));
      } else if (!old) main.append(child);
      else if (!old.isEqualNode(child)) old.replaceWith(child);
    }
    while (main.children.length > i) main.lastChild.remove();
    const missing = (name, msg) => {
      main.querySelector(`[data-slot="${name}"]`).textContent = msg;
    };
    if (p === 0) {
      if (this.state("weather"))
        this.mount("forecast", {
          type: "weather-forecast",
          entity: this.ids.weather,
          show_current: false,
          show_forecast: true,
          forecast_type: "daily",
        });
      else missing("forecast", "Forecast unavailable");
      if (this.map) {
        const lat = number(attr("home", "latitude")),
          lon = number(attr("home", "longitude"));
        if (lat == null || lon == null)
          missing("map", "Select a zone in Configure.");
        else
          this.mount("map", {
            type: "custom:weather-radar-card",
            height: "260px",
            center_latitude: lat,
            center_longitude: lon,
            zoom_level: 8,
            wind_source: "dwd_aicon",
            dwd_wind: "arrows",
            dwd_wind_size: 1,
            dwd_wind_density: 2.25,
            dwd_wind_flow: true,
            show_zoom: true,
            show_recenter: true,
            show_scale: true,
            disable_scroll: true,
            markers: [
              { entity: this.ids.home, icon: "mdi:home", color: "#32c759" },
            ],
          });
      }
    }
    if (p === 1) {
      const entities = ["morning", "ideal_low", "ideal_high", "tolerance"]
        .filter((k) => this.state(k))
        .map((k) => this.ids[k]);
      if (entities.length)
        this.mount("helpers", {
          type: "entities",
          entities,
          show_header_toggle: false,
        });
      else missing("helpers", "Sleep controls unavailable");
    }
  }
}
if (!customElements.get("weather-sight-panel"))
  customElements.define("weather-sight-panel", WeatherSight);
