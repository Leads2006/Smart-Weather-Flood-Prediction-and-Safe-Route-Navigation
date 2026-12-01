import os
import pickle
from datetime import datetime, timezone
import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import train_test_split
from sklearn.metrics import (
    accuracy_score,
    precision_score,
    recall_score,
    f1_score,
    confusion_matrix,
    classification_report
)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATASET_DIR = os.path.join(BASE_DIR, "dataset")
DATA_DIR = os.path.join(BASE_DIR, "data")
MODEL_DIR = os.path.join(BASE_DIR, "model")
MODELS_DIR = os.path.join(BASE_DIR, "models")

DATASET_CSV = os.path.join(DATASET_DIR, "flood_dataset.csv")
MODEL_PKL = os.path.join(MODEL_DIR, "flood_model.pkl")

def generate_meteorological_dataset(num_samples=1500, random_seed=42):
    """
    Generates realistic, physically consistent meteorological dataset for AI flood prediction.
    Features:
      - rainfall (mm)
      - temperature (°C)
      - humidity (%)
      - pressure (hPa)
      - wind_speed (km/h)
      - visibility (km)
      - cloud_cover (%)
      - latitude (deg)
      - longitude (deg)
      - previous_rainfall (mm, 24h prior)
      - river_level (m)
      - soil_moisture (%)
    Target:
      - flood (0: No, 1: Yes)
    """
    np.random.seed(random_seed)

    # 1. Latitude & Longitude (focused on varied topographies & monsoon regions)
    latitude = np.random.uniform(8.0, 32.0, num_samples)
    longitude = np.random.uniform(68.0, 92.0, num_samples)

    # 2. Rainfall (exponential distribution with extreme tail)
    rainfall = np.random.exponential(scale=28.0, size=num_samples)
    rainfall = np.clip(rainfall, 0.0, 350.0)

    # 3. Previous Rainfall (accumulated 24-48h prior)
    previous_rainfall = 0.5 * rainfall + np.random.exponential(scale=20.0, size=num_samples)
    previous_rainfall = np.clip(previous_rainfall, 0.0, 300.0)

    # 4. Temperature (°C)
    temperature = 32.0 - (rainfall * 0.04) + np.random.normal(0, 4.0, num_samples)
    temperature = np.clip(temperature, 12.0, 45.0)

    # 5. Humidity (%)
    humidity = 50.0 + (rainfall / 350.0) * 42.0 + (previous_rainfall / 300.0) * 8.0 + np.random.normal(0, 5.0, num_samples)
    humidity = np.clip(humidity, 30.0, 100.0)

    # 6. Pressure (hPa) - low pressure correlated with storm & rain
    pressure = 1016.0 - (rainfall / 350.0) * 38.0 + np.random.normal(0, 3.0, num_samples)
    pressure = np.clip(pressure, 965.0, 1030.0)

    # 7. Wind Speed (km/h)
    wind_speed = 8.0 + (rainfall * 0.18) + np.random.exponential(scale=6.0, size=num_samples)
    wind_speed = np.clip(wind_speed, 2.0, 110.0)

    # 8. Visibility (km)
    visibility = 10.0 - (rainfall / 350.0) * 8.5 - (humidity / 100.0) * 1.0 + np.random.normal(0, 0.5, num_samples)
    visibility = np.clip(visibility, 0.2, 10.0)

    # 9. Cloud Cover (%)
    cloud_cover = 20.0 + (rainfall / 350.0) * 75.0 + np.random.normal(0, 8.0, num_samples)
    cloud_cover = np.clip(cloud_cover, 0.0, 100.0)

    # 10. Soil Moisture (%) - heavily driven by previous + current rain
    soil_moisture = 25.0 + (previous_rainfall * 0.18) + (rainfall * 0.12) + np.random.normal(0, 6.0, num_samples)
    soil_moisture = np.clip(soil_moisture, 10.0, 99.0)

    # 11. River Level (m) - driven by rainfall & soil saturation
    river_level = 0.3 + (rainfall * 0.015) + (previous_rainfall * 0.012) + (soil_moisture * 0.02) + np.random.normal(0, 0.25, num_samples)
    river_level = np.clip(river_level, 0.1, 7.5)

    # Hydrological flood condition scoring formula
    flood_score = (
        (rainfall / 50.0) * 0.30 +
        (previous_rainfall / 60.0) * 0.22 +
        (river_level / 2.5) * 0.25 +
        (soil_moisture / 80.0) * 0.12 +
        ((1013.0 - pressure) / 20.0) * 0.06 +
        (wind_speed / 40.0) * 0.05
    )
    # Add minor noise for real-world variation
    flood_score += np.random.normal(0, 0.05, num_samples)

    # Threshold for flood occurrence
    flood = (flood_score >= 0.95).astype(int)

    df = pd.DataFrame({
        "rainfall": np.round(rainfall, 1),
        "temperature": np.round(temperature, 1),
        "humidity": np.round(humidity, 1),
        "pressure": np.round(pressure, 1),
        "wind_speed": np.round(wind_speed, 1),
        "visibility": np.round(visibility, 1),
        "cloud_cover": np.round(cloud_cover, 1),
        "latitude": np.round(latitude, 4),
        "longitude": np.round(longitude, 4),
        "previous_rainfall": np.round(previous_rainfall, 1),
        "river_level": np.round(river_level, 2),
        "soil_moisture": np.round(soil_moisture, 1),
        "flood": flood
    })

    return df


def train_and_evaluate():
    print("==========================================================")
    print(" AI Weather Detection & Flood Prediction - Model Trainer  ")
    print("==========================================================")

    os.makedirs(DATASET_DIR, exist_ok=True)
    os.makedirs(DATA_DIR, exist_ok=True)
    os.makedirs(MODEL_DIR, exist_ok=True)
    os.makedirs(MODELS_DIR, exist_ok=True)

    print("\n[1/4] Generating & persisting meteorological dataset...")
    df = generate_meteorological_dataset(num_samples=1800, random_seed=42)
    df.to_csv(DATASET_CSV, index=False)
    # Also save to data/ for backward compatibility
    df.to_csv(os.path.join(DATA_DIR, "flood_dataset.csv"), index=False)
    print(f" -> Saved dataset to: {DATASET_CSV} ({len(df)} samples)")
    print(f" -> Target distribution: No Flood (0)={sum(df['flood']==0)}, Flood (1)={sum(df['flood']==1)}")

    feature_cols = [
        "rainfall", "temperature", "humidity", "pressure", "wind_speed",
        "visibility", "cloud_cover", "latitude", "longitude",
        "previous_rainfall", "river_level", "soil_moisture"
    ]
    X = df[feature_cols]
    y = df["flood"]

    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42, stratify=y)

    print("\n[2/4] Training Random Forest Classifier...")
    model = RandomForestClassifier(
        n_estimators=180,
        max_depth=14,
        min_samples_split=4,
        min_samples_leaf=2,
        random_state=42
    )
    model.fit(X_train, y_train)

    print("\n[3/4] Evaluating Model Performance...")
    y_pred = model.predict(X_test)
    y_prob = model.predict_proba(X_test)[:, 1]

    acc = accuracy_score(y_test, y_pred)
    prec = precision_score(y_test, y_pred)
    rec = recall_score(y_test, y_pred)
    f1 = f1_score(y_test, y_pred)
    cm = confusion_matrix(y_test, y_pred)
    report = classification_report(y_test, y_pred, target_names=["No Flood (0)", "Flood (1)"])

    print("\n" + "="*45)
    print(f" Accuracy : {acc * 100:.2f}%")
    print(f" Precision: {prec * 100:.2f}%")
    print(f" Recall   : {rec * 100:.2f}%")
    print(f" F1 Score : {f1 * 100:.2f}%")
    print("="*45)
    print("\nConfusion Matrix:")
    print(cm)
    print("\nClassification Report:")
    print(report)

    print("[4/4] Saving trained Random Forest model...")
    importances = {
        col: round(float(imp), 4)
        for col, imp in zip(feature_cols, model.feature_importances_)
    }
    model_payload = {
        "model": model,
        "feature_cols": feature_cols,
        "metrics": {
            "accuracy": round(float(acc), 4),
            "precision": round(float(prec), 4),
            "recall": round(float(rec), 4),
            "f1_score": round(float(f1), 4),
            "n_samples": int(len(df)),
            "n_estimators": int(model.n_estimators),
            "max_depth": int(model.max_depth),
            "trained_at": datetime.now(timezone.utc).isoformat(),
            "feature_importances": importances
        }
    }

    with open(MODEL_PKL, "wb") as f:
        pickle.dump(model_payload, f)

    # Save to models/flood_model.pkl and models/flood_model.joblib for full compatibility
    with open(os.path.join(MODELS_DIR, "flood_model.pkl"), "wb") as f:
        pickle.dump(model_payload, f)
    joblib.dump(model_payload, os.path.join(MODELS_DIR, "flood_model.joblib"))

    print(f" -> Model saved successfully to: {MODEL_PKL} and {MODELS_DIR}")
    print("Training process finished successfully!")


if __name__ == "__main__":
    train_and_evaluate()
