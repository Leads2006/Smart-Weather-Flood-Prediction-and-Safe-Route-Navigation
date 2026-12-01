const express = require('express');
const path = require('path');
const fs = require('fs');
const http = require('http');
const https = require('https');
const { spawn } = require('child_process');
const sqlite3 = require('sqlite3').verbose();
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;
const OPENWEATHER_API_KEY = (process.env.OPENWEATHER_API_KEY || process.env.WEATHER_API_KEY || '').trim();
const CARTO_API_KEY = (process.env.CARTO_API_KEY || '').trim();

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use('/static', express.static(path.join(__dirname, 'static')));

// Load preset Indian & global city coordinates
let CITIES_DB = {};
try {
  CITIES_DB = JSON.parse(fs.readFileSync(path.join(__dirname, 'data', 'cities.json'), 'utf8'));
} catch (e) {
  CITIES_DB = { Coimbatore: { lat: 11.0168, lon: 76.9558, state: 'Tamil Nadu' } };
}

function findPresetCity(name) {
  if (!name) return null;
  const key = Object.keys(CITIES_DB).find(k => k.toLowerCase() === String(name).trim().toLowerCase());
  return key ? { name: key, ...CITIES_DB[key] } : null;
}

// SQLite Database Setup
const DB_PATH = path.join(__dirname, 'data', 'history.db');
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
const db = new sqlite3.Database(DB_PATH);

db.serialize(() => {
  db.run(`
    CREATE TABLE IF NOT EXISTS predictions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      timestamp TEXT NOT NULL,
      location TEXT NOT NULL,
      lat REAL,
      lon REAL,
      temperature REAL,
      humidity REAL,
      rainfall REAL,
      wind_speed REAL,
      pressure REAL,
      weather_condition TEXT,
      risk_level TEXT NOT NULL,
      probability REAL NOT NULL,
      confidence REAL NOT NULL,
      reason TEXT,
      recommendation TEXT
    );
  `);
});

/* ==========================================================================
   Persistent Python Scikit-Learn Random Forest ML Worker Bridge
   ========================================================================== */
class PythonMlBridge {
  constructor() {
    this.proc = null;
    this.ready = false;
    this.buffer = '';
    this.nextId = 1;
    this.pending = new Map();
    this.readyWaiters = [];
    this.cachedInfo = null;
  }

  start() {
    if (this.proc) return;
    const workerPath = path.join(__dirname, 'ml_worker.py');
    const pythonCmd = process.env.PYTHON_BIN || 'python';

    this.proc = spawn(pythonCmd, ['-u', workerPath], {
      cwd: __dirname,
      stdio: ['pipe', 'pipe', 'pipe']
    });

    this.proc.stdout.on('data', (chunk) => {
      this.buffer += chunk.toString('utf8');
      let newlineIdx;
      while ((newlineIdx = this.buffer.indexOf('\n')) !== -1) {
        const line = this.buffer.slice(0, newlineIdx).trim();
        this.buffer = this.buffer.slice(newlineIdx + 1);
        if (!line) continue;
        try {
          const msg = JSON.parse(line);
          if (msg.ready) {
            this.ready = true;
            this.cachedInfo = msg.info || null;
            this.readyWaiters.forEach(resolve => resolve());
            this.readyWaiters = [];
            continue;
          }
          const req = this.pending.get(msg.id);
          if (req) {
            clearTimeout(req.timer);
            this.pending.delete(msg.id);
            if (msg.ok) req.resolve(msg.result);
            else req.reject(new Error(msg.error || 'ML worker error'));
          }
        } catch (err) {
          // Ignore non-JSON stdout noise
        }
      }
    });

    this.proc.stderr.on('data', (chunk) => {
      const text = chunk.toString('utf8').trim();
      if (text) console.error('[ML Worker stderr]:', text);
    });

    this.proc.on('exit', () => {
      this.ready = false;
      this.proc = null;
      for (const [, req] of this.pending.entries()) {
        clearTimeout(req.timer);
        req.reject(new Error('ML worker exited unexpectedly'));
      }
      this.pending.clear();
    });
  }

  ensureReady(timeoutMs = 15000) {
    this.start();
    if (this.ready) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error('ML worker startup timeout'));
      }, timeoutMs);
      this.readyWaiters.push(() => {
        clearTimeout(timer);
        resolve();
      });
    });
  }

  async request(action, payload, timeoutMs = 10000) {
    await this.ensureReady();
    return new Promise((resolve, reject) => {
      const id = this.nextId++;
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`ML worker request timeout (${action})`));
      }, timeoutMs);

      this.pending.set(id, { resolve, reject, timer });
      try {
        this.proc.stdin.write(JSON.stringify({ id, action, payload }) + '\n');
      } catch (err) {
        clearTimeout(timer);
        this.pending.delete(id);
        reject(err);
      }
    });
  }

  stop() {
    if (this.proc) {
      try {
        this.proc.kill();
      } catch (e) {}
      this.proc = null;
    }
  }
}

const mlBridge = new PythonMlBridge();
mlBridge.start();

// Fallback deterministic estimator only if Python ML worker cannot be reached
function fallbackPredict(params) {
  const rainfall = parseFloat(params.rainfall ?? params.rainfall_mm ?? 0.0) || 0;
  const temp = parseFloat(params.temperature ?? params.temperature_c ?? 28.0) || 28.0;
  const humidity = parseFloat(params.humidity ?? params.humidity_pct ?? 65.0) || 65.0;
  const pressure = parseFloat(params.pressure ?? params.pressure_hpa ?? 1012.0) || 1012.0;
  const wind = parseFloat(params.wind_speed ?? params.wind_speed_kmh ?? 12.0) || 12.0;
  const prevRainfall = parseFloat(params.previous_rainfall ?? (rainfall * 0.65)) || 0;
  const riverLevel = parseFloat(params.river_level ?? params.water_level_m ?? Math.max(0.2, rainfall * 0.018 + 0.35)) || 0.35;
  const soilMoisture = parseFloat(params.soil_moisture ?? Math.min(98.0, 30.0 + prevRainfall * 0.22 + rainfall * 0.15)) || 35.0;

  const score = (
    (rainfall / 45.0) * 0.32 +
    (prevRainfall / 55.0) * 0.22 +
    (riverLevel / 2.5) * 0.24 +
    (soilMoisture / 85.0) * 0.10 +
    ((1014 - pressure) / 22.0) * 0.07 +
    (wind / 40.0) * 0.05
  );
  const probability = Number((Math.min(0.99, Math.max(0.02, score)) * 100.0).toFixed(1));
  const tier = classifyRiskLevel(probability);
  return {
    flood: probability >= 50 ? 'Yes' : 'No',
    probability,
    risk_level: tier.risk_level,
    confidence: 88.0,
    badge_class: tier.badge_class,
    color: tier.color,
    reason: 'Fallback heuristic estimate (Python ML worker unavailable).',
    recommendation: generateAiRecommendation(tier.risk_level, rainfall, humidity, pressure, riverLevel),
    model_type: 'FallbackHeuristic',
    inputs: { rainfall, temperature: temp, humidity, pressure, wind_speed: wind, previous_rainfall: prevRainfall, river_level: riverLevel, soil_moisture: soilMoisture }
  };
}

async function runMlPrediction(payload) {
  try {
    return await mlBridge.request('predict', payload);
  } catch (err) {
    console.warn('Using fallback predictor:', err.message);
    return fallbackPredict(payload);
  }
}

async function runMlBatchPrediction(items) {
  try {
    return await mlBridge.request('batch_predict', items);
  } catch (err) {
    return items.map(item => fallbackPredict(item));
  }
}

/* ==========================================================================
   HTTP & Weather Telemetry Helpers
   ========================================================================== */
function httpGetJson(url, timeoutMs = 4500) {
  return new Promise((resolve) => {
    try {
      const client = url.startsWith('https') ? https : http;
      const req = client.get(url, { headers: { 'User-Agent': 'HydroAISentinel/2.0' }, timeout: timeoutMs }, (res) => {
        let data = '';
        res.on('data', chunk => { data += chunk; });
        res.on('end', () => {
          try {
            if (res.statusCode === 200) resolve(JSON.parse(data));
            else resolve(null);
          } catch (e) {
            resolve(null);
          }
        });
      });
      req.on('timeout', () => { req.destroy(); resolve(null); });
      req.on('error', () => resolve(null));
    } catch (e) {
      resolve(null);
    }
  });
}

function getWindDirectionStr(deg) {
  if (deg === undefined || deg === null || Number.isNaN(Number(deg))) return 'N/A';
  const directions = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  const val = Math.floor((Number(deg) / 22.5) + 0.5);
  return `${directions[val % 16]} (${Math.round(Number(deg))}°)`;
}

function formatUnixTime(unixTimestamp) {
  if (!unixTimestamp) return 'N/A';
  const date = new Date(unixTimestamp * 1000);
  return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
}

function formatIsoClock(isoStr) {
  if (!isoStr || typeof isoStr !== 'string') return '06:15 AM';
  const parts = isoStr.split('T');
  if (parts.length < 2) return isoStr;
  const [hhStr, mmStr] = parts[1].split(':');
  const hh = parseInt(hhStr, 10);
  const ampm = hh >= 12 ? 'PM' : 'AM';
  const hr12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${String(hr12).padStart(2, '0')}:${mmStr} ${ampm}`;
}

function getAqiDescription(aqiVal) {
  switch (parseInt(aqiVal, 10)) {
    case 1: return '1 - Good';
    case 2: return '2 - Fair';
    case 3: return '3 - Moderate';
    case 4: return '4 - Poor';
    case 5: return '5 - Very Poor';
    default: return '2 - Fair';
  }
}

function wmoCodeToWeather(code, isDay = 1) {
  const c = parseInt(code, 10);
  const suffix = isDay ? 'd' : 'n';
  if (c === 0) return { condition: 'Clear', description: 'Clear sky', icon: `01${suffix}` };
  if (c <= 2) return { condition: 'Partly Cloudy', description: 'Partly cloudy', icon: `02${suffix}` };
  if (c === 3) return { condition: 'Clouds', description: 'Overcast clouds', icon: `04${suffix}` };
  if (c === 45 || c === 48) return { condition: 'Mist', description: 'Fog / mist', icon: `50${suffix}` };
  if (c >= 51 && c <= 57) return { condition: 'Drizzle', description: 'Light drizzle', icon: `09${suffix}` };
  if ((c >= 61 && c <= 67) || (c >= 80 && c <= 82)) return { condition: 'Rain', description: c >= 65 || c === 82 ? 'Heavy rain' : 'Moderate rain', icon: `10${suffix}` };
  if (c >= 71 && c <= 77) return { condition: 'Snow', description: 'Snowfall', icon: `13${suffix}` };
  if (c >= 95) return { condition: 'Thunderstorm', description: 'Thunderstorm & heavy rain', icon: `11${suffix}` };
  return { condition: 'Partly Cloudy', description: 'Scattered clouds', icon: `02${suffix}` };
}

function classifyRiskLevel(probabilityPct) {
  if (probabilityPct < 20.0) return { risk_level: 'Very Low Risk', badge_class: 'risk-very-low', color: '#10b981' };
  if (probabilityPct < 40.0) return { risk_level: 'Low Risk', badge_class: 'risk-low', color: '#06b6d4' };
  if (probabilityPct < 60.0) return { risk_level: 'Moderate Risk', badge_class: 'risk-moderate', color: '#f59e0b' };
  if (probabilityPct < 80.0) return { risk_level: 'High Risk', badge_class: 'risk-high', color: '#f97316' };
  return { risk_level: 'Severe Risk', badge_class: 'risk-severe', color: '#ef4444' };
}

function generateAiRecommendation(riskLevel, rainfall, humidity, pressure, riverLevel) {
  if (riskLevel === 'Severe Risk' || riskLevel === 'High Risk') {
    return `Heavy rainfall (${rainfall} mm) and elevated river level (${riverLevel} m) with ${humidity}% humidity. Avoid low-lying areas immediately and monitor emergency flood alerts.`;
  }
  if (riskLevel === 'Moderate Risk') {
    return `Moderate rainfall (${rainfall} mm) and rising channel level (${riverLevel} m). Stay alert in flood-prone zones and monitor live updates.`;
  }
  return 'No immediate flood threat detected. Continue monitoring live weather telemetry.';
}

// Short TTL cache for rapid repeated queries (15s)
const weatherCache = new Map();
const WEATHER_CACHE_TTL_MS = 15000;

async function resolveCoordinates(queryParam, reqLat, reqLon) {
  if (reqLat !== null && reqLon !== null && !Number.isNaN(reqLat) && !Number.isNaN(reqLon)) {
    return { lat: reqLat, lon: reqLon, label: queryParam || `Location (${reqLat.toFixed(3)}, ${reqLon.toFixed(3)})` };
  }

  const preset = findPresetCity(queryParam);
  if (preset) {
    return { lat: preset.lat, lon: preset.lon, label: `${preset.name}, ${preset.state}` };
  }

  // Try Open-Meteo Geocoding API (no API key required)
  const omGeoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(queryParam)}&count=1&language=en&format=json`;
  const omGeo = await httpGetJson(omGeoUrl, 3500);
  if (omGeo && omGeo.results && omGeo.results.length > 0) {
    const r = omGeo.results[0];
    const region = [r.name, r.admin1, r.country_code].filter(Boolean).slice(0, 2).join(', ');
    return { lat: r.latitude, lon: r.longitude, label: region || queryParam };
  }

  // Try OpenWeatherMap Geocoding API if key configured
  if (OPENWEATHER_API_KEY) {
    const owmGeoUrl = `https://api.openweathermap.org/geo/1.0/direct?q=${encodeURIComponent(queryParam)}&limit=1&appid=${OPENWEATHER_API_KEY}`;
    const owmGeo = await httpGetJson(owmGeoUrl, 3500);
    if (owmGeo && owmGeo.length > 0) {
      const r = owmGeo[0];
      return { lat: r.lat, lon: r.lon, label: [r.name, r.state || r.country].filter(Boolean).join(', ') };
    }
  }

  // Default Coimbatore coordinates
  return { lat: 11.0168, lon: 76.9558, label: queryParam || 'Coimbatore, Tamil Nadu' };
}

async function fetchHydroEnrichment(lat, lon) {
  // Fetch past 24h precipitation + soil moisture + GloFAS river discharge in parallel
  const omHydroUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&hourly=precipitation,soil_moisture_0_to_7cm&past_days=1&forecast_days=1&timezone=auto`;
  const floodUrl = `https://flood-api.open-meteo.com/v1/flood?latitude=${lat}&longitude=${lon}&daily=river_discharge&forecast_days=1`;

  const [omHydro, floodData] = await Promise.all([
    httpGetJson(omHydroUrl, 3500),
    httpGetJson(floodUrl, 3500)
  ]);

  let prev24hRain = null;
  let soilMoisture = null;
  if (omHydro && omHydro.hourly) {
    const precip = omHydro.hourly.precipitation || [];
    if (precip.length > 0) {
      const pastSlice = precip.slice(0, Math.min(24, precip.length));
      prev24hRain = Number(pastSlice.reduce((s, v) => s + (Number(v) || 0), 0).toFixed(1));
    }
    const soilArr = omHydro.hourly.soil_moisture_0_to_7cm || [];
    const validSoil = soilArr.filter(v => v !== null && v !== undefined);
    if (validSoil.length > 0) {
      // Convert volumetric m³/m³ (typically 0.05..0.55) to saturation %
      const latestVol = Number(validSoil[validSoil.length - 1]);
      soilMoisture = Math.min(98, Math.max(12, Math.round((latestVol / 0.5) * 100)));
    }
  }

  let riverDischarge = null;
  let riverLevel = null;
  if (floodData && floodData.daily && Array.isArray(floodData.daily.river_discharge)) {
    const q = Number(floodData.daily.river_discharge[0]);
    if (!Number.isNaN(q) && q >= 0) {
      riverDischarge = Number(q.toFixed(2));
      // Stage-discharge empirical mapping: Q (m³/s) -> channel stage height (m)
      riverLevel = Number(Math.min(6.5, Math.max(0.25, 0.35 + Math.log10(q + 1) * 0.65)).toFixed(2));
    }
  }

  return { prev24hRain, soilMoisture, riverDischarge, riverLevel };
}

async function fetchLiveWeatherBundle({ city = 'Coimbatore', lat = null, lon = null, bypassCache = false } = {}) {
  const queryParam = String(city || 'Coimbatore').trim();
  const cacheKey = `${queryParam.toLowerCase()}|${lat ?? ''}|${lon ?? ''}`;
  const cached = weatherCache.get(cacheKey);
  if (!bypassCache && cached && (Date.now() - cached.ts) < WEATHER_CACHE_TTL_MS) {
    return cached.data;
  }

  const nowStr = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const fetchedAt = new Date().toISOString();

  // 1. Try OpenWeatherMap first when API key is available
  let owmData = null;
  if (OPENWEATHER_API_KEY) {
    let owmUrl = '';
    if (lat !== null && lon !== null && !Number.isNaN(lat) && !Number.isNaN(lon)) {
      owmUrl = `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&appid=${OPENWEATHER_API_KEY}&units=metric`;
    } else if (/^\d{6}$/.test(queryParam)) {
      owmUrl = `https://api.openweathermap.org/data/2.5/weather?zip=${queryParam},IN&appid=${OPENWEATHER_API_KEY}&units=metric`;
    } else {
      owmUrl = `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(queryParam)}&appid=${OPENWEATHER_API_KEY}&units=metric`;
    }

    owmData = await httpGetJson(owmUrl, 4000);
    if (!owmData && lat === null && lon === null) {
      const resolved = await resolveCoordinates(queryParam, null, null);
      owmUrl = `https://api.openweathermap.org/data/2.5/weather?lat=${resolved.lat}&lon=${resolved.lon}&appid=${OPENWEATHER_API_KEY}&units=metric`;
      owmData = await httpGetJson(owmUrl, 4000);
    }
  }

  if (owmData && owmData.main) {
    const rLat = owmData.coord ? owmData.coord.lat : (lat || 11.0168);
    const rLon = owmData.coord ? owmData.coord.lon : (lon || 76.9558);

    const [airData, hydro] = await Promise.all([
      httpGetJson(`https://api.openweathermap.org/data/2.5/air_pollution?lat=${rLat}&lon=${rLon}&appid=${OPENWEATHER_API_KEY}`, 3000),
      fetchHydroEnrichment(rLat, rLon)
    ]);

    const aqiRaw = (airData && airData.list && airData.list.length > 0) ? airData.list[0].main.aqi : 2;
    const temp = Math.round(owmData.main.temp * 10) / 10;
    const feelsLike = Math.round((owmData.main.feels_like ?? temp) * 10) / 10;
    const humidity = owmData.main.humidity;
    const pressure = owmData.main.pressure || 1012;
    const windSpeed = Math.round(((owmData.wind && owmData.wind.speed) ? owmData.wind.speed : 0) * 3.6 * 10) / 10;
    const windDir = getWindDirectionStr(owmData.wind ? owmData.wind.deg : 0);

    let rainfall = 0;
    if (owmData.rain) rainfall = owmData.rain['1h'] || owmData.rain['3h'] || 0;
    rainfall = Math.round(rainfall * 10) / 10;

    const condition = owmData.weather && owmData.weather[0] ? owmData.weather[0].main : 'Clear';
    const description = owmData.weather && owmData.weather[0] ? owmData.weather[0].description : 'Clear Sky';
    const iconCode = owmData.weather && owmData.weather[0] ? owmData.weather[0].icon : '01d';
    const clouds = owmData.clouds ? owmData.clouds.all : 40;
    const visibility = owmData.visibility ? Math.round(owmData.visibility / 100) / 10 : 10.0;
    const locationName = owmData.name
      ? `${owmData.name}${owmData.sys && owmData.sys.country ? ', ' + owmData.sys.country : ''}`
      : queryParam;

    const prevRainfall = hydro.prev24hRain !== null ? hydro.prev24hRain : Math.round((rainfall * 0.7 + 2.0) * 10) / 10;
    const riverLevel = hydro.riverLevel !== null ? hydro.riverLevel : Math.round(Math.max(0.3, rainfall * 0.02 + 0.38) * 100) / 100;
    const soilMoisture = hydro.soilMoisture !== null ? hydro.soilMoisture : Math.min(98, Math.round(35 + rainfall * 0.4 + prevRainfall * 0.25));
    const uvIndex = Math.min(11, Math.round(Math.max(1, (100 - clouds) / 10)));

    const bundle = {
      status: 'success',
      is_live: true,
      data_source: hydro.riverDischarge !== null ? 'OpenWeatherMap + Open-Meteo Hydro Live' : 'OpenWeatherMap Live',
      fetched_at: fetchedAt,
      city: locationName,
      temperature: temp,
      feels_like: feelsLike,
      humidity,
      rainfall,
      previous_rainfall: prevRainfall,
      river_level: riverLevel,
      river_discharge: hydro.riverDischarge,
      soil_moisture: soilMoisture,
      wind_speed: windSpeed,
      wind_direction: windDir,
      pressure,
      visibility,
      uv_index: uvIndex,
      cloud_percentage: clouds,
      clouds,
      sunrise: formatUnixTime(owmData.sys ? owmData.sys.sunrise : null),
      sunset: formatUnixTime(owmData.sys ? owmData.sys.sunset : null),
      air_quality_index: getAqiDescription(aqiRaw),
      weather_description: description,
      description,
      weather_condition: condition,
      weather_icon: iconCode,
      latitude: rLat,
      longitude: rLon,
      lat: rLat,
      lon: rLon,
      last_updated: nowStr
    };

    weatherCache.set(cacheKey, { ts: Date.now(), data: bundle });
    return bundle;
  }

  // 2. Open-Meteo Live Fallback (with full geocoding + air quality + hydro)
  const resolved = await resolveCoordinates(queryParam, lat, lon);
  const omUrl = `https://api.open-meteo.com/v1/forecast?latitude=${resolved.lat}&longitude=${resolved.lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,rain,weather_code,cloud_cover,surface_pressure,wind_speed_10m,wind_direction_10m&daily=sunrise,sunset,uv_index_max&timezone=auto`;
  const omAqiUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${resolved.lat}&longitude=${resolved.lon}&current=european_aqi`;

  const [omData, omAqi, hydro] = await Promise.all([
    httpGetJson(omUrl, 4500),
    httpGetJson(omAqiUrl, 3000),
    fetchHydroEnrichment(resolved.lat, resolved.lon)
  ]);

  if (omData && omData.current) {
    const c = omData.current;
    const temp = Math.round((c.temperature_2m ?? 28.0) * 10) / 10;
    const feelsLike = Math.round((c.apparent_temperature ?? temp) * 10) / 10;
    const humidity = Math.round(c.relative_humidity_2m ?? 65);
    const rainfall = Math.round((c.precipitation ?? c.rain ?? 0) * 10) / 10;
    const windSpeed = Math.round((c.wind_speed_10m ?? 14.0) * 10) / 10;
    const windDir = getWindDirectionStr(c.wind_direction_10m ?? 45);
    const pressure = Math.round(c.surface_pressure ?? 1012);
    const clouds = Math.round(c.cloud_cover ?? 35);
    const wmo = wmoCodeToWeather(c.weather_code ?? 1, c.is_day ?? 1);

    const prevRainfall = hydro.prev24hRain !== null ? hydro.prev24hRain : Math.round((rainfall * 0.7 + 2.0) * 10) / 10;
    const riverLevel = hydro.riverLevel !== null ? hydro.riverLevel : Math.round(Math.max(0.3, rainfall * 0.02 + 0.38) * 100) / 100;
    const soilMoisture = hydro.soilMoisture !== null ? hydro.soilMoisture : Math.min(98, Math.round(35 + rainfall * 0.4 + prevRainfall * 0.25));
    const uvIndex = (omData.daily && omData.daily.uv_index_max && omData.daily.uv_index_max[0] !== undefined)
      ? Math.round(omData.daily.uv_index_max[0])
      : Math.min(11, Math.round(Math.max(1, (100 - clouds) / 10)));

    const sunrise = (omData.daily && omData.daily.sunrise && omData.daily.sunrise[0]) ? formatIsoClock(omData.daily.sunrise[0]) : '06:10 AM';
    const sunset = (omData.daily && omData.daily.sunset && omData.daily.sunset[0]) ? formatIsoClock(omData.daily.sunset[0]) : '06:35 PM';

    let aqiStr = '2 - Fair';
    if (omAqi && omAqi.current && omAqi.current.european_aqi !== undefined) {
      const eu = omAqi.current.european_aqi;
      aqiStr = eu <= 20 ? `1 - Good (${eu})` : eu <= 40 ? `2 - Fair (${eu})` : eu <= 60 ? `3 - Moderate (${eu})` : `4 - Poor (${eu})`;
    }

    const bundle = {
      status: 'success',
      is_live: true,
      data_source: 'Open-Meteo Live Telemetry',
      fetched_at: fetchedAt,
      city: resolved.label,
      temperature: temp,
      feels_like: feelsLike,
      humidity,
      rainfall,
      previous_rainfall: prevRainfall,
      river_level: riverLevel,
      river_discharge: hydro.riverDischarge,
      soil_moisture: soilMoisture,
      wind_speed: windSpeed,
      wind_direction: windDir,
      pressure,
      visibility: rainfall > 15 ? 4.5 : 10.0,
      uv_index: uvIndex,
      cloud_percentage: clouds,
      clouds,
      sunrise,
      sunset,
      air_quality_index: aqiStr,
      weather_description: wmo.description,
      description: wmo.description,
      weather_condition: wmo.condition,
      weather_icon: wmo.icon,
      latitude: resolved.lat,
      longitude: resolved.lon,
      lat: resolved.lat,
      lon: resolved.lon,
      last_updated: nowStr
    };

    weatherCache.set(cacheKey, { ts: Date.now(), data: bundle });
    return bundle;
  }

  // 3. Offline Simulated Telemetry Fallback (deterministic per location + subtle live variation)
  const seed = Math.abs(Math.sin(resolved.lat * 12.9898 + resolved.lon * 78.233)) * 100;
  const minuteWave = Math.sin(Date.now() / 60000);
  const temp = Number((26.0 + (seed % 9) + minuteWave * 0.4).toFixed(1));
  const humidity = Math.min(96, Math.max(42, Math.round(58 + (seed % 30) + minuteWave * 2)));
  const rainfall = Number(Math.max(0, ((seed % 18) - 8) + (minuteWave > 0.3 ? 1.5 : 0)).toFixed(1));
  const prevRainfall = Number((rainfall * 0.8 + 4.5).toFixed(1));
  const riverLevel = Number(Math.max(0.35, 0.42 + rainfall * 0.025).toFixed(2));
  const soilMoisture = Math.min(95, Math.round(38 + rainfall * 0.5 + prevRainfall * 0.3));
  const windSpeed = Number((10.0 + (seed % 14) + minuteWave * 1.2).toFixed(1));
  const pressure = Math.round(1013 - rainfall * 0.3);
  const clouds = Math.min(95, Math.max(15, Math.round(30 + rainfall * 2.5)));

  const bundle = {
    status: 'success',
    is_live: false,
    data_source: 'Offline Telemetry Fallback',
    fetched_at: fetchedAt,
    city: resolved.label,
    temperature: temp,
    feels_like: Number((temp + 1.8).toFixed(1)),
    humidity,
    rainfall,
    previous_rainfall: prevRainfall,
    river_level: riverLevel,
    river_discharge: null,
    soil_moisture: soilMoisture,
    wind_speed: windSpeed,
    wind_direction: getWindDirectionStr((seed * 7) % 360),
    pressure,
    visibility: rainfall > 10 ? 6.5 : 10.0,
    uv_index: Math.max(1, Math.round((100 - clouds) / 11)),
    cloud_percentage: clouds,
    clouds,
    sunrise: '06:12 AM',
    sunset: '06:42 PM',
    air_quality_index: '2 - Fair',
    weather_description: rainfall > 5 ? 'Light rain' : 'Partly cloudy',
    description: rainfall > 5 ? 'Light rain' : 'Partly cloudy',
    weather_condition: rainfall > 5 ? 'Rain' : 'Partly Cloudy',
    weather_icon: rainfall > 5 ? '10d' : '02d',
    latitude: resolved.lat,
    longitude: resolved.lon,
    lat: resolved.lat,
    lon: resolved.lon,
    last_updated: nowStr
  };

  weatherCache.set(cacheKey, { ts: Date.now(), data: bundle });
  return bundle;
}

function savePredictionToDb(city, lat, lon, inputPayload, prediction) {
  return new Promise((resolve) => {
    const timestamp = new Date().toISOString().replace('T', ' ').substring(0, 19);
    const sql = `
      INSERT INTO predictions (
        timestamp, location, lat, lon, temperature, humidity, rainfall,
        wind_speed, pressure, weather_condition, risk_level, probability,
        confidence, reason, recommendation
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;
    db.run(
      sql,
      [
        timestamp,
        city,
        lat,
        lon,
        parseFloat(inputPayload.temperature ?? inputPayload.temperature_c ?? 28),
        parseFloat(inputPayload.humidity ?? inputPayload.humidity_pct ?? 65),
        parseFloat(inputPayload.rainfall ?? inputPayload.rainfall_mm ?? 0),
        parseFloat(inputPayload.wind_speed ?? inputPayload.wind_speed_kmh ?? 12),
        parseFloat(inputPayload.pressure ?? inputPayload.pressure_hpa ?? 1012),
        (inputPayload.weather_condition || inputPayload.weather_pattern || inputPayload.weather_description || 'Cloudy'),
        prediction.risk_level,
        prediction.probability,
        prediction.confidence,
        prediction.reason,
        prediction.recommendation
      ],
      function () {
        resolve({ id: this ? this.lastID : Date.now(), timestamp });
      }
    );
  });
}

/* ==========================================================================
   Geospatial & Route Hazard Helpers
   ========================================================================== */
function haversineKm(lat1, lon1, lat2, lon2) {
  const toRad = d => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function samplePoints(coords, maxSamples = 6) {
  if (!coords || coords.length <= maxSamples) return coords;
  const result = [];
  for (let i = 0; i < maxSamples; i++) {
    const idx = Math.round((i / (maxSamples - 1)) * (coords.length - 1));
    result.push(coords[idx]);
  }
  return result;
}

function parseGpxCoordinates(xmlStr) {
  const points = [];
  const regex = /<(?:[\w-]+:)?(?:trkpt|rtept|wpt)\b[^>]*\blat=["']([^"']+)["'][^>]*\blon=["']([^"']+)["'][^>]*>/gi;
  let match;
  while ((match = regex.exec(xmlStr)) !== null) {
    const lat = parseFloat(match[1]);
    const lon = parseFloat(match[2]);
    if (!Number.isNaN(lat) && !Number.isNaN(lon)) {
      points.push([lat, lon]);
    }
  }
  if (points.length === 0) {
    // Handle reversed attribute order lon="..." lat="..."
    const revRegex = /<(?:[\w-]+:)?(?:trkpt|rtept|wpt)\b[^>]*\blon=["']([^"']+)["'][^>]*\blat=["']([^"']+)["'][^>]*>/gi;
    while ((match = revRegex.exec(xmlStr)) !== null) {
      const lon = parseFloat(match[1]);
      const lat = parseFloat(match[2]);
      if (!Number.isNaN(lat) && !Number.isNaN(lon)) {
        points.push([lat, lon]);
      }
    }
  }
  return points;
}

async function evaluateCorridorPoints(coords, names = []) {
  const sampled = samplePoints(coords, 6);
  const weatherList = await Promise.all(
    sampled.map(([lat, lon], idx) =>
      fetchLiveWeatherBundle({
        city: names[idx] || (idx === 0 ? 'Origin' : idx === sampled.length - 1 ? 'Destination' : `Waypoint ${idx}`),
        lat,
        lon
      })
    )
  );
  const predictions = await runMlBatchPrediction(
    weatherList.map(w => ({
      city: w.city,
      latitude: w.latitude,
      longitude: w.longitude,
      rainfall: w.rainfall,
      temperature: w.temperature,
      humidity: w.humidity,
      pressure: w.pressure,
      wind_speed: w.wind_speed,
      visibility: w.visibility,
      cloud_cover: w.cloud_percentage,
      previous_rainfall: w.previous_rainfall,
      river_level: w.river_level,
      soil_moisture: w.soil_moisture
    }))
  );

  const waypoints = sampled.map(([lat, lon], idx) => {
    const w = weatherList[idx];
    const p = predictions[idx];
    return {
      name: names[idx] || (idx === 0 ? 'Origin' : idx === sampled.length - 1 ? 'Destination' : `Segment ${idx}`),
      lat,
      lon,
      temperature: w.temperature,
      humidity: w.humidity,
      rainfall: w.rainfall,
      river_level: w.river_level,
      wind_speed: w.wind_speed,
      risk_level: p.risk_level,
      probability: p.probability,
      color: p.color,
      is_live: w.is_live
    };
  });

  const maxProb = Math.max(...waypoints.map(wp => wp.probability));
  const avgProb = Number((waypoints.reduce((s, wp) => s + wp.probability, 0) / waypoints.length).toFixed(1));
  const tier = classifyRiskLevel(maxProb);
  return { waypoints, max_probability: maxProb, avg_probability: avgProb, overall_risk: tier };
}

/* ==========================================================================
   REST & Real-Time Streaming API Routes
   ========================================================================== */

// 1. GET /api/weather & /api/live-weather
app.get(['/api/weather', '/api/live-weather'], async (req, res) => {
  const queryParam = (req.query.city || req.query.q || req.query.pincode || req.query.location || 'Coimbatore').trim();
  const reqLat = req.query.lat !== undefined ? parseFloat(req.query.lat) : null;
  const reqLon = req.query.lon !== undefined ? parseFloat(req.query.lon) : null;
  const bypassCache = req.query.fresh === '1' || req.query.fresh === 'true';

  try {
    const bundle = await fetchLiveWeatherBundle({ city: queryParam, lat: reqLat, lon: reqLon, bypassCache });
    return res.json(bundle);
  } catch (err) {
    return res.status(500).json({ status: 'error', message: 'Unable to fetch live weather.' });
  }
});

// 2. POST /api/predict (Real Random Forest ML Inference + Optional History Logging)
app.post(['/api/predict', '/api/live-predict', '/api/predict-flood'], async (req, res) => {
  try {
    const payload = req.body || {};
    const city = (payload.city || payload.location || 'Coimbatore').trim();
    const lat = parseFloat(payload.latitude ?? payload.lat ?? 11.0168);
    const lon = parseFloat(payload.longitude ?? payload.lon ?? 76.9558);
    const saveHistory = payload.save_history !== false;

    const prediction = await runMlPrediction(payload);
    let saved = { id: null, timestamp: new Date().toISOString().replace('T', ' ').substring(0, 19) };
    if (saveHistory) {
      saved = await savePredictionToDb(city, lat, lon, payload, prediction);
    }

    return res.json({
      status: 'success',
      id: saved.id,
      flood: prediction.flood,
      probability: prediction.probability,
      risk_level: prediction.risk_level,
      confidence: prediction.confidence,
      badge_class: prediction.badge_class,
      color: prediction.color,
      reason: prediction.reason,
      recommendation: prediction.recommendation,
      model_type: prediction.model_type || 'RandomForestClassifier',
      model_accuracy: prediction.model_accuracy,
      inputs: prediction.inputs,
      timestamp: saved.timestamp
    });
  } catch (e) {
    return res.status(500).json({ status: 'error', message: 'Prediction service unavailable.' });
  }
});

// 3. GET /api/stream (Server-Sent Events for real-time telemetry & ML prediction)
app.get('/api/stream', async (req, res) => {
  const city = (req.query.city || 'Coimbatore').trim();
  const reqLat = req.query.lat !== undefined ? parseFloat(req.query.lat) : null;
  const reqLon = req.query.lon !== undefined ? parseFloat(req.query.lon) : null;
  const intervalSec = Math.min(300, Math.max(5, parseInt(req.query.interval || '15', 10) || 15));

  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no'
  });

  let closed = false;
  let seq = 0;

  const pushTelemetry = async () => {
    if (closed) return;
    try {
      seq += 1;
      const weather = await fetchLiveWeatherBundle({ city, lat: reqLat, lon: reqLon, bypassCache: true });
      const prediction = await runMlPrediction({
        city: weather.city,
        latitude: weather.latitude,
        longitude: weather.longitude,
        rainfall: weather.rainfall,
        temperature: weather.temperature,
        humidity: weather.humidity,
        pressure: weather.pressure,
        wind_speed: weather.wind_speed,
        visibility: weather.visibility,
        cloud_cover: weather.cloud_percentage,
        previous_rainfall: weather.previous_rainfall,
        river_level: weather.river_level,
        soil_moisture: weather.soil_moisture
      });

      if (!closed) {
        const frame = {
          sequence: seq,
          server_time: new Date().toISOString(),
          interval_seconds: intervalSec,
          weather,
          prediction
        };
        res.write(`event: telemetry\ndata: ${JSON.stringify(frame)}\n\n`);
      }
    } catch (err) {
      if (!closed) {
        res.write(`event: error\ndata: ${JSON.stringify({ message: err.message })}\n\n`);
      }
    }
  };

  await pushTelemetry();
  const timer = setInterval(pushTelemetry, intervalSec * 1000);
  const heartbeat = setInterval(() => {
    if (!closed) res.write(': keepalive\n\n');
  }, 15000);

  req.on('close', () => {
    closed = true;
    clearInterval(timer);
    clearInterval(heartbeat);
  });
});

// 4. GET /api/forecast
app.get('/api/forecast', async (req, res) => {
  const city = (req.query.city || 'Coimbatore').trim();
  const resolved = await resolveCoordinates(
    city,
    req.query.lat !== undefined ? parseFloat(req.query.lat) : null,
    req.query.lon !== undefined ? parseFloat(req.query.lon) : null
  );

  try {
    if (OPENWEATHER_API_KEY) {
      const owmForecastUrl = `https://api.openweathermap.org/data/2.5/forecast?lat=${resolved.lat}&lon=${resolved.lon}&appid=${OPENWEATHER_API_KEY}&units=metric`;
      const forecastData = await httpGetJson(owmForecastUrl, 4000);

      if (forecastData && forecastData.list && forecastData.list.length > 0) {
        const dailyMap = {};
        forecastData.list.forEach(item => {
          const dateStr = item.dt_txt.split(' ')[0];
          if (!dailyMap[dateStr]) {
            dailyMap[dateStr] = {
              temps: [],
              humidities: [],
              winds: [],
              rain: 0,
              icon: item.weather[0].icon,
              condition: item.weather[0].main
            };
          }
          dailyMap[dateStr].temps.push(item.main.temp);
          dailyMap[dateStr].humidities.push(item.main.humidity);
          dailyMap[dateStr].winds.push(item.wind.speed * 3.6);
          if (item.rain) dailyMap[dateStr].rain += (item.rain['3h'] || 0);
        });

        const dates = Object.keys(dailyMap).slice(0, 5);
        const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
        const forecast = dates.map((dStr, idx) => {
          const dObj = new Date(dStr);
          const dayLabel = idx === 0 ? 'Today' : (idx === 1 ? 'Tomorrow' : days[dObj.getDay()]);
          const entry = dailyMap[dStr];
          const minTemp = Math.round(Math.min(...entry.temps));
          const maxTemp = Math.round(Math.max(...entry.temps));
          const avgHumid = Math.round(entry.humidities.reduce((a, b) => a + b, 0) / entry.humidities.length);
          const avgWind = Math.round(entry.winds.reduce((a, b) => a + b, 0) / entry.winds.length);
          const rainMm = Math.round(entry.rain * 10) / 10;
          const rainChance = Math.min(99, Math.round(rainMm * 3 + (entry.condition.includes('Rain') ? 60 : 15)));

          return {
            day: dayLabel,
            date: dStr,
            min_temp: minTemp,
            max_temp: maxTemp,
            temp_high: maxTemp,
            temp_low: minTemp,
            rain_chance: rainChance,
            rainfall_mm: rainMm,
            humidity: avgHumid,
            wind_speed: avgWind,
            weather_icon: entry.icon,
            condition: entry.condition
          };
        });

        return res.json({ status: 'success', city: resolved.label, is_live: true, forecast });
      }
    }

    const omUrl = `https://api.open-meteo.com/v1/forecast?latitude=${resolved.lat}&longitude=${resolved.lon}&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max,weather_code&timezone=auto`;
    const omData = await httpGetJson(omUrl, 4500);

    if (omData && omData.daily) {
      const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
      const forecast = omData.daily.time.slice(0, 5).map((dStr, idx) => {
        const dObj = new Date(dStr);
        const dayLabel = idx === 0 ? 'Today' : (idx === 1 ? 'Tomorrow' : days[dObj.getDay()]);
        const maxTemp = Math.round(omData.daily.temperature_2m_max[idx]);
        const minTemp = Math.round(omData.daily.temperature_2m_min[idx]);
        const rainMm = Math.round((omData.daily.precipitation_sum[idx] || 0) * 10) / 10;
        const rainChance = omData.daily.precipitation_probability_max
          ? (omData.daily.precipitation_probability_max[idx] ?? 20)
          : Math.min(95, Math.round(rainMm * 4));
        const wmo = wmoCodeToWeather(omData.daily.weather_code ? omData.daily.weather_code[idx] : (rainMm > 5 ? 61 : 2));

        return {
          day: dayLabel,
          date: dStr,
          min_temp: minTemp,
          max_temp: maxTemp,
          temp_high: maxTemp,
          temp_low: minTemp,
          rain_chance: rainChance,
          rainfall_mm: rainMm,
          humidity: Math.min(95, 58 + Math.round(rainChance * 0.3)),
          wind_speed: Math.round(omData.daily.wind_speed_10m_max[idx] || 15),
          weather_icon: wmo.icon,
          condition: wmo.condition
        };
      });
      return res.json({ status: 'success', city: resolved.label, is_live: true, forecast });
    }

    const today = new Date();
    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const forecast = [];
    for (let i = 0; i < 5; i++) {
      const d = new Date(today);
      d.setDate(today.getDate() + i);
      forecast.push({
        day: i === 0 ? 'Today' : (i === 1 ? 'Tomorrow' : days[d.getDay()]),
        date: d.toISOString().split('T')[0],
        min_temp: 23 - i,
        max_temp: 32 - i,
        temp_high: 32 - i,
        temp_low: 23 - i,
        rain_chance: i === 1 ? 65 : (i === 2 ? 75 : 20),
        rainfall_mm: i === 1 ? 14.5 : (i === 2 ? 28.0 : 2.0),
        humidity: 65 + i * 3,
        wind_speed: 14 + i * 2,
        weather_icon: i === 1 ? '10d' : (i === 2 ? '11d' : '02d'),
        condition: i === 1 ? 'Rainy' : (i === 2 ? 'Thunderstorm' : 'Partly Cloudy')
      });
    }

    return res.json({ status: 'success', city: resolved.label, is_live: false, forecast });
  } catch (e) {
    return res.status(500).json({ status: 'error', message: 'Unable to fetch forecast data.' });
  }
});

// 5. GET & DELETE /api/history
app.get('/api/history', (req, res) => {
  const limit = Math.min(500, Math.max(1, parseInt(req.query.limit || '50', 10) || 50));
  db.all(`SELECT * FROM predictions ORDER BY id DESC LIMIT ?`, [limit], (err, rows) => {
    if (err) return res.json({ status: 'error', history: [] });
    return res.json({
      status: 'success',
      count: rows ? rows.length : 0,
      history: rows || []
    });
  });
});

app.delete('/api/history', (req, res) => {
  db.run(`DELETE FROM predictions`, (err) => {
    if (err) return res.status(500).json({ status: 'error', message: 'Failed to clear history' });
    return res.json({ status: 'success', message: 'Prediction history cleared successfully.' });
  });
});

// 6. GET /api/location (Live weather + real Random Forest ML risk for map pin)
app.get('/api/location', async (req, res) => {
  const queryParam = (req.query.city || req.query.q || req.query.location || 'Coimbatore').trim();
  const reqLat = req.query.lat !== undefined ? parseFloat(req.query.lat) : null;
  const reqLon = req.query.lon !== undefined ? parseFloat(req.query.lon) : null;

  try {
    const weather = await fetchLiveWeatherBundle({ city: queryParam, lat: reqLat, lon: reqLon });
    const prediction = await runMlPrediction({
      city: weather.city,
      latitude: weather.latitude,
      longitude: weather.longitude,
      rainfall: weather.rainfall,
      temperature: weather.temperature,
      humidity: weather.humidity,
      pressure: weather.pressure,
      wind_speed: weather.wind_speed,
      visibility: weather.visibility,
      cloud_cover: weather.cloud_percentage,
      previous_rainfall: weather.previous_rainfall,
      river_level: weather.river_level,
      soil_moisture: weather.soil_moisture
    });

    return res.json({
      status: 'success',
      is_live: weather.is_live,
      data_source: weather.data_source,
      city: weather.city,
      location: weather.city,
      latitude: weather.latitude,
      longitude: weather.longitude,
      lat: weather.latitude,
      lon: weather.longitude,
      temperature: weather.temperature,
      humidity: weather.humidity,
      rainfall: weather.rainfall,
      previous_rainfall: weather.previous_rainfall,
      river_level: weather.river_level,
      soil_moisture: weather.soil_moisture,
      wind_speed: weather.wind_speed,
      weather_condition: weather.weather_condition,
      weather_description: weather.weather_description,
      risk_level: prediction.risk_level,
      probability: prediction.probability,
      flood: prediction.flood,
      confidence: prediction.confidence,
      badge_class: prediction.badge_class,
      color: prediction.color,
      recommendation: prediction.recommendation,
      last_updated: weather.last_updated
    });
  } catch (err) {
    return res.status(500).json({ status: 'error', message: 'Unable to fetch location details.' });
  }
});

// 7. POST /api/route (Live weather + real ML flood hazard route evaluation)
app.post('/api/route', async (req, res) => {
  try {
    const body = req.body || {};
    const originName = (body.origin || 'Chennai').trim();
    const destName = (body.destination || 'Coimbatore').trim();

    const [originCoord, destCoord] = await Promise.all([
      resolveCoordinates(originName, body.origin_lat ?? null, body.origin_lon ?? null),
      resolveCoordinates(destName, body.dest_lat ?? null, body.dest_lon ?? null)
    ]);

    // Try real road routing via OSRM
    const osrmUrl = `https://router.project-osrm.org/route/v1/driving/${originCoord.lon},${originCoord.lat};${destCoord.lon},${destCoord.lat}?overview=full&geometries=geojson&alternatives=true`;
    const osrmData = await httpGetJson(osrmUrl, 4500);

    let routes = [];
    if (osrmData && osrmData.routes && osrmData.routes.length > 0) {
      routes = osrmData.routes.slice(0, 2).map((r, idx) => ({
        name: idx === 0 ? `Primary Highway (${originName} ➔ ${destName})` : `Alternate Corridor (${originName} ➔ ${destName})`,
        distance_km: Number((r.distance / 1000).toFixed(1)),
        duration_min: Math.round(r.duration / 60),
        geometry: r.geometry.coordinates.map(([lon, lat]) => [lat, lon]),
        routing_source: 'OSRM Road Network'
      }));
    } else {
      const straightKm = haversineKm(originCoord.lat, originCoord.lon, destCoord.lat, destCoord.lon);
      const roadKm = Number((straightKm * 1.18).toFixed(1));
      const durationMin = Math.round((roadKm / 58) * 60);
      const pts = [];
      for (let i = 0; i <= 8; i++) {
        const f = i / 8;
        pts.push([
          originCoord.lat + (destCoord.lat - originCoord.lat) * f + Math.sin(f * Math.PI) * 0.12,
          originCoord.lon + (destCoord.lon - originCoord.lon) * f
        ]);
      }
      routes = [{
        name: `National Highway Corridor (${originName} ➔ ${destName})`,
        distance_km: roadKm,
        duration_min: durationMin,
        geometry: pts,
        routing_source: 'Corridor Estimation'
      }];
    }

    const evaluatedRoutes = [];
    for (const r of routes) {
      const sampleCount = 6;
      const sampled = samplePoints(r.geometry, sampleCount);
      const names = sampled.map((_, idx) =>
        idx === 0 ? originCoord.label : (idx === sampled.length - 1 ? destCoord.label : `Corridor Checkpoint ${idx}`)
      );
      const evaluation = await evaluateCorridorPoints(sampled, names);
      evaluatedRoutes.push({
        ...r,
        ...evaluation
      });
    }

    evaluatedRoutes.sort((a, b) => a.max_probability - b.max_probability);
    const recommended = evaluatedRoutes[0];

    return res.json({
      status: 'success',
      origin: originCoord,
      destination: destCoord,
      recommended_route: recommended.name,
      max_probability: recommended.max_probability,
      overall_risk: recommended.overall_risk,
      waypoints: recommended.waypoints,
      geometry: recommended.geometry,
      routes: evaluatedRoutes
    });
  } catch (err) {
    return res.status(500).json({ status: 'error', message: 'Route evaluation failed.' });
  }
});

// 8. POST /api/route/gpx (Parse GPX track + live weather & ML evaluation)
app.post('/api/route/gpx', async (req, res) => {
  try {
    const body = req.body || {};
    let points = Array.isArray(body.points) ? body.points : [];
    if (points.length === 0 && typeof body.gpx_xml === 'string') {
      points = parseGpxCoordinates(body.gpx_xml);
    }

    if (points.length < 2) {
      return res.status(400).json({
        status: 'error',
        message: 'Valid GPX XML containing at least 2 trackpoints (<trkpt lat="..." lon="...">) is required.'
      });
    }

    let totalKm = 0;
    for (let i = 1; i < points.length; i++) {
      totalKm += haversineKm(points[i - 1][0], points[i - 1][1], points[i][0], points[i][1]);
    }
    const distanceKm = Number(totalKm.toFixed(1));
    const durationMin = Math.round((distanceKm / 50) * 60);

    const sampled = samplePoints(points, 6);
    const names = sampled.map((_, i) =>
      i === 0 ? 'GPX Start' : (i === sampled.length - 1 ? 'GPX Finish' : `GPX Checkpoint ${i}`)
    );
    const evaluation = await evaluateCorridorPoints(sampled, names);

    return res.json({
      status: 'success',
      track_points: points.length,
      distance_km: distanceKm,
      duration_min: durationMin,
      recommended_route: `Uploaded GPX Track (${points.length} GPS pts)`,
      max_probability: evaluation.max_probability,
      overall_risk: evaluation.overall_risk,
      waypoints: evaluation.waypoints,
      geometry: points
    });
  } catch (err) {
    return res.status(500).json({ status: 'error', message: 'GPX evaluation failed.' });
  }
});

// 9. GET /api/map/radar (Live RainViewer Radar + OWM weather tile availability)
let radarCache = { ts: 0, data: null };
app.get('/api/map/radar', async (req, res) => {
  if (radarCache.data && (Date.now() - radarCache.ts) < 120000) {
    return res.json(radarCache.data);
  }
  const rv = await httpGetJson('https://api.rainviewer.com/public/weather-maps.json', 3500);
  let radarTileUrl = null;
  let radarTime = null;
  if (rv && rv.radar && Array.isArray(rv.radar.past) && rv.radar.past.length > 0) {
    const latest = rv.radar.past[rv.radar.past.length - 1];
    radarTileUrl = `${rv.host || 'https://tilecache.rainviewer.com'}${latest.path}/256/{z}/{x}/{y}/2/1_1.png`;
    radarTime = latest.time;
  }
  const payload = {
    status: 'success',
    rainviewer_available: Boolean(radarTileUrl),
    radar_tile_url: radarTileUrl,
    radar_time: radarTime,
    owm_tiles_enabled: Boolean(OPENWEATHER_API_KEY)
  };
  radarCache = { ts: Date.now(), data: payload };
  return res.json(payload);
});

// 10. GET /api/weather-tiles/:layer/:z/:x/:y.png (OpenWeatherMap live tile proxy)
const ALLOWED_OWM_LAYERS = new Set(['precipitation_new', 'clouds_new', 'wind_new', 'temp_new', 'pressure_new']);
app.get('/api/weather-tiles/:layer/:z/:x/:y.png', (req, res) => {
  const { layer, z, x, y } = req.params;
  if (!OPENWEATHER_API_KEY || !ALLOWED_OWM_LAYERS.has(layer)) {
    return res.status(204).end();
  }
  if (![z, x, y].every(v => /^\d+$/.test(v))) {
    return res.status(400).end();
  }
  const tileUrl = `https://tile.openweathermap.org/map/${layer}/${z}/${x}/${y}.png?appid=${OPENWEATHER_API_KEY}`;
  const request = https.get(tileUrl, { timeout: 4000 }, (upstream) => {
    if (upstream.statusCode !== 200) {
      upstream.resume();
      return res.status(204).end();
    }
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Cache-Control', 'public, max-age=300');
    upstream.pipe(res);
  });
  request.on('timeout', () => { request.destroy(); if (!res.headersSent) res.status(204).end(); });
  request.on('error', () => { if (!res.headersSent) res.status(204).end(); });
});

// 11. GET /api/map/hotspots (Live weather + ML risk across regional watch cities)
const HOTSPOT_CITIES = [
  'Mumbai', 'Delhi', 'Kolkata', 'Chennai', 'Bengaluru', 'Guwahati',
  'Patna', 'Wayanad', 'Pune', 'Hyderabad', 'Jaipur', 'Kochi',
  'Ahmedabad', 'Lucknow', 'Srinagar', 'Coimbatore', 'Varanasi', 'Bhubaneswar'
];
let hotspotsCache = { ts: 0, data: null };

app.get('/api/map/hotspots', async (req, res) => {
  if (hotspotsCache.data && (Date.now() - hotspotsCache.ts) < 60000) {
    return res.json(hotspotsCache.data);
  }
  try {
    const weatherList = await Promise.all(
      HOTSPOT_CITIES.map(cityName => {
        const preset = findPresetCity(cityName);
        return fetchLiveWeatherBundle({
          city: cityName,
          lat: preset ? preset.lat : null,
          lon: preset ? preset.lon : null
        });
      })
    );
    const predictions = await runMlBatchPrediction(
      weatherList.map(w => ({
        city: w.city,
        latitude: w.latitude,
        longitude: w.longitude,
        rainfall: w.rainfall,
        temperature: w.temperature,
        humidity: w.humidity,
        pressure: w.pressure,
        wind_speed: w.wind_speed,
        visibility: w.visibility,
        cloud_cover: w.cloud_percentage,
        previous_rainfall: w.previous_rainfall,
        river_level: w.river_level,
        soil_moisture: w.soil_moisture
      }))
    );

    const hotspots = HOTSPOT_CITIES.map((name, idx) => {
      const w = weatherList[idx];
      const p = predictions[idx];
      const preset = findPresetCity(name);
      return {
        name,
        state: preset ? preset.state : '',
        city: w.city,
        lat: w.latitude,
        lon: w.longitude,
        temperature: w.temperature,
        humidity: w.humidity,
        rainfall: w.rainfall,
        river_level: w.river_level,
        wind_speed: w.wind_speed,
        weather_condition: w.weather_condition,
        weather_description: w.weather_description,
        is_live: w.is_live,
        risk_level: p.risk_level,
        probability: p.probability,
        color: p.color,
        badge_class: p.badge_class
      };
    });

    const payload = { status: 'success', count: hotspots.length, hotspots };
    hotspotsCache = { ts: Date.now(), data: payload };
    return res.json(payload);
  } catch (err) {
    return res.status(500).json({ status: 'error', message: 'Unable to fetch map hotspots.' });
  }
});

// 12. GET /api/model-info
app.get('/api/model-info', async (req, res) => {
  try {
    const info = await mlBridge.request('info', {});
    return res.json({ status: 'success', model: info });
  } catch (err) {
    return res.json({
      status: 'success',
      model: mlBridge.cachedInfo || { model_type: 'RandomForestClassifier', engine: 'scikit-learn' }
    });
  }
});

// 13. GET /api/config & /api/health
app.get('/api/config', (req, res) => {
  return res.json({
    status: 'success',
    carto_api_key: CARTO_API_KEY,
    openweather_tiles_enabled: Boolean(OPENWEATHER_API_KEY),
    ml_ready: mlBridge.ready
  });
});

app.get('/api/health', (req, res) => {
  return res.json({
    status: 'success',
    backend: 'node-express',
    ml_worker_ready: mlBridge.ready,
    uptime_seconds: Math.round(process.uptime())
  });
});

// Serve Frontend Pages
app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'templates', 'index.html')));
app.get('/dashboard', (req, res) => res.sendFile(path.join(__dirname, 'templates', 'index.html')));
app.get('/flood', (req, res) => res.sendFile(path.join(__dirname, 'templates', 'flood.html')));
app.get('/map', (req, res) => res.sendFile(path.join(__dirname, 'templates', 'map.html')));
app.get('/history', (req, res) => res.sendFile(path.join(__dirname, 'templates', 'history.html')));
app.get('/about', (req, res) => res.sendFile(path.join(__dirname, 'templates', 'about.html')));
app.get('/route', (req, res) => res.sendFile(path.join(__dirname, 'templates', 'route.html')));

const server = app.listen(PORT, '0.0.0.0', () => {
  console.log(`==================================================`);
  console.log(` HydroAI Sentinel Full-Stack Server Running`);
  console.log(` -> URL: http://127.0.0.1:${PORT}`);
  console.log(` -> SQLite History DB: ${DB_PATH}`);
  console.log(` -> Real ML Engine: RandomForestClassifier (ml_worker.py)`);
  console.log(`==================================================`);
});

function gracefulShutdown() {
  mlBridge.stop();
  server.close(() => process.exit(0));
}
process.on('SIGINT', gracefulShutdown);
process.on('SIGTERM', gracefulShutdown);
