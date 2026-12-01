"""
HydroAI Sentinel - AI Weather Detection & Flood Prediction System (Flask Backend)
Provides LIVE Weather APIs, Real-Time SSE Streaming, Random Forest ML Inference,
Safe Route Evaluation, 5-Day Forecast, and SQLite DB.
"""

import json
import math
import os
import re
import time
import urllib.parse
import urllib.request
from datetime import datetime, timezone

from dotenv import load_dotenv
from flask import Flask, Response, jsonify, render_template, request, stream_with_context

from db_service import clear_prediction_history, get_prediction_history, init_db, save_prediction_record
from flood_service import ensure_model_ready, model_metadata, predict_flood_risk
from predict import classify_risk_level

load_dotenv()
ensure_model_ready()
init_db()

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
app = Flask(__name__, static_folder="static", template_folder="templates")
OPENWEATHER_API_KEY = (os.getenv("OPENWEATHER_API_KEY") or os.getenv("WEATHER_API_KEY") or "").strip()
CARTO_API_KEY = (os.getenv("CARTO_API_KEY") or "").strip()

try:
    with open(os.path.join(BASE_DIR, "data", "cities.json"), "r", encoding="utf-8") as f:
        CITIES_DB = json.load(f)
except Exception:
    CITIES_DB = {"Coimbatore": {"lat": 11.0168, "lon": 76.9558, "state": "Tamil Nadu"}}

_weather_cache = {}
WEATHER_CACHE_TTL = 15.0


def find_preset_city(name):
    if not name:
        return None
    target = str(name).strip().lower()
    for k, v in CITIES_DB.items():
        if k.lower() == target:
            return {"name": k, **v}
    return None


def http_get_json(url, timeout=4.5):
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "HydroAISentinel/2.0"})
        with urllib.request.urlopen(req, timeout=timeout) as response:
            if response.status == 200:
                return json.loads(response.read().decode("utf-8"))
    except Exception:
        pass
    return None


def get_wind_direction_str(deg):
    if deg is None:
        return "N/A"
    directions = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"]
    idx = int((float(deg) / 22.5) + 0.5) % 16
    return f"{directions[idx]} ({round(float(deg))}°)"


def format_unix_time(ts):
    if not ts:
        return "N/A"
    return datetime.fromtimestamp(ts, tz=timezone.utc).strftime("%I:%M %p")


def format_iso_clock(iso_str):
    if not iso_str or "T" not in str(iso_str):
        return "06:15 AM"
    try:
        hh, mm = str(iso_str).split("T")[1].split(":")[:2]
        h_int = int(hh)
        ampm = "PM" if h_int >= 12 else "AM"
        h12 = 12 if h_int % 12 == 0 else h_int % 12
        return f"{h12:02d}:{mm} {ampm}"
    except Exception:
        return "06:15 AM"


def get_aqi_description(aqi_val):
    val_map = {1: "1 - Good", 2: "2 - Fair", 3: "3 - Moderate", 4: "4 - Poor", 5: "5 - Very Poor"}
    return val_map.get(int(aqi_val or 2), "2 - Fair")


def wmo_code_to_weather(code, is_day=1):
    c = int(code or 0)
    suffix = "d" if is_day else "n"
    if c == 0:
        return {"condition": "Clear", "description": "Clear sky", "icon": f"01{suffix}"}
    if c <= 2:
        return {"condition": "Partly Cloudy", "description": "Partly cloudy", "icon": f"02{suffix}"}
    if c == 3:
        return {"condition": "Clouds", "description": "Overcast clouds", "icon": f"04{suffix}"}
    if c in (45, 48):
        return {"condition": "Mist", "description": "Fog / mist", "icon": f"50{suffix}"}
    if 51 <= c <= 57:
        return {"condition": "Drizzle", "description": "Light drizzle", "icon": f"09{suffix}"}
    if (61 <= c <= 67) or (80 <= c <= 82):
        return {"condition": "Rain", "description": "Heavy rain" if (c >= 65 or c == 82) else "Moderate rain", "icon": f"10{suffix}"}
    if 71 <= c <= 77:
        return {"condition": "Snow", "description": "Snowfall", "icon": f"13{suffix}"}
    if c >= 95:
        return {"condition": "Thunderstorm", "description": "Thunderstorm & heavy rain", "icon": f"11{suffix}"}
    return {"condition": "Partly Cloudy", "description": "Scattered clouds", "icon": f"02{suffix}"}


def resolve_coordinates(query_param, req_lat=None, req_lon=None):
    if req_lat is not None and req_lon is not None:
        return {"lat": float(req_lat), "lon": float(req_lon), "label": query_param or f"Location ({req_lat:.3f}, {req_lon:.3f})"}

    preset = find_preset_city(query_param)
    if preset:
        return {"lat": preset["lat"], "lon": preset["lon"], "label": f"{preset['name']}, {preset['state']}"}

    om_geo_url = f"https://geocoding-api.open-meteo.com/v1/search?name={urllib.parse.quote(query_param)}&count=1&language=en&format=json"
    om_geo = http_get_json(om_geo_url, 3.5)
    if om_geo and om_geo.get("results"):
        r = om_geo["results"][0]
        parts = [p for p in [r.get("name"), r.get("admin1"), r.get("country_code")] if p][:2]
        return {"lat": r["latitude"], "lon": r["longitude"], "label": ", ".join(parts) or query_param}

    if OPENWEATHER_API_KEY:
        owm_geo_url = f"https://api.openweathermap.org/geo/1.0/direct?q={urllib.parse.quote(query_param)}&limit=1&appid={OPENWEATHER_API_KEY}"
        owm_geo = http_get_json(owm_geo_url, 3.5)
        if owm_geo and len(owm_geo) > 0:
            r = owm_geo[0]
            label = ", ".join([p for p in [r.get("name"), r.get("state") or r.get("country")] if p])
            return {"lat": r["lat"], "lon": r["lon"], "label": label or query_param}

    return {"lat": 11.0168, "lon": 76.9558, "label": query_param or "Coimbatore, Tamil Nadu"}


def fetch_hydro_enrichment(lat, lon):
    om_hydro_url = f"https://api.open-meteo.com/v1/forecast?latitude={lat}&longitude={lon}&hourly=precipitation,soil_moisture_0_to_7cm&past_days=1&forecast_days=1&timezone=auto"
    flood_url = f"https://flood-api.open-meteo.com/v1/flood?latitude={lat}&longitude={lon}&daily=river_discharge&forecast_days=1"
    om_hydro = http_get_json(om_hydro_url, 3.5)
    flood_data = http_get_json(flood_url, 3.5)

    prev_24h = None
    soil_moisture = None
    if om_hydro and "hourly" in om_hydro:
        precip = om_hydro["hourly"].get("precipitation") or []
        if precip:
            prev_24h = round(sum(float(v or 0) for v in precip[:24]), 1)
        soil_arr = [v for v in (om_hydro["hourly"].get("soil_moisture_0_to_7cm") or []) if v is not None]
        if soil_arr:
            soil_moisture = min(98, max(12, round((float(soil_arr[-1]) / 0.5) * 100)))

    river_discharge = None
    river_level = None
    if flood_data and "daily" in flood_data and flood_data["daily"].get("river_discharge"):
        q_raw = flood_data["daily"]["river_discharge"][0]
        if q_raw is not None and float(q_raw) >= 0:
            q = float(q_raw)
            river_discharge = round(q, 2)
            river_level = round(min(6.5, max(0.25, 0.35 + math.log10(q + 1) * 0.65)), 2)

    return {"prev_24h": prev_24h, "soil_moisture": soil_moisture, "river_discharge": river_discharge, "river_level": river_level}


def fetch_live_weather_bundle(city="Coimbatore", lat=None, lon=None, bypass_cache=False):
    query_param = (city or "Coimbatore").strip()
    cache_key = f"{query_param.lower()}|{lat}|{lon}"
    cached = _weather_cache.get(cache_key)
    if not bypass_cache and cached and (time.time() - cached["ts"]) < WEATHER_CACHE_TTL:
        return cached["data"]

    now_str = datetime.now().strftime("%I:%M:%S %p")
    fetched_at = datetime.now(timezone.utc).isoformat()

    owm_data = None
    if OPENWEATHER_API_KEY:
        if lat is not None and lon is not None:
            owm_url = f"https://api.openweathermap.org/data/2.5/weather?lat={lat}&lon={lon}&appid={OPENWEATHER_API_KEY}&units=metric"
        elif query_param.isdigit() and len(query_param) == 6:
            owm_url = f"https://api.openweathermap.org/data/2.5/weather?zip={query_param},IN&appid={OPENWEATHER_API_KEY}&units=metric"
        else:
            owm_url = f"https://api.openweathermap.org/data/2.5/weather?q={urllib.parse.quote(query_param)}&appid={OPENWEATHER_API_KEY}&units=metric"

        owm_data = http_get_json(owm_url, 4.0)
        if not owm_data and lat is None and lon is None:
            resolved = resolve_coordinates(query_param)
            owm_url = f"https://api.openweathermap.org/data/2.5/weather?lat={resolved['lat']}&lon={resolved['lon']}&appid={OPENWEATHER_API_KEY}&units=metric"
            owm_data = http_get_json(owm_url, 4.0)

    if owm_data and "main" in owm_data:
        r_lat = owm_data.get("coord", {}).get("lat", float(lat or 11.0168))
        r_lon = owm_data.get("coord", {}).get("lon", float(lon or 76.9558))

        air_data = http_get_json(f"https://api.openweathermap.org/data/2.5/air_pollution?lat={r_lat}&lon={r_lon}&appid={OPENWEATHER_API_KEY}", 3.0)
        hydro = fetch_hydro_enrichment(r_lat, r_lon)

        aqi_val = air_data["list"][0]["main"]["aqi"] if (air_data and air_data.get("list")) else 2
        temp = round(owm_data["main"]["temp"], 1)
        feels_like = round(owm_data["main"].get("feels_like", temp), 1)
        humidity = owm_data["main"]["humidity"]
        pressure = owm_data["main"].get("pressure", 1012)
        wind_speed = round(owm_data.get("wind", {}).get("speed", 0) * 3.6, 1)
        wind_dir = get_wind_direction_str(owm_data.get("wind", {}).get("deg", 0))

        rainfall = 0.0
        if "rain" in owm_data:
            rainfall = owm_data["rain"].get("1h", owm_data["rain"].get("3h", 0))
        rainfall = round(float(rainfall), 1)

        condition = owm_data["weather"][0]["main"] if owm_data.get("weather") else "Clear"
        description = owm_data["weather"][0]["description"] if owm_data.get("weather") else "Clear Sky"
        icon_code = owm_data["weather"][0]["icon"] if owm_data.get("weather") else "01d"
        clouds = owm_data.get("clouds", {}).get("all", 40)
        visibility = round(owm_data.get("visibility", 10000) / 1000.0, 1)
        country = owm_data.get("sys", {}).get("country", "")
        location_name = f"{owm_data['name']}, {country}" if (owm_data.get("name") and country) else (owm_data.get("name") or query_param)

        prev_rainfall = hydro["prev_24h"] if hydro["prev_24h"] is not None else round(rainfall * 0.7 + 2.0, 1)
        river_level = hydro["river_level"] if hydro["river_level"] is not None else round(max(0.3, rainfall * 0.02 + 0.38), 2)
        soil_moisture = hydro["soil_moisture"] if hydro["soil_moisture"] is not None else min(98.0, round(35.0 + rainfall * 0.4 + prev_rainfall * 0.25, 1))
        uv_index = min(11, round(max(1, (100 - clouds) / 10)))

        bundle = {
            "status": "success",
            "is_live": True,
            "data_source": "OpenWeatherMap + Open-Meteo Hydro Live" if hydro["river_discharge"] is not None else "OpenWeatherMap Live",
            "fetched_at": fetched_at,
            "city": location_name,
            "temperature": temp,
            "feels_like": feels_like,
            "humidity": humidity,
            "rainfall": rainfall,
            "previous_rainfall": prev_rainfall,
            "river_level": river_level,
            "river_discharge": hydro["river_discharge"],
            "soil_moisture": soil_moisture,
            "wind_speed": wind_speed,
            "wind_direction": wind_dir,
            "pressure": pressure,
            "visibility": visibility,
            "uv_index": uv_index,
            "cloud_percentage": clouds,
            "clouds": clouds,
            "sunrise": format_unix_time(owm_data.get("sys", {}).get("sunrise")),
            "sunset": format_unix_time(owm_data.get("sys", {}).get("sunset")),
            "air_quality_index": get_aqi_description(aqi_val),
            "weather_description": description,
            "description": description,
            "weather_condition": condition,
            "weather_icon": icon_code,
            "latitude": r_lat,
            "longitude": r_lon,
            "lat": r_lat,
            "lon": r_lon,
            "last_updated": now_str
        }
        _weather_cache[cache_key] = {"ts": time.time(), "data": bundle}
        return bundle

    resolved = resolve_coordinates(query_param, lat, lon)
    r_lat, r_lon = resolved["lat"], resolved["lon"]
    om_url = f"https://api.open-meteo.com/v1/forecast?latitude={r_lat}&longitude={r_lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,rain,weather_code,cloud_cover,surface_pressure,wind_speed_10m,wind_direction_10m&daily=sunrise,sunset,uv_index_max&timezone=auto"
    om_data = http_get_json(om_url, 4.5)
    om_aqi = http_get_json(f"https://air-quality-api.open-meteo.com/v1/air-quality?latitude={r_lat}&longitude={r_lon}&current=european_aqi", 3.0)
    hydro = fetch_hydro_enrichment(r_lat, r_lon)

    if om_data and "current" in om_data:
        cur = om_data["current"]
        temp = round(cur.get("temperature_2m", 28.0), 1)
        feels_like = round(cur.get("apparent_temperature", temp), 1)
        humidity = int(cur.get("relative_humidity_2m", 65))
        rainfall = round(cur.get("precipitation", cur.get("rain", 0.0)) or 0.0, 1)
        wind_speed = round(cur.get("wind_speed_10m", 14.0), 1)
        wind_dir = get_wind_direction_str(cur.get("wind_direction_10m", 45))
        pressure = round(cur.get("surface_pressure", 1012))
        clouds = round(cur.get("cloud_cover", 35))
        wmo = wmo_code_to_weather(cur.get("weather_code", 1), cur.get("is_day", 1))

        prev_rainfall = hydro["prev_24h"] if hydro["prev_24h"] is not None else round(rainfall * 0.7 + 2.0, 1)
        river_level = hydro["river_level"] if hydro["river_level"] is not None else round(max(0.3, rainfall * 0.02 + 0.38), 2)
        soil_moisture = hydro["soil_moisture"] if hydro["soil_moisture"] is not None else min(98.0, round(35.0 + rainfall * 0.4 + prev_rainfall * 0.25, 1))
        uv_vals = (om_data.get("daily") or {}).get("uv_index_max") or []
        uv_index = round(uv_vals[0]) if uv_vals and uv_vals[0] is not None else min(11, round(max(1, (100 - clouds) / 10)))
        sunrise_list = (om_data.get("daily") or {}).get("sunrise") or []
        sunset_list = (om_data.get("daily") or {}).get("sunset") or []

        aqi_str = "2 - Fair"
        if om_aqi and (om_aqi.get("current") or {}).get("european_aqi") is not None:
            eu = om_aqi["current"]["european_aqi"]
            aqi_str = f"1 - Good ({eu})" if eu <= 20 else (f"2 - Fair ({eu})" if eu <= 40 else (f"3 - Moderate ({eu})" if eu <= 60 else f"4 - Poor ({eu})"))

        bundle = {
            "status": "success",
            "is_live": True,
            "data_source": "Open-Meteo Live Telemetry",
            "fetched_at": fetched_at,
            "city": resolved["label"],
            "temperature": temp,
            "feels_like": feels_like,
            "humidity": humidity,
            "rainfall": rainfall,
            "previous_rainfall": prev_rainfall,
            "river_level": river_level,
            "river_discharge": hydro["river_discharge"],
            "soil_moisture": soil_moisture,
            "wind_speed": wind_speed,
            "wind_direction": wind_dir,
            "pressure": pressure,
            "visibility": 4.5 if rainfall > 15 else 10.0,
            "uv_index": uv_index,
            "cloud_percentage": clouds,
            "clouds": clouds,
            "sunrise": format_iso_clock(sunrise_list[0]) if sunrise_list else "06:10 AM",
            "sunset": format_iso_clock(sunset_list[0]) if sunset_list else "06:35 PM",
            "air_quality_index": aqi_str,
            "weather_description": wmo["description"],
            "description": wmo["description"],
            "weather_condition": wmo["condition"],
            "weather_icon": wmo["icon"],
            "latitude": r_lat,
            "longitude": r_lon,
            "lat": r_lat,
            "lon": r_lon,
            "last_updated": now_str
        }
        _weather_cache[cache_key] = {"ts": time.time(), "data": bundle}
        return bundle

    # Offline fallback
    seed = abs(math.sin(r_lat * 12.9898 + r_lon * 78.233)) * 100
    minute_wave = math.sin(time.time() / 60.0)
    temp = round(26.0 + (seed % 9) + minute_wave * 0.4, 1)
    humidity = min(96, max(42, round(58 + (seed % 30) + minute_wave * 2)))
    rainfall = round(max(0.0, ((seed % 18) - 8) + (1.5 if minute_wave > 0.3 else 0.0)), 1)
    prev_rainfall = round(rainfall * 0.8 + 4.5, 1)
    river_level = round(max(0.35, 0.42 + rainfall * 0.025), 2)
    soil_moisture = min(95, round(38 + rainfall * 0.5 + prev_rainfall * 0.3))
    wind_speed = round(10.0 + (seed % 14) + minute_wave * 1.2, 1)
    pressure = round(1013 - rainfall * 0.3)
    clouds = min(95, max(15, round(30 + rainfall * 2.5)))

    bundle = {
        "status": "success",
        "is_live": False,
        "data_source": "Offline Telemetry Fallback",
        "fetched_at": fetched_at,
        "city": resolved["label"],
        "temperature": temp,
        "feels_like": round(temp + 1.8, 1),
        "humidity": humidity,
        "rainfall": rainfall,
        "previous_rainfall": prev_rainfall,
        "river_level": river_level,
        "river_discharge": None,
        "soil_moisture": soil_moisture,
        "wind_speed": wind_speed,
        "wind_direction": get_wind_direction_str((seed * 7) % 360),
        "pressure": pressure,
        "visibility": 6.5 if rainfall > 10 else 10.0,
        "uv_index": max(1, round((100 - clouds) / 11)),
        "cloud_percentage": clouds,
        "clouds": clouds,
        "sunrise": "06:12 AM",
        "sunset": "06:42 PM",
        "air_quality_index": "2 - Fair",
        "weather_description": "Light rain" if rainfall > 5 else "Partly cloudy",
        "description": "Light rain" if rainfall > 5 else "Partly cloudy",
        "weather_condition": "Rain" if rainfall > 5 else "Partly Cloudy",
        "weather_icon": "10d" if rainfall > 5 else "02d",
        "latitude": r_lat,
        "longitude": r_lon,
        "lat": r_lat,
        "lon": r_lon,
        "last_updated": now_str
    }
    _weather_cache[cache_key] = {"ts": time.time(), "data": bundle}
    return bundle


def haversine_km(lat1, lon1, lat2, lon2):
    r = 6371.0
    d_lat = math.radians(lat2 - lat1)
    d_lon = math.radians(lon2 - lon1)
    a = math.sin(d_lat / 2) ** 2 + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(d_lon / 2) ** 2
    return r * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def sample_points(coords, max_samples=6):
    if len(coords) <= max_samples:
        return coords
    return [coords[round((i / (max_samples - 1)) * (len(coords) - 1))] for i in range(max_samples)]


def parse_gpx_coordinates(xml_str):
    points = []
    for match in re.finditer(r'<(?:[\w-]+:)?(?:trkpt|rtept|wpt)\b[^>]*\blat=["\']([^"\']+)["\'][^>]*\blon=["\']([^"\']+)["\']', xml_str, re.IGNORECASE):
        points.append([float(match.group(1)), float(match.group(2))])
    if not points:
        for match in re.finditer(r'<(?:[\w-]+:)?(?:trkpt|rtept|wpt)\b[^>]*\blon=["\']([^"\']+)["\'][^>]*\blat=["\']([^"\']+)["\']', xml_str, re.IGNORECASE):
            points.append([float(match.group(2)), float(match.group(1))])
    return points


def evaluate_corridor_points(coords, names=None):
    sampled = sample_points(coords, 6)
    names = names or []
    waypoints = []
    for idx, (lat, lon) in enumerate(sampled):
        label = names[idx] if idx < len(names) else ("Origin" if idx == 0 else ("Destination" if idx == len(sampled) - 1 else f"Segment {idx}"))
        w = fetch_live_weather_bundle(city=label, lat=lat, lon=lon)
        pred = predict_flood_risk({
            "city": w["city"],
            "latitude": w["latitude"],
            "longitude": w["longitude"],
            "rainfall": w["rainfall"],
            "temperature": w["temperature"],
            "humidity": w["humidity"],
            "pressure": w["pressure"],
            "wind_speed": w["wind_speed"],
            "visibility": w["visibility"],
            "cloud_cover": w["cloud_percentage"],
            "previous_rainfall": w["previous_rainfall"],
            "river_level": w["river_level"],
            "soil_moisture": w["soil_moisture"],
        })
        waypoints.append({
            "name": label,
            "lat": lat,
            "lon": lon,
            "temperature": w["temperature"],
            "humidity": w["humidity"],
            "rainfall": w["rainfall"],
            "river_level": w["river_level"],
            "wind_speed": w["wind_speed"],
            "risk_level": pred["risk_level"],
            "probability": pred["probability"],
            "color": pred["color"],
            "is_live": w["is_live"],
        })

    max_prob = max(wp["probability"] for wp in waypoints)
    avg_prob = round(sum(wp["probability"] for wp in waypoints) / len(waypoints), 1)
    risk_level, color, badge_class = classify_risk_level(max_prob)
    return {
        "waypoints": waypoints,
        "max_probability": max_prob,
        "avg_probability": avg_prob,
        "overall_risk": {"risk_level": risk_level, "color": color, "badge_class": badge_class},
    }


# Frontend Page Routes
@app.route("/")
@app.route("/index")
@app.route("/dashboard")
def home():
    return render_template("index.html")


@app.route("/flood")
def flood_page():
    return render_template("flood.html")


@app.route("/map")
def map_page():
    return render_template("map.html")


@app.route("/route")
def route_page():
    return render_template("route.html")


@app.route("/history")
def history_page():
    return render_template("history.html")


@app.route("/about")
def about_page():
    return render_template("about.html")


# 1. GET /api/weather & /api/live-weather
@app.route("/api/weather", methods=["GET"])
@app.route("/api/live-weather", methods=["GET"])
def live_weather():
    query_param = (request.args.get("city") or request.args.get("q") or request.args.get("pincode") or request.args.get("location") or "Coimbatore").strip()
    req_lat = float(request.args.get("lat")) if request.args.get("lat") else None
    req_lon = float(request.args.get("lon")) if request.args.get("lon") else None
    bypass_cache = request.args.get("fresh") in ("1", "true")
    try:
        return jsonify(fetch_live_weather_bundle(city=query_param, lat=req_lat, lon=req_lon, bypass_cache=bypass_cache))
    except Exception:
        return jsonify({"status": "error", "message": "Unable to fetch live weather."}), 500


# 2. POST /api/predict
@app.route("/api/predict", methods=["POST"])
@app.route("/api/live-predict", methods=["POST"])
@app.route("/api/predict-flood", methods=["POST"])
def live_predict():
    try:
        payload = request.json or {}
        city = (payload.get("city") or payload.get("location") or "Coimbatore").strip()
        save_history = payload.get("save_history", True) is not False

        prediction = predict_flood_risk(payload)
        timestamp = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        record_id = None

        if save_history:
            record_data = {
                "timestamp": timestamp,
                "location": city,
                "lat": payload.get("latitude", payload.get("lat", 11.0168)),
                "lon": payload.get("longitude", payload.get("lon", 76.9558)),
                "temperature": payload.get("temperature", payload.get("temperature_c", 28.0)),
                "humidity": payload.get("humidity", payload.get("humidity_pct", 65.0)),
                "rainfall": payload.get("rainfall", payload.get("rainfall_mm", 0.0)),
                "wind_speed": payload.get("wind_speed", payload.get("wind_speed_kmh", 12.0)),
                "pressure": payload.get("pressure", payload.get("pressure_hpa", 1012.0)),
                "weather_condition": payload.get("weather_condition", payload.get("weather_pattern", "Cloudy")),
                "risk_level": prediction["risk_level"],
                "probability": prediction["probability"],
                "confidence": prediction["confidence"],
                "reason": prediction["reason"],
                "recommendation": prediction["recommendation"],
            }
            db_record = save_prediction_record(record_data)
            record_id = db_record.get("id")

        return jsonify({
            "status": "success",
            "id": record_id,
            "flood": prediction["flood"],
            "probability": prediction["probability"],
            "risk_level": prediction["risk_level"],
            "confidence": prediction["confidence"],
            "badge_class": prediction["badge_class"],
            "color": prediction["color"],
            "reason": prediction["reason"],
            "recommendation": prediction["recommendation"],
            "model_type": prediction.get("model_type", "RandomForestClassifier"),
            "model_accuracy": prediction.get("model_accuracy"),
            "inputs": prediction.get("inputs", {}),
            "timestamp": timestamp,
        })
    except Exception:
        return jsonify({"status": "error", "message": "Prediction service unavailable."}), 500


# 3. GET /api/stream (Server-Sent Events)
@app.route("/api/stream", methods=["GET"])
def stream_telemetry():
    city = (request.args.get("city") or "Coimbatore").strip()
    req_lat = float(request.args.get("lat")) if request.args.get("lat") else None
    req_lon = float(request.args.get("lon")) if request.args.get("lon") else None
    interval_sec = min(300, max(5, int(request.args.get("interval", 15))))

    def event_stream():
        seq = 0
        while True:
            seq += 1
            weather = fetch_live_weather_bundle(city=city, lat=req_lat, lon=req_lon, bypass_cache=True)
            prediction = predict_flood_risk({
                "city": weather["city"],
                "latitude": weather["latitude"],
                "longitude": weather["longitude"],
                "rainfall": weather["rainfall"],
                "temperature": weather["temperature"],
                "humidity": weather["humidity"],
                "pressure": weather["pressure"],
                "wind_speed": weather["wind_speed"],
                "visibility": weather["visibility"],
                "cloud_cover": weather["cloud_percentage"],
                "previous_rainfall": weather["previous_rainfall"],
                "river_level": weather["river_level"],
                "soil_moisture": weather["soil_moisture"],
            })
            frame = {
                "sequence": seq,
                "server_time": datetime.now(timezone.utc).isoformat(),
                "interval_seconds": interval_sec,
                "weather": weather,
                "prediction": prediction,
            }
            yield f"event: telemetry\ndata: {json.dumps(frame)}\n\n"
            time.sleep(interval_sec)

    headers = {
        "Cache-Control": "no-cache",
        "X-Accel-Buffering": "no",
    }
    return Response(stream_with_context(event_stream()), mimetype="text/event-stream", headers=headers)


# 4. GET /api/forecast
@app.route("/api/forecast", methods=["GET"])
def forecast():
    city = request.args.get("city", "Coimbatore").strip()
    req_lat = float(request.args.get("lat")) if request.args.get("lat") else None
    req_lon = float(request.args.get("lon")) if request.args.get("lon") else None
    resolved = resolve_coordinates(city, req_lat, req_lon)

    try:
        if OPENWEATHER_API_KEY:
            owm_forecast_url = f"https://api.openweathermap.org/data/2.5/forecast?lat={resolved['lat']}&lon={resolved['lon']}&appid={OPENWEATHER_API_KEY}&units=metric"
            forecast_data = http_get_json(owm_forecast_url, 4.0)

            if forecast_data and forecast_data.get("list"):
                daily_map = {}
                for item in forecast_data["list"]:
                    d_str = item["dt_txt"].split(" ")[0]
                    if d_str not in daily_map:
                        daily_map[d_str] = {
                            "temps": [], "humidities": [], "winds": [], "rain": 0.0,
                            "icon": item["weather"][0]["icon"], "condition": item["weather"][0]["main"]
                        }
                    daily_map[d_str]["temps"].append(item["main"]["temp"])
                    daily_map[d_str]["humidities"].append(item["main"]["humidity"])
                    daily_map[d_str]["winds"].append(item["wind"]["speed"] * 3.6)
                    if "rain" in item and "3h" in item["rain"]:
                        daily_map[d_str]["rain"] += item["rain"]["3h"]

                days_labels = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
                result_forecast = []
                for idx, d_str in enumerate(list(daily_map.keys())[:5]):
                    d_obj = datetime.strptime(d_str, "%Y-%m-%d")
                    day_label = "Today" if idx == 0 else ("Tomorrow" if idx == 1 else days_labels[d_obj.weekday()])
                    entry = daily_map[d_str]
                    min_t = round(min(entry["temps"]))
                    max_t = round(max(entry["temps"]))
                    avg_h = round(sum(entry["humidities"]) / len(entry["humidities"]))
                    avg_w = round(sum(entry["winds"]) / len(entry["winds"]))
                    rain_mm = round(entry["rain"], 1)
                    rain_chance = min(99, round(rain_mm * 3 + (60 if "Rain" in entry["condition"] else 15)))
                    result_forecast.append({
                        "day": day_label, "date": d_str, "min_temp": min_t, "max_temp": max_t,
                        "temp_high": max_t, "temp_low": min_t, "rain_chance": rain_chance,
                        "rainfall_mm": rain_mm, "humidity": avg_h, "wind_speed": avg_w,
                        "weather_icon": entry["icon"], "condition": entry["condition"]
                    })
                return jsonify({"status": "success", "city": resolved["label"], "is_live": True, "forecast": result_forecast})

        om_url = f"https://api.open-meteo.com/v1/forecast?latitude={resolved['lat']}&longitude={resolved['lon']}&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max,weather_code&timezone=auto"
        om_data = http_get_json(om_url, 4.5)
        if om_data and "daily" in om_data:
            days_labels = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
            result_forecast = []
            for idx, d_str in enumerate(om_data["daily"]["time"][:5]):
                d_obj = datetime.strptime(d_str, "%Y-%m-%d")
                day_label = "Today" if idx == 0 else ("Tomorrow" if idx == 1 else days_labels[d_obj.weekday()])
                max_t = round(om_data["daily"]["temperature_2m_max"][idx])
                min_t = round(om_data["daily"]["temperature_2m_min"][idx])
                rain_mm = round(om_data["daily"]["precipitation_sum"][idx] or 0, 1)
                probs = om_data["daily"].get("precipitation_probability_max") or [20] * 5
                rain_chance = probs[idx] if probs[idx] is not None else min(95, round(rain_mm * 4))
                wmo_codes = om_data["daily"].get("weather_code") or [2] * 5
                wmo = wmo_code_to_weather(wmo_codes[idx])
                result_forecast.append({
                    "day": day_label, "date": d_str, "min_temp": min_t, "max_temp": max_t,
                    "temp_high": max_t, "temp_low": min_t, "rain_chance": rain_chance,
                    "rainfall_mm": rain_mm, "humidity": min(95, 58 + round(rain_chance * 0.3)),
                    "wind_speed": round(om_data["daily"]["wind_speed_10m_max"][idx] or 15),
                    "weather_icon": wmo["icon"], "condition": wmo["condition"]
                })
            return jsonify({"status": "success", "city": resolved["label"], "is_live": True, "forecast": result_forecast})
    except Exception:
        pass

    forecast_data = [
        {"day": "Today", "condition": "Partly Cloudy", "temp_high": 32, "temp_low": 24, "min_temp": 24, "max_temp": 32, "rainfall_mm": 4.2, "rain_chance": 25, "humidity": 64, "wind_speed": 14, "weather_icon": "02d"},
        {"day": "Tomorrow", "condition": "Rainy", "temp_high": 30, "temp_low": 23, "min_temp": 23, "max_temp": 30, "rainfall_mm": 14.5, "rain_chance": 65, "humidity": 76, "wind_speed": 20, "weather_icon": "10d"},
        {"day": "Day 3", "condition": "Stormy", "temp_high": 29, "temp_low": 22, "min_temp": 22, "max_temp": 29, "rainfall_mm": 28.0, "rain_chance": 75, "humidity": 84, "wind_speed": 26, "weather_icon": "11d"},
        {"day": "Day 4", "condition": "Cloudy", "temp_high": 31, "temp_low": 23, "min_temp": 23, "max_temp": 31, "rainfall_mm": 5.0, "rain_chance": 30, "humidity": 70, "wind_speed": 16, "weather_icon": "04d"},
        {"day": "Day 5", "condition": "Clear", "temp_high": 33, "temp_low": 25, "min_temp": 25, "max_temp": 33, "rainfall_mm": 0.0, "rain_chance": 10, "humidity": 60, "wind_speed": 12, "weather_icon": "01d"},
    ]
    return jsonify({"status": "success", "city": resolved["label"], "is_live": False, "forecast": forecast_data})


# 5. GET & DELETE /api/history
@app.route("/api/history", methods=["GET"])
def history():
    limit = min(500, max(1, int(request.args.get("limit", 50))))
    records = get_prediction_history(limit)
    return jsonify({"status": "success", "count": len(records), "history": records})


@app.route("/api/history", methods=["DELETE"])
def delete_history():
    clear_prediction_history()
    return jsonify({"status": "success", "message": "Prediction history cleared successfully."})


# 6. GET /api/location
@app.route("/api/location", methods=["GET"])
def location_details():
    query_param = (request.args.get("city") or request.args.get("q") or request.args.get("location") or "Coimbatore").strip()
    req_lat = float(request.args.get("lat")) if request.args.get("lat") else None
    req_lon = float(request.args.get("lon")) if request.args.get("lon") else None
    try:
        weather = fetch_live_weather_bundle(city=query_param, lat=req_lat, lon=req_lon)
        prediction = predict_flood_risk({
            "city": weather["city"],
            "latitude": weather["latitude"],
            "longitude": weather["longitude"],
            "rainfall": weather["rainfall"],
            "temperature": weather["temperature"],
            "humidity": weather["humidity"],
            "pressure": weather["pressure"],
            "wind_speed": weather["wind_speed"],
            "visibility": weather["visibility"],
            "cloud_cover": weather["cloud_percentage"],
            "previous_rainfall": weather["previous_rainfall"],
            "river_level": weather["river_level"],
            "soil_moisture": weather["soil_moisture"],
        })
        return jsonify({
            "status": "success",
            "is_live": weather["is_live"],
            "data_source": weather["data_source"],
            "city": weather["city"],
            "location": weather["city"],
            "latitude": weather["latitude"],
            "longitude": weather["longitude"],
            "lat": weather["latitude"],
            "lon": weather["longitude"],
            "temperature": weather["temperature"],
            "humidity": weather["humidity"],
            "rainfall": weather["rainfall"],
            "previous_rainfall": weather["previous_rainfall"],
            "river_level": weather["river_level"],
            "soil_moisture": weather["soil_moisture"],
            "wind_speed": weather["wind_speed"],
            "weather_condition": weather["weather_condition"],
            "weather_description": weather["weather_description"],
            "risk_level": prediction["risk_level"],
            "probability": prediction["probability"],
            "flood": prediction["flood"],
            "confidence": prediction["confidence"],
            "badge_class": prediction["badge_class"],
            "color": prediction["color"],
            "recommendation": prediction["recommendation"],
            "last_updated": weather["last_updated"],
        })
    except Exception:
        return jsonify({"status": "error", "message": "Unable to fetch location details."}), 500


# 7. POST /api/route & /api/route/gpx
@app.route("/api/route", methods=["POST"])
def evaluate_route():
    try:
        body = request.json or {}
        origin_name = (body.get("origin") or "Chennai").strip()
        dest_name = (body.get("destination") or "Coimbatore").strip()
        origin_coord = resolve_coordinates(origin_name, body.get("origin_lat"), body.get("origin_lon"))
        dest_coord = resolve_coordinates(dest_name, body.get("dest_lat"), body.get("dest_lon"))

        osrm_url = f"https://router.project-osrm.org/route/v1/driving/{origin_coord['lon']},{origin_coord['lat']};{dest_coord['lon']},{dest_coord['lat']}?overview=full&geometries=geojson&alternatives=true"
        osrm_data = http_get_json(osrm_url, 4.5)

        routes = []
        if osrm_data and osrm_data.get("routes"):
            for idx, r in enumerate(osrm_data["routes"][:2]):
                routes.append({
                    "name": f"Primary Highway ({origin_name} ➔ {dest_name})" if idx == 0 else f"Alternate Corridor ({origin_name} ➔ {dest_name})",
                    "distance_km": round(r["distance"] / 1000.0, 1),
                    "duration_min": round(r["duration"] / 60.0),
                    "geometry": [[lon_lat[1], lon_lat[0]] for lon_lat in r["geometry"]["coordinates"]],
                    "routing_source": "OSRM Road Network",
                })
        else:
            straight_km = haversine_km(origin_coord["lat"], origin_coord["lon"], dest_coord["lat"], dest_coord["lon"])
            road_km = round(straight_km * 1.18, 1)
            pts = [
                [
                    origin_coord["lat"] + (dest_coord["lat"] - origin_coord["lat"]) * (i / 8) + math.sin((i / 8) * math.pi) * 0.12,
                    origin_coord["lon"] + (dest_coord["lon"] - origin_coord["lon"]) * (i / 8),
                ]
                for i in range(9)
            ]
            routes.append({
                "name": f"National Highway Corridor ({origin_name} ➔ {dest_name})",
                "distance_km": road_km,
                "duration_min": round((road_km / 58.0) * 60),
                "geometry": pts,
                "routing_source": "Corridor Estimation",
            })

        evaluated = []
        for r in routes:
            sampled = sample_points(r["geometry"], 6)
            names = [origin_coord["label"] if i == 0 else (dest_coord["label"] if i == len(sampled) - 1 else f"Corridor Checkpoint {i}") for i in range(len(sampled))]
            eval_res = evaluate_corridor_points(sampled, names)
            evaluated.append({**r, **eval_res})

        evaluated.sort(key=lambda x: x["max_probability"])
        rec = evaluated[0]
        return jsonify({
            "status": "success",
            "origin": origin_coord,
            "destination": dest_coord,
            "recommended_route": rec["name"],
            "max_probability": rec["max_probability"],
            "overall_risk": rec["overall_risk"],
            "waypoints": rec["waypoints"],
            "geometry": rec["geometry"],
            "routes": evaluated,
        })
    except Exception:
        return jsonify({"status": "error", "message": "Route evaluation failed."}), 500


@app.route("/api/route/gpx", methods=["POST"])
def evaluate_gpx():
    try:
        body = request.json or {}
        points = body.get("points") or []
        if not points and isinstance(body.get("gpx_xml"), str):
            points = parse_gpx_coordinates(body["gpx_xml"])

        if len(points) < 2:
            return jsonify({"status": "error", "message": "Valid GPX XML with at least 2 trackpoints is required."}), 400

        total_km = sum(haversine_km(points[i - 1][0], points[i - 1][1], points[i][0], points[i][1]) for i in range(1, len(points)))
        sampled = sample_points(points, 6)
        names = ["GPX Start" if i == 0 else ("GPX Finish" if i == len(sampled) - 1 else f"GPX Checkpoint {i}") for i in range(len(sampled))]
        eval_res = evaluate_corridor_points(sampled, names)

        return jsonify({
            "status": "success",
            "track_points": len(points),
            "distance_km": round(total_km, 1),
            "duration_min": round((total_km / 50.0) * 60),
            "recommended_route": f"Uploaded GPX Track ({len(points)} GPS pts)",
            "max_probability": eval_res["max_probability"],
            "overall_risk": eval_res["overall_risk"],
            "waypoints": eval_res["waypoints"],
            "geometry": points,
        })
    except Exception:
        return jsonify({"status": "error", "message": "GPX evaluation failed."}), 500


# 8. Map Radar, Live Weather Tile Proxy & Regional Hotspots
_radar_cache = {"ts": 0.0, "data": None}
_hotspots_cache = {"ts": 0.0, "data": None}
ALLOWED_OWM_LAYERS = {"precipitation_new", "clouds_new", "wind_new", "temp_new", "pressure_new"}
HOTSPOT_CITIES = [
    "Mumbai", "Delhi", "Kolkata", "Chennai", "Bengaluru", "Guwahati",
    "Patna", "Wayanad", "Pune", "Hyderabad", "Jaipur", "Kochi",
    "Ahmedabad", "Lucknow", "Srinagar", "Coimbatore", "Varanasi", "Bhubaneswar"
]


@app.route("/api/map/radar", methods=["GET"])
def map_radar():
    if _radar_cache["data"] and (time.time() - _radar_cache["ts"]) < 120:
        return jsonify(_radar_cache["data"])
    rv = http_get_json("https://api.rainviewer.com/public/weather-maps.json", 3.5)
    radar_tile_url = None
    radar_time = None
    if rv and rv.get("radar") and rv["radar"].get("past"):
        latest = rv["radar"]["past"][-1]
        radar_tile_url = f"{rv.get('host', 'https://tilecache.rainviewer.com')}{latest['path']}/256/{{z}}/{{x}}/{{y}}/2/1_1.png"
        radar_time = latest.get("time")
    payload = {
        "status": "success",
        "rainviewer_available": bool(radar_tile_url),
        "radar_tile_url": radar_tile_url,
        "radar_time": radar_time,
        "owm_tiles_enabled": bool(OPENWEATHER_API_KEY),
    }
    _radar_cache["ts"] = time.time()
    _radar_cache["data"] = payload
    return jsonify(payload)


@app.route("/api/weather-tiles/<layer>/<int:z>/<int:x>/<int:y>.png", methods=["GET"])
def weather_tile_proxy(layer, z, x, y):
    if not OPENWEATHER_API_KEY or layer not in ALLOWED_OWM_LAYERS:
        return Response(status=204)
    tile_url = f"https://tile.openweathermap.org/map/{layer}/{z}/{x}/{y}.png?appid={OPENWEATHER_API_KEY}"
    try:
        req = urllib.request.Request(tile_url, headers={"User-Agent": "HydroAISentinel/2.0"})
        with urllib.request.urlopen(req, timeout=4.0) as resp:
            if resp.status == 200:
                return Response(resp.read(), mimetype="image/png", headers={"Cache-Control": "public, max-age=300"})
    except Exception:
        pass
    return Response(status=204)


@app.route("/api/map/hotspots", methods=["GET"])
def map_hotspots():
    if _hotspots_cache["data"] and (time.time() - _hotspots_cache["ts"]) < 60:
        return jsonify(_hotspots_cache["data"])
    hotspots = []
    for name in HOTSPOT_CITIES:
        preset = find_preset_city(name)
        w = fetch_live_weather_bundle(city=name, lat=preset["lat"] if preset else None, lon=preset["lon"] if preset else None)
        p = predict_flood_risk({
            "city": w["city"],
            "latitude": w["latitude"],
            "longitude": w["longitude"],
            "rainfall": w["rainfall"],
            "temperature": w["temperature"],
            "humidity": w["humidity"],
            "pressure": w["pressure"],
            "wind_speed": w["wind_speed"],
            "visibility": w["visibility"],
            "cloud_cover": w["cloud_percentage"],
            "previous_rainfall": w["previous_rainfall"],
            "river_level": w["river_level"],
            "soil_moisture": w["soil_moisture"],
        })
        hotspots.append({
            "name": name,
            "state": preset.get("state", "") if preset else "",
            "city": w["city"],
            "lat": w["latitude"],
            "lon": w["longitude"],
            "temperature": w["temperature"],
            "humidity": w["humidity"],
            "rainfall": w["rainfall"],
            "river_level": w["river_level"],
            "wind_speed": w["wind_speed"],
            "weather_condition": w["weather_condition"],
            "weather_description": w["weather_description"],
            "is_live": w["is_live"],
            "risk_level": p["risk_level"],
            "probability": p["probability"],
            "color": p["color"],
            "badge_class": p["badge_class"],
        })
    payload = {"status": "success", "count": len(hotspots), "hotspots": hotspots}
    _hotspots_cache["ts"] = time.time()
    _hotspots_cache["data"] = payload
    return jsonify(payload)


# 9. GET /api/model-info, /api/config, /api/health
@app.route("/api/model-info", methods=["GET"])
def api_model_info():
    return jsonify({"status": "success", "model": model_metadata()})


@app.route("/api/config", methods=["GET"])
def api_config():
    return jsonify({
        "status": "success",
        "carto_api_key": CARTO_API_KEY,
        "openweather_tiles_enabled": bool(OPENWEATHER_API_KEY),
        "ml_ready": True,
    })


@app.route("/api/health", methods=["GET"])
def api_health():
    return jsonify({"status": "success", "backend": "python-flask", "ml_worker_ready": True})


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    app.run(host="0.0.0.0", port=port, debug=True, threaded=True)
