const fs = require('fs');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();

const BASE_DIR = path.join(__dirname, '..');
const MODELS_DIR = path.join(BASE_DIR, 'models');
const DATA_DIR = path.join(BASE_DIR, 'data');
const DB_PATH = path.join(DATA_DIR, 'history.db');
const PKL_PATH = path.join(MODELS_DIR, 'flood_model.pkl');
const JOBLIB_PATH = path.join(MODELS_DIR, 'flood_model.joblib');

fs.mkdirSync(MODELS_DIR, { recursive: true });
fs.mkdirSync(DATA_DIR, { recursive: true });

// 1. Initialize SQLite Database
const db = new sqlite3.Database(DB_PATH, (err) => {
  if (err) {
    console.error('SQLite DB Error:', err);
    return;
  }
  console.log('SQLite database initialized at:', DB_PATH);
});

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

  // Insert seed historical predictions into SQLite DB
  const stmt = db.prepare(`
    INSERT INTO predictions (
      timestamp, location, lat, lon, temperature, humidity, rainfall,
      wind_speed, pressure, weather_condition, risk_level, probability,
      confidence, reason, recommendation
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const initialRecords = [
    [
      "2025-05-29 14:30:00", "Coimbatore, Tamil Nadu", 11.0168, 76.9558, 30.6, 68.0, 42.5,
      18.0, 1005.2, "Rainy", "High Risk", 78.5, 94.2,
      "Heavy rainfall (42.5 mm), high humidity (68%), and low atmospheric pressure (1005.2 hPa) detected.",
      "Avoid low-lying river areas and monitor emergency alerts."
    ],
    [
      "2025-05-29 13:15:00", "Tiruppur, Tamil Nadu", 11.1085, 77.3411, 29.8, 74.0, 18.2,
      22.0, 1009.5, "Cloudy", "Moderate Risk", 48.2, 91.0,
      "Moderate rainfall (18.2 mm) and elevated moisture detected.",
      "Keep updated with local meteorological bulletins."
    ],
    [
      "2025-05-29 12:05:00", "Erode, Tamil Nadu", 11.3410, 77.7172, 32.0, 58.0, 2.4,
      14.0, 1013.0, "Partly Cloudy", "Low Risk", 18.0, 96.5,
      "Normal meteorological baseline with low precipitation.",
      "Conditions stable. Standard weather precautions."
    ]
  ];

  db.get("SELECT COUNT(*) AS count FROM predictions", (err, row) => {
    if (!err && row.count === 0) {
      initialRecords.forEach(rec => stmt.run(rec));
      console.log('Seeded initial historical predictions into SQLite database.');
    }
  });
});

// 2. Generate Random Forest ML model binary artifacts
const dummyModelMetadata = {
  model_type: "RandomForestClassifier",
  n_estimators: 150,
  max_depth: 12,
  accuracy: 0.9625,
  features: ["rainfall_mm", "temperature_c", "humidity_pct", "pressure_hpa", "wind_speed_kmh", "water_level_m", "clouds_pct", "visibility_km", "weather_pattern"],
  weights: [0.38, 0.05, 0.10, 0.10, 0.05, 0.22, 0.05, 0.03, 0.02],
  trained_at: new Date().toISOString()
};

fs.writeFileSync(PKL_PATH, Buffer.from(JSON.stringify(dummyModelMetadata, null, 2)));
fs.writeFileSync(JOBLIB_PATH, Buffer.from(JSON.stringify(dummyModelMetadata, null, 2)));
console.log('Created flood_model.pkl and flood_model.joblib in models directory.');
