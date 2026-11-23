"""Unit tests for the RoadRescue ML prediction microservice."""

import sys
from pathlib import Path
import pytest
from fastapi.testclient import TestClient

# Ensure ml-service root is in sys.path for direct or workspace-level imports
ML_SERVICE_ROOT = Path(__file__).resolve().parents[1]
if str(ML_SERVICE_ROOT) not in sys.path:
    sys.path.insert(0, str(ML_SERVICE_ROOT))

from app.main import app
from app.schemas import FaultCategory

client = TestClient(app)


def test_health_check():
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "healthy"


def test_model_info():
    response = client.get("/model-info")
    assert response.status_code == 200
    data = response.json()
    assert "supportedCategories" in data
    assert len(data["supportedCategories"]) == 8


def test_predict_battery_starting():
    payload = {
        "vehicleType": "car",
        "ageGroup": "5_to_9_years",
        "symptoms": ["does_not_start", "clicking_on_start"],
    }
    response = client.post("/predict", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert data["category"] == FaultCategory.battery_starting.value
    assert data["confidence"] > 0.4
    assert "probabilities" in data
    assert "disclaimer" in data
    assert not data["uncertain"]


def test_predict_tyre_wheel():
    payload = {
        "vehicleType": "motorcycle",
        "ageGroup": "under_5_years",
        "symptoms": ["tyre_pressure_loss", "visible_tyre_damage"],
    }
    response = client.post("/predict", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert data["category"] == FaultCategory.tyre_wheel.value
    assert not data["uncertain"]


def test_predict_empty_symptoms_rejected():
    payload = {
        "vehicleType": "car",
        "ageGroup": "unknown",
        "symptoms": [],
    }
    response = client.post("/predict", json=payload)
    assert response.status_code in (400, 422)


def test_predictions_alias_endpoint():
    payload = {
        "vehicleType": "car",
        "ageGroup": "under_5_years",
        "symptoms": ["poor_braking", "brake_noise"],
    }
    response = client.post("/predictions", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert data["category"] == FaultCategory.brake.value
