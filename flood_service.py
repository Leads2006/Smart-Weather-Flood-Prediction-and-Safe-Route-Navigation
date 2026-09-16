"""
HydroAI Sentinel - Flood Service Wrapper
Connects Flask endpoints with ML training & inference engines.
"""

import os
from predict import predict_flood, load_trained_model
from train_model import train_and_evaluate, DATASET_CSV, MODEL_PKL

def ensure_model_ready():
    if not os.path.exists(MODEL_PKL):
        train_and_evaluate()
    return MODEL_PKL, 1.0

def predict_flood_risk(payload):
    return predict_flood(payload)
