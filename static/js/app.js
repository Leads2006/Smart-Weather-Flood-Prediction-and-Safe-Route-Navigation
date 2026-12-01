/**
 * HydroAI Sentinel - AI Weather Detection & Flood Prediction System
 * Real-Time SSE Streaming, Random Forest ML Predictor, Safe Route Finder & History Analytics
 */

const appState = {
  city: 'Coimbatore',
  lat: 11.0168,
  lon: 76.9558,
  streamIntervalSeconds: 15,
  autoRefreshIntervalSeconds: 60,
  secondsRemaining: 60,
  timerId: null,
  eventSource: null,
  streamActive: true,
  dashboardMap: null,
  interactiveMap: null,
  routeMap: null,
  userMarker: null,
  floodCircle: null,
  interactiveMarker: null,
  interactiveCircle: null,
  interactiveHotspotsLayer: null,
  interactiveBaseLayers: null,
  interactiveCurrentBase: null,
  interactiveRadarLayer: null,
  interactiveRadarEnabled: true,
  routeLayerGroup: null,
  currentWeather: null,
  prediction: null,
  historyRecords: [],
  simDebounceTimer: null,
  trendChartInstance: null,
  riskDistChartInstance: null
};

const INDIA_CITIES = {
  "Mumbai": { lat: 19.0760, lon: 72.8777, state: "Maharashtra" },
  "Pune": { lat: 18.5204, lon: 73.8567, state: "Maharashtra" },
  "Thane": { lat: 19.2183, lon: 72.9781, state: "Maharashtra" },
  "Nashik": { lat: 19.9975, lon: 73.7898, state: "Maharashtra" },
  "Nagpur": { lat: 21.1458, lon: 79.0882, state: "Maharashtra" },
  "Kolhapur": { lat: 16.7050, lon: 74.2433, state: "Maharashtra" },
  "Ratnagiri": { lat: 16.9902, lon: 73.3120, state: "Maharashtra" },
  "Delhi": { lat: 28.6139, lon: 77.2090, state: "Delhi NCR" },
  "Noida": { lat: 28.5355, lon: 77.3910, state: "Uttar Pradesh" },
  "Gurugram": { lat: 28.4595, lon: 77.0266, state: "Haryana" },
  "Faridabad": { lat: 28.4089, lon: 77.3178, state: "Haryana" },
  "Kolkata": { lat: 22.5726, lon: 88.3639, state: "West Bengal" },
  "Siliguri": { lat: 26.7271, lon: 88.3953, state: "West Bengal" },
  "Darjeeling": { lat: 27.0410, lon: 88.2663, state: "West Bengal" },
  "Howrah": { lat: 22.5958, lon: 88.2636, state: "West Bengal" },
  "Chennai": { lat: 13.0827, lon: 80.2707, state: "Tamil Nadu" },
  "Coimbatore": { lat: 11.0168, lon: 76.9558, state: "Tamil Nadu" },
  "Madurai": { lat: 9.9252, lon: 78.1198, state: "Tamil Nadu" },
  "Tiruchirappalli": { lat: 10.7905, lon: 78.7047, state: "Tamil Nadu" },
  "Salem": { lat: 11.6643, lon: 78.1460, state: "Tamil Nadu" },
  "Tirunelveli": { lat: 8.7139, lon: 77.7567, state: "Tamil Nadu" },
  "Erode": { lat: 11.3410, lon: 77.7172, state: "Tamil Nadu" },
  "Vellore": { lat: 12.9165, lon: 79.1325, state: "Tamil Nadu" },
  "Thanjavur": { lat: 10.7870, lon: 79.1378, state: "Tamil Nadu" },
  "Thoothukudi": { lat: 8.7642, lon: 78.1348, state: "Tamil Nadu" },
  "Dindigul": { lat: 10.3673, lon: 77.9803, state: "Tamil Nadu" },
  "Kanchipuram": { lat: 12.8342, lon: 79.7036, state: "Tamil Nadu" },
  "Tiruppur": { lat: 11.1085, lon: 77.3411, state: "Tamil Nadu" },
  "Cuddalore": { lat: 11.7480, lon: 79.7714, state: "Tamil Nadu" },
  "Kanyakumari": { lat: 8.0883, lon: 77.5385, state: "Tamil Nadu" },
  "Karur": { lat: 10.9601, lon: 78.0766, state: "Tamil Nadu" },
  "Nagapattinam": { lat: 10.7672, lon: 79.8449, state: "Tamil Nadu" },
  "Namakkal": { lat: 11.2189, lon: 78.1674, state: "Tamil Nadu" },
  "Nilgiris": { lat: 11.4102, lon: 76.6950, state: "Tamil Nadu" },
  "Pudukkottai": { lat: 10.3797, lon: 78.8208, state: "Tamil Nadu" },
  "Ramanathapuram": { lat: 9.3639, lon: 78.8395, state: "Tamil Nadu" },
  "Sivaganga": { lat: 9.8433, lon: 78.4809, state: "Tamil Nadu" },
  "Theni": { lat: 10.0104, lon: 77.4768, state: "Tamil Nadu" },
  "Thiruvallur": { lat: 13.1432, lon: 79.9083, state: "Tamil Nadu" },
  "Thiruvarur": { lat: 10.7715, lon: 79.6368, state: "Tamil Nadu" },
  "Tiruvannamalai": { lat: 12.2253, lon: 79.0747, state: "Tamil Nadu" },
  "Viluppuram": { lat: 11.9401, lon: 79.4861, state: "Tamil Nadu" },
  "Virudhunagar": { lat: 9.5872, lon: 77.9514, state: "Tamil Nadu" },
  "Ariyalur": { lat: 11.1401, lon: 79.0786, state: "Tamil Nadu" },
  "Chengalpattu": { lat: 12.6923, lon: 79.9774, state: "Tamil Nadu" },
  "Kallakurichi": { lat: 11.7384, lon: 78.9639, state: "Tamil Nadu" },
  "Ranipet": { lat: 12.9272, lon: 79.3330, state: "Tamil Nadu" },
  "Tenkasi": { lat: 8.9594, lon: 77.3150, state: "Tamil Nadu" },
  "Tirupathur": { lat: 12.4967, lon: 78.5678, state: "Tamil Nadu" },
  "Mayiladuthurai": { lat: 11.1018, lon: 79.6522, state: "Tamil Nadu" },
  "Krishnagiri": { lat: 12.5186, lon: 78.2137, state: "Tamil Nadu" },
  "Dharmapuri": { lat: 12.1211, lon: 78.1582, state: "Tamil Nadu" },
  "Perambalur": { lat: 11.2342, lon: 78.8821, state: "Tamil Nadu" },
  "Bengaluru": { lat: 12.9716, lon: 77.5946, state: "Karnataka" },
  "Mangaluru": { lat: 12.9141, lon: 74.8560, state: "Karnataka" },
  "Mysuru": { lat: 12.2958, lon: 76.6394, state: "Karnataka" },
  "Udupi": { lat: 13.3409, lon: 74.7421, state: "Karnataka" },
  "Guwahati": { lat: 26.1445, lon: 91.7362, state: "Assam" },
  "Silchar": { lat: 24.8170, lon: 92.7993, state: "Assam" },
  "Dibrugarh": { lat: 27.4728, lon: 94.9120, state: "Assam" },
  "Jorhat": { lat: 26.7509, lon: 94.2037, state: "Assam" },
  "Shillong": { lat: 25.5788, lon: 91.8933, state: "Meghalaya" },
  "Gangtok": { lat: 27.3389, lon: 88.6065, state: "Sikkim" },
  "Kochi": { lat: 9.9312, lon: 76.2673, state: "Kerala" },
  "Wayanad": { lat: 11.6854, lon: 76.1320, state: "Kerala" },
  "Thiruvananthapuram": { lat: 8.5241, lon: 76.9366, state: "Kerala" },
  "Kozhikode": { lat: 11.2588, lon: 75.7804, state: "Kerala" },
  "Alappuzha": { lat: 9.4981, lon: 76.3388, state: "Kerala" },
  "Patna": { lat: 25.5941, lon: 85.1376, state: "Bihar" },
  "Gaya": { lat: 24.7914, lon: 85.0002, state: "Bihar" },
  "Muzaffarpur": { lat: 26.1209, lon: 85.3647, state: "Bihar" },
  "Darbhanga": { lat: 26.1542, lon: 85.8918, state: "Bihar" },
  "Lucknow": { lat: 26.8467, lon: 80.9462, state: "Uttar Pradesh" },
  "Varanasi": { lat: 25.3176, lon: 82.9739, state: "Uttar Pradesh" },
  "Gorakhpur": { lat: 26.7606, lon: 83.3732, state: "Uttar Pradesh" },
  "Prayagraj": { lat: 25.4358, lon: 81.8463, state: "Uttar Pradesh" },
  "Ahmedabad": { lat: 23.0225, lon: 72.5714, state: "Gujarat" },
  "Surat": { lat: 21.1702, lon: 72.8311, state: "Gujarat" },
  "Kutch": { lat: 23.2420, lon: 69.6669, state: "Gujarat" },
  "Jaipur": { lat: 26.9124, lon: 75.7873, state: "Rajasthan" },
  "Udaipur": { lat: 24.5854, lon: 73.7125, state: "Rajasthan" },
  "Srinagar": { lat: 34.0837, lon: 74.7973, state: "Jammu & Kashmir" },
  "Jammu": { lat: 32.7266, lon: 74.8570, state: "Jammu & Kashmir" },
  "Shimla": { lat: 31.1048, lon: 77.1734, state: "Himachal Pradesh" },
  "Dehradun": { lat: 30.3165, lon: 78.0322, state: "Uttarakhand" },
  "Hyderabad": { lat: 17.3850, lon: 78.4867, state: "Telangana" },
  "Bhubaneswar": { lat: 20.2961, lon: 85.8245, state: "Odisha" }
};

function fixLeafletIcons() {
  if (typeof L === 'undefined') return;
  try {
    delete L.Icon.Default.prototype._getIconUrl;
    L.Icon.Default.mergeOptions({
      iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
      iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
      shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png'
    });
  } catch (e) {
    console.warn('Leaflet icon patch note:', e);
  }
}

function createDarkTileLayer() {
  const cartoApiKey = (window.CARTO_API_KEY || localStorage.getItem('CARTO_API_KEY') || '').trim();
  if (cartoApiKey) {
    return L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png?key=' + encodeURIComponent(cartoApiKey), {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
      subdomains: 'abcd',
      maxNativeZoom: 20,
      maxZoom: 21
    });
  }
  return L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
    subdomains: 'abcd',
    maxNativeZoom: 19,
    maxZoom: 21
  });
}

const FULL_ZOOM_MAP_OPTIONS = {
  minZoom: 2,
  maxZoom: 21,
  zoomSnap: 0.25,
  zoomDelta: 0.5,
  wheelPxPerZoomLevel: 80,
  worldCopyJump: true,
  zoomControl: true
};

function createRealMapLayers() {
  const street = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    maxNativeZoom: 19,
    maxZoom: 21
  });

  const satImagery = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
    attribution: 'Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics',
    maxNativeZoom: 18,
    maxZoom: 21
  });
  const satLabels = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}', {
    attribution: '',
    maxNativeZoom: 18,
    maxZoom: 21
  });
  const satellite = L.layerGroup([satImagery, satLabels]);

  const terrain = L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', {
    attribution: 'Map data: &copy; OpenStreetMap contributors, SRTM | Map style: &copy; OpenTopoMap',
    maxNativeZoom: 17,
    maxZoom: 21
  });

  const dark = createDarkTileLayer();

  return {
    street,
    satellite,
    terrain,
    dark,
    baseMaps: {
      'Street Map (OpenStreetMap)': street,
      'Satellite Hybrid (Esri)': satellite,
      'Terrain / Topo': terrain,
      'Dark Mode (CARTO)': dark
    }
  };
}

async function attachLiveRadarOverlays(map, layerControl, autoAddRadar = true, onRadarReady = null) {
  try {
    const res = await fetch('/api/map/radar');
    if (!res.ok) return null;
    const info = await res.json();

    let primaryRadar = null;
    if (info.rainviewer_available && info.radar_tile_url) {
      primaryRadar = L.tileLayer(info.radar_tile_url, {
        opacity: 0.6,
        zIndex: 400,
        maxNativeZoom: 7,
        maxZoom: 21,
        attribution: 'Radar &copy; RainViewer'
      });
      layerControl.addOverlay(primaryRadar, 'Live Rain Radar (RainViewer)');
      if (autoAddRadar) primaryRadar.addTo(map);
    }

    if (info.owm_tiles_enabled) {
      const owmPrecip = L.tileLayer('/api/weather-tiles/precipitation_new/{z}/{x}/{y}.png', {
        opacity: 0.65,
        zIndex: 401,
        maxNativeZoom: 12,
        maxZoom: 21,
        attribution: 'Weather Tiles &copy; OpenWeatherMap'
      });
      const owmClouds = L.tileLayer('/api/weather-tiles/clouds_new/{z}/{x}/{y}.png', {
        opacity: 0.45,
        zIndex: 399,
        maxNativeZoom: 12,
        maxZoom: 21,
        attribution: 'Clouds &copy; OpenWeatherMap'
      });
      const owmWind = L.tileLayer('/api/weather-tiles/wind_new/{z}/{x}/{y}.png', {
        opacity: 0.5,
        zIndex: 398,
        maxNativeZoom: 12,
        maxZoom: 21,
        attribution: 'Wind &copy; OpenWeatherMap'
      });
      layerControl.addOverlay(owmPrecip, 'Precipitation Layer (OWM)');
      layerControl.addOverlay(owmClouds, 'Cloud Cover Layer (OWM)');
      layerControl.addOverlay(owmWind, 'Wind Velocity Layer (OWM)');
      if (!primaryRadar) {
        primaryRadar = owmPrecip;
        if (autoAddRadar) primaryRadar.addTo(map);
      }
    }

    if (onRadarReady) onRadarReady(info, primaryRadar);
    return primaryRadar;
  } catch (err) {
    console.warn('Live radar overlay notice:', err);
    return null;
  }
}

function getMapByKey(mapKey) {
  if (mapKey === 'dashboard') return appState.dashboardMap;
  if (mapKey === 'interactive') return appState.interactiveMap;
  if (mapKey === 'route') return appState.routeMap;
  return null;
}

window.toggleMapFullscreen = function(containerId, mapKey) {
  const el = document.getElementById(containerId);
  if (!el) return;
  const isNowFull = el.classList.toggle('map-fullscreen-active');
  document.body.style.overflow = isNowFull ? 'hidden' : '';

  const btn = document.getElementById('btn-full-map');
  if (btn && containerId === 'map-container') {
    btn.innerHTML = isNowFull
      ? '<i class="fa-solid fa-compress"></i> Exit Full Map'
      : '<i class="fa-solid fa-maximize"></i> Full Map';
  }

  const map = getMapByKey(mapKey);
  if (map) {
    setTimeout(() => map.invalidateSize(), 120);
    setTimeout(() => map.invalidateSize(), 320);
  }
};

window.fitMapIndia = function(mapKey = 'interactive') {
  const map = getMapByKey(mapKey) || appState.interactiveMap;
  if (map) map.flyTo([21.5, 79.0], 5, { duration: 0.9 });
};

window.fitMapWorld = function(mapKey = 'interactive') {
  const map = getMapByKey(mapKey) || appState.interactiveMap;
  if (map) map.flyTo([20.0, 15.0], 2.5, { duration: 0.9 });
};

function attachFullZoomControls(map, containerId, mapKey) {
  if (!map || typeof L === 'undefined') return;

  let zoomBadgeEl = null;
  const ToolbarControl = L.Control.extend({
    options: { position: 'topleft' },
    onAdd: function() {
      const wrap = L.DomUtil.create('div', 'leaflet-custom-toolbar');
      L.DomEvent.disableClickPropagation(wrap);

      const fullBtn = L.DomUtil.create('button', 'leaflet-custom-btn', wrap);
      fullBtn.type = 'button';
      fullBtn.title = 'Toggle Full Map (Esc to exit)';
      fullBtn.innerHTML = '<i class="fa-solid fa-maximize"></i> Full Map';
      fullBtn.onclick = () => {
        window.toggleMapFullscreen(containerId, mapKey);
        const container = document.getElementById(containerId);
        const isFull = container && container.classList.contains('map-fullscreen-active');
        fullBtn.innerHTML = isFull
          ? '<i class="fa-solid fa-compress"></i> Exit Full'
          : '<i class="fa-solid fa-maximize"></i> Full Map';
      };

      const indiaBtn = L.DomUtil.create('button', 'leaflet-custom-btn', wrap);
      indiaBtn.type = 'button';
      indiaBtn.title = 'Fit Full India';
      indiaBtn.innerHTML = '<i class="fa-solid fa-expand"></i> India';
      indiaBtn.onclick = () => window.fitMapIndia(mapKey);

      const worldBtn = L.DomUtil.create('button', 'leaflet-custom-btn', wrap);
      worldBtn.type = 'button';
      worldBtn.title = 'Full World View';
      worldBtn.innerHTML = '<i class="fa-solid fa-globe"></i> World';
      worldBtn.onclick = () => window.fitMapWorld(mapKey);

      zoomBadgeEl = L.DomUtil.create('div', 'leaflet-zoom-badge', wrap);
      zoomBadgeEl.textContent = `Zoom: ${map.getZoom().toFixed(1)} / 21`;

      return wrap;
    }
  });

  map.addControl(new ToolbarControl());

  const updateZoomReadout = () => {
    const zText = `Zoom: ${map.getZoom().toFixed(1)} / 21`;
    if (zoomBadgeEl) zoomBadgeEl.textContent = zText;
    if (mapKey === 'interactive') {
      setText('map-zoom-label', zText);
    }
  };
  map.on('zoom zoomend', updateZoomReadout);
  updateZoomReadout();
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    const active = document.querySelector('.map-fullscreen-active');
    if (active) {
      active.classList.remove('map-fullscreen-active');
      document.body.style.overflow = '';
      const btn = document.getElementById('btn-full-map');
      if (btn) btn.innerHTML = '<i class="fa-solid fa-maximize"></i> Full Map';
      ['dashboardMap', 'interactiveMap', 'routeMap'].forEach(k => {
        if (appState[k]) setTimeout(() => appState[k].invalidateSize(), 120);
      });
    }
  }
});

document.addEventListener('DOMContentLoaded', async () => {
  fixLeafletIcons();

  try {
    const cfgRes = await fetch('/api/config');
    if (cfgRes.ok) {
      const cfg = await cfgRes.json();
      if (cfg && cfg.carto_api_key) window.CARTO_API_KEY = cfg.carto_api_key;
    }
  } catch (e) {}

  if (document.getElementById('map')) initDashboard();
  if (document.getElementById('map-container')) initInteractiveMapPage();
  if (document.getElementById('route-map-container')) initRouteMapPage();
  if (document.getElementById('flood-sim-form')) initFloodSimPage();
  if (document.getElementById('trendChart') || document.getElementById('history-table-body') || document.getElementById('historyTableBody')) {
    initHistoryPage();
  }
});

/* ==========================================================================
   1. DASHBOARD PAGE LOGIC (Home / Dashboard + Real-Time SSE Stream)
   ========================================================================== */
function initDashboard() {
  setupDashboardEventListeners();
  initDashboardMap();
  startFallbackTimer();
  fetchWeatherData({ city: appState.city, saveHistory: true }).then(() => {
    connectLiveTelemetryStream({ city: appState.city, lat: appState.lat, lon: appState.lon });
  });
}

function setupDashboardEventListeners() {
  const searchForm = document.getElementById('searchForm');
  if (searchForm) {
    searchForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const input = document.getElementById('searchInput');
      if (input && input.value.trim()) {
        const query = input.value.trim();
        fetchWeatherData({ city: query, saveHistory: true, fresh: true }).then(() => {
          if (appState.streamActive) {
            connectLiveTelemetryStream({ city: appState.city, lat: appState.lat, lon: appState.lon });
          }
        });
      }
    });
  }

  const geoBtn = document.getElementById('geoBtn');
  if (geoBtn) geoBtn.addEventListener('click', handleBrowserGeolocation);

  const refreshBtn = document.getElementById('refreshBtn');
  if (refreshBtn) {
    refreshBtn.addEventListener('click', () => {
      appState.secondsRemaining = appState.autoRefreshIntervalSeconds;
      fetchWeatherData({ city: appState.city, lat: appState.lat, lon: appState.lon, saveHistory: true, fresh: true });
    });
  }

  const streamBtn = document.getElementById('streamToggleBtn');
  if (streamBtn) {
    streamBtn.addEventListener('click', () => {
      appState.streamActive = !appState.streamActive;
      if (appState.streamActive) {
        connectLiveTelemetryStream({ city: appState.city, lat: appState.lat, lon: appState.lon });
      } else {
        disconnectLiveTelemetryStream();
        updateStreamIndicator(false, 'PAUSED');
      }
    });
  }

  const alertClose = document.getElementById('alertClose');
  if (alertClose) alertClose.addEventListener('click', hideAlert);
}

function updateStreamIndicator(active, labelText = null) {
  const btn = document.getElementById('streamToggleBtn');
  const txt = document.getElementById('liveStreamText');
  if (btn) {
    btn.className = active ? 'live-pill' : 'live-pill paused';
  }
  if (txt) {
    txt.textContent = labelText || (active ? `LIVE STREAM (${appState.streamIntervalSeconds}s)` : 'STREAM PAUSED');
  }
}

function disconnectLiveTelemetryStream() {
  if (appState.eventSource) {
    appState.eventSource.close();
    appState.eventSource = null;
  }
}

function connectLiveTelemetryStream(params = {}) {
  disconnectLiveTelemetryStream();
  if (!appState.streamActive || typeof EventSource === 'undefined') return;

  const qs = new URLSearchParams();
  if (params.city) qs.set('city', params.city);
  if (params.lat !== undefined && params.lat !== null) qs.set('lat', params.lat);
  if (params.lon !== undefined && params.lon !== null) qs.set('lon', params.lon);
  qs.set('interval', String(appState.streamIntervalSeconds));

  const es = new EventSource(`/api/stream?${qs.toString()}`);
  appState.eventSource = es;

  es.addEventListener('telemetry', (event) => {
    try {
      const frame = JSON.parse(event.data);
      if (frame && frame.weather && frame.prediction) {
        appState.currentWeather = frame.weather;
        appState.prediction = frame.prediction;
        appState.city = frame.weather.city;
        appState.lat = frame.weather.latitude || frame.weather.lat;
        appState.lon = frame.weather.longitude || frame.weather.lon;
        appState.secondsRemaining = appState.autoRefreshIntervalSeconds;

        updateWeatherUI(frame.weather);
        updateFloodUI(frame.prediction);
        updateDashboardMap(frame.weather, frame.prediction);
        updateStreamIndicator(true, `LIVE #${frame.sequence} (${appState.streamIntervalSeconds}s)`);

        const timerEl = document.getElementById('autoRefreshTimer');
        if (timerEl) {
          timerEl.textContent = `Last tick: ${frame.weather.last_updated || 'Just now'}`;
        }
      }
    } catch (err) {
      console.warn('SSE frame parse warning:', err);
    }
  });

  es.onerror = () => {
    updateStreamIndicator(false, 'RECONNECTING...');
  };
}

function initDashboardMap() {
  const container = document.getElementById('map');
  if (!container || typeof L === 'undefined') return;

  if (appState.dashboardMap) appState.dashboardMap.remove();

  const layers = createRealMapLayers();
  appState.dashboardMap = L.map('map', {
    ...FULL_ZOOM_MAP_OPTIONS,
    center: [appState.lat, appState.lon],
    zoom: 11,
    layers: [layers.street]
  });

  const layerControl = L.control.layers(layers.baseMaps, {}, { position: 'topright' }).addTo(appState.dashboardMap);
  L.control.scale({ imperial: false, position: 'bottomleft' }).addTo(appState.dashboardMap);
  attachFullZoomControls(appState.dashboardMap, 'map', 'dashboard');
  attachLiveRadarOverlays(appState.dashboardMap, layerControl, true);

  appState.userMarker = L.marker([appState.lat, appState.lon]).addTo(appState.dashboardMap);

  appState.dashboardMap.on('click', (e) => {
    fetchWeatherData({ lat: e.latlng.lat, lon: e.latlng.lng, saveHistory: true, fresh: true }).then(() => {
      if (appState.streamActive) {
        connectLiveTelemetryStream({ city: appState.city, lat: appState.lat, lon: appState.lon });
      }
    });
  });

  setTimeout(() => {
    if (appState.dashboardMap) appState.dashboardMap.invalidateSize();
  }, 250);
}

function updateDashboardMap(weather, prediction) {
  if (!appState.dashboardMap) return;

  const lat = Number(weather.latitude || weather.lat || appState.lat);
  const lon = Number(weather.longitude || weather.lon || appState.lon);

  const prev = appState.userMarker ? appState.userMarker.getLatLng() : null;
  const moved = !prev || Math.abs(prev.lat - lat) > 0.001 || Math.abs(prev.lng - lon) > 0.001;
  if (moved) {
    appState.dashboardMap.setView([lat, lon], 12);
  }

  if (appState.userMarker) {
    appState.userMarker.setLatLng([lat, lon]);
    const windRow = (weather.wind_speed !== undefined && weather.wind_speed !== null)
      ? `<p style="margin:0 0 2px 0; font-size: 12px;"><b>Wind:</b> ${weather.wind_speed} km/h</p>`
      : '';
    const popupHtml = `
      <div style="font-family: sans-serif; color: #f8fafc; padding: 4px;">
        <h4 style="margin:0 0 4px 0; color: #38bdf8; font-size: 14px;">${weather.city}</h4>
        <p style="margin:0 0 2px 0; font-size: 12px;"><b>Temp:</b> ${weather.temperature}°C (${weather.weather_description || weather.weather_condition || 'Clear'})</p>
        <p style="margin:0 0 2px 0; font-size: 12px;"><b>Rainfall:</b> ${weather.rainfall} mm | <b>River:</b> ${weather.river_level ?? '--'} m</p>
        ${windRow}
        <p style="margin:0; font-size: 12px;"><b>Flood Risk:</b> <span style="color:${prediction ? prediction.color : '#10b981'}; font-weight: bold;">${prediction ? prediction.risk_level : 'Low Risk'} (${prediction ? prediction.probability : '--'}%)</span></p>
      </div>
    `;
    appState.userMarker.bindPopup(popupHtml);
    if (moved) appState.userMarker.openPopup();
  }

  if (appState.floodCircle) appState.dashboardMap.removeLayer(appState.floodCircle);

  const pred = prediction || appState.prediction;
  const circleColor = pred ? (pred.color || '#06b6d4') : '#06b6d4';
  const radiusMeters = pred ? Math.max(1600, pred.probability * 120) : 2000;

  appState.floodCircle = L.circle([lat, lon], {
    color: circleColor,
    fillColor: circleColor,
    fillOpacity: 0.22,
    radius: radiusMeters
  }).addTo(appState.dashboardMap);
}

/* ==========================================================================
   2. INTERACTIVE MAP PAGE LOGIC (/map)
   ========================================================================== */
function initInteractiveMapPage() {
  const container = document.getElementById('map-container');
  if (!container || typeof L === 'undefined') return;

  if (appState.interactiveMap) appState.interactiveMap.remove();

  const initialCity = 'Mumbai';
  const initialCoord = INDIA_CITIES[initialCity] || { lat: 19.0760, lon: 72.8777 };

  const layers = createRealMapLayers();
  appState.interactiveBaseLayers = layers;
  appState.interactiveCurrentBase = layers.street;

  appState.interactiveMap = L.map('map-container', {
    ...FULL_ZOOM_MAP_OPTIONS,
    center: [initialCoord.lat, initialCoord.lon],
    zoom: 6,
    layers: [layers.street]
  });

  const layerControl = L.control.layers(layers.baseMaps, {}, { position: 'topright' }).addTo(appState.interactiveMap);
  L.control.scale({ imperial: false, position: 'bottomleft' }).addTo(appState.interactiveMap);
  attachFullZoomControls(appState.interactiveMap, 'map-container', 'interactive');

  appState.interactiveHotspotsLayer = L.layerGroup().addTo(appState.interactiveMap);
  layerControl.addOverlay(appState.interactiveHotspotsLayer, 'Live Regional Risk Stations');

  // Auto-refresh regional live stations every 30 seconds
  if (appState.mapRefreshTimer) clearInterval(appState.mapRefreshTimer);
  appState.mapRefreshTimer = setInterval(() => {
    plotDistrictWatchMarkers();
  }, 30000);

  attachLiveRadarOverlays(appState.interactiveMap, layerControl, appState.interactiveRadarEnabled, (info, radarLayer) => {
    appState.interactiveRadarLayer = radarLayer;
    const statusEl = document.getElementById('map-radar-status');
    if (statusEl) {
      if (info.radar_time) {
        const dt = new Date(info.radar_time * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        statusEl.innerHTML = `<i class="fa-solid fa-satellite-dish" style="color: #10b981;"></i> Live Radar Synced (${dt})`;
      } else if (info.owm_tiles_enabled) {
        statusEl.innerHTML = `<i class="fa-solid fa-satellite-dish" style="color: #10b981;"></i> OWM Precipitation Radar Active`;
      } else {
        statusEl.innerHTML = `<i class="fa-solid fa-map" style="color: #38bdf8;"></i> Basemaps Ready`;
      }
    }
  });

  plotDistrictWatchMarkers();

  appState.interactiveMap.on('click', (e) => {
    inspectMapLocation(e.latlng.lat, e.latlng.lng);
  });

  jumpMapCity(initialCity);

  setTimeout(() => {
    if (appState.interactiveMap) appState.interactiveMap.invalidateSize();
  }, 250);
}

window.switchInteractiveBaseLayer = function(mode) {
  if (!appState.interactiveMap || !appState.interactiveBaseLayers) return;
  const target = appState.interactiveBaseLayers[mode];
  if (!target) return;

  if (appState.interactiveCurrentBase) {
    appState.interactiveMap.removeLayer(appState.interactiveCurrentBase);
  }
  target.addTo(appState.interactiveMap);
  appState.interactiveCurrentBase = target;

  ['street', 'satellite', 'terrain', 'dark'].forEach(key => {
    const btn = document.getElementById(`btn-layer-${key}`);
    if (btn) btn.className = key === mode ? 'btn-primary' : 'btn-secondary';
  });
};

window.toggleInteractiveRadar = function() {
  appState.interactiveRadarEnabled = !appState.interactiveRadarEnabled;
  const btn = document.getElementById('btn-toggle-radar');
  if (appState.interactiveRadarLayer && appState.interactiveMap) {
    if (appState.interactiveRadarEnabled) appState.interactiveRadarLayer.addTo(appState.interactiveMap);
    else appState.interactiveMap.removeLayer(appState.interactiveRadarLayer);
  }
  if (btn) {
    btn.innerHTML = `<i class="fa-solid fa-cloud-rain"></i> Live Rain Radar: ${appState.interactiveRadarEnabled ? 'ON' : 'OFF'}`;
    btn.style.borderColor = appState.interactiveRadarEnabled ? 'rgba(6, 182, 212, 0.5)' : 'var(--border-color)';
    btn.style.color = appState.interactiveRadarEnabled ? '#38bdf8' : 'var(--text-muted)';
  }
};

async function plotDistrictWatchMarkers() {
  if (!appState.interactiveMap || !appState.interactiveHotspotsLayer) return;
  appState.interactiveHotspotsLayer.clearLayers();

  try {
    const res = await fetch('/api/map/hotspots');
    const data = await res.json();
    if (data.status === 'success' && Array.isArray(data.hotspots)) {
      data.hotspots.forEach((h) => {
        const fill = h.color || '#06b6d4';
        const marker = L.circleMarker([h.lat, h.lon], {
          radius: 8,
          fillColor: fill,
          color: '#ffffff',
          weight: 2,
          opacity: 0.95,
          fillOpacity: 0.88
        }).addTo(appState.interactiveHotspotsLayer);

        marker.bindTooltip(
          `<b>${h.name}</b>${h.state ? ' (' + h.state + ')' : ''}<br>` +
          `Temp: ${h.temperature}°C | Rain: ${h.rainfall} mm<br>` +
          `Flood Risk: <b style="color:${fill};">${h.risk_level} (${h.probability}%)</b>`,
          { direction: 'top', offset: [0, -6] }
        );

        marker.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          jumpMapCity(h.name);
        });
      });
      return;
    }
  } catch (err) {
    console.warn('Hotspots API fallback:', err);
  }

  const keyCities = [
    'Mumbai', 'Delhi', 'Kolkata', 'Chennai', 'Bengaluru', 'Guwahati',
    'Patna', 'Wayanad', 'Pune', 'Hyderabad', 'Jaipur', 'Kochi',
    'Ahmedabad', 'Lucknow', 'Srinagar', 'Coimbatore', 'Varanasi', 'Bhubaneswar'
  ];

  keyCities.forEach((city) => {
    const data = INDIA_CITIES[city];
    if (!data) return;
    const marker = L.circleMarker([data.lat, data.lon], {
      radius: 7,
      fillColor: '#06b6d4',
      color: '#ffffff',
      weight: 1.5,
      opacity: 0.9,
      fillOpacity: 0.8
    }).addTo(appState.interactiveHotspotsLayer);

    marker.bindTooltip(`<b>${city}</b> (${data.state})<br><span style="font-size:11px;color:#94a3b8;">Click for live ML forecast</span>`, {
      direction: 'top',
      offset: [0, -6]
    });

    marker.on('click', (e) => {
      L.DomEvent.stopPropagation(e);
      jumpMapCity(city);
    });
  });
}

window.jumpMapCity = function(cityName) {
  if (!cityName) return;
  const input = document.getElementById('map-city-input');
  if (input) input.value = cityName;

  const select = document.getElementById('map-district-select');
  if (select && Array.from(select.options).some(o => o.value === cityName)) {
    select.value = cityName;
  }

  locateMapCity(cityName);
};

window.locateMapCity = async function(customCity) {
  const cityInput = customCity || (document.getElementById('map-city-input') ? document.getElementById('map-city-input').value.trim() : 'Mumbai');
  if (!cityInput) return;

  let preset = INDIA_CITIES[cityInput];
  if (!preset) {
    const matchKey = Object.keys(INDIA_CITIES).find(k => k.toLowerCase() === cityInput.toLowerCase());
    if (matchKey) preset = INDIA_CITIES[matchKey];
  }

  try {
    let url = `/api/location?city=${encodeURIComponent(cityInput)}`;
    if (preset) {
      url = `/api/location?lat=${preset.lat}&lon=${preset.lon}&city=${encodeURIComponent(cityInput)}`;
    }
    const res = await fetch(url);
    const data = await res.json();
    if (data.status === 'success') {
      const lat = data.latitude || (preset ? preset.lat : 19.0760);
      const lon = data.longitude || (preset ? preset.lon : 72.8777);
      renderInteractiveLocation(data, lat, lon);
    }
  } catch (err) {
    console.error('Map locate error:', err);
  }
};

window.locateUserGPS = function() {
  if (!navigator.geolocation) {
    alert('Geolocation is not supported by your browser.');
    return;
  }

  const btn = document.getElementById('gps-detect-btn');
  const origText = btn ? btn.innerHTML : '';
  if (btn) btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Detecting...';

  navigator.geolocation.getCurrentPosition(
    async (pos) => {
      await inspectMapLocation(pos.coords.latitude, pos.coords.longitude);
      if (btn) btn.innerHTML = origText;
    },
    (err) => {
      alert('Unable to retrieve GPS coordinates: ' + err.message);
      if (btn) btn.innerHTML = origText;
    },
    { timeout: 10000, enableHighAccuracy: true }
  );
};

async function inspectMapLocation(lat, lon) {
  try {
    const res = await fetch(`/api/location?lat=${lat}&lon=${lon}`);
    const data = await res.json();
    if (data.status === 'success') {
      renderInteractiveLocation(data, lat, lon);
    }
  } catch (e) {
    console.error('Inspection error:', e);
  }
}

function renderInteractiveLocation(data, lat, lon) {
  if (!appState.interactiveMap) return;

  appState.interactiveMap.flyTo([lat, lon], 11, { duration: 1.0 });

  if (appState.interactiveMarker) appState.interactiveMarker.setLatLng([lat, lon]);
  else appState.interactiveMarker = L.marker([lat, lon]).addTo(appState.interactiveMap);

  const riskColor = data.color || (data.probability > 50 ? '#ef4444' : '#10b981');

  appState.interactiveMarker.bindPopup(`
    <div style="font-family: sans-serif; color: #f8fafc; padding: 4px; min-width: 185px;">
      <h3 style="margin: 0 0 4px 0; color: #38bdf8; font-size: 15px;">${data.city || data.location || 'Location'}</h3>
      <div style="font-size: 11px; color: #94a3b8; margin-bottom: 4px;">${data.data_source || 'Live Telemetry'}</div>
      <div style="font-size: 12px; margin-bottom: 3px;"><b>Coordinates:</b> ${lat.toFixed(4)}, ${lon.toFixed(4)}</div>
      <div style="font-size: 12px; margin-bottom: 3px;"><b>Temperature:</b> ${data.temperature}°C</div>
      <div style="font-size: 12px; margin-bottom: 3px;"><b>24h Rainfall:</b> ${data.rainfall} mm</div>
      <div style="font-size: 12px; margin-bottom: 3px;"><b>River Level:</b> ${data.river_level ?? '--'} m</div>
      <div style="font-size: 12px; margin-top: 5px; padding-top: 4px; border-top: 1px solid rgba(255,255,255,0.12);">
        <b>Flood Risk:</b> <span style="color: ${riskColor}; font-weight: bold;">${data.risk_level || 'Low Risk'} (${data.probability}%)</span>
      </div>
    </div>
  `).openPopup();

  if (appState.interactiveCircle) appState.interactiveMap.removeLayer(appState.interactiveCircle);

  const radius = Math.max(1800, (data.probability || 15) * 120);
  appState.interactiveCircle = L.circle([lat, lon], {
    color: riskColor,
    fillColor: riskColor,
    fillOpacity: 0.25,
    radius
  }).addTo(appState.interactiveMap);

  setText('map-info-city', data.city || data.location || 'Selected District');
  setText('map-info-coords', `Lat: ${lat.toFixed(4)} | Lon: ${lon.toFixed(4)} • ${data.is_live ? 'LIVE' : 'FALLBACK'}`);
  setText('map-info-cond', data.weather_description || data.weather_condition || 'Live Weather Data');
  setText('map-info-temp', `${data.temperature} °C`);
  setText('map-info-rain', `${data.rainfall} mm`);

  const riskBadge = document.getElementById('map-risk-badge');
  if (riskBadge) {
    riskBadge.textContent = `${(data.risk_level || 'LOW RISK').toUpperCase()} (${data.probability}%)`;
    riskBadge.className = `badge ${data.badge_class || getBadgeClass(data.risk_level)}`;
  }

  const adviceEl = document.getElementById('map-risk-advice');
  if (adviceEl) {
    adviceEl.textContent = data.recommendation || 'Live weather parameters within normal baseline.';
    adviceEl.style.color = data.probability >= 60 ? '#f87171' : (data.probability >= 40 ? '#fbbf24' : 'var(--text-muted)');
  }
}

/* ==========================================================================
   3. SAFE ROUTE FINDER PAGE LOGIC (/route - Real OSRM + Real ML Waypoints)
   ========================================================================== */
function initRouteMapPage() {
  const container = document.getElementById('route-map-container');
  if (!container || typeof L === 'undefined') return;

  if (appState.routeMap) appState.routeMap.remove();

  const layers = createRealMapLayers();
  appState.routeMap = L.map('route-map-container', {
    ...FULL_ZOOM_MAP_OPTIONS,
    center: [11.1271, 78.6569],
    zoom: 7,
    layers: [layers.street]
  });

  const layerControl = L.control.layers(layers.baseMaps, {}, { position: 'topright' }).addTo(appState.routeMap);
  L.control.scale({ imperial: false, position: 'bottomleft' }).addTo(appState.routeMap);
  attachFullZoomControls(appState.routeMap, 'route-map-container', 'route');
  attachLiveRadarOverlays(appState.routeMap, layerControl, true);

  appState.routeLayerGroup = L.layerGroup().addTo(appState.routeMap);

  evaluateTravelRoute();

  setTimeout(() => {
    if (appState.routeMap) appState.routeMap.invalidateSize();
  }, 250);
}

window.switchRouteTab = function(tab) {
  const citiesBtn = document.getElementById('tab-btn-cities');
  const gpxBtn = document.getElementById('tab-btn-gpx');
  const citiesContent = document.getElementById('tab-cities-content');
  const gpxContent = document.getElementById('tab-gpx-content');

  if (tab === 'cities') {
    if (citiesBtn) citiesBtn.className = 'btn-primary';
    if (gpxBtn) gpxBtn.className = 'btn-secondary';
    if (citiesContent) citiesContent.style.display = 'block';
    if (gpxContent) gpxContent.style.display = 'none';
  } else {
    if (citiesBtn) citiesBtn.className = 'btn-secondary';
    if (gpxBtn) gpxBtn.className = 'btn-primary';
    if (citiesContent) citiesContent.style.display = 'none';
    if (gpxContent) gpxContent.style.display = 'block';
  }
};

window.setPresetRoute = function(origin, dest) {
  const originInput = document.getElementById('route-origin');
  const destInput = document.getElementById('route-dest');
  if (originInput) originInput.value = origin;
  if (destInput) destInput.value = dest;
  evaluateTravelRoute();
};

window.evaluateTravelRoute = async function() {
  const originName = document.getElementById('route-origin') ? document.getElementById('route-origin').value.trim() : 'Chennai';
  const destName = document.getElementById('route-dest') ? document.getElementById('route-dest').value.trim() : 'Coimbatore';

  if (!appState.routeMap || !appState.routeLayerGroup) return;
  setText('route-status-text', 'EVALUATING LIVE ROUTE TELEMETRY & ML RISK...');

  try {
    const originPreset = INDIA_CITIES[originName];
    const destPreset = INDIA_CITIES[destName];

    const res = await fetch('/api/route', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        origin: originName,
        destination: destName,
        origin_lat: originPreset ? originPreset.lat : null,
        origin_lon: originPreset ? originPreset.lon : null,
        dest_lat: destPreset ? destPreset.lat : null,
        dest_lon: destPreset ? destPreset.lon : null
      })
    });
    const data = await res.json();
    if (data.status === 'success') {
      renderEvaluatedRouteOnMap(data);
    } else {
      setText('route-status-text', data.message || 'Route evaluation failed');
    }
  } catch (err) {
    console.error('Route evaluation error:', err);
    setText('route-status-text', 'Unable to reach route evaluation API.');
  }
};

function renderEvaluatedRouteOnMap(data) {
  appState.routeLayerGroup.clearLayers();
  const waypoints = data.waypoints || [];
  const geometry = (data.geometry && data.geometry.length > 1)
    ? data.geometry
    : waypoints.map(w => [w.lat, w.lon]);

  const maxProb = data.max_probability ?? 15.0;
  const lineColor = maxProb >= 60 ? '#ef4444' : (maxProb >= 40 ? '#f59e0b' : '#10b981');

  const mainPolyline = L.polyline(geometry, {
    color: lineColor,
    weight: 5,
    opacity: 0.85,
    lineJoin: 'round'
  }).addTo(appState.routeLayerGroup);

  L.polyline(geometry, {
    color: '#38bdf8',
    weight: 2,
    opacity: 0.9,
    dashArray: '4, 8'
  }).addTo(appState.routeLayerGroup);

  if (waypoints.length > 0) {
    const first = waypoints[0];
    const last = waypoints[waypoints.length - 1];

    const startIcon = L.divIcon({
      className: 'pulse-marker-icon',
      html: '<div class="pulse-marker-circle" style="background:#10b981;"></div>'
    });
    L.marker([first.lat, first.lon], { icon: startIcon }).addTo(appState.routeLayerGroup)
      .bindPopup(`<b>Start:</b> ${first.name}<br><b>Risk:</b> ${first.risk_level} (${first.probability}%)`).openPopup();

    const endIcon = L.divIcon({
      className: 'pulse-marker-icon',
      html: '<div class="pulse-marker-circle" style="background:#06b6d4;"></div>'
    });
    L.marker([last.lat, last.lon], { icon: endIcon }).addTo(appState.routeLayerGroup)
      .bindPopup(`<b>Destination:</b> ${last.name}<br><b>Risk:</b> ${last.risk_level} (${last.probability}%)`);

    waypoints.forEach((wp, idx) => {
      if (idx === 0 || idx === waypoints.length - 1) return;
      const color = wp.color || (wp.probability >= 60 ? '#ef4444' : (wp.probability >= 40 ? '#f59e0b' : '#10b981'));
      const marker = L.circleMarker([wp.lat, wp.lon], {
        radius: 7,
        fillColor: color,
        color: '#fff',
        weight: 1.5,
        fillOpacity: 0.95
      }).addTo(appState.routeLayerGroup);

      marker.bindPopup(`
        <div style="font-family:sans-serif; color:#f8fafc; font-size:12px;">
          <b>${wp.name}</b><br>
          Temp: ${wp.temperature}°C | Rain: ${wp.rainfall} mm<br>
          River Est: ${wp.river_level} m<br>
          <b>ML Flood Risk:</b> <span style="color:${color}; font-weight:bold;">${wp.risk_level} (${wp.probability}%)</span>
        </div>
      `);
    });
  }

  appState.routeMap.fitBounds(mainPolyline.getBounds(), { padding: [50, 50] });
  renderRouteDetails(data);
}

function renderRouteDetails(data) {
  const waypoints = data.waypoints || [];
  const maxRisk = data.max_probability ?? 0;
  const overall = data.overall_risk || { risk_level: 'Low Risk', color: '#10b981', badge_class: 'risk-low' };

  setText('route-max-prob', `${maxRisk}%`);
  setText('rec-route-name', data.recommended_route || 'Primary Corridor');

  const probEl = document.getElementById('route-max-prob');
  if (probEl) probEl.style.color = overall.color;

  const banner = document.getElementById('route-status-banner');
  if (banner) banner.className = `risk-banner ${overall.badge_class || getBadgeClass(overall.risk_level)}`;

  const statusText = document.getElementById('route-status-text');
  const statusAdvice = document.getElementById('route-status-advice');
  if (maxRisk >= 60) {
    if (statusText) statusText.textContent = 'HIGH FLOOD HAZARD DETECTED ON ROUTE';
    if (statusAdvice) statusAdvice.textContent = `Peak flood probability along this corridor is ${maxRisk}%. Delay non-essential travel or switch to an elevated route.`;
  } else if (maxRisk >= 40) {
    if (statusText) statusText.textContent = 'MODERATE WEATHER CAUTION ALONG CORRIDOR';
    if (statusAdvice) statusAdvice.textContent = `Peak flood probability is ${maxRisk}%. Watch for waterlogging in low-lying stretches.`;
  } else {
    if (statusText) statusText.textContent = 'RECOMMENDED SAFEST ROUTE IS CLEAR & SAFE';
    if (statusAdvice) statusAdvice.textContent = `All ${waypoints.length} live route checkpoints report safe weather & normal hydrological levels.`;
  }

  const waypointsList = document.getElementById('route-waypoints-list');
  if (waypointsList) {
    waypointsList.innerHTML = waypoints.map(w => `
      <div style="display: flex; justify-content: space-between; align-items: center; padding: 0.55rem 0.75rem; background: rgba(0,0,0,0.25); border-radius: var(--radius-sm); font-size: 0.82rem;">
        <div>
          <span style="font-weight: 600; color: #fff;">${w.name}</span>
          <div style="font-size: 0.72rem; color: var(--text-dim);">Rain: ${w.rainfall} mm • Temp: ${w.temperature}°C • River: ${w.river_level} m</div>
        </div>
        <span class="badge ${getBadgeClass(w.risk_level)}" style="padding: 2px 8px; font-size: 0.7rem;">
          ${w.risk_level} (${w.probability}%)
        </span>
      </div>
    `).join('');
  }

  const comparisonContainer = document.getElementById('routes-comparison-container');
  if (comparisonContainer) {
    const routes = data.routes && data.routes.length > 0 ? data.routes : [{
      name: data.recommended_route,
      distance_km: data.distance_km || '--',
      duration_min: data.duration_min || 0,
      max_probability: maxRisk,
      overall_risk: overall,
      routing_source: 'GPX Track'
    }];

    comparisonContainer.innerHTML = routes.map((r, idx) => {
      const hrs = Math.floor((r.duration_min || 0) / 60);
      const mins = (r.duration_min || 0) % 60;
      const eta = r.duration_min ? `${hrs}h ${mins}m` : 'N/A';
      return `
        <div class="glass-card" style="padding: 1rem; border-left: 4px solid ${idx === 0 ? 'var(--accent-emerald)' : 'var(--accent-cyan)'};">
          <div style="display: flex; justify-content: space-between; align-items: center; gap: 1rem; flex-wrap: wrap;">
            <div>
              <h4 style="color: #fff; font-size: 0.95rem;">${r.name}</h4>
              <p style="font-size: 0.8rem; color: var(--text-muted); margin-top: 2px;">
                Distance: ${r.distance_km} km | Est. Travel Time: ${eta} | Source: ${r.routing_source || 'OSRM'}
              </p>
            </div>
            <span class="badge ${getBadgeClass(r.overall_risk ? r.overall_risk.risk_level : 'Low Risk')}" style="padding: 0.35rem 0.85rem;">
              ${idx === 0 ? 'RECOMMENDED • ' : ''}MAX ${r.max_probability}%
            </span>
          </div>
        </div>
      `;
    }).join('');
  }
}

window.handleGpxFileSelect = function(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function(e) {
    const xmlInput = document.getElementById('gpx-xml-input');
    if (xmlInput) xmlInput.value = e.target.result;
  };
  reader.readAsText(file);
};

window.evaluateGpxTrack = async function() {
  const xmlInput = document.getElementById('gpx-xml-input');
  if (!xmlInput || !xmlInput.value.trim()) {
    alert('Please select a GPX file or paste GPX track XML content.');
    return;
  }
  try {
    setText('route-status-text', 'ANALYZING GPX COORDINATES & LIVE FLOOD RISK...');
    const res = await fetch('/api/route/gpx', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ gpx_xml: xmlInput.value.trim() })
    });
    const data = await res.json();
    if (data.status === 'success') {
      renderEvaluatedRouteOnMap(data);
    } else {
      alert(data.message || 'Invalid GPX track XML.');
    }
  } catch (err) {
    alert('Failed to evaluate GPX track: ' + err.message);
  }
};

/* ==========================================================================
   4. FLOOD SIMULATOR PAGE LOGIC (/flood - Real Backend Scikit-learn ML)
   ========================================================================== */
function initFloodSimPage() {
  runFloodPrediction(false);
}

window.scheduleFloodPrediction = function() {
  if (appState.simDebounceTimer) clearTimeout(appState.simDebounceTimer);
  appState.simDebounceTimer = setTimeout(() => {
    runFloodPrediction(false);
  }, 150);
};

window.loadLiveWeatherIntoSimulator = async function() {
  const cityInput = document.getElementById('sim-live-city');
  const city = cityInput && cityInput.value.trim() ? cityInput.value.trim() : 'Coimbatore';
  const btn = document.getElementById('sim-load-live-btn');
  const origHtml = btn ? btn.innerHTML : '';
  if (btn) btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Loading...';

  try {
    const res = await fetch(`/api/weather?city=${encodeURIComponent(city)}&fresh=1`);
    const w = await res.json();
    if (w.status === 'success') {
      setSliderValue('sim-city', null, w.city);
      setSliderValue('sim-rainfall', 'val-sim-rainfall', w.rainfall, ' mm');
      setSliderValue('sim-prev-rain', 'val-sim-prev-rain', w.previous_rainfall ?? 0, ' mm');
      setSliderValue('sim-water-level', 'val-sim-water', w.river_level ?? 0.5, ' m');
      setSliderValue('sim-soil', 'val-sim-soil', w.soil_moisture ?? 40, ' %');
      setSliderValue('sim-humidity', 'val-sim-humidity', w.humidity, ' %');
      setSliderValue('sim-pressure', 'val-sim-pressure', w.pressure, ' hPa');
      setSliderValue('sim-temp', 'val-sim-temp', w.temperature, ' °C');
      setSliderValue('sim-wind', 'val-sim-wind', w.wind_speed, ' km/h');

      const patEl = document.getElementById('sim-pattern');
      if (patEl) {
        const cond = (w.weather_condition || '').toLowerCase();
        patEl.value = cond.includes('storm') ? 'stormy' : (cond.includes('rain') ? 'rainy' : (cond.includes('cloud') ? 'cloudy' : 'clear'));
      }
      await runFloodPrediction(false);
    }
  } catch (err) {
    console.error('Failed to load live weather into simulator:', err);
  } finally {
    if (btn) btn.innerHTML = origHtml;
  }
};

function setSliderValue(inputId, labelId, value, suffix = '') {
  const el = document.getElementById(inputId);
  if (el && value !== undefined && value !== null) {
    el.value = value;
  }
  if (labelId && value !== undefined && value !== null) {
    setText(labelId, `${value}${suffix}`);
  }
}

window.runFloodPrediction = async function(saveHistory = false) {
  const getVal = (id, fallback) => {
    const el = document.getElementById(id);
    return el ? el.value : fallback;
  };

  const payload = {
    city: getVal('sim-city', 'Simulation Location'),
    rainfall: parseFloat(getVal('sim-rainfall', 65)),
    previous_rainfall: parseFloat(getVal('sim-prev-rain', 42)),
    river_level: parseFloat(getVal('sim-water-level', 2.2)),
    soil_moisture: parseFloat(getVal('sim-soil', 76)),
    humidity: parseFloat(getVal('sim-humidity', 88)),
    pressure: parseFloat(getVal('sim-pressure', 1001)),
    temperature: parseFloat(getVal('sim-temp', 29.0)),
    wind_speed: parseFloat(getVal('sim-wind', 28)),
    season: getVal('sim-season', 'monsoon'),
    weather_pattern: getVal('sim-pattern', 'stormy'),
    save_history: Boolean(saveHistory)
  };

  try {
    const res = await fetch('/api/predict', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const pred = await res.json();
    if (pred.status !== 'success') return;

    const prob = pred.probability;
    const riskLevel = pred.risk_level;
    const badgeClass = pred.badge_class || getBadgeClass(riskLevel);
    const color = pred.color || '#06b6d4';

    setText('sim-prob-val', `${prob}%`);
    setText('sim-risk-badge-text', riskLevel);
    setText('sim-confidence-val', `${pred.confidence}%`);
    setText('sim-model-meta', pred.model_accuracy ? `${pred.model_type} (${pred.model_accuracy}% acc)` : (pred.model_type || 'RandomForest ML'));

    const badgeEl = document.getElementById('sim-risk-badge');
    if (badgeEl) {
      badgeEl.textContent = saveHistory ? `${riskLevel.toUpperCase()} • SAVED TO DB` : `${riskLevel.toUpperCase()} DETECTED`;
      badgeEl.className = `badge ${badgeClass}`;
    }

    const gaugeCircle = document.getElementById('sim-gauge-circle');
    if (gaugeCircle) {
      const deg = Math.round((prob / 100.0) * 360);
      gaugeCircle.style.background = `conic-gradient(${color} 0deg, ${color} ${deg}deg, rgba(255, 255, 255, 0.08) ${deg}deg 360deg)`;
      gaugeCircle.style.boxShadow = `0 0 25px ${color}40`;
    }

    const factorsList = document.getElementById('sim-factors-list');
    if (factorsList) {
      const factors = [];
      if (payload.rainfall > 35) factors.push(`Heavy precipitation volume (${payload.rainfall} mm in 24h)`);
      if (payload.previous_rainfall > 40) factors.push(`Accumulated prior rainfall (${payload.previous_rainfall} mm)`);
      if (payload.river_level > 1.8) factors.push(`Elevated river/channel water level (${payload.river_level} m)`);
      if (payload.soil_moisture > 75) factors.push(`Saturated soil moisture (${payload.soil_moisture}%)`);
      if (payload.humidity > 85) factors.push(`High relative humidity (${payload.humidity}%)`);
      if (payload.pressure < 1005) factors.push(`Low barometric pressure (${payload.pressure} hPa)`);
      if (factors.length === 0) factors.push(pred.reason || 'Parameters are within normal meteorological operating bounds.');
      factorsList.innerHTML = factors.map(f => `<li>${f}</li>`).join('');
    }

    setText('sim-advice-text', pred.recommendation);
  } catch (err) {
    console.error('Simulator ML inference error:', err);
  }
};

/* ==========================================================================
   5. HISTORICAL DATA PAGE LOGIC (/history)
   ========================================================================== */
function initHistoryPage() {
  fetchHistoricalAnalytics();
}

async function fetchHistoricalAnalytics() {
  try {
    const res = await fetch('/api/history?limit=100');
    const data = await res.json();
    const records = data.history || [];
    appState.historyRecords = records;

    renderHistoryPageTable(records);
    renderHistoricalCharts(records);
  } catch (err) {
    console.error('History fetch error:', err);
  }
}

window.filterHistoryTable = function() {
  const input = document.getElementById('history-table-filter');
  const query = input ? input.value.trim().toLowerCase() : '';
  const filtered = query
    ? appState.historyRecords.filter(r => String(r.location || '').toLowerCase().includes(query))
    : appState.historyRecords;
  renderHistoryPageTable(filtered);
};

window.exportHistoryCsv = function() {
  const records = appState.historyRecords || [];
  if (records.length === 0) {
    alert('No historical records available to export.');
    return;
  }
  const headers = ['id', 'timestamp', 'location', 'temperature', 'humidity', 'rainfall', 'wind_speed', 'pressure', 'weather_condition', 'risk_level', 'probability', 'confidence'];
  const csvRows = [headers.join(',')];
  records.forEach(r => {
    const vals = headers.map(h => `"${String(r[h] ?? '').replace(/"/g, '""')}"`);
    csvRows.push(vals.join(','));
  });
  const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `hydroai_history_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

function renderHistoryPageTable(records) {
  const pageTbody = document.getElementById('history-table-body');
  if (pageTbody) {
    if (records.length === 0) {
      pageTbody.innerHTML = `<tr><td colspan="9" style="text-align: center; color: var(--text-dim); padding: 24px;">No historical prediction logs recorded yet. Run a weather query or simulation to record data.</td></tr>`;
    } else {
      pageTbody.innerHTML = records.map(r => `
        <tr>
          <td>${r.timestamp}</td>
          <td><strong>${r.location}</strong></td>
          <td>${r.temperature}°C</td>
          <td>${r.humidity ?? '--'}%</td>
          <td>${r.rainfall} mm</td>
          <td>${r.wind_speed} km/h</td>
          <td>${r.weather_condition || 'Cloudy'}</td>
          <td><span class="badge ${getBadgeClass(r.risk_level)}">${r.risk_level}</span></td>
          <td><strong>${r.probability}%</strong></td>
        </tr>
      `).join('');
    }
  }
  renderHistoryTable(records);
}

function renderHistoricalCharts(records) {
  if (typeof Chart === 'undefined') return;

  const trendCtx = document.getElementById('trendChart');
  if (trendCtx) {
    if (appState.trendChartInstance) appState.trendChartInstance.destroy();

    const slice = records.slice(0, 12).reverse();
    const sampleLabels = slice.length > 0 ? slice.map(r => r.location) : ['No Logs'];
    const rainData = slice.length > 0 ? slice.map(r => r.rainfall) : [0];
    const tempData = slice.length > 0 ? slice.map(r => r.temperature) : [0];

    appState.trendChartInstance = new Chart(trendCtx, {
      type: 'line',
      data: {
        labels: sampleLabels,
        datasets: [
          {
            label: 'Rainfall (mm)',
            data: rainData,
            borderColor: '#06b6d4',
            backgroundColor: 'rgba(6, 182, 212, 0.12)',
            fill: true,
            tension: 0.35
          },
          {
            label: 'Temperature (°C)',
            data: tempData,
            borderColor: '#f59e0b',
            backgroundColor: 'transparent',
            borderDash: [5, 5],
            tension: 0.35
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { labels: { color: '#94a3b8' } } },
        scales: {
          x: { ticks: { color: '#64748b' }, grid: { color: 'rgba(255,255,255,0.05)' } },
          y: { ticks: { color: '#64748b' }, grid: { color: 'rgba(255,255,255,0.05)' } }
        }
      }
    });
  }

  const distCtx = document.getElementById('riskDistChart');
  if (distCtx) {
    if (appState.riskDistChartInstance) appState.riskDistChartInstance.destroy();

    const counts = { veryLow: 0, low: 0, moderate: 0, high: 0, severe: 0 };
    records.forEach(r => {
      const rl = String(r.risk_level || '').toLowerCase();
      if (rl.includes('very low')) counts.veryLow++;
      else if (rl.includes('low')) counts.low++;
      else if (rl.includes('moderate') || rl.includes('medium')) counts.moderate++;
      else if (rl.includes('severe')) counts.severe++;
      else if (rl.includes('high')) counts.high++;
      else counts.low++;
    });

    const total = records.length;
    appState.riskDistChartInstance = new Chart(distCtx, {
      type: 'doughnut',
      data: {
        labels: ['Very Low', 'Low', 'Moderate', 'High', 'Severe'],
        datasets: [{
          data: total > 0 ? [counts.veryLow, counts.low, counts.moderate, counts.high, counts.severe] : [1, 0, 0, 0, 0],
          backgroundColor: ['#10b981', '#06b6d4', '#f59e0b', '#f97316', '#ef4444'],
          borderWidth: 0
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: 'bottom', labels: { color: '#94a3b8' } } }
      }
    });
  }
}

window.clearHistoryRecords = async function() {
  if (!confirm('Are you sure you want to clear all prediction history records?')) return;
  try {
    const res = await fetch('/api/history', { method: 'DELETE' });
    const data = await res.json();
    if (data.status === 'success') fetchHistoricalAnalytics();
  } catch (e) {
    console.error('Clear history error:', e);
  }
};

/* ==========================================================================
   6. GLOBAL WEATHER API & TELEMETRY HANDLERS
   ========================================================================== */
function handleBrowserGeolocation() {
  if (!navigator.geolocation) {
    showAlert('Geolocation is not supported by your browser.');
    return;
  }

  showAlert('Detecting current location via Browser Geolocation...', 'info');

  navigator.geolocation.getCurrentPosition(
    (position) => {
      const lat = position.coords.latitude;
      const lon = position.coords.longitude;
      appState.lat = lat;
      appState.lon = lon;
      hideAlert();
      fetchWeatherData({ lat, lon, saveHistory: true, fresh: true }).then(() => {
        if (appState.streamActive) {
          connectLiveTelemetryStream({ city: appState.city, lat: appState.lat, lon: appState.lon });
        }
      });
    },
    (error) => {
      let msg = 'Location access denied or unavailable.';
      if (error.code === error.PERMISSION_DENIED) {
        msg = 'Permission denied. Please allow location access in your browser.';
      }
      showAlert(msg, 'error');
    },
    { timeout: 10000, enableHighAccuracy: true }
  );
}

async function fetchWeatherData(params = {}) {
  try {
    let url = '/api/weather?';
    if (params.lat && params.lon) url += `lat=${params.lat}&lon=${params.lon}`;
    else if (params.city) url += `city=${encodeURIComponent(params.city)}`;
    else url += 'city=Coimbatore';

    if (params.fresh) url += '&fresh=1';

    const response = await fetch(url);
    if (!response.ok) throw new Error('HTTP error ' + response.status);
    const data = await response.json();

    if (data.status === 'success') {
      appState.currentWeather = data;
      appState.city = data.city;
      appState.lat = data.latitude || data.lat;
      appState.lon = data.longitude || data.lon;

      updateWeatherUI(data);
      fetchForecastData({ city: data.city, lat: appState.lat, lon: appState.lon });
      await triggerFloodPrediction(data, params.saveHistory !== false);
      hideAlert();
    } else {
      showAlert(data.message || 'Unable to fetch live weather.');
    }
  } catch (err) {
    showAlert('Unable to fetch live weather.');
  }
}

function updateWeatherUI(w) {
  setText('locationName', w.city || 'Location');
  setText('coordsText', `Lat: ${Number(w.latitude || w.lat).toFixed(4)}° | Lon: ${Number(w.longitude || w.lon).toFixed(4)}°`);
  setText('lastUpdated', `Updated: ${w.last_updated || 'Just now'}`);
  setText('temperatureVal', `${w.temperature}°C`);
  setText('feelsLikeVal', `Feels like ${w.feels_like || w.temperature}°C`);
  setText('weatherDesc', w.weather_description || w.description || 'Clear Sky');

  const srcBadge = document.getElementById('dataSourceBadge');
  if (srcBadge) {
    const isLive = w.is_live !== false;
    srcBadge.innerHTML = `<i class="fas ${isLive ? 'fa-satellite-dish' : 'fa-database'}"></i> ${w.data_source || (isLive ? 'Live Telemetry' : 'Fallback')}`;
    srcBadge.style.color = isLive ? '#34d399' : '#fbbf24';
    srcBadge.style.borderColor = isLive ? 'rgba(16, 185, 129, 0.35)' : 'rgba(245, 158, 11, 0.35)';
  }

  const iconImg = document.getElementById('weatherIconImg');
  if (iconImg) {
    const iconCode = w.weather_icon || '01d';
    iconImg.src = `https://openweathermap.org/img/wn/${iconCode}@2x.png`;
    iconImg.alt = w.weather_description || 'Weather Icon';
  }

  setText('temperatureVal2', `${w.temperature}°C`);
  setText('feelsLikeVal2', `Feels like ${w.feels_like || w.temperature}°C`);
  setText('humidityVal', `${w.humidity}%`);
  setText('humidityVal2', `${w.humidity}%`);
  setText('rainfallVal', `${w.rainfall} mm`);
  setText('rainfallVal2', `${w.rainfall} mm`);
  setText('prevRainfallVal', `Prev 24h: ${w.previous_rainfall ?? 0} mm`);
  setText('pressureVal', `${w.pressure} hPa`);
  setText('pressureVal2', `${w.pressure} hPa`);
  setText('windSpeedVal', `${w.wind_speed} km/h`);
  setText('windSpeedVal2', `${w.wind_speed} km/h`);
  setText('windDirVal', `Direction: ${w.wind_direction || 'N/A'}`);
  setText('cloudVal', `${w.cloud_percentage ?? w.clouds ?? 0}%`);
  setText('visibilityVal', `${w.visibility} km`);
  setText('uvVal', `${w.uv_index ?? 5}`);
  setText('aqiVal', w.air_quality_index || 'Good');
  setText('sunriseVal', w.sunrise || '06:00 AM');
  setText('sunsetVal', w.sunset || '06:45 PM');
  setText('riverLevelVal', `${w.river_level ?? 0.4} m`);
  setText('soilMoistureVal', `${w.soil_moisture ?? 40}%`);
}

async function fetchForecastData(params = {}) {
  try {
    const url = `/api/forecast?city=${encodeURIComponent(params.city)}&lat=${params.lat}&lon=${params.lon}`;
    const response = await fetch(url);
    if (!response.ok) return;
    const data = await response.json();
    if (data.status === 'success' && data.forecast) renderForecastCards(data.forecast);
  } catch (err) {
    console.error('Forecast fetch error:', err);
  }
}

function renderForecastCards(forecast) {
  const container = document.getElementById('forecastGrid');
  if (!container) return;

  container.innerHTML = forecast.map(item => `
    <div class="forecast-card">
      <div class="forecast-day">${item.day}</div>
      <div class="forecast-date">${item.date || ''}</div>
      <img class="forecast-icon-img" src="https://openweathermap.org/img/wn/${item.weather_icon || '02d'}.png" alt="${item.condition}">
      <div class="forecast-temp">${item.temp_high || item.max_temp}° <span>/ ${item.temp_low || item.min_temp}°C</span></div>
      <div class="forecast-meta">
        <div><i class="fas fa-cloud-rain"></i> ${item.rain_chance || 0}%</div>
        <div><i class="fas fa-wind"></i> ${item.wind_speed || 12} km/h</div>
      </div>
    </div>
  `).join('');
}

async function triggerFloodPrediction(weatherData, saveHistory = true) {
  try {
    const payload = {
      city: weatherData.city,
      latitude: weatherData.latitude || weatherData.lat,
      longitude: weatherData.longitude || weatherData.lon,
      rainfall: weatherData.rainfall,
      temperature: weatherData.temperature,
      humidity: weatherData.humidity,
      pressure: weatherData.pressure,
      wind_speed: weatherData.wind_speed,
      visibility: weatherData.visibility,
      cloud_cover: weatherData.cloud_percentage ?? weatherData.clouds,
      previous_rainfall: weatherData.previous_rainfall,
      river_level: weatherData.river_level,
      soil_moisture: weatherData.soil_moisture,
      weather_condition: weatherData.weather_condition,
      save_history: saveHistory
    };

    const response = await fetch('/api/predict', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (!response.ok) throw new Error('Prediction API Error');

    const data = await response.json();
    if (data.status === 'success') {
      appState.prediction = data;
      updateFloodUI(data);
      updateDashboardMap(weatherData, data);
      fetchPredictionHistory();
    }
  } catch (err) {
    console.warn('Prediction service notice:', err);
  }
}

function updateFloodUI(pred) {
  setText('floodStatusText', pred.flood === 'Yes' ? 'YES (FLOOD ALERT)' : 'NO (SAFE)');
  setText('probabilityPctText', `${pred.probability}%`);
  setText('confidencePctText', `${pred.confidence}%`);
  setText('modelMetaVal', pred.model_accuracy ? `${pred.model_type} (${pred.model_accuracy}%)` : (pred.model_type || 'RandomForest ML'));
  setText('reasonText', pred.reason || '');

  const badgeEl = document.getElementById('riskBadge');
  if (badgeEl) {
    badgeEl.textContent = pred.risk_level;
    badgeEl.className = `badge-risk ${pred.badge_class || getBadgeClass(pred.risk_level)}`;
  }

  setText('aiRecommendationText', pred.recommendation);
  drawRiskGauge(pred.probability, pred.color || '#06b6d4');
}

function drawRiskGauge(probabilityPct, strokeColor) {
  const canvas = document.getElementById('gaugeCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  const cx = w / 2;
  const cy = h - 15;
  const radius = 70;

  ctx.clearRect(0, 0, w, h);

  ctx.beginPath();
  ctx.arc(cx, cy, radius, Math.PI, 2 * Math.PI, false);
  ctx.lineWidth = 12;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineCap = 'round';
  ctx.stroke();

  const targetAngle = Math.PI + (probabilityPct / 100.0) * Math.PI;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, Math.PI, targetAngle, false);
  ctx.lineWidth = 12;
  ctx.strokeStyle = strokeColor;
  ctx.lineCap = 'round';
  ctx.stroke();
}

async function fetchPredictionHistory() {
  try {
    const response = await fetch('/api/history?limit=10');
    if (!response.ok) return;
    const data = await response.json();
    if (data.status === 'success' && data.history) renderHistoryTable(data.history);
  } catch (err) {
    console.error('History fetch error:', err);
  }
}

function renderHistoryTable(records) {
  const tbody = document.getElementById('historyTableBody');
  if (!tbody) return;

  if (records.length === 0) {
    tbody.innerHTML = '<tr><td colspan="8" style="text-align: center; color: var(--text-dim); padding: 18px;">No prediction records yet.</td></tr>';
    return;
  }

  tbody.innerHTML = records.map(r => `
    <tr>
      <td>${r.timestamp}</td>
      <td><strong>${r.location}</strong></td>
      <td>${r.temperature}°C</td>
      <td>${r.rainfall} mm</td>
      <td>${r.wind_speed} km/h</td>
      <td><span class="badge ${getBadgeClass(r.risk_level)}">${r.risk_level}</span></td>
      <td><strong>${r.probability}%</strong></td>
      <td>${r.confidence}%</td>
    </tr>
  `).join('');
}

function getBadgeClass(risk) {
  if (!risk) return 'risk-low';
  const r = risk.toLowerCase();
  if (r.includes('very low')) return 'risk-very-low';
  if (r.includes('low')) return 'risk-low';
  if (r.includes('moderate') || r.includes('medium')) return 'risk-moderate';
  if (r.includes('severe')) return 'risk-severe';
  if (r.includes('high')) return 'risk-high';
  return 'risk-low';
}

function startFallbackTimer() {
  if (appState.timerId) clearInterval(appState.timerId);
  appState.timerId = setInterval(() => {
    appState.secondsRemaining--;
    if (appState.secondsRemaining <= 0) {
      appState.secondsRemaining = appState.autoRefreshIntervalSeconds;
      if (!appState.eventSource && appState.streamActive) {
        fetchWeatherData({ city: appState.city, lat: appState.lat, lon: appState.lon, saveHistory: false, fresh: true });
      }
    }
    const el = document.getElementById('autoRefreshTimer');
    if (el && !appState.eventSource) {
      const mins = Math.floor(appState.secondsRemaining / 60);
      const secs = appState.secondsRemaining % 60;
      el.textContent = `Poll refresh in ${mins}:${secs < 10 ? '0' : ''}${secs}`;
    }
  }, 1000);
}

function setText(id, text) {
  const el = document.getElementById(id);
  if (el) el.textContent = text;
}

function showAlert(msg, type = 'error') {
  const banner = document.getElementById('alertBanner');
  const text = document.getElementById('alertText');
  if (banner && text) {
    text.textContent = msg;
    banner.className = `alert-banner active alert-${type}`;
  }
}

function hideAlert() {
  const banner = document.getElementById('alertBanner');
  if (banner) banner.className = 'alert-banner';
}
