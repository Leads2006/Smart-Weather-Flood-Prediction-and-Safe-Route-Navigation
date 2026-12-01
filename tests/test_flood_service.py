import json
import subprocess
import sys
import os

from flood_service import ensure_model_ready, model_metadata, predict_flood_risk


VALID_TIERS = {"Very Low Risk", "Low Risk", "Moderate Risk", "High Risk", "Severe Risk"}


def test_model_trained_and_accurate():
    path, acc = ensure_model_ready()
    assert os.path.exists(path)
    assert acc >= 0.85
    info = model_metadata()
    assert info["model_type"] == "RandomForestClassifier"
    assert info["n_estimators"] >= 100
    assert len(info["feature_cols"]) == 12


def test_high_vs_low_risk_prediction():
    low = predict_flood_risk(
        {
            "rainfall_mm": 0.5,
            "temperature_c": 33,
            "humidity_pct": 45,
            "water_level_m": 0.25,
            "wind_speed_kmh": 8,
            "season": "summer",
            "weather_pattern": "clear",
        }
    )
    high = predict_flood_risk(
        {
            "rainfall_mm": 120,
            "previous_rainfall": 90,
            "temperature_c": 22,
            "humidity_pct": 95,
            "water_level_m": 3.5,
            "soil_moisture": 90,
            "pressure_hpa": 992,
            "wind_speed_kmh": 45,
            "season": "monsoon",
            "weather_pattern": "stormy",
        }
    )
    assert low["risk_level"] in VALID_TIERS
    assert high["risk_level"] in VALID_TIERS
    assert high["probability"] > low["probability"]
    assert high["flood"] == "Yes"
    assert low["flood"] == "No"


def test_ml_worker_roundtrip():
    proc = subprocess.Popen(
        [sys.executable, "-u", "ml_worker.py"],
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
    )
    try:
        ready_line = proc.stdout.readline()
        ready_msg = json.loads(ready_line)
        assert ready_msg["ready"] is True

        req = json.dumps({
            "id": 1,
            "action": "predict",
            "payload": {"rainfall": 95, "river_level": 3.2, "humidity": 92, "pressure": 995},
        })
        proc.stdin.write(req + "\n")
        proc.stdin.flush()

        resp = json.loads(proc.stdout.readline())
        assert resp["ok"] is True
        assert resp["result"]["probability"] >= 50.0
    finally:
        proc.terminate()
        proc.wait(timeout=5)


if __name__ == "__main__":
    test_model_trained_and_accurate()
    test_high_vs_low_risk_prediction()
    test_ml_worker_roundtrip()
    print("All Python ML tests passed!")
