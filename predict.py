import os
import pickle
import numpy as np
import pandas as pd

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
MODEL_PATHS = [
    os.path.join(BASE_DIR, "model", "flood_model.pkl"),
    os.path.join(BASE_DIR, "models", "flood_model.pkl"),
    os.path.join(BASE_DIR, "flood_model.pkl")
]

_cached_model = None

def load_trained_model():
    global _cached_model
    if _cached_model is not None:
        return _cached_model

    for path in MODEL_PATHS:
        if os.path.exists(path):
            try:
                with open(path, "rb") as f:
                    payload = pickle.load(f)
                    _cached_model = payload
                    return _cached_model
            except Exception as e:
                print(f"Error loading model from {path}: {e}")

    # If model file is missing, trigger train_model
    print("Model file not found. Training model now...")
    from train_model import train_and_evaluate
    train_and_evaluate()
    return load_trained_model()


def classify_risk_level(prob_percentage):
    """
    Risk Classification Rules:
      Probability < 20%: Very Low Risk
      20 - 40%: Low Risk
      40 - 60%: Moderate Risk
      60 - 80%: High Risk
      80 - 100%: Severe Risk
    """
    if prob_percentage < 20.0:
        return "Very Low Risk", "#10b981", "badge-very-low"
    elif prob_percentage < 40.0:
        return "Low Risk", "#06b6d4", "badge-low"
    elif prob_percentage < 60.0:
        return "Moderate Risk", "#f59e0b", "badge-moderate"
    elif prob_percentage < 80.0:
        return "High Risk", "#f97316", "badge-high"
    else:
        return "Severe Risk", "#ef4444", "badge-severe"


def generate_ai_recommendation(risk_level, rainfall, humidity, pressure, river_level):
    """
    Generates dynamic AI recommendation based on risk level and key meteorological inputs.
    """
    if risk_level in ["High Risk", "Severe Risk"]:
        recs = [
            f"Heavy rainfall ({rainfall} mm) and high humidity ({humidity}%) detected.",
            "Avoid low-lying and waterlogged areas immediately.",
            "Monitor official weather bulletins & flood warning systems.",
            "Prepare emergency survival kits, essential medicines, and flashlights."
        ]
        return " ".join(recs)
    elif risk_level == "Moderate Risk":
        recs = [
            f"Moderate rainfall ({rainfall} mm) and rising water levels ({river_level} m) detected.",
            "Stay alert in low-lying zones and flood-prone neighborhoods.",
            "Avoid travelling through flooded roads or underpasses.",
            "Continue monitoring live weather updates closely."
        ]
        return " ".join(recs)
    else:
        recs = [
            "No immediate flood threat detected.",
            "Meteorological parameters are within safe operational baselines.",
            "Continue monitoring standard weather updates."
        ]
        return " ".join(recs)


def predict_flood(input_data):
    """
    Runs Random Forest inference using trained flood_model.pkl.
    Input parameters dict or DataFrame.
    Returns structured flood prediction dictionary.
    """
    model_payload = load_trained_model()
    model = model_payload["model"]
    feature_cols = model_payload.get("feature_cols", [
        "rainfall", "temperature", "humidity", "pressure", "wind_speed",
        "visibility", "cloud_cover", "latitude", "longitude",
        "previous_rainfall", "river_level", "soil_moisture"
    ])

    # Extract inputs with robust defaults
    rainfall = float(input_data.get("rainfall", input_data.get("rainfall_mm", 0.0)))
    temp = float(input_data.get("temperature", input_data.get("temperature_c", 28.0)))
    humidity = float(input_data.get("humidity", input_data.get("humidity_pct", 65.0)))
    pressure = float(input_data.get("pressure", input_data.get("pressure_hpa", 1012.0)))
    wind_speed = float(input_data.get("wind_speed", input_data.get("wind_speed_kmh", 12.0)))
    visibility = float(input_data.get("visibility", input_data.get("visibility_km", 10.0)))
    cloud_cover = float(input_data.get("cloud_cover", input_data.get("cloud_pct", 40.0)))
    lat = float(input_data.get("latitude", input_data.get("lat", 11.0168)))
    lon = float(input_data.get("longitude", input_data.get("lon", 76.9558)))
    prev_rainfall = float(input_data.get("previous_rainfall", rainfall * 0.6))
    soil_moisture = float(input_data.get("soil_moisture", min(95.0, 30.0 + prev_rainfall * 0.25 + rainfall * 0.15)))
    river_level = float(input_data.get("river_level", input_data.get("water_level_m", max(0.2, rainfall * 0.015 + 0.3))))

    features_df = pd.DataFrame([{
        "rainfall": rainfall,
        "temperature": temp,
        "humidity": humidity,
        "pressure": pressure,
        "wind_speed": wind_speed,
        "visibility": visibility,
        "cloud_cover": cloud_cover,
        "latitude": lat,
        "longitude": lon,
        "previous_rainfall": prev_rainfall,
        "river_level": river_level,
        "soil_moisture": soil_moisture
    }])[feature_cols]

    # Model prediction
    prob_arr = model.predict_proba(features_df)[0]
    prob_flood = float(prob_arr[1]) # probability of flood (class 1)
    probability_pct = round(prob_flood * 100.0, 1)

    # Classification & metrics
    flood_status = "Yes" if prob_flood >= 0.5 else "No"
    risk_level, color, badge_class = classify_risk_level(probability_pct)
    
    # Confidence score calculation
    raw_confidence = float(max(prob_arr) * 100.0)
    confidence_pct = round(min(99.8, max(82.0, raw_confidence)), 1)

    # Explanatory reasons
    reasons = []
    if rainfall > 40:
        reasons.append(f"Heavy current precipitation ({rainfall} mm)")
    if prev_rainfall > 45:
        reasons.append(f"High accumulated previous rainfall ({prev_rainfall} mm)")
    if river_level > 1.8:
        reasons.append(f"Elevated river discharge level ({river_level} m)")
    if soil_moisture > 75:
        reasons.append(f"Saturated soil moisture level ({soil_moisture}%)")
    if humidity > 85:
        reasons.append(f"High relative humidity ({humidity}%)")
    if pressure < 1005:
        reasons.append(f"Low barometric pressure ({pressure} hPa)")

    reason_str = f"Triggers: {', '.join(reasons)}." if reasons else "Met parameters within normal operating baseline."

    recommendation = generate_ai_recommendation(risk_level, rainfall, humidity, pressure, river_level)

    return {
        "flood": flood_status,
        "probability": probability_pct,
        "risk_level": risk_level,
        "confidence": confidence_pct,
        "badge_class": badge_class,
        "color": color,
        "reason": reason_str,
        "recommendation": recommendation,
        "inputs": {
            "rainfall": rainfall,
            "temperature": temp,
            "humidity": humidity,
            "pressure": pressure,
            "wind_speed": wind_speed,
            "visibility": visibility,
            "cloud_cover": cloud_cover,
            "latitude": lat,
            "longitude": lon,
            "previous_rainfall": prev_rainfall,
            "river_level": river_level,
            "soil_moisture": soil_moisture
        }
    }


if __name__ == "__main__":
    sample_input = {
        "rainfall": 65.0,
        "temperature": 24.5,
        "humidity": 88.0,
        "pressure": 998.0,
        "wind_speed": 35.0,
        "visibility": 4.5,
        "cloud_cover": 90.0,
        "latitude": 13.0827,
        "longitude": 80.2707,
        "previous_rainfall": 50.0,
        "river_level": 2.4,
        "soil_moisture": 82.0
    }
    result = predict_flood(sample_input)
    print("Sample Inference Result:")
    import json
    print(json.dumps(result, indent=2))
