(() => {
  const room = document.getElementById("workshop");
  const toggle = document.getElementById("moon-rocket");
  const portal = document.getElementById("moon-window");
  const film = portal.querySelector("video");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const weatherURL = "https://api.weather.gov/stations/PAKT/observations/latest";
  const ttl = 105 * 60 * 1000;
  let observed;
  let requested = 0;
  let fetching = false;
  let opened = false;

  const radians = degrees => degrees * Math.PI / 180;
  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));

  // NOAA approximate solar elevation, computed in UTC at fixed Ketchikan coordinates.
  function solarElevation(now) {
    const year = now.getUTCFullYear();
    const days = (Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / 86400000;
    const day = Math.floor((now - Date.UTC(year, 0, 1)) / 86400000);
    const utc = now.getUTCHours() + now.getUTCMinutes() / 60 + now.getUTCSeconds() / 3600;
    const a = 2 * Math.PI / days * (day + (utc - 12) / 24);
    const eq = 229.18 * (.000075 + .001868 * Math.cos(a) - .032077 * Math.sin(a)
      - .014615 * Math.cos(2 * a) - .040849 * Math.sin(2 * a));
    const dec = .006918 - .399912 * Math.cos(a) + .070257 * Math.sin(a)
      - .006758 * Math.cos(2 * a) + .000907 * Math.sin(2 * a)
      - .002697 * Math.cos(3 * a) + .00148 * Math.sin(3 * a);
    const hourAngle = radians(((utc * 60 + eq - 131.646 * 4 + 1440) % 1440) / 4 - 180);
    const lat = radians(55.342);
    return Math.asin(clamp(Math.sin(lat) * Math.sin(dec)
      + Math.cos(lat) * Math.cos(dec) * Math.cos(hourAngle), -1, 1)) * 180 / Math.PI;
  }

  function classify(p, now) {
    const age = now - Date.parse(p?.timestamp);
    if (!Number.isFinite(age) || age < -600000 || age > ttl) return null;
    const w = [p.textDescription, ...(p.presentWeather || []).flatMap(x => [x.weather, x.rawString])]
      .join(" ").toLowerCase();
    if (/thunder|\bts(?:ra)?\b/.test(w)) return "heavy-rain";
    if (/snow|flurr|ice pellets|\bsn\b/.test(w)) return "snow";
    if (/heavy rain|\+ra\b/.test(w)) return "heavy-rain";
    if (/rain|drizzle|showers|\b(?:ra|dz|shra)\b/.test(w)) return "rain";
    if (/fog|mist|haze|\b(?:fg|br)\b/.test(w)) return "mist";
    if (/cloud|overcast/.test(w) || p.cloudLayers?.some(x => /BKN|OVC/.test(x.amount))) return "cloud";
    if (/clear|sunny|fair/.test(w) || p.cloudLayers?.some(x => /^(CLR|SKC)$/.test(x.amount))) return "clear";
    return null;
  }

  function render() {
    const now = new Date();
    const altitude = solarElevation(now);
    const day = clamp((altitude + 7) / 13, 0, 1);
    const weather = classify(observed, now.getTime()) || "unknown";
    const shade = { "heavy-rain": .19, rain: .12, mist: .07, snow: .06, cloud: .07 }[weather] || 0;
    room.style.setProperty("--pane-dark", (clamp((1 - day) * .82 + shade * day, 0, .85)).toFixed(3));
    room.style.setProperty("--shop-warm", ((1 - day) * .62).toFixed(3));
    room.style.setProperty("--pane-mist", weather === "mist" ? (.04 + .20 * day).toFixed(3) : "0");
    room.dataset.daylight = altitude >= -.833 ? "day" : altitude >= -6 ? "twilight" : "night";
    room.dataset.localWeather = weather;
  }

  async function readWeather() {
    if (document.hidden || fetching || Date.now() - requested < 15 * 60000) return;
    fetching = true;
    requested = Date.now();
    const abort = new AbortController();
    const wait = setTimeout(() => abort.abort(), 7000);
    try {
      const response = await fetch(weatherURL, {signal: abort.signal, credentials: "omit"});
      if (!response.ok) return;
      const next = (await response.json()).properties;
      if (!classify(next, Date.now())) return;
      observed = next;
      try { sessionStorage.setItem("workshop-weather-pakt", JSON.stringify(next)); } catch {}
    } catch {
      // Solar light still works. Do not invent current rain or keep stale conditions.
    } finally {
      clearTimeout(wait);
      fetching = false;
      render();
    }
  }

  function playback() {
    if (!opened || document.hidden || reduced.matches) {
      film.pause();
      if (reduced.matches) film.classList.remove("playing");
      return;
    }
    if (!film.getAttribute("src")) film.src = film.dataset.src;
    film.play().catch(() => film.classList.remove("playing"));
  }
  function setPortal(next) {
    opened = next;
    toggle.setAttribute("aria-pressed", String(next));
    toggle.setAttribute("aria-label", next ? "Close the moon view and see Ketchikan" : "Launch the little rocket to see the moon");
    portal.hidden = !next;
    room.dataset.windowView = next ? "moon" : "ketchikan";
    if (!next) {
      film.pause();
      film.classList.remove("playing");
      if (film.readyState) film.currentTime = 0;
      return;
    }
    playback();
  }

  toggle.hidden = false;
  toggle.addEventListener("click", () => setPortal(!opened));
  toggle.addEventListener("keydown", e => { if (e.key === "Escape" && opened) setPortal(false); });
  film.addEventListener("playing", () => {
    if (!opened || reduced.matches || document.hidden) film.pause();
    else film.classList.add("playing");
  });
  film.addEventListener("error", () => film.classList.remove("playing"));
  reduced.addEventListener("change", playback);
  document.addEventListener("visibilitychange", () => {
    playback();
    if (!document.hidden) { render(); readWeather(); }
  });

  try { observed = JSON.parse(sessionStorage.getItem("workshop-weather-pakt") || "null"); } catch {}
  render();
  readWeather();
  setInterval(() => { if (!document.hidden) { render(); readWeather(); } }, 60000);
})();
