const http = require('http');

function makeRequest(path, method = 'GET', postData = null) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: '127.0.0.1',
      port: 5000,
      path: path,
      method: method,
      headers: {
        'User-Agent': 'NodeTestAgent/1.0',
        'Content-Type': 'application/json'
      }
    };

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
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

    req.on('error', (err) => reject(err));

    if (postData) {
      req.write(JSON.stringify(postData));
    }
    req.end();
  });
}

async function runTests() {
  console.log("--------------------------------------------------");
  console.log("Running HydroAI Sentinel Test Suite");
  console.log("--------------------------------------------------");

  let passCount = 0;
  let failCount = 0;

  const testCases = [
    { name: "GET Home Page (/)", action: () => makeRequest('/'), validate: res => res.statusCode === 200 },
    { name: "GET Flood Simulator Page (/flood)", action: () => makeRequest('/flood'), validate: res => res.statusCode === 200 },
    { name: "GET Map Page (/map)", action: () => makeRequest('/map'), validate: res => res.statusCode === 200 },
    { name: "GET History Page (/history)", action: () => makeRequest('/history'), validate: res => res.statusCode === 200 },
    { name: "GET About Page (/about)", action: () => makeRequest('/about'), validate: res => res.statusCode === 200 },
    { name: "GET Route Page (/route)", action: () => makeRequest('/route'), validate: res => res.statusCode === 200 },
    { name: "API /api/weather", action: () => makeRequest('/api/weather?city=London'), validate: res => res.statusCode === 200 && res.body.status === 'success' },
    { name: "API /api/forecast", action: () => makeRequest('/api/forecast?city=London'), validate: res => res.statusCode === 200 && res.body.status === 'success' && Array.isArray(res.body.forecast) },
    { name: "API /api/predict (POST)", action: () => makeRequest('/api/predict', 'POST', { rainfall: 50, temperature: 25, humidity: 85 }), validate: res => res.statusCode === 200 && res.body.status === 'success' && typeof res.body.probability === 'number' },
    { name: "API /api/history", action: () => makeRequest('/api/history'), validate: res => res.statusCode === 200 && res.body.status === 'success' && Array.isArray(res.body.history) },
    { name: "API /api/location", action: () => makeRequest('/api/location?city=Mumbai'), validate: res => res.statusCode === 200 && res.body.status === 'success' && res.body.city },
    { name: "API /api/history (DELETE)", action: () => makeRequest('/api/history', 'DELETE'), validate: res => res.statusCode === 200 && res.body.status === 'success' }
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

  console.log("--------------------------------------------------");
  console.log(`Test Results: ${passCount} Passed, ${failCount} Failed.`);
  console.log("--------------------------------------------------");

  if (failCount > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

runTests();
