"""Fault classification inference engine for RoadRescue."""

from pathlib import Path
from typing import Dict, List, Optional
import uuid
import joblib
import numpy as np

try:
    from app.schemas import (
        AgeGroup,
        FaultCategory,
        PredictionRequest,
        PredictionResponse,
        SymptomCode,
        VehicleType,
    )
except ImportError:
    from .schemas import (
        AgeGroup,
        FaultCategory,
        PredictionRequest,
        PredictionResponse,
        SymptomCode,
        VehicleType,
    )

DEFAULT_MODEL_PATH = Path(__file__).resolve().parents[1] / "models" / "fault_classifier.joblib"

# Ordered feature list matching Phase 2 taxonomy and experiments/ml
FEATURE_NAMES: List[str] = [
    "vehicleType=car",
    "vehicleType=motorcycle",
    "ageGroup=under_5_years",
    "ageGroup=5_to_9_years",
    "ageGroup=10_plus_years",
    "ageGroup=unknown",
    "does_not_start",
    "weak_cranking",
    "clicking_on_start",
    "dim_lights",
    "electrical_accessories_fail",
    "intermittent_electrical_power",
    "warning_light",
    "loss_of_power",
    "stalling",
    "rough_running",
    "unusual_noise",
    "vibration",
    "high_temperature_indication",
    "steam",
    "smoke",
    "visible_leak",
    "tyre_pressure_loss",
    "visible_tyre_damage",
    "poor_braking",
    "brake_noise",
    "low_fuel_indication",
    "difficulty_shifting",
    "drive_not_engaging",
]

CATEGORIES: List[FaultCategory] = [
    FaultCategory.battery_starting,
    FaultCategory.electrical,
    FaultCategory.engine,
    FaultCategory.cooling_overheating,
    FaultCategory.tyre_wheel,
    FaultCategory.brake,
    FaultCategory.fuel_delivery,
    FaultCategory.transmission_drivetrain,
]

UNCERTAINTY_THRESHOLD: float = 0.50
MODEL_VERSION: str = "0.1.0-logistic-regression"


class FaultClassifier:
    """Predicts broad fault category based on vehicle type, age band, and symptoms."""

    def __init__(self, model=None, threshold: float = UNCERTAINTY_THRESHOLD, version: str = MODEL_VERSION):
        if model is None and DEFAULT_MODEL_PATH.exists():
            try:
                model = joblib.load(DEFAULT_MODEL_PATH)
            except Exception:
                model = None
        self.model = model
        self.threshold = threshold
        self.version = version

    def encode_features(self, request: PredictionRequest) -> np.ndarray:
        vector = np.zeros(len(FEATURE_NAMES), dtype=np.float32)

        # Vehicle type one-hot
        if request.vehicleType == VehicleType.car:
            vector[0] = 1.0
        elif request.vehicleType == VehicleType.motorcycle:
            vector[1] = 1.0

        # Age group one-hot
        if request.ageGroup == AgeGroup.under_5_years:
            vector[2] = 1.0
        elif request.ageGroup == AgeGroup.five_to_9_years:
            vector[3] = 1.0
        elif request.ageGroup == AgeGroup.ten_plus_years:
            vector[4] = 1.0
        else:
            vector[5] = 1.0

        # Symptoms multi-hot
        symptom_set = {s.value for s in request.symptoms}
        for i, feat_name in enumerate(FEATURE_NAMES[6:], start=6):
            if feat_name in symptom_set:
                vector[i] = 1.0

        return vector

    def predict(self, request: PredictionRequest) -> PredictionResponse:
        features = self.encode_features(request)

        if self.model is not None and hasattr(self.model, "predict_proba"):
            probs_raw = self.model.predict_proba([features])[0]
            classes = [str(c) for c in getattr(self.model, "classes_", [c.value for c in CATEGORIES])]
            probs = {cls: float(p) for cls, p in zip(classes, probs_raw)}
        else:
            # Rule-informed heuristic distribution if pre-trained binary weights are pending loading
            probs = self._heuristic_distribution(request)

        # Determine top category and confidence
        top_category_name = max(probs, key=probs.get)
        confidence = probs[top_category_name]
        is_uncertain = bool(confidence < self.threshold)

        return PredictionResponse(
            id=f"pred-{uuid.uuid4().hex[:12]}",
            category=FaultCategory(top_category_name),
            confidence=round(confidence, 4),
            probabilities={k: round(v, 4) for k, v in probs.items()},
            uncertain=is_uncertain,
            modelVersion=self.version,
            disclaimer="Decision support only; professional inspection is needed.",
        )

    def _heuristic_distribution(self, request: PredictionRequest) -> Dict[str, float]:
        """Provides calibrated fallback probabilities based on dominant symptoms."""
        symptom_set = {s.value for s in request.symptoms}
        scores = {c.value: 0.05 for c in CATEGORIES}

        # Key domain affinity markers
        if {"does_not_start", "weak_cranking", "clicking_on_start"}.intersection(symptom_set):
            scores["battery_starting"] += 0.60
        if {"dim_lights", "electrical_accessories_fail", "intermittent_electrical_power"}.intersection(symptom_set):
            scores["electrical"] += 0.55
        if {"rough_running", "stalling", "loss_of_power"}.intersection(symptom_set):
            scores["engine"] += 0.50
        if {"high_temperature_indication", "steam"}.intersection(symptom_set):
            scores["cooling_overheating"] += 0.70
        if {"tyre_pressure_loss", "visible_tyre_damage"}.intersection(symptom_set):
            scores["tyre_wheel"] += 0.80
        if {"poor_braking", "brake_noise"}.intersection(symptom_set):
            scores["brake"] += 0.75
        if {"low_fuel_indication"}.intersection(symptom_set):
            scores["fuel_delivery"] += 0.65
        if {"difficulty_shifting", "drive_not_engaging"}.intersection(symptom_set):
            scores["transmission_drivetrain"] += 0.70

        total = sum(scores.values())
        return {k: v / total for k, v in scores.items()}
