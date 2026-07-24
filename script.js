const WMO = {
  0: { label: 'Clear Sky', sunny: true },
  1: { label: 'Mainly Clear', sunny: true },
  2: { label: 'Partly Cloudy', sunny: true },
  3: { label: 'Overcast', sunny: false },
  45: { label: 'Foggy', sunny: false },
  48: { label: 'Foggy', sunny: false },
  51: { label: 'Light Drizzle', sunny: false },
  53: { label: 'Drizzle', sunny: false },
  55: { label: 'Heavy Drizzle', sunny: false },
  61: { label: 'Light Rain', sunny: false },
  63: { label: 'Rain', sunny: false },
  65: { label: 'Heavy Rain', sunny: false },
  71: { label: 'Light Snow', sunny: false },
  73: { label: 'Snow', sunny: false },
  75: { label: 'Heavy Snow', sunny: false },
  80: { label: 'Rain Showers', sunny: false },
  81: { label: 'Rain Showers', sunny: false },
  82: { label: 'Heavy Showers', sunny: false },
  95: { label: 'Thunderstorm', sunny: false },
  96: { label: 'Thunderstorm', sunny: false },
  99: { label: 'Thunderstorm', sunny: false },
};

const LOCATIONS = {
  perth: { label: 'Perth, Western Australia', lat: -31.9523, lon: 115.8613, timezone: 'Australia/Perth' },
  iisalmi: { label: 'Iisalmi, Finland', lat: 63.5561, lon: 27.1908, timezone: 'Europe/Helsinki' },
};

const state = {
  location: 'perth',
  unit: 'C',
  weather: null,
  loadError: false,
  lastFetched: null,
};

function fmt(celsius) {
  if (celsius == null) return '--';
  const v = state.unit === 'C' ? celsius : celsius * 9 / 5 + 32;
  return Math.round(v);
}

async function fetchWeather() {
  const loc = LOCATIONS[state.location];
  const fetchedFor = state.location;
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${loc.lat}&longitude=${loc.lon}`
      + '&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code,uv_index'
      + '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,wind_speed_10m_max'
      + `&timezone=${encodeURIComponent(loc.timezone)}&forecast_days=5`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('bad response');
    const data = await res.json();
    if (fetchedFor !== state.location) return; // location changed while in flight
    state.weather = data;
    state.loadError = false;
    state.lastFetched = new Date();
  } catch (e) {
    if (fetchedFor !== state.location) return;
    state.loadError = true;
  }
  render();
}

function renderClock() {
  const now = new Date();
  const tz = LOCATIONS[state.location].timezone;
  const local = new Date(now.toLocaleString('en-US', { timeZone: tz }));
  document.getElementById('timeStr').textContent =
    local.toLocaleTimeString('en-AU', { hour: 'numeric', minute: '2-digit', hour12: true });
  document.getElementById('dateStr').textContent =
    local.toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'long' });
}

function setIcon(sunnyEl, cloudyEl, isSunny) {
  sunnyEl.style.display = isSunny ? '' : 'none';
  cloudyEl.style.display = isSunny ? 'none' : '';
}

function render() {
  const w = state.weather;
  const cur = w && w.current;
  const daily = w && w.daily;

  const code = cur ? cur.weather_code : 0;
  const wmo = WMO[code] || { label: 'Clear', sunny: true };

  const tempC = cur ? cur.temperature_2m : null;
  const feelsC = cur ? cur.apparent_temperature : null;
  const humidity = cur ? Math.round(cur.relative_humidity_2m) : '--';
  const windKmh = cur ? Math.round(cur.wind_speed_10m) : null;
  const uv = cur && cur.uv_index != null ? Math.round(cur.uv_index) : '--';

  let highC = null, lowC = null;
  document.getElementById('unitLabel').textContent = '°' + state.unit;
  document.getElementById('tempDisplay').textContent = fmt(tempC);
  document.getElementById('feelsDisplay').textContent = fmt(feelsC);
  document.getElementById('condition').textContent = wmo.label;
  document.getElementById('humidity').textContent = humidity;
  document.getElementById('uv').textContent = uv;
  document.getElementById('windDisplay').textContent = windKmh != null ? windKmh + ' km/h' : '--';

  setIcon(document.getElementById('iconSunny'), document.getElementById('iconCloudy'), wmo.sunny);

  const forecastEl = document.getElementById('forecast');
  forecastEl.innerHTML = '';
  if (daily && daily.time) {
    highC = daily.temperature_2m_max[0];
    lowC = daily.temperature_2m_min[0];

    const tpl = document.getElementById('forecastDayTemplate');
    daily.time.forEach((t, i) => {
      const d = new Date(t + 'T00:00:00');
      const info = WMO[daily.weather_code[i]] || { sunny: true };
      const node = tpl.content.cloneNode(true);
      node.querySelector('.day-label').textContent =
        d.toLocaleDateString('en-AU', { weekday: 'short' });
      setIcon(node.querySelector('.day-sunny'), node.querySelector('.day-cloudy'), info.sunny);
      node.querySelector('.day-hi').textContent = fmt(daily.temperature_2m_max[i]) + '°';
      node.querySelector('.day-lo').textContent = fmt(daily.temperature_2m_min[i]) + '°';
      node.querySelector('.day-precip-val').textContent =
        Math.round((daily.precipitation_sum[i] || 0) * 10) / 10;
      node.querySelector('.day-wind-val').textContent =
        Math.round(daily.wind_speed_10m_max[i]) + ' km/h';
      forecastEl.appendChild(node);
    });
  }

  document.getElementById('highDisplay').textContent = fmt(highC);
  document.getElementById('lowDisplay').textContent = fmt(lowC);

  const statusEl = document.getElementById('statusLine');
  statusEl.textContent = state.loadError && !w
    ? "Couldn't reach the weather service — showing last known data"
    : (state.lastFetched
      ? 'Updated ' + state.lastFetched.toLocaleTimeString('en-AU', { hour: 'numeric', minute: '2-digit' })
      : 'Fetching current conditions…');
}

document.getElementById('tempToggle').addEventListener('click', () => {
  state.unit = state.unit === 'C' ? 'F' : 'C';
  render();
});

document.getElementById('locationSelect').addEventListener('change', (e) => {
  state.location = e.target.value;
  state.weather = null;
  state.loadError = false;
  state.lastFetched = null;
  renderClock();
  render();
  fetchWeather();
});

renderClock();
setInterval(renderClock, 1000);
fetchWeather();
setInterval(fetchWeather, 60 * 1000);

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  });
}
