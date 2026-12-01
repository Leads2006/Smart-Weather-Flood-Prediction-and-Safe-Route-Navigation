const http = require('http');

const PORT = process.env.PORT || 5000;

function makeRequest(reqPath, method = 'GET', postData = null) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: '127.0.0.1',
      port: PORT,
      path: reqPath,
      method,
      headers: {
        'User-Agent': 'NodeTestAgent/2.0',
        'Content-Type': 'application/json'
      }
    };

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        try {
          if (res.headers['content-type'] && res.headers['content-type'].includes('application/json')) {
            resolve({ statusCode: res.statusCode, body: JSON.parse(data) });
          } else {
            resolve({ statusCode: res.statusCode, body: data });
          }
        } catch (e) {
          resolve({ statusCode: res.statusCode, body: data });
        }
      });
    });

    req.on('error', reject);
    if (postData) req.write(JSON.stringify(postData));
    req.end();
  });
}

function testSseStream(reqPath) {
  return new Promise((resolve, reject) => {
    const req = http.get({ hostname: '127.0.0.1', port: PORT, path: reqPath }, (res) => {
      let buffer = '';
      res.on('data', (chunk) => {
        buffer += chunk.toString('utf8');
        if (buffer.includes('event: telemetry') && buffer.includes('data: ')) {
          const dataLine = buffer.split('\n').find(l => l.startsWith('data: '));
          if (dataLine) {
            try {
              const frame = JSON.parse(dataLine.slice(6));
              req.destroy();
              resolve({ statusCode: res.statusCode, frame });
            } catch (e) {}
          }
        }
      });
    });
    req.on('error', (err) => {
      if (err.code !== 'ECONNRESET') reject(err);
    });
    setTimeout(() => {
      req.destroy();
      reject(new Error('SSE stream timed out waiting for telemetry event'));
    }, 8000);
  });
}

async function runTests() {
  console.log('--------------------------------------------------');
  console.log('Running HydroAI Sentinel Full-Stack Test Suite');
  console.log('--------------------------------------------------');

  let passCount = 0;
  let failCount = 0;

  const sampleGpx = `<?xml version="1.0" encoding="UTF-8"?>
    <gpx version="1.1">
      <trk><trkseg>
        <trkpt lat="13.0827" lon="80.2707"></trkpt>
        <trkpt lat="12.5000" lon="79.1000"></trkpt>
        <trkpt lat="11.0168" lon="76.9558"></trkpt>
      </trkseg></trk>
    </gpx>`;

  const testCases = [
    { name: 'GET Home Page (/)', action: () => makeRequest('/'), validate: res => res.statusCode === 200 },
    { name: 'GET Dashboard Page (/dashboard)', action: () => makeRequest('/dashboard'), validate: res => res.statusCode === 200 },
    { name: 'GET Flood Simulator Page (/flood)', action: () => makeRequest('/flood'), validate: res => res.statusCode === 200 },
    { name: 'GET Map Page (/map)', action: () => makeRequest('/map'), validate: res => res.statusCode === 200 },
    { name: 'GET Route Page (/route)', action: () => makeRequest('/route'), validate: res => res.statusCode === 200 },
    { name: 'GET History Page (/history)', action: () => makeRequest('/history'), validate: res => res.statusCode === 200 },
    { name: 'GET About Page (/about)', action: () => makeRequest('/about'), validate: res => res.statusCode === 200 },
    { name: 'API /api/health', action: () => makeRequest('/api/health'), validate: res => res.statusCode === 200 && res.body.status === 'success' && res.body.ml_worker_ready === true },
    { name: 'API /api/model-info', action: () => makeRequest('/api/model-info'), validate: res => res.statusCode === 200 && res.body.model && res.body.model.model_type === 'RandomForestClassifier' },
    { name: 'API /api/weather', action: () => makeRequest('/api/weather?city=London'), validate: res => res.statusCode === 200 && res.body.status === 'success' && typeof res.body.temperature === 'number' },
    { name: 'API /api/forecast', action: () => makeRequest('/api/forecast?city=London'), validate: res => res.statusCode === 200 && res.body.status === 'success' && Array.isArray(res.body.forecast) && res.body.forecast.length === 5 },
    { name: 'API /api/predict (Low Risk, dry)', action: () => makeRequest('/api/predict', 'POST', { city: 'Coimbatore', rainfall: 0, temperature: 32, humidity: 45, river_level: 0.3, save_history: false }), validate: res => res.statusCode === 200 && res.body.model_type === 'RandomForestClassifier' && res.body.probability < 35 },
    { name: 'API /api/predict (High Risk, storm)', action: () => makeRequest('/api/predict', 'POST', { city: 'Chennai', rainfall: 110, previous_rainfall: 85, river_level: 3.4, soil_moisture: 88, humidity: 94, pressure: 993 }), validate: res => res.statusCode === 200 && res.body.model_type === 'RandomForestClassifier' && res.body.probability >= 60 },
    { name: 'API /api/stream (SSE live telemetry)', action: () => testSseStream('/api/stream?city=Coimbatore&interval=15'), validate: res => res.statusCode === 200 && res.frame.weather.status === 'success' && res.frame.prediction.model_type === 'RandomForestClassifier' },
    { name: 'API /api/location', action: () => makeRequest('/api/location?city=Mumbai'), validate: res => res.statusCode === 200 && res.body.status === 'success' && res.body.city && typeof res.body.probability === 'number' },
    { name: 'API /api/map/radar', action: () => makeRequest('/api/map/radar'), validate: res => res.statusCode === 200 && res.body.status === 'success' && typeof res.body.owm_tiles_enabled === 'boolean' },
    { name: 'API /api/map/hotspots', action: () => makeRequest('/api/map/hotspots'), validate: res => res.statusCode === 200 && res.body.status === 'success' && Array.isArray(res.body.hotspots) && res.body.hotspots.length >= 10 },
    { name: 'API /api/route', action: () => makeRequest('/api/route', 'POST', { origin: 'Chennai', destination: 'Coimbatore' }), validate: res => res.statusCode === 200 && res.body.status === 'success' && Array.isArray(res.body.waypoints) && res.body.waypoints.length >= 2 },
    { name: 'API /api/route/gpx', action: () => makeRequest('/api/route/gpx', 'POST', { gpx_xml: sampleGpx }), validate: res => res.statusCode === 200 && res.body.status === 'success' && res.body.track_points === 3 },
    { name: 'API /api/history (GET)', action: () => makeRequest('/api/history'), validate: res => res.statusCode === 200 && res.body.status === 'success' && Array.isArray(res.body.history) && res.body.history.length >= 1 },
    { name: 'API /api/history (DELETE)', action: () => makeRequest('/api/history', 'DELETE'), validate: res => res.statusCode === 200 && res.body.status === 'success' }
  ];

  for (const tc of testCases) {
    try {
      const res = await tc.action();
      if (tc.validate(res)) {
        console.log(`[PASS] ${tc.name}`);
        passCount++;
      } else {
        console.error(`[FAIL] ${tc.name} - Unexpected response:`, res);
        failCount++;
      }
    } catch (err) {
      console.error(`[ERROR] ${tc.name} - Exception:`, err.message);
      failCount++;
    }
  }

  // Restore one clean sample record after DELETE test so UI history isn't empty
  await makeRequest('/api/predict', 'POST', {
    city: 'Coimbatore, Tamil Nadu',
    latitude: 11.0168,
    longitude: 76.9558,
    rainfall: 2.5,
    temperature: 30.2,
    humidity: 64,
    pressure: 1012,
    wind_speed: 14.0,
    weather_condition: 'Partly Cloudy'
  });

  console.log('--------------------------------------------------');
  console.log(`Test Results: ${passCount} Passed, ${failCount} Failed.`);
  console.log('--------------------------------------------------');
  process.exit(failCount > 0 ? 1 : 0);
}

runTests();
