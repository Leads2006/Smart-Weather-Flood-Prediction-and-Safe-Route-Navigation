"""
HydroAI Sentinel - SQLite Database Service (db_service.py)
Manages prediction history, live weather logging, and analytics persistence in data/history.db
"""

import os
import sqlite3
from datetime import datetime

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.path.join(BASE_DIR, "data", "history.db")


def get_db_connection():
    os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("""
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
    """)
    conn.commit()
    conn.close()


def save_prediction_record(data):
    init_db()
    conn = get_db_connection()
    cursor = conn.cursor()

    timestamp = data.get("timestamp") or datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    location = data.get("location") or data.get("city") or "Custom Location"
    lat = float(data.get("lat") or 0.0)
    lon = float(data.get("lon") or 0.0)

    temperature = float(data.get("temperature", 28.0))
    humidity = float(data.get("humidity", 70.0))
    rainfall = float(data.get("rainfall", 0.0))
    wind_speed = float(data.get("wind_speed", 12.0))
    pressure = float(data.get("pressure", 1013.2))
    weather_condition = data.get("weather_condition", "Cloudy")

    risk_level = data.get("risk_level", "Low Risk")
    probability = float(data.get("probability", 15.0))
    confidence = float(data.get("confidence", 92.5))
    reason = data.get("reason", "Normal meteorological conditions.")
    recommendation = data.get("recommendation", "Standard weather precautions.")

    cursor.execute("""
        INSERT INTO predictions (
            timestamp, location, lat, lon, temperature, humidity, rainfall,
            wind_speed, pressure, weather_condition, risk_level, probability,
            confidence, reason, recommendation
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
    """, (
        timestamp, location, lat, lon, temperature, humidity, rainfall,
        wind_speed, pressure, weather_condition, risk_level, probability,
        confidence, reason, recommendation
    ))

    conn.commit()
    inserted_id = cursor.lastrowid
    conn.close()

    return {
        "id": inserted_id,
        "timestamp": timestamp,
        "location": location,
        "lat": lat,
        "lon": lon,
        "temperature": temperature,
        "humidity": humidity,
        "rainfall": rainfall,
        "wind_speed": wind_speed,
        "pressure": pressure,
        "weather_condition": weather_condition,
        "risk_level": risk_level,
        "probability": probability,
        "confidence": confidence,
        "reason": reason,
        "recommendation": recommendation
    }


def get_prediction_history(limit=50):
    init_db()
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("""
        SELECT * FROM predictions ORDER BY id DESC LIMIT ?;
    """, (limit,))
    rows = cursor.fetchall()
    conn.close()

    history = []
    for r in rows:
        history.append({
            "id": r["id"],
            "timestamp": r["timestamp"],
            "location": r["location"],
            "lat": r["lat"],
            "lon": r["lon"],
            "temperature": r["temperature"],
            "humidity": r["humidity"],
            "rainfall": r["rainfall"],
            "wind_speed": r["wind_speed"],
            "pressure": r["pressure"],
            "weather_condition": r["weather_condition"],
            "risk_level": r["risk_level"],
            "probability": r["probability"],
            "confidence": r["confidence"],
            "reason": r["reason"],
            "recommendation": r["recommendation"]
        })
    return history


def clear_prediction_history():
    init_db()
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM predictions;")
    conn.commit()
    conn.close()


if __name__ == "__main__":
    init_db()
    print("SQLite database initialized successfully at:", DB_PATH)
