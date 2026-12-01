"""
Persistent JSON-lines ML Inference Worker for Node.js backend integration.
Loads the trained scikit-learn RandomForestClassifier once and serves predictions over stdin/stdout.
"""

import json
import sys
from predict import load_trained_model, predict_flood, get_model_info


def main():
    # Preload model on startup and announce readiness
    load_trained_model()
    sys.stdout.write(json.dumps({"ready": True, "info": get_model_info()}) + "\n")
    sys.stdout.flush()

    for line in sys.stdin:
        raw = line.strip()
        if not raw:
            continue
        req_id = None
        try:
            msg = json.loads(raw)
            req_id = msg.get("id")
            action = msg.get("action", "predict")
            payload = msg.get("payload") or {}

            if action == "info":
                result = get_model_info()
            elif action == "batch_predict":
                items = payload if isinstance(payload, list) else payload.get("items", [])
                result = [predict_flood(item or {}) for item in items]
            else:
                result = predict_flood(payload)

            sys.stdout.write(json.dumps({"id": req_id, "ok": True, "result": result}) + "\n")
            sys.stdout.flush()
        except Exception as exc:
            sys.stdout.write(json.dumps({"id": req_id, "ok": False, "error": str(exc)}) + "\n")
            sys.stdout.flush()


if __name__ == "__main__":
    main()
