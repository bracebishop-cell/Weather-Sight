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
} from "./math.js?v=0.3.1";
const esc = (x) =>
  String(x ?? "—")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const decimals = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  useGrouping: false,
});
function fmt(x) {
  const v = number(x);
  return v == null ? "—" : decimals.format(Math.abs(v) < 0.005 ? 0 : v);
}
const display = (x) => (number(x) == null ? esc(x) : fmt(x));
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
const card = (title, body, cls = "") => box(`<h3>${title}</h3>${body}`, cls);
// Keys are dashboard roles. Resolve current assignments only when rendering.
const historyAttr = (keys) => (keys ? `data-history="${esc(keys)}"` : "");
const row = (l, v, key) =>
  `<div class="row" ${historyAttr(key)}><span>${l}</span><b>${v}</b></div>`;
const slot = (id) => `<div data-slot="${id}"></div>`;
const icon = (name) =>
  `<ha-icon aria-hidden="true" icon="mdi:${name}"></ha-icon>`;
const icons = [
  "weather-cloudy",
  "home-thermometer-outline",
  "gauge",
  "chart-line",
  "memory",
];
const heading = (name, i) => `<h4>${icon(i)}${name}</h4>`;
const box = (body, cls = "", color = "var(--accent)", key) =>
  `<section class="${cls}" ${historyAttr(key)} style="--tone:${color}">${body}</section>`;
const column = (...parts) => `<article>${parts.join("")}</article>`;
const pair = (a, b) => `<div class="pair">${a}${b}</div>`;
const chip = (i, l, v, on = false, key) =>
  `<span ${historyAttr(key)} class="chip ${on ? "lit" : ""}">${icon(i)}${l} <b>${v}</b></span>`;
const lead = (l, status, i) => `<h3>${l}<em>${status}</em>${icon(i)}</h3>`;
const blue = "#38bdf8",
  mint = "#65d6b0",
  amber = "#ffb300",
  orange = "#ff830d",
  red = "#ff5457",
  purple = "#a78bfa",
  grey = "#94a3b8";
const sleepColor = (v) =>
  v == null
    ? grey
    : v < 20
      ? red
      : v < 40
        ? orange
        : v < 60
          ? amber
          : v < 80
            ? "#9ccc65"
            : mint;
const clamp = (x) => Math.min(1, Math.max(0, x));
function dial(title, n, display, breaks, colors, tone, key) {
  const angle = (x) =>
    180 * clamp((x - breaks[0]) / (breaks.at(-1) - breaks[0]));
  const arcs = colors
    .map(
      (c, i) =>
        `<path d="M18 96 A78 78 0 0 1 174 96" pathLength="180" stroke="${c}" stroke-dasharray="${angle(breaks[i + 1]) - angle(breaks[i])} 360" stroke-dashoffset="${-angle(breaks[i])}"/>`,
    )
    .join("");
  return box(
    `<svg viewBox="0 0 192 104" class="dial" role="img" aria-label="${title} ${display}"><g stroke-width="24" fill="none" opacity="${n == null ? 0.25 : 1}">${arcs}</g>${n == null ? "" : `<path transform="rotate(${angle(n)} 96 96)" fill="white" stroke="#101318" stroke-width="1.5" d="M30 92 Q39 96 30 100 L9 96Z"/>`}<text x="96" y="93" font-size="${Math.min(26, 208 / Math.max(display.length, 1))}" text-anchor="middle">${display}</text></svg>${title}`,
    "dialcard",
    tone,
    key,
  );
}
function chartSVG(series, zone, { mini = false, compare = false } = {}) {
  const points = series.flatMap((s) =>
    s.rows.filter((x) => Number.isFinite(x[1])),
  );
  if (!points.length)
    return '<small class="empty">No recorded samples available</small>';
  const daily = typeof points[0][0] === "string";
  const all = series.flatMap((s) => s.rows.map(([t]) => t));
  const dates = daily ? [...new Set(all)].sort() : [];
  const first = daily ? 0 : all.reduce((a, b) => Math.min(a, b), Infinity);
  const end = daily
    ? dates.length - 1
    : all.reduce((a, b) => Math.max(a, b), -Infinity);
  const left = mini ? 1 : 58,
    right = mini ? 399 : series.some((s) => s.right) ? 350 : 389,
    top = mini ? 3 : 12,
    bottom = mini ? 56 : 230;
  const x = (t) =>
    left +
    ((right - left) *
      ((daily ? dates.indexOf(t) : t) - first + (daily ? 0.5 : 0))) /
      (end - first + (daily ? 1 : 0) || 1);
  const time = new Intl.DateTimeFormat("en-GB", {
    timeZone: zone,
    hour: "2-digit",
    minute: "2-digit",
  });
  const day = new Intl.DateTimeFormat("en-GB", {
    timeZone: daily ? "UTC" : zone,
    day: "numeric",
    month: "short",
  });
  const label = (t) =>
    daily
      ? /^\d{4}-\d{2}-\d{2}$/.test(t)
        ? day.format(new Date(t + "T12:00:00Z"))
        : esc(t)
      : end - first > 25 * hour
        ? day.format(t) + " " + time.format(t)
        : time.format(t);
  const axis = (rightAxis) => {
    const values = series
      .filter((s) => !!s.right === rightAxis)
      .flatMap((s) => s.rows.map((p) => p[1]).filter(Number.isFinite));
    const a = values.reduce((m, n) => Math.min(m, n), Infinity),
      b = values.reduce((m, n) => Math.max(m, n), -Infinity);
    const pad = Math.max(0.1, (b - a) * 0.07);
    const min =
      compare || !values.length || series.some((s) => s.bar && !rightAxis)
        ? 0
        : a - pad;
    const max = compare
      ? rightAxis
        ? 3
        : 100
      : !values.length
        ? 1
        : Math.max(min + 0.1, b + pad);
    return {
      min,
      max,
      y: (v) => bottom - ((bottom - top) * (v - min)) / (max - min),
    };
  };
  const axes = [axis(false), axis(true)];
  let grid = "";
  if (!mini) {
    for (let i = 0; i <= 4; i++) {
      const yy = top + ((bottom - top) * i) / 4;
      grid += `<path d="M${left} ${yy}H${right}" stroke="currentColor" opacity=".13" stroke-dasharray="3 4"/>`;
      axes.forEach(({ min, max }, j) => {
        if (j && !series.some((s) => s.right)) return;
        grid += `<text x="${j ? right + 6 : left - 7}" y="${yy + 4}" text-anchor="${j ? "start" : "end"}">${fmt(max - ((max - min) * i) / 4)}</text>`;
      });
    }
    const count = daily
      ? 3
      : end - first > 25 * hour
        ? 2
        : end === first
          ? 0
          : 4;
    for (let i = 0; i <= count; i++) {
      const t = daily
        ? dates[Math.round((end * i) / count)]
        : first + ((end - first) * i) / (count || 1);
      grid += `<text x="${x(t)}" y="253" text-anchor="${i === 0 ? "start" : i === count ? "end" : "middle"}">${label(t)}</text>`;
    }
  }
  const paths = series
    .map(({ name, rows, color, right: r, bar, pressureTrend }) => {
      if (pressureTrend) {
        const { min, max } = axes[0];
        const stops = [
          [990, red],
          [1005, orange],
          [1015, "#43a047"],
          [1025, blue],
        ];
        const segments = stops
          .map(
            ([v, c]) =>
              `<stop offset="${clamp((v - min) / (max - min))}" stop-color="${c}"/>`,
          )
          .join("");
        grid += `<defs><linearGradient id="pressure-gradient" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${bottom}" y2="${top}">${segments}</linearGradient></defs>`;
        color = "url(#pressure-gradient)";
      }
      const { y } = axes[r ? 1 : 0];
      let d = "",
        marks = "",
        pen = false;
      const step = Math.ceil(rows.length / 480) || 1;
      for (let i = 0; i < rows.length; i += step) {
        const block = rows.slice(i, i + step),
          t = block[0][0];
        const vals = block.map((p) => p[1]).filter(Number.isFinite);
        if (!vals.length) {
          pen = false;
          continue;
        }
        const v = vals.reduce((a, b) => a + b, 0) / vals.length;
        const xx = x(t).toFixed(2),
          yy = y(v).toFixed(2);
        const title = `<title>${label(t)} · ${name} ${fmt(v)}</title>`;
        if (bar) {
          const width = (0.7 * (right - left)) / dates.length;
          marks += `<rect x="${xx - width / 2}" width="${width}" y="${yy}" height="${Math.max(0, bottom - yy)}" rx="2">${title}</rect>`;
          continue;
        }
        d += (pen ? "L" : "M") + xx + " " + yy;
        pen = true;
        if (!mini || rows.length === 1)
          marks += `<circle cx="${xx}" cy="${yy}" r="${daily || rows.length === 1 ? 3 : 4}" fill-opacity="${daily || rows.length === 1 ? 1 : 0}">${title}</circle>`;
      }
      return `<g fill="${color}"><path d="${d}" stroke="${color}" stroke-width="${mini ? 1.6 : 2.5}" stroke-linejoin="round" fill="none"/>${marks}</g>`;
    })
    .join("");
  return `<svg class="${mini ? "spark" : "plot"}" viewBox="0 0 400 ${mini ? 60 : 264}" preserveAspectRatio="${mini ? "none" : "xMidYMid meet"}" role="img" aria-label="${series.map((s) => s.name).join(", ")}">${grid}${paths}</svg>`;
}
function plot(title, series, zone, options = {}) {
  const keys = [...new Set(series.map((s) => s.key).filter(Boolean))].join(" ");
  return box(
    `<h5>${title}</h5><div class="legend">${series.map((s) => `<div ${historyAttr(keys.includes(" ") ? s.key : null)} style="--ink:${s.color}"><strong>${s.value}</strong><small>${s.name}</small></div>`).join("")}</div>${chartSVG(series, zone, options)}${options.extra || ""}`,
    "chart",
    undefined,
    keys,
  );
}
class WeatherSight extends HTMLElement {
  page = 0;
  cache = new Map();
  cards = new Map();
  openHistory(event) {
    if (
      event.defaultPrevented ||
      event.target.closest?.("button, a, details, [data-slot]")
    )
      return false;
    const link = event.target.closest?.("[data-history]");
    if (!link || !link.hasAttribute("tabindex")) return false;
    const ids = this.historyIds(link);
    if (!ids.length) return false;
    event.preventDefault();
    // Match Lovelace sensor cards. Only a multi-series plot needs a full page.
    if (link.getAttribute("aria-haspopup") === "dialog") {
      this.dispatchEvent(
        new CustomEvent("hass-more-info", {
          detail: { entityId: ids[0] },
          bubbles: true,
          composed: true,
        }),
      );
      return true;
    }
    const query = new URLSearchParams({ entity_id: ids.join(","), back: "1" });
    history.pushState(null, "", "/history?" + query);
    window.dispatchEvent(
      new CustomEvent("location-changed", { detail: { replace: false } }),
    );
    return true;
  }
  historyIds(link) {
    return [
      ...new Set(
        link.dataset.history
          .split(" ")
          .map((key) => this.ids[key])
          .filter((id) => id && this.h.states[id]),
      ),
    ];
  }
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this.shadowRoot.addEventListener("keydown", (event) => {
      if (!event.repeat && ["Enter", " "].includes(event.key))
        this.openHistory(event);
    });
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
    this.stopDaily();
    clearInterval(this.timer);
    this.ready = false;
    this.cards.clear();
    this.cache.clear();
  }
  start() {
    if (!this.isConnected || !this.h || !this.cfg?.sources) return;
    this.ids = this.cfg.sources;
    this.ready = true;
    this.shadowRoot.innerHTML = `<link rel="stylesheet" href="${new URL("./style.css?v=0.3.1", import.meta.url)}"><header><ha-menu-button></ha-menu-button><img src="/weather_sight_brand/icon.png" alt="Weather Sight"><strong>Weather Sight</strong><nav>${views.map((v, i) => `<button title="${v}" aria-label="${v}" data-page="${i}">${icon(icons[i])}<span>${v}</span></button>`).join("")}</nav><small></small><button id="more" aria-label="Panel information" aria-expanded="false">${icon("dots-vertical")}</button></header><div id="info" hidden></div><main></main>`;
    this.menu();
    this.shadowRoot.removeEventListener("click", this.clickHandler);
    this.clickHandler = (e) => {
      if (this.openHistory(e)) return;
      const b = e.target.closest?.("button");
      if (!b) return;
      if (b.dataset.page != null) {
        this.page = +b.dataset.page;
        this.draw();
        this.scrollTop = 0;
      }
      if (b.id === "more") {
        const info = this.shadowRoot.querySelector("#info");
        info.hidden = !info.hidden;
        b.setAttribute("aria-expanded", String(!info.hidden));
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
  stopDaily() {
    const old = this.daily;
    this.daily = null;
    if (old?.unsubscribe)
      Promise.resolve()
        .then(old.unsubscribe)
        .catch(() => {});
  }
  async syncDaily() {
    const id =
      this.page === 0 && this.state("weather") ? this.ids.weather : null;
    const connection = this.h.connection;
    if (!id) {
      this.stopDaily();
      return;
    }
    if (
      this.daily?.id === id &&
      this.daily.connection === connection &&
      (!this.daily.retry || this.daily.retry > Date.now())
    )
      return;
    this.stopDaily();
    const current = (this.daily = { id, connection });
    try {
      const unsubscribe = await connection.subscribeMessage(
        (event) => {
          if (current !== this.daily) return;
          current.days = Array.isArray(event?.forecast)
            ? event.forecast.slice(0, 5)
            : [];
          this.draw();
        },
        {
          type: "weather/subscribe_forecast",
          entity_id: id,
          forecast_type: "daily",
        },
      );
      if (current !== this.daily) await unsubscribe();
      else current.unsubscribe = unsubscribe;
    } catch {
      if (this.daily !== current) return;
      current.retry = Date.now() + 60000;
      current.days = [];
      this.draw();
    }
  }
  forecast() {
    if (!this.daily) return "Forecast unavailable";
    const days = this.daily.days;
    if (!days) return "Loading forecast…";
    if (!days.length) return "Daily forecast unavailable";
    const weekday = new Intl.DateTimeFormat(this.h.locale?.language || "en", {
      timeZone: this.zone,
      weekday: "short",
    });
    const temperature = (v) => (number(v) == null ? "—" : fmt(v) + "°");
    return days
      .map((day) => {
        const t = Date.parse(day?.datetime);
        const condition = String(day?.condition || "");
        const symbol = /^[a-z-]+$/.test(condition)
          ? "weather-" +
            (condition === "partlycloudy"
              ? "partly-cloudy"
              : condition === "clear-night"
                ? "night"
                : condition)
          : "help-circle-outline";
        return `<div title="${esc(condition)}"><small>${Number.isFinite(t) ? esc(weekday.format(t)) : "—"}</small>${icon(symbol)}<b>${temperature(day?.temperature)}</b><small>${temperature(day?.templow)}</small></div>`;
      })
      .join("");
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
    this.syncDaily();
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
          : display(
              state(k)
                .replace("partlycloudy", "Partly cloudy")
                .replaceAll("_", " "),
            ) +
            " " +
            esc(this.unit(k));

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
    const age = (k) => {
      const m = Math.floor(ageMs(k) / 60000);
      return !Number.isFinite(m)
        ? "Unavailable"
        : m < 1
          ? "Just updated"
          : m + " min since update";
    };
    const metric = (i, label, v, c = "var(--tone)", key) =>
      row(`<span style="color:${c}">${icon(i)}</span>${label}`, v, key);
    const tile = (i, label, v, c, key) =>
      box(`${icon(i)}<div>${label}<small>${v}</small></div>`, "tile", c, key);
    const series = (k, name, color, right = false) => ({
      key: k,
      name,
      color,
      right,
      rows: data[k],
      value: value(k),
    });
    const spark = (k, label, i, color) =>
      box(
        `<div class="metric" title="${age(k)}">${label}${icon(i)}</div><strong>${value(k)}</strong>${chartSVG([series(k, label, color)], zone, { mini: true })}`,
        "mini",
        color,
        k,
      );
    const bool = (i, l, v, key) =>
      chip(
        i,
        l,
        v === true ? "yes" : v === false ? "no" : "—",
        v === true,
        key,
      );
    const tone =
      storm === "All clear"
        ? mint
        : storm === "Watch the sky"
          ? red
          : storm === "Incomplete data"
            ? grey
            : amber;
    const watch = box(
      lead(
        "Storm watch",
        storm,
        storm === "All clear" ? "weather-sunny" : "weather-lightning-rainy",
      ) +
        `<div class="summary"><div><h2 data-history="pressure_forecast">${value("pressure_forecast")}</h2><small data-history="pressure_tendency">${value("pressure_tendency")}</small></div><div class="change" data-history="pressure_change_3h">${change == null ? "—" : (change > 0 ? "+" : "") + fmt(change) + "<small> hPa</small>"}<label>3 h change</label></div></div><footer>${bool("trending-down", "Falling", change == null ? null : change <= -1.6, "pressure_change_3h")}${bool("weather-lightning", "Thunder 6h", thunder, "outlook")}${bool("weather-rainy", "Rain 6h", rain, "outlook")}</footer>`,
      "watch",
      tone,
      "storm_watch outlook",
    );
    const comfort =
      {
        __proto__: null,
        Dry: blue,
        Comfortable: mint,
        Humid: amber,
        Muggy: orange,
        Oppressive: red,
      }[state("room_comfort")] || grey;
    const adviceTile = tile(
      "window-open-variant",
      "Sleep advice",
      tip,
      blue,
      "sleep_advice aht20_temperature outdoor_temperature",
    );
    const sleepDial = (k, name) =>
      dial(
        name,
        number(state(k)),
        value(k),
        [0, 20, 40, 60, 80, 100],
        [red, orange, "#fdd835", "#9ccc65", "#43a047"],
        sleepColor(number(state(k))),
        k,
      );
    let body = "";
    if (p === 0) {
      const warn = Object.entries(warnings)
        .map(([k, l]) =>
          metric(
            state(k) === "on" ? "alert-circle" : "circle-outline",
            l + " warning",
            state(k) === "on" ? "Active" : state(k) === "off" ? "Clear" : "—",
            state(k) === "on" ? red : grey,
            k,
          ),
        )
        .join("");
      const compare = [
        series(indoor, "Indoor", "#ff7043"),
        series(outside, "Outdoor", "#42a5f5"),
      ].map((s) => ({
        ...s,
        rows: s.rows.filter(([t]) => t >= now - 4 * hour),
      }));
      body =
        column(
          heading("Weather forecast", "weather-cloudy-clock"),
          watch,
          box(
            `<div class="daily">${this.forecast()}</div>`,
            "native",
            blue,
            "weather",
          ),
          spark(outside, "Outdoor Temp", "thermometer", blue),
          pair(
            spark(indoor, "Indoor Temp", "thermometer", "#ff9a3c"),
            spark(rh, "Indoor Humidity", "water-percent", mint),
          ),
          this.unit(indoor) === this.unit(outside)
            ? plot("Indoor vs Outdoor Temperature", compare, zone)
            : box("Check temperature units"),
        ) +
        column(
          heading("Indoor", "home-import-outline"),
          tile(
            "water-percent",
            "Indoor comfort",
            value("room_comfort"),
            comfort,
            "room_comfort",
          ),
          tile(
            "sleep",
            "Sleep comfort now",
            value("sleep_comfort_rating"),
            mint,
            "sleep_comfort_score sleep_comfort_rating",
          ),
          adviceTile,
          heading("Wind map", "weather-windy"),
          box(
            this.map
              ? slot("map")
              : '<p>Weather Radar Card uses your selected zone. External map services may receive the map area.</p><button id="map">Load wind map</button>',
            this.map ? "native" : "",
          ),
          heading("Sky and warnings", "alert-outline"),
          box(
            "<h3>Sun and moon</h3>" +
              metric("weather-sunny", "Sun", value("sun"), amber, "sun") +
              metric(
                "weather-sunset-up",
                "Next sunrise",
                time(attr("sun", "next_rising")),
                amber,
                "sun",
              ) +
              metric(
                "weather-sunset-down",
                "Next sunset",
                time(attr("sun", "next_setting")),
                amber,
                "sun",
              ) +
              metric(
                "weather-night",
                "Moon phase",
                value("moon"),
                "#818cf8",
                "moon",
              ),
            "list",
            "#818cf8",
          ),
          box("<h3>Weather warnings</h3>" + warn, "list"),
        );
    }
    if (p === 1) {
      const n = number(state(score)),
        night = number(state(last)),
        a = (k) => display(attr(last, k));
      const ring = box(
        lead("Sleep comfort", value("sleep_comfort_rating"), "sleep") +
          `<div class="summary"><div><h2>${value("sleep_comfort_rating")}</h2><label>Live bedroom rating</label><small>Based on your temperature band, dew point and humidity</small></div><div class="ring" style="--progress:${clamp(n / 100) * 100}%"><div>${fmt(n)}<small> pts</small><label>of 100</label></div></div></div><footer>${chip("thermometer", "Temp", value(indoor))}${chip("water-thermometer", "Dew pt", value("dew_point"))}${chip("water-percent", "RH", value(rh))}</footer>`,
        "sleep",
        sleepColor(n),
        score,
      );
      const factors = [
        ["Temperature", "temperature", 40, orange],
        ["Dew pt", "dew_point", 25, mint],
        ["Humidity", "humidity", 15, blue],
        ["Stability", "stability", 20, purple],
      ]
        .map(([name, k, max, c]) => {
          const val = number(attr(last, k + "_points"));
          return `<div><label>${name}<b>${fmt(val)}/${max}</b></label><i style="--fill:${clamp(val / max) * 100}%;--ink:${c}"></i></div>`;
        })
        .join("");
      const summary = box(
        lead(
          "Last night summary",
          night == null ? "Pending" : a("rating"),
          "weather-night",
        ) +
          (night == null
            ? "Waiting for the overnight score."
            : `<h2>${fmt(night)}<small> / 100</small></h2>Weakest: <b>${a("weakest_factor")}</b><small class="line">Avg ${a("avg_temperature")} °C · Dew ${a("avg_dew_point")} °C · RH ${a("avg_humidity")}% · Swing ${a("temperature_swing")} °C · Change ${a("temperature_rise")} °C</small><footer class="pair factors">${factors}</footer>`),
        "summarycard",
        sleepColor(night),
        last,
      );
      body =
        column(
          heading("Indoor conditions", "home-import-outline"),
          box(
            [
              [indoor, "Temperature", "thermometer"],
              [rh, "Relative Humidity", "water-percent"],
              ["dew_point", "Dew Point", "thermometer"],
              ["wet_bulb_temperature", "Wet Bulb Temperature", "thermometer"],
              ["heat_index", "Heat Index", "thermometer"],
              ["absolute_humidity", "Absolute Humidity", "eye"],
              ["room_comfort", "Indoor comfort", "water-percent"],
            ]
              .map(([k, l, i]) => metric(i, l, value(k), undefined, k))
              .join(""),
            "list",
            comfort,
          ),
          pair(
            dial(
              "Relative Humidity",
              number(state(rh)),
              value(rh),
              [0, 30, 60, 85, 100],
              [blue, "#43a047", "#fdd835", red],
              mint,
              rh,
            ),
            sleepDial(score, "Sleep comfort score"),
          ),
          heading("Sleep comfort", "bed-clock"),
          ring,
          spark(score, "Last 24 hours", "sleep", mint),
        ) +
        column(
          plot(
            "Temperature and Humidity",
            [
              series(indoor, "Temperature", "#ff7043"),
              series("dew_point", "Dew point", "#26a69a"),
              series(rh, "Humidity", blue, true),
            ],
            zone,
          ),
          heading("Last 24 hours", "clock-outline"),
          box(
            ["temperature", "humidity"]
              .map((k) =>
                ["high", "low"]
                  .map((l) =>
                    metric(
                      "calculator",
                      k === "temperature"
                        ? "Temperature " + l
                        : "Humidity " + l,
                      value("room_" + k + "_24h_" + l),
                      undefined,
                      "room_" + k + "_24h_" + l,
                    ),
                  )
                  .join(""),
              )
              .join(""),
            "list",
            mint,
          ),
        ) +
        column(
          heading("Last night", "weather-night"),
          sleepDial(last, "Last night's score"),
          summary,
          box("<h3>How did you sleep?</h3>" + slot("rating"), "controls", mint),
          adviceTile,
          box(
            "<h3>Sleep comfort tuning</h3>" + slot("helpers"),
            "controls",
            blue,
          ),
        );
    }
    if (p === 2) {
      const v = pressure(state(slp), this.unit(slp));
      const d =
        st === "off" || v == null
          ? null
          : delta(
              data[slp]
                .filter(([t]) =>
                  [0, 3].some(
                    (h) => t <= now - h * hour && t > now - h * hour - hour / 6,
                  ),
                )
                .map(([t, x]) => [t, x == null ? null : x - tide(t, zone)]),
              now,
            );
      const stops = [980, 990, 1005, 1015, 1025, 1040],
        colors = ["#e53935", "#fb8c00", "#fdd835", "#43a047", "#1e88e5"];
      const pressureText = v == null ? "—" : fmt(v) + " hPa";
      const idx = stops.slice(1, 5).filter((t) => v >= t).length;
      body =
        column(
          heading("Barometric pressure", "gauge"),
          box(
            metric(
              "gauge",
              "Atmospheric Pressure",
              value("atmospheric_pressure"),
              undefined,
              "atmospheric_pressure",
            ) +
              metric(
                "gauge",
                "Sea Level Pressure",
                value(slp),
                undefined,
                slp,
              ) +
              metric(
                "gauge",
                "Change over 3 hours",
                value("pressure_change_3h"),
                undefined,
                "pressure_change_3h",
              ) +
              metric(
                "arrow-up-bold",
                "24h high",
                value("sea_level_pressure_24h_high"),
                undefined,
                "sea_level_pressure_24h_high",
              ) +
              metric(
                "arrow-down-bold",
                "24h low",
                value("sea_level_pressure_24h_low"),
                undefined,
                "sea_level_pressure_24h_low",
              ),
            "list",
          ),
          dial(
            "Sea level pressure",
            v,
            pressureText,
            stops,
            colors,
            amber,
            slp,
          ),
          box(
            lead(
              "Barometer reading",
              v == null
                ? "Unavailable"
                : state("barometer_reading")
                  ? value("barometer_reading")
                  : band(v),
              "gauge",
            ) +
              `<div class="summary"><h2>${pressureText}</h2><small>${v == null ? "Waiting for sensor" : band(v) + " · " + ["under 990", "990–1005", "1005–1015", "1015–1025", "1025+"][idx] + " hPa"}</small></div><div class="scale">${v == null ? "" : `<i style="left:${clamp((v - 980) / 60) * 100}%"></i>`}${stops.map((t) => `<small style="left:${(t - 980) / 0.6}%">${t}</small>`).join("")}</div>`,
            "pressure",
            v == null ? grey : [red, orange, amber, mint, blue][idx],
            slp,
          ),
        ) +
        column(
          heading("Forecast", "weather-lightning-rainy"),
          watch,
          heading("Last 48 hours", "clock-outline"),
          plot(
            "Pressure Trend",
            [
              {
                name: "Sea level",
                pressureTrend: true,
                key: slp,
                rows: data[slp],
                color: "#83b8db",
                value: pressureText,
              },
            ],
            zone,
          ),
          card(
            "Pressure cross-check",
            d == null
              ? "Insufficient recent samples for a three-hour comparison."
              : `<h2>${d > 0 ? "+" : ""}${fmt(d)} hPa</h2>${row("Station · 3 h", value("pressure_change_3h"))}<small>Difference between two tide-corrected 10-minute medians, three hours apart.</small>`,
          ),
        );
    }
    if (p === 3) {
      const days = (k, m = "range") => daily(data[k], now, zone, 7, m);
      const line = (name, rows, color, unit, extra = {}) => ({
        name,
        rows,
        color,
        value: fmt(rows.at(-1)?.[1]) + " " + unit,
        ...extra,
      });
      const range = (k, title, hi, lo) => {
        const list = days(k),
          unit = k === slp ? "hPa" : esc(this.unit(k));
        return plot(
          title + ", daily high and low",
          [
            line(
              "High",
              list.map(([t, v]) => [t, v]),
              hi,
              unit,
              { key: k },
            ),
            line(
              "Low",
              list.map(([t, , v]) => [t, v]),
              lo,
              unit,
              { key: k },
            ),
          ],
          zone,
        );
      };
      const sleep = days(score, "avg"),
        rates = daily(data.sleep_rating_value, now, zone, 14, "max"),
        scores = daily(data[last], now, zone, 14, "max");
      const details = (l, b) =>
        `<details><summary>${l}</summary>${b}</details>`;
      body =
        column(
          heading("7-day history", "calendar-week"),
          range(indoor, "Indoor temperature", "#ff7043", "#42a5f5"),
          range(slp, "Sea level pressure", "#43a047", orange),
        ) +
        column(
          heading("Sleep and humidity", "bed-clock"),
          plot(
            "Sleep comfort, daily average",
            [
              line(
                "Score",
                sleep.map(([t, v]) => [t, v]),
                purple,
                "pts",
                { bar: true, key: score },
              ),
            ],
            zone,
            {
              extra: details(
                "Time-weighted coverage",
                sleep
                  .map(([t, v, , h]) =>
                    row(t, fmt(v) + " · " + fmt(h) + " h covered"),
                  )
                  .join(""),
              ),
            },
          ),
          range(rh, "Indoor humidity", "#42a5f5", "#26a69a"),
          plot(
            "Last night's score vs how you rated it",
            [
              line(
                "Score",
                scores.map(([t, v]) => [t, v]),
                "#9768dc",
                "pts",
                { bar: true, key: last },
              ),
              line(
                "Your rating (1 bad, 3 good)",
                rates.map(([t, v]) => [t, v]),
                amber,
                "",
                { right: true, key: "sleep_rating_value" },
              ),
            ],
            zone,
            {
              compare: true,
              extra: details(
                "14-day comparison",
                scores
                  .map(([t, v], i) => row(t, fmt(v) + " · " + fmt(rates[i][1])))
                  .reverse()
                  .join(""),
              ),
            },
          ),
        );
    }
    if (p === 4) {
      body =
        column(
          heading("Weather station health", "router-wireless"),
          box(
            metric(
              "check-network-outline",
              "Connection",
              st === "on" ? "Connected" : st === "off" ? "Offline" : "Unknown",
              st === "on" ? mint : grey,
              "status",
            ) +
              metric("wifi", "WiFi signal", value(wifi), undefined, wifi) +
              metric(
                "timer-outline",
                "Uptime",
                value("uptime"),
                undefined,
                "uptime",
              ) +
              metric(
                "restart",
                "Last restart",
                value("last_restart"),
                undefined,
                "last_restart",
              ) +
              metric(
                "ip-network-outline",
                "IP address",
                value("ip_address"),
                undefined,
                "ip_address",
              ),
            "list",
          ),
        ) +
        column(
          heading("Signal", "signal"),
          dial(
            "WiFi signal",
            number(state(wifi)),
            value(wifi),
            [-100, -80, -70, -60, -30],
            [red, orange, "#fdd835", "#43a047"],
            mint,
            wifi,
          ),
          plot(
            "WiFi signal, 24 hours",
            [series(wifi, "WiFi signal", blue)],
            zone,
          ),
        );
      body += column(
        card(
          "Sources",
          `<h2>${Object.keys(this.ids).filter((k) => this.state(k)).length} / ${Object.keys(this.ids).length}</h2><p>Available sources · v${esc(this.cfg.version)}</p>${this.h.user?.is_admin ? '<a href="/config/integrations/integration/weather_sight">Configure entities ↗</a>' : ""}`,
        ) +
          card(
            "Existing helpers",
            row("Original watch", value("storm_watch")) +
              row("Original advice", esc(state("sleep_advice"))),
          ) +
          card(
            "Last reported or changed",
            Object.keys(this.ids)
              .map((k) => row(esc(k.replaceAll("_", " ")), age(k)))
              .join(""),
            "wide",
          ),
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
    this.dataset.view = p;
    this.dataset.night = String(state("sun") === "below_horizon");
    this.dataset.sky = state("weather") || "";
    this.style.colorScheme =
      this.h.themes?.darkMode === undefined
        ? ""
        : this.h.themes.darkMode
          ? "dark"
          : "light";
    this.shadowRoot.querySelector("#info").innerHTML =
      `Weather Sight · v${esc(this.cfg.version)} · ${this.shadowRoot.querySelector("header small").textContent} ${this.h.user?.is_admin ? '<a href="/config/integrations/integration/weather_sight">Configure</a>' : ""}`;
    const notices = alerts.filter(
      (a) =>
        p === 0 ||
        a.startsWith("Station offline") ||
        (p === 2 && /pressure|storm|watch/i.test(a)),
    );
    template.innerHTML =
      `<div class="alerts" aria-live="polite">${notices.length ? box(notices.map((a, i) => `<aside ${historyAttr(Object.keys(warnings).find((k) => warnings[k] === a) || (a.startsWith("Station offline") ? "status" : "storm_watch outlook"))} class="${i ? "caution" : ""}">${icon(i ? "alert-outline" : "alert-circle-outline")}${a}</aside>`).join(""), "notice", red) : ""}</div>` +
      body +
      (this.error
        ? '<aside>History unavailable. Check Recorder and permissions. <button id="retry">Retry</button></aside>'
        : this.loading
          ? "<small>Loading history…</small>"
          : "");
    for (const link of template.content.querySelectorAll("[data-history]")) {
      const ids = this.historyIds(link);
      if (!ids.length) continue;
      const names = ids.map(
        (id) =>
          this.h.states[id].attributes.friendly_name ||
          id.split(".")[1].replaceAll("_", " "),
      );
      link.tabIndex = 0;
      const combined = link.classList.contains("chart") && ids.length > 1;
      link.setAttribute("role", combined ? "link" : "button");
      if (!combined) link.setAttribute("aria-haspopup", "dialog");
      link.title = combined
        ? "Compare history · " + names.join(", ")
        : "More info · " + names[0];
      link.setAttribute("aria-label", link.title);
    }
    // Keep the native map and controls mounted during station updates.
    function patch(parent, source) {
      let i = 0;
      for (const child of [...source.children]) {
        const old = parent.children[i++];
        if (!old) parent.append(child);
        else if (old.tagName === "ARTICLE" && child.tagName === "ARTICLE")
          patch(old, child);
        else if (
          child.querySelector("[data-slot]") &&
          old.querySelector(
            `[data-slot="${child.querySelector("[data-slot]").dataset.slot}"]`,
          )
        )
          continue;
        else if (!old.isEqualNode(child)) {
          if (old.querySelector("details[open]"))
            child.querySelector("details")?.setAttribute("open", "");
          old.replaceWith(child);
        }
      }
      while (parent.children.length > i) parent.lastChild.remove();
    }
    patch(main, template.content);
    const missing = (name, msg) => {
      main.querySelector(`[data-slot="${name}"]`).textContent = msg;
    };
    if (p === 0) {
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
      if (this.state("morning"))
        this.mount("rating", {
          type: "entities",
          entities: [{ entity: this.ids.morning, name: "Rate last night" }],
          show_header_toggle: false,
        });
      else missing("rating", "Morning rating unavailable");
      const entities = ["ideal_low", "ideal_high", "tolerance"]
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
