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

### Step 1: Open Project in VS Code
Open VS Code and navigate to the project directory:
```bash
cd d:/wheather
```

### Step 2: Create & Activate Virtual Environment
```bash
# Windows (PowerShell)
python -m venv venv
.\venv\Scripts\Activate.ps1
```

### Step 3: Install Dependencies
```bash
pip install -r requirements.txt
```

### Step 4: Train Machine Learning Model
Generate the synthetic dataset and train the Random Forest Classifier model:
```bash
python train_model.py
```

### Step 5: (Optional) Configure OpenWeatherMap API Key
Create or edit your `.env` file:
```env
WEATHER_API_KEY=your_openweather_api_key_here
```
> *Note: If `WEATHER_API_KEY` is left blank, the application automatically uses the built-in realistic weather fallback generator for all global cities.*

### Step 6: Launch the Web Application
```bash
python app.py
```
Open your browser and navigate to: **`http://127.0.0.1:5000`**

---

## 🔗 REST API Reference

| Endpoint | Method | Parameters | Description |
| :--- | :--- | :--- | :--- |
| `/api/weather` | `GET` | `?city=London` | Fetches weather data, computes ML flood risk, and logs to SQLite |
| `/api/predict-flood` | `POST` | JSON Body | Executes ML inference on custom weather scenarios |
| `/api/history` | `GET` | `?limit=20` | Retrieves logged search history from SQLite database |
| `/api/history` | `DELETE` | None | Resets SQLite history logs |
| `/api/location` | `GET` | `?city=Mumbai` | Returns map pin coordinates, weather, and risk status |

---

## 🤖 Machine Learning Model Details

- **Algorithm**: Random Forest Classifier (`sklearn.ensemble.RandomForestClassifier`)
- **Features Used**: `rainfall_mm`, `temperature_c`, `humidity_pct`, `water_level_m`, `wind_speed_kmh`, `season`, `weather_pattern`
- **Output**: Binary classification probability mapped to 3 Risk Categories:
  - **Low Risk**: Probability < 35%
  - **Medium Risk**: Probability 35% – 70%
  - **High Risk**: Probability > 70%
