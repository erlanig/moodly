/* ═══════════════════════════════════════
   MOODLY — weather.js
   iOS-style Weather, UV Index & Air Quality (AQI)
   Data source: Open-Meteo Forecast & Air Quality API (no API key)
   ═══════════════════════════════════════ */

const LOC_KEY = 'moodly_weather_loc_v1';
const CACHE_KEY = 'moodly_weather_cache_v1';
const CACHE_TTL_MS = 20 * 60 * 1000; // 20 minutes

const DEFAULT_LOC = {
  name: 'Bandung',
  admin: 'Jawa Barat',
  lat: -6.9175,
  lon: 107.6191
};

const QUICK_CITIES = [
  { name: 'Bandung', admin: 'Jawa Barat', lat: -6.9175, lon: 107.6191 },
  { name: 'Jakarta', admin: 'DKI Jakarta', lat: -6.2088, lon: 106.8456 },
  { name: 'Yogyakarta', admin: 'DI Yogyakarta', lat: -7.7956, lon: 110.3695 },
  { name: 'Semarang', admin: 'Jawa Tengah', lat: -6.9667, lon: 110.4167 },
  { name: 'Surabaya', admin: 'Jawa Timur', lat: -7.2575, lon: 112.7521 },
  { name: 'Denpasar', admin: 'Bali', lat: -8.6705, lon: 115.2126 }
];

let weatherState = {
  loading: true,
  error: null,
  loc: loadSavedLoc(),
  data: null,
  showLocPicker: false,
  searchResults: [],
  searchingLoc: false
};

function loadSavedLoc() {
  try {
    const raw = localStorage.getItem(LOC_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.lat === 'number' && typeof parsed.lon === 'number') {
        return parsed;
      }
    }
  } catch {}
  return { ...DEFAULT_LOC };
}

function saveLoc(loc) {
  weatherState.loc = loc;
  try { localStorage.setItem(LOC_KEY, JSON.stringify(loc)); } catch {}
}

function loadCache(lat, lon) {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const c = JSON.parse(raw);
    if (!c || !c.ts || !c.data) return null;
    const sameCoords = Math.abs(c.lat - lat) < 0.02 && Math.abs(c.lon - lon) < 0.02;
    if (sameCoords && (Date.now() - c.ts) < CACHE_TTL_MS) {
      return c.data;
    }
  } catch {}
  return null;
}

function saveCache(lat, lon, data) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({
      lat, lon, ts: Date.now(), data
    }));
  } catch {}
}

/* ─── WMO WEATHER CODES (INDONESIAN) ─── */
function decodeWmo(code, isDay = 1) {
  const c = Number(code);
  if (c === 0) return { label: isDay ? 'Cerah' : 'Cerah malam', icon: isDay ? 'sun' : 'moon' };
  if (c === 1) return { label: isDay ? 'Cerah berawan' : 'Berawan tipis', icon: isDay ? 'partly' : 'moon' };
  if (c === 2) return { label: 'Berawan sebagian', icon: isDay ? 'partly' : 'cloud' };
  if (c === 3) return { label: 'Mendung', icon: 'cloud' };
  if (c === 45 || c === 48) return { label: 'Berkabut', icon: 'fog' };
  if (c >= 51 && c <= 57) return { label: 'Gerimis', icon: 'rain' };
  if (c >= 61 && c <= 67) return { label: c >= 65 ? 'Hujan deras' : 'Hujan ringan', icon: 'rain' };
  if (c >= 80 && c <= 82) return { label: 'Hujan lokal', icon: 'rain' };
  if (c >= 95) return { label: 'Hujan petir', icon: 'storm' };
  return { label: 'Berawan', icon: 'cloud' };
}

/* ─── MINIMALIST iOS-STYLE WEATHER SVGS ─── */
function getWeatherSvg(kind, size = 28) {
  const s = `width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true"`;
  if (kind === 'sun') {
    return `<svg ${s}>
      <circle cx="12" cy="12" r="4.5" fill="#FF9500"/>
      <path d="M12 2.5v2.2M12 19.3v2.2M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6" stroke="#FF9500" stroke-width="1.9" stroke-linecap="round"/>
    </svg>`;
  }
  if (kind === 'moon') {
    return `<svg ${s}>
      <path d="M19.5 14.5A7.5 7.5 0 0 1 9.5 4.5a7.5 7.5 0 1 0 10 10z" fill="#5856D6"/>
    </svg>`;
  }
  if (kind === 'partly') {
    return `<svg ${s}>
      <circle cx="15.5" cy="8.5" r="3.5" fill="#FF9500"/>
      <path d="M15.5 2.8v1.4M21.2 8.5h-1.4M19.5 4.5l-1 1M11.5 4.5l1 1" stroke="#FF9500" stroke-width="1.6" stroke-linecap="round"/>
      <path d="M7.5 18.5h8.8a3.2 3.2 0 0 0 .4-6.38A4.6 4.6 0 0 0 7.7 11a3.6 3.6 0 0 0-.2 7.5z" fill="#AEAEB2"/>
    </svg>`;
  }
  if (kind === 'rain') {
    return `<svg ${s}>
      <path d="M7 15h9.5a3 3 0 0 0 .4-5.97A4.5 4.5 0 0 0 8.1 8a3.5 3.5 0 0 0-1.1 7z" fill="#8E8E93"/>
      <path d="M8.5 17.5l-1 2.8M12.5 17.5l-1 2.8M16.5 17.5l-1 2.8" stroke="#007AFF" stroke-width="1.8" stroke-linecap="round"/>
    </svg>`;
  }
  if (kind === 'storm') {
    return `<svg ${s}>
      <path d="M7 14.5h9.5a3 3 0 0 0 .4-5.97A4.5 4.5 0 0 0 8.1 7.5a3.5 3.5 0 0 0-1.1 7z" fill="#636366"/>
      <path d="M12.5 14.5l-2 4h2.2l-1 3.2 3.6-4.7h-2.2l1-2.5z" fill="#FF9500"/>
    </svg>`;
  }
  if (kind === 'fog') {
    return `<svg ${s}>
      <path d="M5 10h14M4 14h16M6 18h12" stroke="#8E8E93" stroke-width="2" stroke-linecap="round"/>
    </svg>`;
  }
  return `<svg ${s}>
    <path d="M7 17.5h9.5a3.2 3.2 0 0 0 .4-6.38A4.8 4.8 0 0 0 7.6 10a3.7 3.7 0 0 0-.6 7.5z" fill="#AEAEB2"/>
  </svg>`;
}

/* ─── UV INDEX & AQI CLASSIFIERS ─── */
function classifyUv(uv) {
  const v = Number(uv || 0);
  if (v < 3) return { level: 'Rendah', color: '#34C759', pct: Math.min(24, (v / 11) * 100), tip: 'Aman beraktivitas di luar ruangan.' };
  if (v < 6) return { level: 'Sedang', color: '#FFCC00', pct: Math.min(50, (v / 11) * 100), tip: 'Gunakan sunscreen bila keluar di siang hari.' };
  if (v < 8) return { level: 'Tinggi', color: '#FF9500', pct: Math.min(72, (v / 11) * 100), tip: 'Indeks UV tinggi, pakai sunscreen dan kacamata.' };
  if (v < 11) return { level: 'Sangat Tinggi', color: '#FF3B30', pct: Math.min(92, (v / 11) * 100), tip: 'Hindari paparan matahari langsung di jam puncak.' };
  return { level: 'Ekstrem', color: '#AF52DE', pct: 100, tip: 'Sebisa mungkin tetap di dalam ruangan saat siang.' };
}

function classifyAqi(aqi) {
  const v = Number(aqi || 0);
  if (v <= 50) return { level: 'Baik', color: '#34C759', pct: Math.max(8, Math.min(25, (v / 200) * 100)), tip: 'Udara bersih, nyaman untuk jalan santai di luar.' };
  if (v <= 100) return { level: 'Sedang', color: '#FFCC00', pct: Math.min(50, (v / 200) * 100), tip: 'Kualitas udara cukup baik untuk aktivitas harian.' };
  if (v <= 150) return { level: 'Sensitif', color: '#FF9500', pct: Math.min(75, (v / 200) * 100), tip: 'Kelompok sensitif sebaiknya pakai masker di luar.' };
  if (v <= 200) return { level: 'Tidak Sehat', color: '#FF3B30', pct: Math.min(92, (v / 200) * 100), tip: 'Kurangi aktivitas luar dan gunakan masker.' };
  return { level: 'Sangat Buruk', color: '#AF52DE', pct: 100, tip: 'Disarankan tetap di dalam ruangan.' };
}

function buildCareNote(data) {
  const cur = data.current;
  const todayRain = data.daily?.precipitation_probability_max?.[0] ?? 0;
  const uvMax = data.daily?.uv_index_max?.[0] ?? cur.uv_index ?? 0;
  const aqi = data.aqi?.us_aqi ?? 0;

  if (todayRain >= 60 || (cur.weather_code >= 51 && cur.weather_code <= 99)) {
    return `Peluang hujan hari ini ${Math.round(todayRain)}%. Siapkan payung dan minuman hangat ya.`;
  }
  if (aqi > 100) {
    return `Kualitas udara sedang kurang baik (AQI ${Math.round(aqi)}). Gunakan masker jika beraktivitas di luar.`;
  }
  if (uvMax >= 6) {
    return `Indeks UV hari ini mencapai ${uvMax.toFixed(1)} (${classifyUv(uvMax).level}). Jangan lupa pakai sunscreen.`;
  }
  if (cur.temperature_2m >= 31) {
    return `Cuaca cukup terik (${Math.round(cur.temperature_2m)}°C). Pastikan minum air yang cukup hari ini.`;
  }
  return `Cuaca dan udara hari ini cukup bersahabat. Waktu yang pas untuk sedikit udara segar.`;
}

/* ─── FETCH FROM OPEN-METEO ─── */
export async function fetchWeatherData(forceRefresh = false) {
  const { lat, lon } = weatherState.loc;

  if (!forceRefresh) {
    const cached = loadCache(lat, lon);
    if (cached) {
      weatherState.data = cached;
      weatherState.loading = false;
      weatherState.error = null;
      renderWeatherWidget();
      renderWeatherModal();
      return;
    }
  }

  weatherState.loading = true;
  weatherState.error = null;
  renderWeatherWidget();

  try {
    const forecastUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,uv_index,is_day&hourly=temperature_2m,weather_code,precipitation_probability,uv_index&daily=weather_code,temperature_2m_max,temperature_2m_min,uv_index_max,precipitation_probability_max,sunrise,sunset&timezone=auto&forecast_days=5`;
    const aqiUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=us_aqi,pm2_5,pm10&timezone=auto&forecast_days=1`;

    const [fRes, aRes] = await Promise.all([
      fetch(forecastUrl),
      fetch(aqiUrl).catch(() => null)
    ]);

    if (!fRes.ok) throw new Error('Layanan cuaca sedang tidak merespons');
    const fJson = await fRes.json();
    const aJson = aRes && aRes.ok ? await aRes.json() : null;

    const combined = {
      current: fJson.current || {},
      hourly: fJson.hourly || {},
      daily: fJson.daily || {},
      aqi: aJson?.current || { us_aqi: null, pm2_5: null, pm10: null },
      fetchedAt: Date.now()
    };

    saveCache(lat, lon, combined);
    weatherState.data = combined;
    weatherState.loading = false;
    weatherState.error = null;
  } catch (e) {
    weatherState.loading = false;
    weatherState.error = e.message || 'Gagal memuat data cuaca.';
  }

  renderWeatherWidget();
  renderWeatherModal();
}

/* ─── RENDER HOME WIDGET (CLEAN iOS GROUPED CARD) ─── */
export function renderWeatherWidget() {
  const wrap = document.getElementById('weather-widget-wrap');
  if (!wrap) return;

  if (weatherState.loading && !weatherState.data) {
    wrap.innerHTML = `
      <div class="wx-card wx-loading">
        <div class="wx-load-txt">Memuat prakiraan cuaca, UV, dan kualitas udara...</div>
      </div>
    `;
    return;
  }

  if (weatherState.error && !weatherState.data) {
    wrap.innerHTML = `
      <div class="wx-card wx-error">
        <div class="wx-err-txt">Tidak dapat memuat prakiraan cuaca saat ini.</div>
        <button type="button" class="wx-retry-btn" onclick="window._refreshWeather(true)">Coba Lagi</button>
      </div>
    `;
    return;
  }

  const d = weatherState.data;
  if (!d) return;

  const cur = d.current;
  const wmo = decodeWmo(cur.weather_code, cur.is_day);
  const temp = Math.round(cur.temperature_2m ?? 0);
  const tMax = Math.round(d.daily?.temperature_2m_max?.[0] ?? temp);
  const tMin = Math.round(d.daily?.temperature_2m_min?.[0] ?? temp);
  const uvVal = Number(cur.uv_index ?? 0);
  const uvInfo = classifyUv(uvVal);
  const aqiVal = d.aqi?.us_aqi;
  const aqiInfo = aqiVal != null ? classifyAqi(aqiVal) : { level: '-', color: '#8E8E93', pct: 0 };
  const rainPct = Math.round(d.daily?.precipitation_probability_max?.[0] ?? 0);
  const note = buildCareNote(d);

  wrap.innerHTML = `
    <button type="button" class="wx-card" onclick="window._openWeatherModal()" aria-label="Buka detail prakiraan cuaca ${weatherState.loc.name}">
      <div class="wx-top">
        <div class="wx-loc-col">
          <div class="wx-loc-row">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="3 11 22 2 13 21 11 13 3 11"/></svg>
            <span class="wx-loc-name">${weatherState.loc.name}</span>
          </div>
          <div class="wx-cond">${wmo.label}</div>
          <div class="wx-hl">T: ${tMax}° · R: ${tMin}°</div>
        </div>
        <div class="wx-temp-col">
          ${getWeatherSvg(wmo.icon, 34)}
          <div class="wx-temp">${temp}°</div>
        </div>
      </div>

      <div class="wx-metrics">
        <div class="wx-metric">
          <div class="wx-m-lbl">Indeks UV</div>
          <div class="wx-m-val">${uvVal.toFixed(1)} <span class="wx-m-sub">${uvInfo.level}</span></div>
          <div class="wx-bar-track"><span class="wx-bar-fill" style="width:${Math.max(10, uvInfo.pct)}%;background:${uvInfo.color}"></span></div>
        </div>
        <div class="wx-metric">
          <div class="wx-m-lbl">Udara (AQI)</div>
          <div class="wx-m-val">${aqiVal != null ? Math.round(aqiVal) : '-'} <span class="wx-m-sub">${aqiInfo.level}</span></div>
          <div class="wx-bar-track"><span class="wx-bar-fill" style="width:${Math.max(10, aqiInfo.pct)}%;background:${aqiInfo.color}"></span></div>
        </div>
        <div class="wx-metric">
          <div class="wx-m-lbl">Hujan</div>
          <div class="wx-m-val">${rainPct}%</div>
          <div class="wx-m-hint">Lembap ${Math.round(cur.relative_humidity_2m ?? 0)}%</div>
        </div>
      </div>

      <div class="wx-care-note">
        <span>${note}</span>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>
      </div>
    </button>
  `;
}

/* ─── RENDER DETAIL BOTTOM SHEET MODAL ─── */
function renderWeatherModal() {
  const body = document.getElementById('wx-modal-body');
  const titleEl = document.getElementById('wx-modal-city');
  const subEl = document.getElementById('wx-modal-sub');
  if (!body) return;

  if (titleEl) titleEl.textContent = weatherState.loc.name;
  if (subEl) subEl.textContent = weatherState.loc.admin || 'Prakiraan Cuaca & Udara';

  if (weatherState.showLocPicker) {
    renderLocationPicker(body);
    return;
  }

  const d = weatherState.data;
  if (!d) {
    body.innerHTML = `<div class="wx-modal-empty">Memuat data prakiraan...</div>`;
    return;
  }

  const cur = d.current;
  const wmo = decodeWmo(cur.weather_code, cur.is_day);
  const uvVal = Number(cur.uv_index ?? 0);
  const uvMax = Number(d.daily?.uv_index_max?.[0] ?? uvVal);
  const uvInfo = classifyUv(uvVal);
  const aqiVal = d.aqi?.us_aqi;
  const aqiInfo = aqiVal != null ? classifyAqi(aqiVal) : { level: 'Tidak tersedia', color: '#8E8E93', pct: 0, tip: 'Data kualitas udara belum tersedia.' };

  // Build next 12 hours from current hour
  const nowHourIso = new Date().toISOString().slice(0, 13);
  const times = d.hourly?.time || [];
  let startIdx = times.findIndex(t => t.slice(0, 13) >= nowHourIso);
  if (startIdx < 0) startIdx = 0;

  const hourlyHtml = times.slice(startIdx, startIdx + 12).map((t, i) => {
    const idx = startIdx + i;
    const hr = i === 0 ? 'Kini' : t.slice(11, 16);
    const hTemp = Math.round(d.hourly.temperature_2m?.[idx] ?? 0);
    const hCode = d.hourly.weather_code?.[idx] ?? 0;
    const hRain = Math.round(d.hourly.precipitation_probability?.[idx] ?? 0);
    const hrNum = Number(t.slice(11, 13));
    const hWmo = decodeWmo(hCode, hrNum >= 6 && hrNum < 18 ? 1 : 0);
    return `
      <div class="wx-hr-item ${i === 0 ? 'now' : ''}">
        <div class="wx-hr-time">${hr}</div>
        ${getWeatherSvg(hWmo.icon, 22)}
        <div class="wx-hr-temp">${hTemp}°</div>
        <div class="wx-hr-rain">${hRain >= 20 ? `${hRain}%` : ''}</div>
      </div>
    `;
  }).join('');

  // Build 5-day forecast
  const dayNames = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
  const dTimes = d.daily?.time || [];
  const allMin = Math.min(...(d.daily?.temperature_2m_min || [18]));
  const allMax = Math.max(...(d.daily?.temperature_2m_max || [32]));
  const span = Math.max(1, allMax - allMin);

  const dailyHtml = dTimes.map((t, idx) => {
    const dt = new Date(t + 'T00:00:00');
    const lbl = idx === 0 ? 'Hari ini' : dayNames[dt.getDay()];
    const minT = Math.round(d.daily.temperature_2m_min?.[idx] ?? 0);
    const maxT = Math.round(d.daily.temperature_2m_max?.[idx] ?? 0);
    const rain = Math.round(d.daily.precipitation_probability_max?.[idx] ?? 0);
    const dWmo = decodeWmo(d.daily.weather_code?.[idx] ?? 0, 1);
    const leftPct = ((minT - allMin) / span) * 100;
    const widthPct = Math.max(12, ((maxT - minT) / span) * 100);
    return `
      <div class="wx-day-row">
        <div class="wx-day-lbl">${lbl}</div>
        <div class="wx-day-ic">
          ${getWeatherSvg(dWmo.icon, 20)}
          ${rain >= 25 ? `<span class="wx-day-rain">${rain}%</span>` : ''}
        </div>
        <div class="wx-day-temps">
          <span class="wx-day-min">${minT}°</span>
          <div class="wx-day-bar"><span class="wx-day-bar-fill" style="left:${leftPct}%;width:${widthPct}%"></span></div>
          <span class="wx-day-max">${maxT}°</span>
        </div>
      </div>
    `;
  }).join('');

  const sunrise = d.daily?.sunrise?.[0]?.slice(11, 16) || '-';
  const sunset = d.daily?.sunset?.[0]?.slice(11, 16) || '-';

  body.innerHTML = `
    <div class="wx-hero-detail">
      <div class="wx-hero-left">
        <div class="wx-hero-temp">${Math.round(cur.temperature_2m ?? 0)}°</div>
        <div class="wx-hero-cond">${wmo.label}</div>
        <div class="wx-hero-feel">Terasa seperti ${Math.round(cur.apparent_temperature ?? cur.temperature_2m ?? 0)}° · Angin ${Math.round(cur.wind_speed_10m ?? 0)} km/j</div>
      </div>
      ${getWeatherSvg(wmo.icon, 52)}
    </div>

    <div class="wx-section-lbl">Prakiraan Per Jam</div>
    <div class="wx-hourly-strip">${hourlyHtml}</div>

    <div class="wx-detail-grid">
      <div class="wx-detail-card">
        <div class="wx-dc-k">Indeks UV</div>
        <div class="wx-dc-v">${uvVal.toFixed(1)}</div>
        <div class="wx-dc-lvl" style="color:${uvInfo.color}">${uvInfo.level}</div>
        <div class="wx-bar-track lg"><span class="wx-bar-fill" style="width:${Math.max(8, uvInfo.pct)}%;background:${uvInfo.color}"></span></div>
        <div class="wx-dc-sub">Puncak hari ini ${uvMax.toFixed(1)}. ${uvInfo.tip}</div>
      </div>

      <div class="wx-detail-card">
        <div class="wx-dc-k">Kualitas Udara</div>
        <div class="wx-dc-v">${aqiVal != null ? Math.round(aqiVal) : '-'}</div>
        <div class="wx-dc-lvl" style="color:${aqiInfo.color}">${aqiInfo.level}</div>
        <div class="wx-bar-track lg"><span class="wx-bar-fill" style="width:${Math.max(8, aqiInfo.pct)}%;background:${aqiInfo.color}"></span></div>
        <div class="wx-dc-sub">PM2.5: ${d.aqi?.pm2_5 != null ? d.aqi.pm2_5.toFixed(1) : '-'} µg/m³ · PM10: ${d.aqi?.pm10 != null ? d.aqi.pm10.toFixed(1) : '-'}</div>
      </div>
    </div>

    <div class="wx-sun-strip">
      <div><span class="wx-sun-k">Matahari Terbit</span><strong>${sunrise}</strong></div>
      <div class="wx-sun-div"></div>
      <div><span class="wx-sun-k">Matahari Terbenam</span><strong>${sunset}</strong></div>
    </div>

    <div class="wx-section-lbl">Prakiraan 5 Hari</div>
    <div class="wx-days-card">${dailyHtml}</div>
  `;
}

function renderLocationPicker(body) {
  const resultsHtml = weatherState.searchingLoc
    ? `<div class="wx-loc-hint">Mencari kota...</div>`
    : weatherState.searchResults.length
      ? weatherState.searchResults.map((r, i) => `
          <button type="button" class="wx-city-btn" onclick="window._pickWeatherSearch(${i})">
            <span>${r.name}</span>
            <small>${[r.admin1, r.country].filter(Boolean).join(', ')}</small>
          </button>
        `).join('')
      : '';

  body.innerHTML = `
    <div class="wx-loc-panel">
      <button type="button" class="wx-gps-btn" onclick="window._useGpsWeather()">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="3 11 22 2 13 21 11 13 3 11"/></svg>
        Gunakan Lokasi Saat Ini (GPS)
      </button>

      <div class="wx-loc-search-row">
        <label for="wx-city-input" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0)">Cari nama kota</label>
        <input type="text" id="wx-city-input" class="wx-city-input" placeholder="Cari nama kota..." onkeydown="if(event.key==='Enter')window._searchWeatherCity()">
        <button type="button" class="wx-search-go" onclick="window._searchWeatherCity()">Cari</button>
      </div>

      ${resultsHtml ? `<div class="wx-city-list">${resultsHtml}</div>` : ''}

      <div class="wx-section-lbl" style="margin-top:14px">Kota Populer</div>
      <div class="wx-city-chips">
        ${QUICK_CITIES.map((c, idx) => `
          <button type="button" class="wx-city-chip ${c.name === weatherState.loc.name ? 'active' : ''}" onclick="window._pickQuickCity(${idx})">${c.name}</button>
        `).join('')}
      </div>
    </div>
  `;
}

/* ─── INTERACTIVE ACTIONS ─── */
export function openWeatherModal() {
  weatherState.showLocPicker = false;
  const modal = document.getElementById('weather-modal');
  if (modal) {
    modal.classList.add('open');
    renderWeatherModal();
  }
}

export function closeWeatherModal() {
  const modal = document.getElementById('weather-modal');
  if (modal) modal.classList.remove('open');
  weatherState.showLocPicker = false;
}

export function toggleWeatherLocPicker() {
  weatherState.showLocPicker = !weatherState.showLocPicker;
  weatherState.searchResults = [];
  renderWeatherModal();
}

export async function searchWeatherCity() {
  const inp = document.getElementById('wx-city-input');
  const q = (inp?.value || '').trim();
  if (!q) return;
  weatherState.searchingLoc = true;
  renderWeatherModal();
  try {
    const res = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=5&language=id&format=json`);
    const json = await res.json();
    weatherState.searchResults = json.results || [];
    if (!weatherState.searchResults.length && window._moodlyToast) {
      window._moodlyToast('Kota tidak ditemukan.');
    }
  } catch {
    if (window._moodlyToast) window._moodlyToast('Gagal mencari kota.');
  }
  weatherState.searchingLoc = false;
  renderWeatherModal();
}

export function pickWeatherSearch(idx) {
  const r = weatherState.searchResults[idx];
  if (!r) return;
  saveLoc({ name: r.name, admin: r.admin1 || r.country || '', lat: r.latitude, lon: r.longitude });
  weatherState.showLocPicker = false;
  fetchWeatherData(true);
}

export function pickQuickCity(idx) {
  const c = QUICK_CITIES[idx];
  if (!c) return;
  saveLoc({ ...c });
  weatherState.showLocPicker = false;
  fetchWeatherData(true);
}

export function useGpsWeather() {
  if (!navigator.geolocation) {
    if (window._moodlyToast) window._moodlyToast('Browser tidak mendukung GPS.');
    return;
  }
  if (window._moodlyToast) window._moodlyToast('Mendeteksi lokasimu...');
  navigator.geolocation.getCurrentPosition(
    async (pos) => {
      const lat = pos.coords.latitude;
      const lon = pos.coords.longitude;
      let name = 'Lokasimu';
      let admin = '';
      try {
        const res = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=id`);
        if (res.ok) {
          const g = await res.json();
          name = g.city || g.locality || g.principalSubdivision || 'Lokasimu';
          admin = g.principalSubdivision || '';
        }
      } catch {}
      saveLoc({ name, admin, lat, lon });
      weatherState.showLocPicker = false;
      fetchWeatherData(true);
    },
    () => {
      if (window._moodlyToast) window._moodlyToast('Izin lokasi ditolak. Pilih kota secara manual.');
    },
    { timeout: 8000 }
  );
}

export function initWeather() {
  window._openWeatherModal = openWeatherModal;
  window._closeWeatherModal = closeWeatherModal;
  window._toggleWeatherLoc = toggleWeatherLocPicker;
  window._refreshWeather = (force) => fetchWeatherData(!!force);
  window._searchWeatherCity = searchWeatherCity;
  window._pickWeatherSearch = pickWeatherSearch;
  window._pickQuickCity = pickQuickCity;
  window._useGpsWeather = useGpsWeather;

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeWeatherModal();
  });

  renderWeatherWidget();
  fetchWeatherData(false);
}
