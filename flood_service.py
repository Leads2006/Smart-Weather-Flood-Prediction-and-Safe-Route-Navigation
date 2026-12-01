"""
HydroAI Sentinel - Flood Service Wrapper
Connects Flask endpoints with ML training & inference engines.
"""

import os
from predict import predict_flood, load_trained_model, get_model_info
from train_model import train_and_evaluate, DATASET_CSV, MODEL_PKL


def ensure_model_ready():
    if not os.path.exists(MODEL_PKL):
        train_and_evaluate()
    info = get_model_info()
    return MODEL_PKL, info.get("accuracy", 1.0)


def predict_flood_risk(payload):
    return predict_flood(payload)


def model_metadata():
    ensure_model_ready()
    return get_model_info()
