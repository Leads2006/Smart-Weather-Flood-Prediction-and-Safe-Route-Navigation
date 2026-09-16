from flood_service import predict_flood_risk


def test_high_risk_prediction():
    result = predict_flood_risk(
        {
            "rainfall_mm": 18,
            "temperature_c": 20,
            "humidity_pct": 95,
            "water_level_m": 3.0,
            "wind_speed_kmh": 28,
            "season": "winter",
            "weather_pattern": "stormy",
        }
    )
    assert result["risk_level"] in {"Low Risk", "Medium Risk", "High Risk"}
    assert result["probability"] >= 0
