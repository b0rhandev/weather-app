/* ==========================================================================
   Borhan Weather - Balanced Rich Logic (Zero Canvas, Zero Bloat)
   ========================================================================== */

(function () {
  "use strict";

  const KEYS = {
    theme: "bw-theme",
    unit: "bw-unit",
    pins: "bw-pins",
    cache: "bw-cache-v3"
  };

  const DEFAULT_PINS = [
    { name: "داراب", country: "ایران", lat: 28.7519, lon: 54.5444 },
    { name: "تهران", country: "ایران", lat: 35.6944, lon: 51.4215 },
    { name: "شیراز", country: "ایران", lat: 29.5918, lon: 52.5837 },
    { name: "لندن", country: "بریتانیا", lat: 51.5085, lon: -0.1257 },
    { name: "توکیو", country: "ژاپن", lat: 35.6895, lon: 139.6917 }
  ];

  const load = (k, fb) => {
    try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : fb; } catch { return fb; }
  };
  const save = (k, v) => {
    try { localStorage.setItem(k, JSON.stringify(v)); } catch {}
  };

  const state = {
    theme: load(KEYS.theme, "dark"),
    unit: load(KEYS.unit, "C"),
    pins: load(KEYS.pins, DEFAULT_PINS),
    pinMeta: {},
    loc: null,
    data: null,
    air: null,
    hours: [],
    activeHour: 0,
    suggestions: [],
    hiIdx: -1,
    clockId: null,
    searchId: null,
    abort: null,
    lastTarget: null
  };

  const $ = (id) => document.getElementById(id);
  const el = {
    searchInput: $("searchInput"),
    searchBtn: $("searchBtn"),
    searchResults: $("searchResults"),
    locateBtn: $("locateBtn"),
    unitToggle: $("unitToggle"),
    unitLabel: $("unitLabel"),
    themeToggle: $("themeToggle"),
    themeMoonIcon: $("themeMoonIcon"),
    themeSunIcon: $("themeSunIcon"),
    pinnedCitiesList: $("pinnedCitiesList"),
    pinCurrentBtn: $("pinCurrentBtn"),
    pinCurrentLabel: $("pinCurrentLabel"),
    statusBar: $("statusBar"),
    statusText: $("statusText"),
    retryBtn: $("retryBtn"),
    heroSection: $("heroSection"),
    heroFx: $("heroFx"),
    cityName: $("cityName"),
    cityCountry: $("cityCountry"),
    localDate: $("localDate"),
    localClock: $("localClock"),
    weatherDesc: $("weatherDesc"),
    todayMin: $("todayMin"),
    todayMax: $("todayMax"),
    heroRangeDot: $("heroRangeDot"),
    feelsLike: $("feelsLike"),
    heroNote: $("heroNote"),
    mainIconWrap: $("mainIconWrap"),
    mainTemp: $("mainTemp"),
    mainTempUnit: $("mainTempUnit"),
    hourlySummary: $("hourlySummary"),
    hourlyStrip: $("hourlyStrip"),
    windSpeed: $("windSpeed"),
    windMeta: $("windMeta"),
    humidity: $("humidity"),
    humidityBar: $("humidityBar"),
    dewPoint: $("dewPoint"),
    rainChance: $("rainChance"),
    rainBar: $("rainBar"),
    precipAmount: $("precipAmount"),
    aqiValue: $("aqiValue"),
    aqiBar: $("aqiBar"),
    airQuality: $("airQuality"),
    uvIndex: $("uvIndex"),
    uvBar: $("uvBar"),
    uvNote: $("uvNote"),
    daylightLen: $("daylightLen"),
    sunArcFill: $("sunArcFill"),
    sunArcDot: $("sunArcDot"),
    sunriseTime: $("sunriseTime"),
    sunsetTime: $("sunsetTime"),
    visibility: $("visibility"),
    pressure: $("pressure"),
    cloudCover: $("cloudCover"),
    forecastContainer: $("forecastContainer"),
    chatToggle: $("weatherChatToggle"),
    chatPanel: $("weatherChatPanel"),
    chatClose: $("weatherChatClose"),
    chatMessages: $("weatherChatMessages"),
    chatForm: $("weatherChatForm"),
    chatInput: $("weatherChatInput")
  };

  const normDigits = (s) => String(s)
    .replace(/[۰-۹]/g, (d) => d.charCodeAt(0) - 1776)
    .replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 1632);

  const toTemp = (c) => (c == null ? null : state.unit === "F" ? (c * 9) / 5 + 32 : c);
  const fmtTemp = (c, unit = false) => {
    const v = toTemp(c);
    if (v == null) return "--°";
    return unit ? `${Math.round(v)}°${state.unit}` : `${Math.round(v)}°`;
  };
  const fmtWind = (kmh) => (kmh == null ? "--" : `${Math.round(state.unit === "F" ? kmh * 0.621371 : kmh)} ${state.unit === "F" ? "mph" : "km/h"}`);
  const samePlace = (a, b) => a && b && Math.abs(a.lat - b.lat) < 0.05 && Math.abs(a.lon - b.lon) < 0.05;
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function getMeta(code, day = true) {
    if (code === 0) return { text: day ? "آفتابی" : "صاف", sky: day ? "clear-day" : "clear-night", icon: day ? "sun" : "moon" };
    if (code === 1 || code === 2) return { text: "نیمه‌ابری", sky: day ? "clear-day" : "clear-night", icon: day ? "partly-day" : "partly-night" };
    if (code === 3) return { text: "ابری", sky: "cloudy", icon: "cloud" };
    if (code === 45 || code === 48) return { text: "مه‌آلود", sky: "fog", icon: "fog" };
    if (code >= 51 && code <= 57) return { text: "نم‌نم باران", sky: "rain", icon: "rain" };
    if (code >= 61 && code <= 67) return { text: "بارانی", sky: "rain", icon: "rain" };
    if ((code >= 71 && code <= 77) || code === 85 || code === 86) return { text: "برفی", sky: "snow", icon: "snow" };
    if (code >= 80 && code <= 82) return { text: "رگبار", sky: "rain", icon: "rain" };
    if (code >= 95) return { text: "رعدوبرق", sky: "storm", icon: "storm" };
    return { text: "ابری", sky: "cloudy", icon: "cloud" };
  }

  function svgIcon(code, day = true, size = 32) {
    const t = getMeta(code, day).icon;
    const sun = "#fbbf24";
    const cl = "#cbd5e1";
    const dk = "#94a3b8";
    const rn = "#38bdf8";

    if (t === "sun") return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" fill="none"><g class="w-rays" stroke="${sun}" stroke-width="3.2" stroke-linecap="round"><line x1="32" y1="7" x2="32" y2="13"/><line x1="32" y1="51" x2="32" y2="57"/><line x1="7" y1="32" x2="13" y2="32"/><line x1="51" y1="32" x2="57" y2="32"/><line x1="14" y1="14" x2="18.5" y2="18.5"/><line x1="45.5" y1="45.5" x2="50" y2="50"/><line x1="50" y1="14" x2="45.5" y2="18.5"/><line x1="18.5" y1="45.5" x2="14" y2="50"/></g><circle cx="32" cy="32" r="13" fill="${sun}"/></svg>`;
    if (t === "moon") return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" fill="none"><path d="M44 41.5A17 17 0 0 1 24.5 14a18 18 0 1 0 19.5 27.5Z" fill="#bfdbfe"/><circle class="w-star" cx="46" cy="18" r="2.2" fill="#fde68a"/><circle class="w-star" cx="52" cy="27" r="1.5" fill="#bfdbfe" style="animation-delay:.9s"/></svg>`;
    if (t === "partly-day") return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" fill="none"><circle cx="40" cy="21" r="9.5" fill="${sun}"/><path class="w-cloud" d="M16 47h27a9 9 0 0 0 1.2-17.9 12.5 12.5 0 0 0-24.1 3.3A7.5 7.5 0 0 0 16 47Z" fill="${cl}"/></svg>`;
    if (t === "partly-night") return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" fill="none"><path d="M47 26a9.5 9.5 0 0 1-11-14.5 10.5 10.5 0 1 0 11 14.5Z" fill="#bfdbfe"/><path class="w-cloud" d="M16 47h27a9 9 0 0 0 1.2-17.9 12.5 12.5 0 0 0-24.1 3.3A7.5 7.5 0 0 0 16 47Z" fill="${cl}"/></svg>`;
    if (t === "cloud") return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" fill="none"><path class="w-cloud-slow" d="M26 35h22a7.5 7.5 0 0 0 .8-14.9 10 10 0 0 0-19.2 2.4A6.2 6.2 0 0 0 26 35Z" fill="${dk}"/><path class="w-cloud" d="M14 48h29a9 9 0 0 0 1-17.9 12.5 12.5 0 0 0-24.1 3.2A7.6 7.6 0 0 0 14 48Z" fill="${cl}"/></svg>`;
    if (t === "fog") return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" fill="none"><path class="w-cloud" d="M15 36h31a8 8 0 0 0 .9-15.9 11.5 11.5 0 0 0-22.3 2.8A6.8 6.8 0 0 0 15 36Z" fill="${cl}"/><line class="w-fog-1" x1="12" y1="44" x2="50" y2="44" stroke="${dk}" stroke-width="3.5" stroke-linecap="round"/><line class="w-fog-2" x1="16" y1="52" x2="46" y2="52" stroke="${cl}" stroke-width="3.5" stroke-linecap="round"/></svg>`;
    if (t === "rain") return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" fill="none"><path class="w-cloud" d="M15 39h30a8.5 8.5 0 0 0 1-16.9 12 12 0 0 0-23.2 3A7.2 7.2 0 0 0 15 39Z" fill="${cl}"/><line class="w-drop-1" x1="22" y1="44" x2="19" y2="52" stroke="${rn}" stroke-width="3" stroke-linecap="round"/><line class="w-drop-2" x1="33" y1="44" x2="30" y2="52" stroke="${rn}" stroke-width="3" stroke-linecap="round"/><line class="w-drop-3" x1="44" y1="44" x2="41" y2="52" stroke="${rn}" stroke-width="3" stroke-linecap="round"/></svg>`;
    if (t === "snow") return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" fill="none"><path class="w-cloud" d="M15 38h30a8.5 8.5 0 0 0 1-16.9 12 12 0 0 0-23.2 3A7.2 7.2 0 0 0 15 38Z" fill="${cl}"/><circle class="w-snow-1" cx="22" cy="46" r="2.8" fill="#bae6fd"/><circle class="w-snow-2" cx="33" cy="46" r="3" fill="#e0f2fe"/><circle class="w-snow-3" cx="44" cy="46" r="2.6" fill="#bae6fd"/></svg>`;
    return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" fill="none"><path class="w-cloud" d="M15 38h30a8.5 8.5 0 0 0 1-16.9 12 12 0 0 0-23.2 3A7.2 7.2 0 0 0 15 38Z" fill="${dk}"/><polygon class="w-bolt" points="33,35 25,47 32,47 29,57 41,43 34,43 37,35" fill="#facc15"/></svg>`;
  }

  function renderHeroFx(sky) {
    if (sky === "rain" || sky === "storm") {
      el.heroFx.innerHTML = Array.from({ length: 10 }, (_, i) =>
        `<span class="fx-drop" style="left:${8 + i * 9.5}%;animation-delay:${(i * 0.17).toFixed(2)}s;animation-duration:${(0.95 + (i % 3) * 0.18).toFixed(2)}s"></span>`
      ).join("");
    } else if (sky === "snow") {
      el.heroFx.innerHTML = Array.from({ length: 10 }, (_, i) =>
        `<span class="fx-flake" style="left:${6 + i * 9.5}%;animation-delay:${(i * 0.38).toFixed(2)}s;animation-duration:${(3.2 + (i % 3) * 0.7).toFixed(2)}s"></span>`
      ).join("");
    } else if (sky === "clear-night") {
      const coords = [[8, 18], [22, 34], [38, 15], [56, 28], [72, 14], [84, 38], [16, 62]];
      el.heroFx.innerHTML = coords.map(([l, t], i) =>
        `<span class="fx-star" style="left:${l}%;top:${t}%;animation-delay:${(i * 0.4).toFixed(1)}s"></span>`
      ).join("");
    } else if (sky === "cloudy" || sky === "fog") {
      el.heroFx.innerHTML = `<span class="fx-haze" style="left:6%;top:12%"></span><span class="fx-haze" style="left:45%;top:48%;animation-delay:-3s"></span>`;
    } else {
      el.heroFx.innerHTML = `<span class="fx-sunring"></span>`;
    }
  }

  const windDirFa = (deg) => {
    if (deg == null) return "--";
    const d = ["شمال", "شمال شرقی", "شرق", "جنوب شرقی", "جنوب", "جنوب غربی", "غرب", "شمال غربی"];
    return d[Math.round(deg / 45) % 8];
  };
  const uvFa = (uv) => (uv < 3 ? "کم" : uv < 6 ? "متوسط" : uv < 8 ? "زیاد" : uv < 11 ? "خیلی زیاد" : "خطرناک");
  const aqiLabel = (a) => (a <= 50 ? "پاک" : a <= 100 ? "قابل قبول" : a <= 150 ? "ناسالم برای حساس‌ها" : a <= 200 ? "ناسالم" : a <= 300 ? "خیلی ناسالم" : "خطرناک");

  function setStatus(msg, error = false, retry = false) {
    el.statusBar.hidden = false;
    el.statusBar.classList.toggle("is-error", error);
    el.statusText.textContent = msg;
    el.retryBtn.hidden = !retry;
  }
  const clearStatus = () => { el.statusBar.hidden = true; el.retryBtn.hidden = true; };

  function applyTheme(t) {
    state.theme = t === "light" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", state.theme);
    const l = state.theme === "light";
    el.themeToggle.setAttribute("aria-pressed", String(l));
    el.themeToggle.setAttribute("aria-label", l ? "حالت تاریک" : "حالت روشن");
    el.themeMoonIcon.hidden = l;
    el.themeSunIcon.hidden = !l;
    save(KEYS.theme, state.theme);
  }

  function applyUnit(u) {
    state.unit = u === "F" ? "F" : "C";
    el.unitLabel.textContent = `°${state.unit}`;
    el.unitToggle.setAttribute("aria-pressed", String(state.unit === "F"));
    save(KEYS.unit, state.unit);
    if (state.data && state.loc) renderWeather(state.loc, state.data);
    renderPins();
  }

  function startClock(tz) {
    clearInterval(state.clockId);
    const tick = () => {
      const now = new Date();
      try {
        el.localClock.textContent = new Intl.DateTimeFormat("en-GB", {
          timeZone: tz || undefined, hour: "2-digit", minute: "2-digit", hour12: false
        }).format(now);
        el.localDate.textContent = new Intl.DateTimeFormat("fa-IR", {
          timeZone: tz || undefined, weekday: "long", day: "numeric", month: "long"
        }).format(now);
      } catch {
        el.localClock.textContent = "--:--";
      }
    };
    tick();
    state.clockId = setInterval(tick, 30000);
  }

  async function reverseGeo(lat, lon) {
    try {
      const r = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=fa`);
      if (!r.ok) throw 0;
      const d = await r.json();
      return { name: d.city || d.locality || d.principalSubdivision || `${lat.toFixed(2)}, ${lon.toFixed(2)}`, country: d.countryName || "", lat, lon };
    } catch {
      return { name: `${lat.toFixed(2)}°, ${lon.toFixed(2)}°`, country: "", lat, lon };
    }
  }

  async function geocode(q, count = 5) {
    const clean = normDigits(q).trim();
    const m = clean.match(/^(-?\d{1,2}(?:\.\d+)?)\s*[,،\s]\s*(-?\d{1,3}(?:\.\d+)?)$/);
    if (m) {
      const lat = parseFloat(m[1]), lon = parseFloat(m[2]);
      if (lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180) return [await reverseGeo(lat, lon)];
    }
    const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(clean)}&count=${count}&language=fa&format=json`);
    if (!r.ok) throw new Error("geo");
    const d = await r.json();
    return (d.results || []).map((x) => ({ name: x.name, country: x.country || "", lat: x.latitude, lon: x.longitude }));
  }

  async function loadCity(loc) {
    state.abort?.abort();
    state.abort = new AbortController();
    state.lastTarget = loc;
    el.heroSection.classList.add("is-loading");

    try {
      const wUrl = `https://api.open-meteo.com/v1/forecast?latitude=${loc.lat}&longitude=${loc.lon}` +
        `&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,cloud_cover,pressure_msl,wind_speed_10m,wind_direction_10m,wind_gusts_10m,uv_index,visibility` +
        `&hourly=temperature_2m,dew_point_2m,precipitation_probability,weather_code,is_day` +
        `&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,daylight_duration,uv_index_max,precipitation_sum,precipitation_probability_max,wind_speed_10m_max` +
        `&forecast_days=7&timezone=auto`;
      const aUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${loc.lat}&longitude=${loc.lon}&current=us_aqi`;

      const [wr, ar] = await Promise.all([
        fetch(wUrl, { signal: state.abort.signal }),
        fetch(aUrl, { signal: state.abort.signal }).catch(() => null)
      ]);
      if (!wr.ok) throw new Error("weather");
      const data = await wr.json();
      const air = ar && ar.ok ? await ar.json() : null;

      state.loc = loc;
      state.data = data;
      state.air = air;
      state.activeHour = 0;
      save(KEYS.cache, { loc, data, air });

      renderWeather(loc, data);
      renderAir(air);
      updatePinBtn();
      renderPins();
      clearStatus();

      el.heroSection.classList.remove("is-swapping");
      void el.heroSection.offsetWidth;
      el.heroSection.classList.add("is-swapping");
    } catch (e) {
      if (e.name === "AbortError") return;
      setStatus("دریافت اطلاعات انجام نشد.", true, true);
    } finally {
      el.heroSection.classList.remove("is-loading");
    }
  }

  function renderWeather(loc, data) {
    const c = data.current;
    const d = data.daily;
    const h = data.hourly;
    const isDay = c.is_day === 1;
    const meta = getMeta(c.weather_code, isDay);

    document.documentElement.setAttribute("data-sky", meta.sky);
    renderHeroFx(meta.sky);

    el.cityName.textContent = loc.name;
    el.cityCountry.textContent = loc.country || "";
    startClock(data.timezone);

    el.mainIconWrap.innerHTML = svgIcon(c.weather_code, isDay, 118);
    el.mainTemp.textContent = fmtTemp(c.temperature_2m);
    el.mainTempUnit.textContent = state.unit;
    el.weatherDesc.textContent = meta.text;

    const tMin = d.temperature_2m_min[0];
    const tMax = d.temperature_2m_max[0];
    el.todayMin.textContent = fmtTemp(tMin);
    el.todayMax.textContent = fmtTemp(tMax);
    el.feelsLike.textContent = fmtTemp(c.apparent_temperature, true);
    const pct = Math.max(0, Math.min(100, ((c.temperature_2m - tMin) / Math.max(1, tMax - tMin)) * 100));
    el.heroRangeDot.style.left = `${pct}%`;

    let note = "";
    if (c.weather_code >= 95) note = "احتمال رعدوبرق در محدوده فعلی";
    else if ((c.wind_gusts_10m ?? 0) >= 45) note = `تندباد تا ${fmtWind(c.wind_gusts_10m)}`;
    else if (c.temperature_2m <= 0) note = "دمای زیر صفر و احتمال یخ‌زدگی";
    else if ((c.uv_index ?? 0) >= 7) note = "اشعه UV بالاست";
    else if ((d.precipitation_probability_max[0] ?? 0) >= 60) note = `احتمال بارش امروز ${d.precipitation_probability_max[0]}%`;
    el.heroNote.hidden = !note;
    el.heroNote.textContent = note;

    // 24-hour strip
    const key = c.time.slice(0, 13);
    let idx = h.time.findIndex((t) => t.startsWith(key));
    if (idx < 0) idx = 0;
    state.hours = [];
    for (let i = 0; i < Math.min(24, h.time.length - idx); i++) {
      const k = idx + i;
      state.hours.push({
        label: i === 0 ? "اکنون" : h.time[k].slice(11, 16),
        tempC: h.temperature_2m[k],
        dewC: h.dew_point_2m[k],
        rainProb: h.precipitation_probability[k] ?? 0,
        code: h.weather_code[k],
        day: h.is_day[k] === 1
      });
    }

    const maxRainH = state.hours.reduce((best, cur) => (cur.rainProb > best.rainProb ? cur : best), state.hours[0]);
    el.hourlySummary.textContent = maxRainH && maxRainH.rainProb >= 30
      ? `اوج بارش: ${maxRainH.label} (${maxRainH.rainProb}%)`
      : "بدون بارش قابل توجه";

    el.hourlyStrip.innerHTML = state.hours.map((p, i) => `
      <button type="button" class="hour-card ${i === state.activeHour ? "is-active" : ""}" data-hour="${i}">
        <span class="hour-time" dir="ltr">${p.label}</span>
        ${svgIcon(p.code, p.day, 32)}
        <span class="hour-temp" dir="ltr">${fmtTemp(p.tempC)}</span>
        <span class="hour-rain-col" aria-hidden="true"><span style="height:${p.rainProb}%"></span></span>
        <span class="hour-rain-txt" dir="ltr">${p.rainProb > 0 ? `${p.rainProb}%` : ""}</span>
      </button>
    `).join("");

    el.hourlyStrip.querySelectorAll("[data-hour]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.activeHour = Number(btn.dataset.hour);
        el.hourlyStrip.querySelectorAll(".hour-card").forEach((cEl, i) => cEl.classList.toggle("is-active", i === state.activeHour));
      });
    });

    // 6 Metrics
    el.windSpeed.textContent = fmtWind(c.wind_speed_10m);
    el.windMeta.innerHTML = `${windDirFa(c.wind_direction_10m)} · تندباد <span dir="ltr">${fmtWind(c.wind_gusts_10m)}</span>`;

    el.humidity.textContent = `${c.relative_humidity_2m}%`;
    el.humidityBar.style.width = `${c.relative_humidity_2m}%`;
    el.dewPoint.innerHTML = `نقطه شبنم <span dir="ltr">${fmtTemp(state.hours[0]?.dewC, true)}</span>`;

    const rp0 = d.precipitation_probability_max[0] ?? 0;
    el.rainChance.textContent = `${rp0}%`;
    el.rainBar.style.width = `${rp0}%`;
    el.precipAmount.textContent = `${(c.precipitation ?? 0).toFixed(1)} mm`;

    const uv = c.uv_index ?? 0;
    el.uvIndex.textContent = uv.toFixed(1);
    el.uvBar.style.width = `${Math.min(100, (uv / 11) * 100)}%`;
    el.uvNote.textContent = uvFa(uv);

    // Sun arc
    const sr = d.sunrise[0];
    const ss = d.sunset[0];
    el.sunriseTime.textContent = sr ? sr.slice(11, 16) : "--:--";
    el.sunsetTime.textContent = ss ? ss.slice(11, 16) : "--:--";
    const sec = d.daylight_duration?.[0];
    el.daylightLen.textContent = sec ? `${Math.floor(sec / 3600)}س ${Math.round((sec % 3600) / 60)}د` : "--";
    const arcLen = 289;
    const ratio = sr && ss ? Math.max(0, Math.min(1, (new Date(c.time) - new Date(sr)) / Math.max(1, new Date(ss) - new Date(sr)))) : 0.5;
    el.sunArcFill.style.strokeDasharray = `${arcLen}`;
    el.sunArcFill.style.strokeDashoffset = `${arcLen * (1 - ratio)}`;
    const ang = Math.PI - ratio * Math.PI;
    el.sunArcDot.setAttribute("cx", (110 + 92 * Math.cos(ang)).toFixed(1));
    el.sunArcDot.setAttribute("cy", (78 - 92 * Math.sin(ang)).toFixed(1));

    // Extra strip
    el.visibility.textContent = `${((c.visibility ?? 10000) / 1000).toFixed(1)} km`;
    el.pressure.textContent = `${Math.round(c.pressure_msl)} hPa`;
    el.cloudCover.textContent = `${c.cloud_cover ?? 0}%`;

    // 7-day forecast (solid blue bars)
    const gMin = Math.min(...d.temperature_2m_min);
    const gMax = Math.max(...d.temperature_2m_max);
    const span = Math.max(1, gMax - gMin);

    el.forecastContainer.innerHTML = d.time.map((dt, i) => {
      const name = i === 0 ? "امروز" : i === 1 ? "فردا" : new Date(dt).toLocaleDateString("fa-IR", { weekday: "long", timeZone: "UTC" });
      const m = getMeta(d.weather_code[i], true);
      const lo = d.temperature_2m_min[i];
      const hi = d.temperature_2m_max[i];
      const left = ((lo - gMin) / span) * 100;
      const width = Math.max(8, ((hi - lo) / span) * 100);
      const rp = d.precipitation_probability_max[i] ?? 0;

      return `
        <div class="fc-item">
          <button class="fc-row" type="button" aria-expanded="false">
            <span class="fc-day">${name}</span>
            <span>${svgIcon(d.weather_code[i], true, 30)}</span>
            <span class="fc-cond">${m.text}</span>
            <span class="fc-rain" dir="ltr">${rp > 0 ? `${rp}%` : ""}</span>
            <span class="fc-bar-wrap">
              <span class="fc-num fc-num--min">${fmtTemp(lo)}</span>
              <span class="fc-track"><span class="fc-fill" style="left:${left.toFixed(1)}%;width:${width.toFixed(1)}%;animation-delay:${i * 45}ms"></span></span>
              <span class="fc-num">${fmtTemp(hi)}</span>
            </span>
            <span class="fc-chev" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><polyline points="6 9 12 15 18 9"/></svg>
            </span>
          </button>
          <div class="fc-details">
            <div class="fc-details-inner">
              <div class="fc-meta">
                <span>طلوع / غروب: <strong dir="ltr">${d.sunrise[i]?.slice(11, 16) || "--"} / ${d.sunset[i]?.slice(11, 16) || "--"}</strong></span>
                <span>مجموع بارش: <strong dir="ltr">${(d.precipitation_sum[i] ?? 0).toFixed(1)} mm</strong></span>
                <span>حداکثر باد: <strong dir="ltr">${fmtWind(d.wind_speed_10m_max[i])}</strong></span>
                <span>بیشینه UV: <strong dir="ltr">${(d.uv_index_max[i] ?? 0).toFixed(1)}</strong></span>
              </div>
            </div>
          </div>
        </div>
      `;
    }).join("");

    el.forecastContainer.querySelectorAll(".fc-row").forEach((btn) => {
      btn.addEventListener("click", () => {
        const item = btn.closest(".fc-item");
        const open = item.classList.toggle("is-open");
        btn.setAttribute("aria-expanded", String(open));
      });
    });
  }

  function renderAir(air) {
    const aqi = air?.current?.us_aqi;
    if (aqi == null) {
      el.aqiValue.textContent = "--";
      el.airQuality.textContent = "نامشخص";
      el.aqiBar.style.width = "0%";
      return;
    }
    el.aqiValue.textContent = Math.round(aqi);
    el.airQuality.textContent = aqiLabel(aqi);
    el.aqiBar.style.width = `${Math.min(100, (aqi / 300) * 100)}%`;
  }

  async function refreshPins() {
    if (!state.pins.length) { renderPins(); return; }
    try {
      const lats = state.pins.map((p) => p.lat).join(",");
      const lons = state.pins.map((p) => p.lon).join(",");
      const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lons}&current=temperature_2m,weather_code,is_day`);
      if (!r.ok) return;
      const d = await r.json();
      const arr = Array.isArray(d) ? d : [d];
      state.pins.forEach((p, i) => {
        const cur = arr[i]?.current;
        if (cur) state.pinMeta[`${p.lat},${p.lon}`] = { temp: cur.temperature_2m, code: cur.weather_code, day: cur.is_day === 1 };
      });
      renderPins();
    } catch {}
  }

  function renderPins() {
    if (!state.pins.length) { el.pinnedCitiesList.innerHTML = ""; return; }
    el.pinnedCitiesList.innerHTML = state.pins.map((p, i) => {
      const pm = state.pinMeta[`${p.lat},${p.lon}`];
      return `
        <div class="pin-item ${samePlace(p, state.loc) ? "is-active" : ""}">
          <button class="pin-select" type="button" data-pin="${i}">
            ${pm ? svgIcon(pm.code, pm.day, 20) : ""}
            <span>${esc(p.name)}</span>
            <span class="pin-temp" dir="ltr">${fmtTemp(pm?.temp)}</span>
          </button>
          <button class="pin-del" type="button" data-unpin="${i}" aria-label="حذف ${esc(p.name)}">×</button>
        </div>
      `;
    }).join("");

    el.pinnedCitiesList.querySelectorAll("[data-pin]").forEach((b) => {
      b.addEventListener("click", () => {
        el.searchInput.value = "";
        hideDropdown();
        loadCity(state.pins[Number(b.dataset.pin)]);
      });
    });
    el.pinnedCitiesList.querySelectorAll("[data-unpin]").forEach((b) => {
      b.addEventListener("click", () => {
        state.pins.splice(Number(b.dataset.unpin), 1);
        save(KEYS.pins, state.pins);
        updatePinBtn();
        renderPins();
      });
    });
  }

  function updatePinBtn() {
    const on = state.pins.some((p) => samePlace(p, state.loc));
    el.pinCurrentBtn.setAttribute("aria-pressed", String(on));
    el.pinCurrentLabel.textContent = on ? "سنجاق‌شده" : "سنجاق";
  }

  function hideDropdown() {
    el.searchResults.hidden = true;
    el.searchInput.setAttribute("aria-expanded", "false");
    state.hiIdx = -1;
  }

  function showDropdown(items) {
    state.suggestions = items;
    state.hiIdx = -1;
    if (!items.length) { hideDropdown(); return; }
    el.searchResults.innerHTML = items.map((x, i) => `
      <li role="option" tabindex="-1" data-idx="${i}" aria-selected="false">
        <strong>${esc(x.name)}</strong>
        <span>${esc(x.country)}</span>
      </li>
    `).join("");
    el.searchResults.hidden = false;
    el.searchInput.setAttribute("aria-expanded", "true");
    el.searchResults.querySelectorAll("li").forEach((li) => {
      li.addEventListener("click", () => {
        const c = state.suggestions[Number(li.dataset.idx)];
        el.searchInput.value = c.name;
        hideDropdown();
        loadCity(c);
      });
    });
  }

  async function submitSearch() {
    const q = el.searchInput.value.trim();
    if (!q) return;
    hideDropdown();
    try {
      const res = await geocode(q, 1);
      if (!res.length) { setStatus(`شهر «${q}» پیدا نشد.`, true); return; }
      loadCity(res[0]);
    } catch {
      setStatus("خطا در جستجو.", true);
    }
  }

  function toggleChat(open) {
    el.chatPanel.hidden = !open;
    el.chatToggle.setAttribute("aria-expanded", String(open));
    if (open) el.chatInput.focus();
    else el.chatToggle.focus();
  }

  function pushMsg(text, who) {
    const d = document.createElement("div");
    d.className = `chat-msg chat-msg--${who}`;
    d.textContent = text;
    el.chatMessages.appendChild(d);
    el.chatMessages.scrollTop = el.chatMessages.scrollHeight;
  }

  function reply(q) {
    if (!state.data || !state.loc) return "هنوز اطلاعات بارگذاری نشده.";
    const t = q.toLowerCase();
    const c = state.data.current;
    const d = state.data.daily;
    const m = getMeta(c.weather_code, c.is_day === 1);
    if (/لباس|بپوشم|چتر/.test(t)) {
      const out = c.temperature_2m <= 6 ? "لباس گرم و کاپشن بپوش." : c.temperature_2m <= 17 ? "ژاکت سبک مناسب است." : c.temperature_2m <= 27 ? "لباس معمولی راحت مناسب است." : "لباس خنک و آب همراه داشته باش.";
      return (d.precipitation_probability_max[0] ?? 0) >= 45 ? `${out} چتر هم بردار.` : out;
    }
    if (/بار|بارون|بارش/.test(t)) {
      const nx = state.hours.find((h) => h.rainProb >= 40);
      return nx ? `احتمال بارش امروز: ${d.precipitation_probability_max[0] ?? 0}%. اولین ساعت پراحتمال: ${nx.label} (${nx.rainProb}%).` : `احتمال بارش امروز: ${d.precipitation_probability_max[0] ?? 0}%.`;
    }
    if (/باد/.test(t)) return `باد ${fmtWind(c.wind_speed_10m)} از سمت ${windDirFa(c.wind_direction_10m)} (تندباد ${fmtWind(c.wind_gusts_10m)}).`;
    if (/طلوع|غروب|خورشید/.test(t)) return `طلوع: ${d.sunrise[0]?.slice(11, 16) || "--"}\nغروب: ${d.sunset[0]?.slice(11, 16) || "--"}`;
    if (/uv|آفتاب|اشعه/.test(t)) return `شاخص UV فعلی: ${(c.uv_index ?? 0).toFixed(1)} (${uvFa(c.uv_index ?? 0)}).`;
    if (/کیفیت|آلود/.test(t)) {
      const a = state.air?.current?.us_aqi;
      return a == null ? "اطلاعات کیفیت هوا موجود نیست." : `کیفیت هوا: ${aqiLabel(a)} (${Math.round(a)}).`;
    }
    return `${state.loc.name}: ${m.text}، ${fmtTemp(c.temperature_2m, true)} (محسوس ${fmtTemp(c.apparent_temperature, true)})، رطوبت ${c.relative_humidity_2m}% و باد ${fmtWind(c.wind_speed_10m)}.`;
  }

  el.searchInput.addEventListener("input", () => {
    const q = el.searchInput.value.trim();
    clearTimeout(state.searchId);
    if (q.length < 2) { hideDropdown(); return; }
    state.searchId = setTimeout(async () => {
      try { showDropdown(await geocode(q, 5)); } catch { hideDropdown(); }
    }, 240);
  });

  el.searchInput.addEventListener("keydown", (e) => {
    const items = el.searchResults.querySelectorAll("li");
    if (e.key === "ArrowDown" && !el.searchResults.hidden && items.length) {
      e.preventDefault();
      state.hiIdx = (state.hiIdx + 1) % items.length;
      items.forEach((li, i) => li.classList.toggle("is-highlighted", i === state.hiIdx));
    } else if (e.key === "ArrowUp" && !el.searchResults.hidden && items.length) {
      e.preventDefault();
      state.hiIdx = (state.hiIdx - 1 + items.length) % items.length;
      items.forEach((li, i) => li.classList.toggle("is-highlighted", i === state.hiIdx));
    } else if (e.key === "Escape") hideDropdown();
    else if (e.key === "Enter") {
      e.preventDefault();
      if (state.hiIdx >= 0 && state.suggestions[state.hiIdx]) {
        const c = state.suggestions[state.hiIdx];
        el.searchInput.value = c.name;
        hideDropdown();
        loadCity(c);
      } else submitSearch();
    }
  });

  el.searchBtn.addEventListener("click", submitSearch);
  document.addEventListener("click", (e) => { if (!e.target.closest(".search-wrap")) hideDropdown(); });

  el.locateBtn.addEventListener("click", () => {
    if (!navigator.geolocation) { setStatus("موقعیت مکانی پشتیبانی نمی‌شود.", true); return; }
    setStatus("در حال تشخیص موقعیت...");
    navigator.geolocation.getCurrentPosition(
      async (p) => loadCity(await reverseGeo(p.coords.latitude, p.coords.longitude)),
      () => setStatus("دسترسی به موقعیت داده نشد.", true),
      { timeout: 8000 }
    );
  });

  el.unitToggle.addEventListener("click", () => applyUnit(state.unit === "C" ? "F" : "C"));
  el.themeToggle.addEventListener("click", () => applyTheme(state.theme === "dark" ? "light" : "dark"));

  el.pinCurrentBtn.addEventListener("click", () => {
    if (!state.loc) return;
    const i = state.pins.findIndex((p) => samePlace(p, state.loc));
    if (i >= 0) state.pins.splice(i, 1);
    else { state.pins.unshift({ name: state.loc.name, country: state.loc.country, lat: state.loc.lat, lon: state.loc.lon }); if (state.pins.length > 8) state.pins.pop(); }
    save(KEYS.pins, state.pins);
    updatePinBtn();
    refreshPins();
  });

  el.retryBtn.addEventListener("click", () => { if (state.lastTarget) loadCity(state.lastTarget); });

  el.chatToggle.addEventListener("click", () => toggleChat(el.chatPanel.hidden));
  el.chatClose.addEventListener("click", () => toggleChat(false));
  el.chatForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const q = el.chatInput.value.trim();
    if (!q) return;
    pushMsg(q, "user");
    el.chatInput.value = "";
    pushMsg(reply(q), "bot");
  });
  document.querySelectorAll("[data-chat-prompt]").forEach((c) => {
    c.addEventListener("click", () => { el.chatInput.value = c.dataset.chatPrompt; el.chatForm.requestSubmit(); });
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !el.chatPanel.hidden) toggleChat(false); });

  applyTheme(state.theme);
  applyUnit(state.unit);

  const cached = load(KEYS.cache, null);
  if (cached?.loc && cached?.data) {
    state.loc = cached.loc;
    state.data = cached.data;
    state.air = cached.air || null;
    renderWeather(cached.loc, cached.data);
    renderAir(cached.air);
    updatePinBtn();
    renderPins();
    loadCity(cached.loc);
  } else {
    renderPins();
    loadCity(DEFAULT_PINS[0]);
  }
  refreshPins();
})();
