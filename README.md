# AI-Based Weather Detection and Flood Prediction System

A full-stack web application that detects real-time weather conditions and predicts flood risk probabilities using Machine Learning without requiring physical IoT sensors or hardware.

---

## 🌟 Key Features

1. **User Weather Dashboard**: Displays current temperature, humidity, rainfall volume, wind speed, water level estimate, and 5-day weather forecast.
2. **Real-Time Weather Detection**: City search functionality supporting global weather APIs (OpenWeatherMap) and built-in offline mock generators.
3. **AI/ML Flood Prediction**: Machine Learning inference engine using Random Forest Classifier evaluating non-linear meteorological parameters to output risk level (Low, Medium, High) and percentage probability.
4. **Interactive Leaflet Map**: Spatial map container rendering OpenStreetMap tiles, custom risk markers, and popups for searched locations.
5. **Historical Analytics & Charts**: Multi-axis Chart.js trend charts for rainfall vs temperature and SQLite database log tracking.
6. **Zero IoT Hardware**: 100% software-based disaster preparedness solution using online weather feeds.

---

## 📁 Directory & File Structure

```
wheather/
├── app.py                  # Main Flask backend application & REST API routes
├── flood_service.py        # Machine Learning dataset generator & Random Forest model service
├── train_model.py          # Command-line dataset & ML training script
├── weather_app.db          # SQLite Database (created automatically on run)
├── requirements.txt        # Python package dependencies
├── .env.example            # Environment variables template
├── .env                    # Local environment variables file
├── README.md               # Setup and project documentation
├── data/
│   └── flood_dataset.csv   # Synthetic meteorological dataset (600+ samples)
├── models/
│   └── flood_model.joblib  # Serialized Random Forest Classifier model
├── static/
│   ├── css/
│   │   └── style.css       # Modern glassmorphism dark theme CSS styling system
│   └── js/
│       └── app.js          # Client-side JavaScript (AJAX, Leaflet, Chart.js, Gauge meter)
└── templates/
    ├── layout.html         # Base HTML boilerplate with sidebar navigation & assets
    ├── index.html          # Home landing page with hero banner & quick search
    ├── dashboard.html      # Weather monitoring dashboard page
    ├── flood.html          # Flood risk ML prediction simulator page
    ├── map.html            # Leaflet.js interactive map page
    ├── history.html        # Historical data analytics & Chart.js page
    └── about.html          # Comprehensive project & API documentation page
```

---

## ⚙️ Quick Start & Setup Instructions (VS Code)

### Prerequisites
- Python 3.9 or higher
- Pip package manager
- VS Code (or any modern code editor)

### Option A: Run Full-Stack Server (Node.js + Python Scikit-learn ML Engine)
```bash
# 1. Train the Random Forest ML model
python train_model.py

# 2. Install Node dependencies (if not installed) and start server
npm install
npm start
```

### Option B: Run Python Flask Backend
```bash
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
python train_model.py
python app.py
```

Open your browser and navigate to: **`http://127.0.0.1:5000`**

---

## 🔗 REST & Real-Time Streaming API Reference

| Endpoint | Method | Parameters / Body | Description |
| :--- | :--- | :--- | :--- |
| `/api/weather` | `GET` | `?city=London` or `?lat=...&lon=...` | Fetches live weather + hydro telemetry (OWM / Open-Meteo + GloFAS) |
| `/api/stream` | `GET` | `?city=Coimbatore&interval=15` | Server-Sent Events (SSE) real-time weather & ML flood risk stream |
| `/api/predict` | `POST` | JSON Body (`save_history` optional) | Executes real Random Forest ML inference and logs to SQLite |
| `/api/forecast` | `GET` | `?city=London` | Returns 5-day live weather forecast |
| `/api/location` | `GET` | `?city=Mumbai` | Returns map pin coordinates, live weather, and ML flood risk status |
| `/api/route` | `POST` | `{ origin, destination }` | Evaluates highway route waypoints with OSRM + live weather + ML risk |
| `/api/route/gpx` | `POST` | `{ gpx_xml }` | Parses GPX trackpoints and evaluates flood hazards along the track |
| `/api/history` | `GET` | `?limit=50` | Retrieves logged search & prediction history from SQLite database |
| `/api/history` | `DELETE` | None | Resets SQLite history logs |
| `/api/model-info` | `GET` | None | Returns Random Forest model metrics, features, and importances |

---

## 🤖 Machine Learning Model Details

- **Algorithm**: Random Forest Classifier (`sklearn.ensemble.RandomForestClassifier`)
- **Features Used**: `rainfall_mm`, `temperature_c`, `humidity_pct`, `water_level_m`, `wind_speed_kmh`, `season`, `weather_pattern`
- **Output**: Binary classification probability mapped to 3 Risk Categories:
  - **Low Risk**: Probability < 35%
  - **Medium Risk**: Probability 35% – 70%
  - **High Risk**: Probability > 70%
