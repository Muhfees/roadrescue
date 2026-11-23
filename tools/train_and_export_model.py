"""Train and export the production fault classification model to ml-service/models."""

import json
from pathlib import Path
import joblib
import numpy as np
from sklearn.linear_model import LogisticRegression

ROOT = Path(__file__).resolve().parents[1]
BUNDLE_PATH = ROOT / "experiments" / "ml" / "runs" / "workbook-v1" / "fault-bundle.json"
SCHEMA_PATH = ROOT / "data" / "schemas" / "fault-dataset.schema.json"
MODEL_OUTPUT_DIR = ROOT / "ml-service" / "models"
MODEL_OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
MODEL_FILE = MODEL_OUTPUT_DIR / "fault_classifier.joblib"
METADATA_FILE = MODEL_OUTPUT_DIR / "model_metadata.json"

with open(SCHEMA_PATH, "r", encoding="utf-8") as f:
    schema = json.load(f)

definitions = schema["$defs"]
vehicle_types = definitions["VehicleType"]["enum"]
age_groups = definitions["AgeGroup"]["enum"]
symptom_codes = definitions["SymptomCode"]["enum"]
category_codes = definitions["FaultCategory"]["enum"]

feature_names = [
    *(f"vehicleType={value}" for value in vehicle_types),
    *(f"ageGroup={value}" for value in age_groups),
    *symptom_codes,
]

with open(BUNDLE_PATH, "r", encoding="utf-8") as f:
    bundle = json.load(f)

records = [r for r in bundle["records"] if r["labels"]["faultCategory"] is not None]

features = []
targets = []
for record in records:
    obs = record["observations"]
    symptoms = set(obs["symptoms"])
    row = [
        *(obs["vehicleType"] == v for v in vehicle_types),
        *(obs["ageGroup"] == v for v in age_groups),
        *(c in symptoms for c in symptom_codes),
    ]
    features.append(row)
    targets.append(record["labels"]["faultCategory"])

X = np.asarray(features, dtype=np.float32)
y = np.asarray(targets)

print(f"Training on {len(X)} records across {len(category_codes)} categories...")
model = LogisticRegression(max_iter=1000, random_state=42)
model.fit(X, y)

# Save serialized model artifact
joblib.dump(model, MODEL_FILE)
print(f"Model saved to {MODEL_FILE}")

# Save metadata
metadata = {
    "modelType": "LogisticRegression",
    "featureNames": feature_names,
    "targetClasses": list(model.classes_),
    "recordsTrained": len(X),
    "datasetId": bundle["datasetId"],
    "taxonomyVersion": bundle["taxonomyVersion"],
    "accuracyOnFullSet": float(model.score(X, y)),
}

with open(METADATA_FILE, "w", encoding="utf-8") as f:
    json.dump(metadata, f, indent=2)

print(f"Metadata saved: Accuracy = {metadata['accuracyOnFullSet']:.4f}")
