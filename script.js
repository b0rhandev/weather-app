/* ==========================================================================
   Borhan Weather - Ultra-Light Logic
   Zero canvas, zero chart, zero heavy DOM work.
   ========================================================================== */

(function () {
  "use strict";

  const KEYS = {
    theme: "bw-theme",
    unit: "bw-unit",
    pins: "bw-pins",
    cache: "bw-cache-v2"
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
    pinTemps: {},
    loc: null,
    data: null,
    air: null,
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
    cityName: $("cityName"),
    cityCountry: $("cityCountry"),
    localClock: $("localClock"),
    weatherDesc: $("weatherDesc"),
    todayMin: $("todayMin"),
    todayMax: $("todayMax"),
    feelsLike: $("feelsLike"),
    mainIconWrap: $("mainIconWrap"),
    mainTemp: $("mainTemp"),
    mainTempUnit: $("mainTempUnit"),
    windSpeed: $("windSpeed"),
    humidity: $("humidity"),
    rainChance: $("rainChance"),
    airQuality: $("airQuality"),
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
    if (code === 0) return { text: day ? "آفتابی" : "صاف", icon: day ? "sun" : "moon" };
    if (code === 1 || code === 2) return { text: "نیمه‌ابری", icon: day ? "partly-day" : "partly-night" };
    if (code === 3) return { text: "ابری", icon: "cloud" };
    if (code === 45 || code === 48) return { text: "مه‌آلود", icon: "fog" };
    if (code >= 51 && code <= 57) return { text: "نم‌نم باران", icon: "rain" };
    if (code >= 61 && code <= 67) return { text: "بارانی", icon: "rain" };
    if ((code >= 71 && code <= 77) || code === 85 || code === 86) return { text: "برفی", icon: "snow" };
    if (code >= 80 && code <= 82) return { text: "رگبار", icon: "rain" };
    if (code >= 95) return { text: "رعدوبرق", icon: "storm" };
    return { text: "ابری", icon: "cloud" };
  }

  function svgIcon(code, day = true, size = 30) {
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

  const aqiLabel = (a) => (a <= 50 ? "پاک" : a <= 100 ? "قابل قبول" : a <= 150 ? "حساس" : a <= 200 ? "ناسالم" : a <= 300 ? "خیلی ناسالم" : "خطرناک");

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
      try {
        el.localClock.textContent = new Intl.DateTimeFormat("en-GB", {
          timeZone: tz || undefined, hour: "2-digit", minute: "2-digit", hour12: false
        }).format(new Date());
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
        `&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,wind_speed_10m` +
        `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max` +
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
    const isDay = c.is_day === 1;
    const meta = getMeta(c.weather_code, isDay);

    el.cityName.textContent = loc.name;
    el.cityCountry.textContent = loc.country || "";
    startClock(data.timezone);

    el.mainIconWrap.innerHTML = svgIcon(c.weather_code, isDay, 96);
    el.mainTemp.textContent = fmtTemp(c.temperature_2m);
    el.mainTempUnit.textContent = state.unit;
    el.weatherDesc.textContent = meta.text;
    el.todayMin.textContent = fmtTemp(d.temperature_2m_min[0]);
    el.todayMax.textContent = fmtTemp(d.temperature_2m_max[0]);
    el.feelsLike.textContent = fmtTemp(c.apparent_temperature, true);

    el.windSpeed.textContent = fmtWind(c.wind_speed_10m);
    el.humidity.textContent = `${c.relative_humidity_2m}%`;
    el.rainChance.textContent = `${d.precipitation_probability_max[0] ?? 0}%`;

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
        <div class="fc-row">
          <span class="fc-day">${name}</span>
          <span>${svgIcon(d.weather_code[i], true, 28)}</span>
          <span class="fc-cond">${m.text}</span>
          <span class="fc-rain" dir="ltr">${rp > 0 ? `${rp}%` : ""}</span>
          <span class="fc-bar-wrap">
            <span class="fc-num fc-num--min">${fmtTemp(lo)}</span>
            <span class="fc-track"><span class="fc-fill" style="left:${left.toFixed(1)}%;width:${width.toFixed(1)}%"></span></span>
            <span class="fc-num">${fmtTemp(hi)}</span>
          </span>
        </div>
      `;
    }).join("");
  }

  function renderAir(air) {
    const aqi = air?.current?.us_aqi;
    el.airQuality.textContent = aqi == null ? "--" : `${aqiLabel(aqi)} (${Math.round(aqi)})`;
  }

  async function refreshPins() {
    if (!state.pins.length) { renderPins(); return; }
    try {
      const lats = state.pins.map((p) => p.lat).join(",");
      const lons = state.pins.map((p) => p.lon).join(",");
      const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lons}&current=temperature_2m`);
      if (!r.ok) return;
      const d = await r.json();
      const arr = Array.isArray(d) ? d : [d];
      state.pins.forEach((p, i) => { state.pinTemps[`${p.lat},${p.lon}`] = arr[i]?.current?.temperature_2m; });
      renderPins();
    } catch {}
  }

  function renderPins() {
    if (!state.pins.length) { el.pinnedCitiesList.innerHTML = ""; return; }
    el.pinnedCitiesList.innerHTML = state.pins.map((p, i) => `
      <div class="pin-item ${samePlace(p, state.loc) ? "is-active" : ""}">
        <button class="pin-select" type="button" data-pin="${i}">
          <span>${esc(p.name)}</span>
          <span class="pin-temp" dir="ltr">${fmtTemp(state.pinTemps[`${p.lat},${p.lon}`])}</span>
        </button>
        <button class="pin-del" type="button" data-unpin="${i}" aria-label="حذف ${esc(p.name)}">×</button>
      </div>
    `).join("");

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
      const out = c.temperature_2m <= 6 ? "لباس گرم بپوش." : c.temperature_2m <= 17 ? "ژاکت سبک مناسب است." : c.temperature_2m <= 27 ? "لباس معمولی راحت مناسب است." : "لباس خنک بپوش.";
      return (d.precipitation_probability_max[0] ?? 0) >= 45 ? `${out} چتر هم بردار.` : out;
    }
    if (/بار|بارون|بارش/.test(t)) return `احتمال بارش امروز: ${d.precipitation_probability_max[0] ?? 0}%.`;
    if (/باد/.test(t)) return `باد: ${fmtWind(c.wind_speed_10m)}.`;
    if (/کیفیت|آلود/.test(t)) {
      const a = state.air?.current?.us_aqi;
      return a == null ? "اطلاعات کیفیت هوا موجود نیست." : `کیفیت هوا: ${aqiLabel(a)} (${Math.round(a)}).`;
    }
    return `${state.loc.name}: ${m.text}، ${fmtTemp(c.temperature_2m, true)} (محسوس ${fmtTemp(c.apparent_temperature, true)})، رطوبت ${c.relative_humidity_2m}%.`;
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
