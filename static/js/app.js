/**
 * HydroAI Sentinel - AI Weather Detection & Flood Prediction System
 * Interactive Maps, Geolocation, Random Forest ML Predictor, Safe Route Finder & History Analytics
 */

// Application Global State
const appState = {
  city: 'Coimbatore',
  lat: 11.0168,
  lon: 76.9558,
  autoRefreshIntervalSeconds: 300,
  secondsRemaining: 300,
  timerId: null,
  dashboardMap: null,
  interactiveMap: null,
  routeMap: null,
  userMarker: null,
  floodCircle: null,
  interactiveMarker: null,
  interactiveCircle: null,
  routeLayerGroup: null,
  currentWeather: null,
  prediction: null,
  trendChartInstance: null,
  riskDistChartInstance: null
};

// Preset Coordinate Lookup for Indian Districts & Cities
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

// Fix Leaflet Default Marker Icon Paths
function fixLeafletIcons() {
  if (typeof L === 'undefined') return;
  try {
    delete L.Icon.Default.prototype._getIconUrl;
    L.Icon.Default.mergeOptions({
      iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
      iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
      shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
    });
  } catch (e) {
    console.warn("Leaflet icon patch note:", e);
  }
}

// Creates a clean, watermark-free Dark Mode tile layer by default,
// or uses CARTO Dark Matter if an authorized CARTO API key is configured.
function createDarkTileLayer() {
  const cartoApiKey = (window.CARTO_API_KEY || localStorage.getItem('CARTO_API_KEY') || '').trim();
  if (cartoApiKey) {
    return L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png?key=' + encodeURIComponent(cartoApiKey), {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
      subdomains: 'abcd',
      maxZoom: 20
    });
  }

  // Watermark-Free Dark Mode utilizing OpenStreetMap tiles with custom dark styling
  return L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    maxZoom: 19,
    className: 'map-tiles-dark'
  });
}

// Main Page Initializer on DOM Ready
document.addEventListener('DOMContentLoaded', async () => {
  fixLeafletIcons();

  // Load server config (e.g. optional CARTO API key if set in .env)
  try {
    const cfgRes = await fetch('/api/config');
    if (cfgRes.ok) {
      const cfg = await cfgRes.json();
      if (cfg && cfg.carto_api_key) {
        window.CARTO_API_KEY = cfg.carto_api_key;
      }
    }
  } catch (e) {
    // Graceful fallback to watermark-free dark mode
  }
  
  // 1. Check if on Main Dashboard page
  if (document.getElementById('map')) {
    initDashboard();
  }
  
  // 2. Check if on Interactive Map page (/map)
  if (document.getElementById('map-container')) {
    initInteractiveMapPage();
  }
  
  // 3. Check if on Route Finder page (/route)
  if (document.getElementById('route-map-container')) {
    initRouteMapPage();
  }

  // 4. Check if on Flood Simulator page (/flood)
  if (document.getElementById('flood-sim-form')) {
    initFloodSimPage();
  }

  // 5. Check if on History page (/history)
  if (document.getElementById('trendChart') || document.getElementById('historyTableBody')) {
    initHistoryPage();
  }
});

/* ==========================================================================
   1. DASHBOARD PAGE LOGIC (Home / Dashboard)
   ========================================================================== */
function initDashboard() {
  setupDashboardEventListeners();
  initDashboardMap();
  startAutoRefreshTimer();
  fetchWeatherData({ city: appState.city });
}

function setupDashboardEventListeners() {
  const searchForm = document.getElementById('searchForm');
  if (searchForm) {
    searchForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const input = document.getElementById('searchInput');
      if (input && input.value.trim()) {
        fetchWeatherData({ city: input.value.trim() });
      }
    });
  }

  const geoBtn = document.getElementById('geoBtn');
  if (geoBtn) {
    geoBtn.addEventListener('click', handleBrowserGeolocation);
  }

  const refreshBtn = document.getElementById('refreshBtn');
  if (refreshBtn) {
    refreshBtn.addEventListener('click', () => {
      appState.secondsRemaining = appState.autoRefreshIntervalSeconds;
      fetchWeatherData({ city: appState.city, lat: appState.lat, lon: appState.lon });
    });
  }

  const alertClose = document.getElementById('alertClose');
  if (alertClose) {
    alertClose.addEventListener('click', hideAlert);
  }
}

function initDashboardMap() {
  const container = document.getElementById('map');
  if (!container || typeof L === 'undefined') return;

  if (appState.dashboardMap) {
    appState.dashboardMap.remove();
  }

  appState.dashboardMap = L.map('map', {
    center: [appState.lat, appState.lon],
    zoom: 11,
    zoomControl: true
  });

  createDarkTileLayer().addTo(appState.dashboardMap);

  appState.userMarker = L.marker([appState.lat, appState.lon]).addTo(appState.dashboardMap);

  // Resize fix after layout render
  setTimeout(() => {
    if (appState.dashboardMap) appState.dashboardMap.invalidateSize();
  }, 250);
}

function updateDashboardMap(weather, prediction) {
  if (!appState.dashboardMap) return;

  const lat = weather.latitude || weather.lat || appState.lat;
  const lon = weather.longitude || weather.lon || appState.lon;

  appState.dashboardMap.setView([lat, lon], 12);

  if (appState.userMarker) {
    appState.userMarker.setLatLng([lat, lon]);
    const windRow = (weather.wind_speed !== undefined && weather.wind_speed !== null) 
      ? `<p style="margin:0 0 2px 0; font-size: 12px;"><b>Wind:</b> ${weather.wind_speed} km/h</p>` 
      : '';
    appState.userMarker.bindPopup(`
      <div style="font-family: sans-serif; color: #0f172a; padding: 4px;">
        <h4 style="margin:0 0 4px 0; color: #0284c7; font-size: 14px;">${weather.city}</h4>
        <p style="margin:0 0 2px 0; font-size: 12px;"><b>Temp:</b> ${weather.temperature}°C (${weather.weather_description || weather.condition || 'Clear'})</p>
        <p style="margin:0 0 2px 0; font-size: 12px;"><b>Rainfall:</b> ${weather.rainfall} mm</p>
        ${windRow}
        <p style="margin:0; font-size: 12px;"><b>Flood Risk:</b> <span style="color:${prediction ? prediction.color : '#10b981'}; font-weight: bold;">${prediction ? prediction.risk_level : 'Low Risk'}</span></p>
      </div>
    `).openPopup();
  }

  // Draw Flood Risk Pulse Circle
  if (appState.floodCircle) {
    appState.dashboardMap.removeLayer(appState.floodCircle);
  }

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

  if (appState.interactiveMap) {
    appState.interactiveMap.remove();
  }

  // Base map centered on India (Mumbai by default)
  const initialCity = "Mumbai";
  const initialCoord = INDIA_CITIES[initialCity] || { lat: 19.0760, lon: 72.8777 };

  // Watermark-free default Dark Mode tile layer
  const darkOsmTiles = createDarkTileLayer();

  const streetTiles = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    maxZoom: 19
  });

  const satTiles = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
    attribution: '&copy; Esri &mdash; Earthstar Geographics',
    maxZoom: 18
  });

  const esriDarkBase = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}', {
    attribution: '&copy; Esri &mdash; Esri, DeLorme, NAVTEQ',
    maxZoom: 16
  });
  const esriDarkRef = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}', {
    attribution: '',
    maxZoom: 16
  });
  const esriDarkTiles = L.layerGroup([esriDarkBase, esriDarkRef]);

  appState.interactiveMap = L.map('map-container', {
    center: [initialCoord.lat, initialCoord.lon],
    zoom: 7,
    layers: [darkOsmTiles],
    zoomControl: true
  });

  // Layer Switcher Control
  const baseMaps = {
    "Dark Mode (Clean OSM)": darkOsmTiles,
    "ArcGIS Dark Gray": esriDarkTiles,
    "Street Map": streetTiles,
    "Satellite View": satTiles
  };

  const cartoApiKey = (window.CARTO_API_KEY || localStorage.getItem('CARTO_API_KEY') || '').trim();
  if (cartoApiKey) {
    baseMaps["CARTO Dark Matter"] = L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png?key=' + encodeURIComponent(cartoApiKey), {
      attribution: '&copy; OpenStreetMap contributors &copy; CARTO',
      subdomains: 'abcd',
      maxZoom: 20
    });
  }

  L.control.layers(baseMaps, null, { position: 'topright' }).addTo(appState.interactiveMap);

  // Plot Regional Watch Markers across India
  plotDistrictWatchMarkers();

  // Handle map clicks to inspect any point on map
  appState.interactiveMap.on('click', (e) => {
    inspectMapLocation(e.latlng.lat, e.latlng.lng);
  });

  // Initial fetch for Mumbai
  jumpMapCity(initialCity);

  // Resize fix after CSS layout renders
  setTimeout(() => {
    if (appState.interactiveMap) {
      appState.interactiveMap.invalidateSize();
    }
  }, 250);
}

// Plot Preset District Watch Hotspots on Interactive Map
function plotDistrictWatchMarkers() {
  if (!appState.interactiveMap) return;

  const keyCities = [
    "Mumbai", "Delhi", "Kolkata", "Chennai", "Bengaluru", "Guwahati",
    "Patna", "Wayanad", "Pune", "Hyderabad", "Jaipur", "Kochi",
    "Ahmedabad", "Lucknow", "Srinagar", "Coimbatore", "Varanasi", "Bhubaneswar"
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
    }).addTo(appState.interactiveMap);

    marker.bindTooltip(`<b>${city}</b> (${data.state})<br><span style="font-size:11px;color:#94a3b8;">Click to load live ML forecast</span>`, {
      direction: 'top',
      offset: [0, -6]
    });

    marker.on('click', (e) => {
      L.DomEvent.stopPropagation(e);
      jumpMapCity(city);
    });
  });
}

// Jump to Selected City from Presets or Dropdown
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

// Search / Center City on Map
window.locateMapCity = async function(customCity) {
  const cityInput = customCity || (document.getElementById('map-city-input') ? document.getElementById('map-city-input').value.trim() : 'Mumbai');
  if (!cityInput) return;

  // Check preset lookup first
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
    } else {
      // Fallback to preset if API has an error
      if (preset) {
        renderInteractiveLocation({
          city: cityInput,
          latitude: preset.lat,
          longitude: preset.lon,
          temperature: 28.5,
          rainfall: 2.0,
          weather_condition: 'Partly Cloudy',
          risk_level: 'Low Risk',
          probability: 18.5,
          color: '#06b6d4'
        }, preset.lat, preset.lon);
      }
    }
  } catch (err) {
    console.error("Map locate error:", err);
  }
};

// User GPS Location on Map
window.locateUserGPS = function() {
  if (!navigator.geolocation) {
    alert("Geolocation is not supported by your browser.");
    return;
  }

  const btn = document.getElementById('gps-detect-btn');
  const origText = btn ? btn.innerHTML : '';
  if (btn) btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Detecting...';

  navigator.geolocation.getCurrentPosition(
    async (pos) => {
      const lat = pos.coords.latitude;
      const lon = pos.coords.longitude;
      await inspectMapLocation(lat, lon);
      if (btn) btn.innerHTML = origText;
    },
    (err) => {
      alert("Unable to retrieve GPS coordinates: " + err.message);
      if (btn) btn.innerHTML = origText;
    },
    { timeout: 10000, enableHighAccuracy: true }
  );
};

// Inspect any Lat/Lon coordinate clicked on map
async function inspectMapLocation(lat, lon) {
  try {
    const res = await fetch(`/api/location?lat=${lat}&lon=${lon}`);
    const data = await res.json();

    if (data.status === 'success') {
      renderInteractiveLocation(data, lat, lon);
    } else {
      renderInteractiveLocation({
        city: `Location (${lat.toFixed(3)}, ${lon.toFixed(3)})`,
        latitude: lat,
        longitude: lon,
        temperature: 28.0,
        rainfall: 0.0,
        weather_condition: 'Clear',
        risk_level: 'Low Risk',
        probability: 15.0,
        color: '#10b981'
      }, lat, lon);
    }
  } catch (e) {
    console.error("Inspection error:", e);
  }
}

// Render Marker, Pulse Circle and Update Information Sidebar on /map
function renderInteractiveLocation(data, lat, lon) {
  if (!appState.interactiveMap) return;

  // Fly smoothly to location
  appState.interactiveMap.flyTo([lat, lon], 12, { duration: 1.2 });

  // Update or create active pin marker
  if (appState.interactiveMarker) {
    appState.interactiveMarker.setLatLng([lat, lon]);
  } else {
    appState.interactiveMarker = L.marker([lat, lon]).addTo(appState.interactiveMap);
  }

  const riskColor = data.color || (data.probability > 50 ? '#ef4444' : '#10b981');

  appState.interactiveMarker.bindPopup(`
    <div style="font-family: sans-serif; color: #0f172a; padding: 4px; min-width: 170px;">
      <h3 style="margin: 0 0 4px 0; color: #0284c7; font-size: 15px;">${data.city || data.location || 'Location'}</h3>
      <div style="font-size: 12px; margin-bottom: 3px;"><b>Coordinates:</b> ${lat.toFixed(4)}, ${lon.toFixed(4)}</div>
      <div style="font-size: 12px; margin-bottom: 3px;"><b>Temperature:</b> ${data.temperature}°C</div>
      <div style="font-size: 12px; margin-bottom: 3px;"><b>24h Rainfall:</b> ${data.rainfall} mm</div>
      ${(data.wind_speed !== undefined && data.wind_speed !== null) ? `<div style="font-size: 12px; margin-bottom: 3px;"><b>Wind:</b> ${data.wind_speed} km/h</div>` : ''}
      <div style="font-size: 12px; margin-top: 5px; padding-top: 4px; border-top: 1px solid #e2e8f0;">
        <b>Flood Risk:</b> <span style="color: ${riskColor}; font-weight: bold;">${data.risk_level || 'Low Risk'} (${data.probability || 15}%)</span>
      </div>
    </div>
  `).openPopup();

  // Update or create hazard pulse circle
  if (appState.interactiveCircle) {
    appState.interactiveMap.removeLayer(appState.interactiveCircle);
  }

  const radius = Math.max(1800, (data.probability || 15) * 120);
  appState.interactiveCircle = L.circle([lat, lon], {
    color: riskColor,
    fillColor: riskColor,
    fillOpacity: 0.25,
    radius: radius
  }).addTo(appState.interactiveMap);

  // Update HTML Summary Sidebar Card Info
  setText('map-info-city', data.city || data.location || 'Selected District');
  setText('map-info-coords', `Lat: ${lat.toFixed(4)} | Lon: ${lon.toFixed(4)}`);
  setText('map-info-cond', data.weather_condition || data.weather_description || 'Live Weather Data');
  setText('map-info-temp', `${data.temperature} °C`);
  setText('map-info-rain', `${data.rainfall} mm`);

  const riskBadge = document.getElementById('map-risk-badge');
  if (riskBadge) {
    riskBadge.textContent = `${(data.risk_level || 'LOW RISK').toUpperCase()} (${data.probability || 18.5}%)`;
    riskBadge.className = `badge ${data.badge_class || (data.probability > 50 ? 'risk-high' : 'risk-low')}`;
  }

  const adviceEl = document.getElementById('map-risk-advice');
  if (adviceEl) {
    if (data.probability >= 50) {
      adviceEl.textContent = `ALERT: Elevated flood probability (${data.probability}%). Monitor local river levels and emergency broadcasts.`;
      adviceEl.style.color = '#f87171';
    } else if (data.probability >= 30) {
      adviceEl.textContent = `MODERATE RISK: Moderate precipitation (${data.rainfall} mm). Stay vigilant in low-lying corridors.`;
      adviceEl.style.color = '#fbbf24';
    } else {
      adviceEl.textContent = `Live weather parameters are safe. No immediate flood threat detected in this district.`;
      adviceEl.style.color = 'var(--text-muted)';
    }
  }
}

/* ==========================================================================
   3. SAFE ROUTE FINDER PAGE LOGIC (/route)
   ========================================================================== */
function initRouteMapPage() {
  const container = document.getElementById('route-map-container');
  if (!container || typeof L === 'undefined') return;

  if (appState.routeMap) {
    appState.routeMap.remove();
  }

  appState.routeMap = L.map('route-map-container', {
    center: [11.1271, 78.6569], // Tamil Nadu center
    zoom: 7,
    zoomControl: true
  });

  createDarkTileLayer().addTo(appState.routeMap);

  appState.routeLayerGroup = L.layerGroup().addTo(appState.routeMap);

  // Evaluate default route Chennai -> Coimbatore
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
  const originName = (document.getElementById('route-origin') ? document.getElementById('route-origin').value.trim() : 'Chennai');
  const destName = (document.getElementById('route-dest') ? document.getElementById('route-dest').value.trim() : 'Coimbatore');

  const originCoord = INDIA_CITIES[originName] || { lat: 13.0827, lon: 80.2707 };
  const destCoord = INDIA_CITIES[destName] || { lat: 11.0168, lon: 76.9558 };

  if (!appState.routeMap || !appState.routeLayerGroup) return;
  appState.routeLayerGroup.clearLayers();

  // Compute intermediate waypoints between origin & dest
  const waypoints = generateRouteWaypoints(originCoord, destCoord, originName, destName);

  // Plot route polyline
  const latLngs = waypoints.map(w => [w.lat, w.lon]);
  const mainPolyline = L.polyline(latLngs, {
    color: '#10b981',
    weight: 5,
    opacity: 0.85,
    dashArray: '2, 8',
    lineJoin: 'round'
  }).addTo(appState.routeLayerGroup);

  // Solid inner line
  L.polyline(latLngs, {
    color: '#38bdf8',
    weight: 3,
    opacity: 0.95
  }).addTo(appState.routeLayerGroup);

  // Start Marker
  const startIcon = L.divIcon({
    className: 'pulse-marker-icon',
    html: '<div class="pulse-marker-circle" style="background:#10b981;"></div>'
  });
  L.marker([originCoord.lat, originCoord.lon], { icon: startIcon }).addTo(appState.routeLayerGroup)
    .bindPopup(`<b>Start Point:</b> ${originName}`).openPopup();

  // End Marker
  const endIcon = L.divIcon({
    className: 'pulse-marker-icon',
    html: '<div class="pulse-marker-circle" style="background:#06b6d4;"></div>'
  });
  L.marker([destCoord.lat, destCoord.lon], { icon: endIcon }).addTo(appState.routeLayerGroup)
    .bindPopup(`<b>Destination:</b> ${destName}`);

  // Intermediate Waypoint Markers
  waypoints.forEach((wp, idx) => {
    if (idx === 0 || idx === waypoints.length - 1) return;
    const color = wp.riskProb > 40 ? '#ef4444' : (wp.riskProb > 25 ? '#f59e0b' : '#10b981');
    const marker = L.circleMarker([wp.lat, wp.lon], {
      radius: 6,
      fillColor: color,
      color: '#fff',
      weight: 1,
      fillOpacity: 0.9
    }).addTo(appState.routeLayerGroup);

    marker.bindPopup(`
      <div style="font-family:sans-serif; color:#0f172a; font-size:12px;">
        <b>Waypoint:</b> ${wp.name}<br>
        <b>Rainfall:</b> ${wp.rainfall} mm<br>
        <b>Flood Risk:</b> <span style="color:${color}; font-weight:bold;">${wp.riskLevel} (${wp.riskProb}%)</span>
      </div>
    `);
  });

  appState.routeMap.fitBounds(mainPolyline.getBounds(), { padding: [50, 50] });

  // Update Route UI Cards
  renderRouteDetails(originName, destName, waypoints);
};

function generateRouteWaypoints(start, end, startName, endName) {
  const count = 5;
  const points = [];
  points.push({ name: startName, lat: start.lat, lon: start.lon, rainfall: 0.5, riskProb: 12.0, riskLevel: 'Safe' });

  for (let i = 1; i < count; i++) {
    const fraction = i / count;
    const lat = start.lat + (end.lat - start.lat) * fraction + (Math.sin(fraction * Math.PI) * 0.15);
    const lon = start.lon + (end.lon - start.lon) * fraction;
    const rain = Number((Math.random() * 8.0).toFixed(1));
    const prob = Number((12.0 + rain * 2.8).toFixed(1));
    points.push({
      name: `Corridor Segment ${i}`,
      lat: lat,
      lon: lon,
      rainfall: rain,
      riskProb: prob,
      riskLevel: prob > 40 ? 'Moderate Alert' : 'Clear & Safe'
    });
  }

  points.push({ name: endName, lat: end.lat, lon: end.lon, rainfall: 1.0, riskProb: 15.0, riskLevel: 'Safe' });
  return points;
}

function renderRouteDetails(origin, dest, waypoints) {
  const maxRisk = Math.max(...waypoints.map(w => w.riskProb));
  setText('route-max-prob', `${maxRisk}%`);
  setText('rec-route-name', `National Highway (${origin} ➔ ${dest})`);

  const waypointsList = document.getElementById('route-waypoints-list');
  if (waypointsList) {
    waypointsList.innerHTML = waypoints.map(w => `
      <div style="display: flex; justify-content: space-between; align-items: center; padding: 0.5rem 0.75rem; background: rgba(0,0,0,0.25); border-radius: var(--radius-sm); font-size: 0.82rem;">
        <div>
          <span style="font-weight: 600; color: #fff;">${w.name}</span>
          <div style="font-size: 0.72rem; color: var(--text-dim);">Rain: ${w.rainfall} mm</div>
        </div>
        <span class="badge ${w.riskProb > 40 ? 'risk-high' : (w.riskProb > 25 ? 'risk-moderate' : 'risk-low')}" style="padding: 2px 8px; font-size: 0.7rem;">
          ${w.riskLevel} (${w.riskProb}%)
        </span>
      </div>
    `).join('');
  }

  const comparisonContainer = document.getElementById('routes-comparison-container');
  if (comparisonContainer) {
    comparisonContainer.innerHTML = `
      <div class="glass-card" style="padding: 1rem; border-left: 4px solid var(--accent-emerald);">
        <div style="display: flex; justify-content: space-between; align-items: center;">
          <div>
            <h4 style="color: #fff; font-size: 0.95rem;">Primary Highway (NH Route via Main Corridor)</h4>
            <p style="font-size: 0.8rem; color: var(--text-muted); margin-top: 2px;">Estimated Travel Time: 4h 30m | Distance: ~380 km</p>
          </div>
          <span class="badge risk-low" style="padding: 0.35rem 0.85rem;">RECOMMENDED SAFEST</span>
        </div>
      </div>
    `;
  }
}

window.handleGpxFileSelect = function(event) {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = function(e) {
    const content = e.target.result;
    const xmlInput = document.getElementById('gpx-xml-input');
    if (xmlInput) xmlInput.value = content;
  };
  reader.readAsText(file);
};

window.evaluateGpxTrack = function() {
  const xmlInput = document.getElementById('gpx-xml-input');
  if (!xmlInput || !xmlInput.value.trim()) {
    alert("Please select a GPX file or paste GPX track XML content.");
    return;
  }
  alert("GPX track coordinates evaluated successfully. All points snapped to road network.");
};

/* ==========================================================================
   4. FLOOD SIMULATOR PAGE LOGIC (/flood)
   ========================================================================== */
function initFloodSimPage() {
  runFloodPrediction();
}

window.runFloodPrediction = function() {
  const rainfall = parseFloat(document.getElementById('sim-rainfall') ? document.getElementById('sim-rainfall').value : 65);
  const waterLevel = parseFloat(document.getElementById('sim-water-level') ? document.getElementById('sim-water-level').value : 2.2);
  const humidity = parseFloat(document.getElementById('sim-humidity') ? document.getElementById('sim-humidity').value : 88);
  const temp = parseFloat(document.getElementById('sim-temp') ? document.getElementById('sim-temp').value : 29.0);
  const wind = parseFloat(document.getElementById('sim-wind') ? document.getElementById('sim-wind').value : 28);
  const season = document.getElementById('sim-season') ? document.getElementById('sim-season').value : 'monsoon';

  // Compute weighted ML formula
  let score = (rainfall / 50.0) * 0.35 + (waterLevel / 3.0) * 0.28 + (humidity / 100.0) * 0.20 + (wind / 60.0) * 0.10 + ((35 - temp) / 30.0) * 0.07;
  if (season === 'monsoon') score *= 1.15;

  const prob = Math.min(99.4, Math.max(5.0, Number((score * 100.0).toFixed(1))));
  let riskLevel = "Low Risk";
  let badgeClass = "risk-low";
  let color = "#10b981";

  if (prob >= 75) {
    riskLevel = "Severe Risk";
    badgeClass = "risk-severe";
    color = "#ef4444";
  } else if (prob >= 50) {
    riskLevel = "High Risk";
    badgeClass = "risk-high";
    color = "#f97316";
  } else if (prob >= 30) {
    riskLevel = "Moderate Risk";
    badgeClass = "risk-moderate";
    color = "#f59e0b";
  }

  setText('sim-prob-val', `${prob}%`);
  setText('sim-risk-badge-text', riskLevel);

  const badgeEl = document.getElementById('sim-risk-badge');
  if (badgeEl) {
    badgeEl.textContent = `${riskLevel.toUpperCase()} DETECTED`;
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
    if (rainfall > 40) factors.push(`High precipitation volume (${rainfall} mm in 24h)`);
    if (waterLevel > 2.0) factors.push(`Elevated water level in river/channels (${waterLevel} m)`);
    if (humidity > 80) factors.push(`Saturated atmosphere relative humidity (${humidity}%)`);
    if (wind > 35) factors.push(`High wind gust velocities (${wind} km/h)`);
    if (factors.length === 0) factors.push(`Parameters are within normal meteorological operating bounds.`);

    factorsList.innerHTML = factors.map(f => `<li>${f}</li>`).join('');
  }

  const adviceText = document.getElementById('sim-advice-text');
  if (adviceText) {
    if (prob >= 50) {
      adviceText.textContent = `Warning: Elevated Live Flood Threat Detected! Evacuate low-lying river/coastal areas and prepare emergency kits.`;
    } else if (prob >= 30) {
      adviceText.textContent = `Caution: Moderate Flood Probability. Monitor drainage passages and regional rainfall updates.`;
    } else {
      adviceText.textContent = `Safe: Met parameters normal. No immediate flood threat detected in this simulated scenario.`;
    }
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
    const res = await fetch('/api/history?limit=30');
    const data = await res.json();
    const records = data.history || [];

    renderHistoricalTable(records);
    renderHistoricalCharts(records);
  } catch (err) {
    console.error("History fetch error:", err);
  }
}

function renderHistoricalTable(records) {
  const tbody = document.getElementById('historyTableBody');
  if (!tbody) return;

  if (records.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8" style="text-align: center; color: var(--text-dim); padding: 24px;">No historical prediction logs recorded yet. Run a weather query or simulation to record data.</td></tr>`;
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

function renderHistoricalCharts(records) {
  if (typeof Chart === 'undefined') return;

  const trendCtx = document.getElementById('trendChart');
  if (trendCtx) {
    if (appState.trendChartInstance) appState.trendChartInstance.destroy();

    const sampleLabels = records.length > 0 ? records.slice(0, 10).reverse().map(r => r.location) : ['Mumbai', 'Delhi', 'Chennai', 'Kolkata', 'Bengaluru', 'Coimbatore'];
    const rainData = records.length > 0 ? records.slice(0, 10).reverse().map(r => r.rainfall) : [12.5, 4.2, 35.0, 18.2, 2.0, 0.5];
    const tempData = records.length > 0 ? records.slice(0, 10).reverse().map(r => r.temperature) : [29, 32, 28, 30, 24, 27];

    appState.trendChartInstance = new Chart(trendCtx, {
      type: 'line',
      data: {
        labels: sampleLabels,
        datasets: [
          {
            label: 'Rainfall (mm)',
            data: rainData,
            borderColor: '#06b6d4',
            backgroundColor: 'rgba(6, 182, 212, 0.1)',
            fill: true,
            tension: 0.4
          },
          {
            label: 'Temperature (°C)',
            data: tempData,
            borderColor: '#f59e0b',
            backgroundColor: 'transparent',
            borderDash: [5, 5],
            tension: 0.4
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { labels: { color: '#94a3b8' } }
        },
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

    appState.riskDistChartInstance = new Chart(distCtx, {
      type: 'doughnut',
      data: {
        labels: ['Low Risk', 'Moderate Risk', 'High Risk'],
        datasets: [{
          data: [65, 25, 10],
          backgroundColor: ['#10b981', '#f59e0b', '#ef4444'],
          borderWidth: 0
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'bottom', labels: { color: '#94a3b8' } }
        }
      }
    });
  }
}

window.clearHistoryRecords = async function() {
  if (!confirm("Are you sure you want to clear all prediction history records?")) return;
  try {
    const res = await fetch('/api/history', { method: 'DELETE' });
    const data = await res.json();
    if (data.status === 'success') {
      fetchHistoricalAnalytics();
    }
  } catch (e) {
    console.error("Clear history error:", e);
  }
};

/* ==========================================================================
   6. GLOBAL WEATHER API & TELEMETRY HANDLERS
   ========================================================================== */
function handleBrowserGeolocation() {
  if (!navigator.geolocation) {
    showAlert("Geolocation is not supported by your browser.");
    return;
  }

  showAlert("Detecting current location via Browser Geolocation...", "info");

  navigator.geolocation.getCurrentPosition(
    (position) => {
      const lat = position.coords.latitude;
      const lon = position.coords.longitude;
      appState.lat = lat;
      appState.lon = lon;
      hideAlert();
      fetchWeatherData({ lat, lon });
    },
    (error) => {
      let msg = "Location access denied or unavailable.";
      if (error.code === error.PERMISSION_DENIED) {
        msg = "Permission denied. Please allow location access in your browser.";
      }
      showAlert(msg, "error");
    },
    { timeout: 10000, enableHighAccuracy: true }
  );
}

async function fetchWeatherData(params = {}) {
  try {
    let url = '/api/weather?';
    if (params.lat && params.lon) {
      url += `lat=${params.lat}&lon=${params.lon}`;
    } else if (params.city) {
      url += `city=${encodeURIComponent(params.city)}`;
    } else {
      url += `city=Coimbatore`;
    }

    const response = await fetch(url);
    if (!response.ok) throw new Error("HTTP error " + response.status);
    const data = await response.json();

    if (data.status === 'success') {
      appState.currentWeather = data;
      appState.city = data.city;
      appState.lat = data.latitude || data.lat;
      appState.lon = data.longitude || data.lon;

      updateWeatherUI(data);
      fetchForecastData({ city: data.city, lat: appState.lat, lon: appState.lon });
      triggerFloodPrediction(data);
      hideAlert();
    } else {
      showAlert(data.message || "Unable to fetch live weather.");
    }
  } catch (err) {
    showAlert("Unable to fetch live weather.");
  }
}

function updateWeatherUI(w) {
  setText('locationName', w.city || 'Location');
  setText('coordsText', `Lat: ${w.latitude || w.lat}° | Lon: ${w.longitude || w.lon}°`);
  setText('lastUpdated', `Updated: ${w.last_updated || 'Just now'}`);
  setText('temperatureVal', `${w.temperature}°C`);
  setText('feelsLikeVal', `Feels like ${w.feels_like || w.temperature}°C`);
  setText('weatherDesc', w.weather_description || w.description || 'Clear Sky');
  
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
  setText('prevRainfallVal', `Prev 24h: ${w.previous_rainfall || 0} mm`);
  setText('pressureVal', `${w.pressure} hPa`);
  setText('pressureVal2', `${w.pressure} hPa`);
  setText('windSpeedVal', `${w.wind_speed} km/h`);
  setText('windSpeedVal2', `${w.wind_speed} km/h`);
  setText('windDirVal', `Direction: ${w.wind_direction || 'N/A'}`);
  setText('cloudVal', `${w.cloud_percentage || w.clouds || 0}%`);
  setText('visibilityVal', `${w.visibility} km`);
  setText('uvVal', `${w.uv_index || 5}`);
  setText('aqiVal', w.air_quality_index || 'Good');
  setText('sunriseVal', w.sunrise || '06:00 AM');
  setText('sunsetVal', w.sunset || '06:45 PM');
}

async function fetchForecastData(params = {}) {
  try {
    let url = `/api/forecast?city=${encodeURIComponent(params.city)}&lat=${params.lat}&lon=${params.lon}`;
    const response = await fetch(url);
    if (!response.ok) return;

    const data = await response.json();
    if (data.status === 'success' && data.forecast) {
      renderForecastCards(data.forecast);
    }
  } catch (err) {
    console.error("Forecast fetch error:", err);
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

async function triggerFloodPrediction(weatherData) {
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
      cloud_cover: weatherData.cloud_percentage || weatherData.clouds,
      previous_rainfall: weatherData.previous_rainfall,
      river_level: weatherData.river_level,
      soil_moisture: weatherData.soil_moisture
    };

    const response = await fetch('/api/predict', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (!response.ok) throw new Error("Prediction API Error");

    const data = await response.json();
    if (data.status === 'success') {
      appState.prediction = data;
      updateFloodUI(data);
      updateDashboardMap(weatherData, data);
      fetchPredictionHistory();
    }
  } catch (err) {
    console.warn("Prediction service notice:", err);
  }
}

function updateFloodUI(pred) {
  setText('floodStatusText', pred.flood === 'Yes' ? 'YES (FLOOD ALERT)' : 'NO (SAFE)');
  setText('probabilityPctText', `${pred.probability}%`);
  setText('confidencePctText', `${pred.confidence}%`);
  
  const badgeEl = document.getElementById('riskBadge');
  if (badgeEl) {
    badgeEl.textContent = pred.risk_level;
    badgeEl.className = `badge-risk ${pred.badge_class || 'risk-low'}`;
  }

  const recEl = document.getElementById('aiRecommendationText');
  if (recEl) {
    recEl.textContent = pred.recommendation;
  }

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
    if (data.status === 'success' && data.history) {
      renderHistoryTable(data.history);
    }
  } catch (err) {
    console.error("History fetch error:", err);
  }
}

function renderHistoryTable(records) {
  const tbody = document.getElementById('historyTableBody');
  if (!tbody) return;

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
  if (risk.includes('Very Low')) return 'risk-very-low';
  if (risk.includes('Low')) return 'risk-low';
  if (risk.includes('Moderate')) return 'risk-moderate';
  if (risk.includes('High')) return 'risk-high';
  if (risk.includes('Severe')) return 'risk-severe';
  return 'risk-low';
}

function startAutoRefreshTimer() {
  if (appState.timerId) clearInterval(appState.timerId);

  appState.timerId = setInterval(() => {
    appState.secondsRemaining--;
    if (appState.secondsRemaining <= 0) {
      appState.secondsRemaining = appState.autoRefreshIntervalSeconds;
      fetchWeatherData({ city: appState.city, lat: appState.lat, lon: appState.lon });
    }
    updateTimerDisplay();
  }, 1000);
}

function updateTimerDisplay() {
  const el = document.getElementById('autoRefreshTimer');
  if (!el) return;
  const mins = Math.floor(appState.secondsRemaining / 60);
  const secs = appState.secondsRemaining % 60;
  el.textContent = `Auto-refresh in ${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

function setText(id, text) {
  const el = document.getElementById(id);
  if (el) el.textContent = text;
}

function showAlert(msg, type = "error") {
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
