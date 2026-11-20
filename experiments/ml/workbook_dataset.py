"""Translate the supplied workbook v1 CSV to the Phase 2 fixture schema."""

import csv
from collections import Counter
from hashlib import sha256
from io import StringIO
from pathlib import Path


WORKBOOK_CSV = (
    Path(__file__).resolve().parents[2] / "data" / "synthetic" / "workbook-v1" / "fault_dataset.csv"
)
FAULT_CODES = {
    "C1": "battery_starting",
    "C2": "electrical",
    "C3": "engine",
    "C4": "cooling_overheating",
    "C5": "tyre_wheel",
    "C6": "brake",
    "C7": "fuel_delivery",
    "C8": "transmission_drivetrain",
    "C9": None,
}
AGE_CODES = {"<3": "under_5_years", "3-7": "unknown", "8-12": "unknown", ">12": "10_plus_years"}
START_CODES = {
    "starts_normally": (),
    "cranks_slowly": ("weak_cranking",),
    "clicks_only": ("does_not_start", "clicking_on_start"),
    "no_sound": ("does_not_start",),
    "cranks_no_start": ("does_not_start",),
}
REPORTED_SYMPTOMS = {
    "lights_dim": "dim_lights",
    "electrical_accessories_fail": "electrical_accessories_fail",
    "intermittent_power": "intermittent_electrical_power",
    "warning_battery": "warning_light",
    "warning_check_engine": "warning_light",
    "warning_temperature": "warning_light",
    "warning_brake": "warning_light",
    "warning_oil": "warning_light",
    "temp_gauge_high": "high_temperature_indication",
    "steam_visible": "steam",
    "fuel_low_or_empty": "low_fuel_indication",
    "stalling": "stalling",
    "loss_of_power": "loss_of_power",
    "rough_running": "rough_running",
    "abnormal_engine_noise": "unusual_noise",
    "flat_tyre": "tyre_pressure_loss",
    "tyre_pressure_loss": "tyre_pressure_loss",
    "tyre_visible_damage": "visible_tyre_damage",
    "poor_braking": "poor_braking",
    "spongy_or_hard_pedal_lever": "poor_braking",
    "brake_noise": "brake_noise",
    "gear_difficulty": "difficulty_shifting",
    "grinding_gear_or_chain_noise": "unusual_noise",
}
CATEGORICAL_FIELDS = {
    "vehicle_type": {"car", "motorcycle"},
    "vehicle_age_group": AGE_CODES.keys(),
    "start_behavior": START_CODES.keys(),
    "smoke_type": {"none", "white", "black", "blue"},
    "fluid_leak_type": {"none", "coolant", "oil", "brake_fluid", "fuel", "unknown"},
    "vibration": {"none", "steering_wheel", "whole_vehicle", "wheel_area"},
    "label": FAULT_CODES.keys(),
    "secondary_label": {*FAULT_CODES, ""},
    "source": {"synthetic"},
    "label_confidence": {"unrated"},
    "validated_by": {""},
}
BINARY_FIELDS = set(REPORTED_SYMPTOMS) | {
    "burning_smell", "fuel_smell", "steering_pull", "clutch_slipping",
    "accident_damage", "immobilised_unsafe", "fuel_added_recently",
}
SOURCE_FIELDS = BINARY_FIELDS | CATEGORICAL_FIELDS.keys() | {"record_id", "scenario_id", "created_at"}


def reported_symptoms(row):
    symptoms = set(START_CODES[row["start_behavior"]])
    symptoms.update(code for field, code in REPORTED_SYMPTOMS.items() if row[field] == "1")
    if row["warning_temperature"] == "1":
        symptoms.add("high_temperature_indication")
    if row["smoke_type"] != "none":
        symptoms.add("smoke")
    if row["fluid_leak_type"] != "none":
        symptoms.add("visible_leak")
    if row["vibration"] != "none":
        symptoms.add("vibration")
    return sorted(symptoms)


def build_bundle():
    raw = WORKBOOK_CSV.read_bytes()
    source_sha256 = sha256(raw).hexdigest()
    reader = csv.DictReader(StringIO(raw.decode("utf-8-sig"), newline=""), strict=True)
    header = reader.fieldnames or []
    if len(header) != len(SOURCE_FIELDS) or set(header) != SOURCE_FIELDS:
        raise ValueError("The workbook CSV header does not match the v1 export.")

    record_ids = set()
    scenario_ids = set()
    source_dates = set()
    excluded = Counter()
    records = []
    for row in reader:
        if None in row or None in row.values():
            raise ValueError(f"CSV line {reader.line_num} has the wrong number of values.")
        for field, allowed in CATEGORICAL_FIELDS.items():
            if row[field] not in allowed:
                raise ValueError(f"CSV line {reader.line_num} has an invalid {field}.")
        if any(row[field] not in ("0", "1") for field in BINARY_FIELDS):
            raise ValueError(f"CSV line {reader.line_num} contains a nonbinary symptom flag.")
        record_id = row["record_id"].lower()
        scenario_id = row["scenario_id"].lower()
        if not record_id or not scenario_id or record_id in record_ids:
            raise ValueError(f"CSV line {reader.line_num} has a missing or repeated identifier.")
        record_ids.add(record_id)
        scenario_ids.add(scenario_id)
        source_dates.add(row["created_at"])

        symptoms = reported_symptoms(row)
        raw_label = row["label"]
        if not symptoms:
            excluded[raw_label] += 1
            continue

        fault = FAULT_CODES[raw_label]
        records.append({
            "recordId": f"wbv1-{record_id}",
            "familyId": f"wbv1-{scenario_id}",
            "sourceKind": "synthetic",
            "observations": {
                "vehicleType": row["vehicle_type"],
                "ageGroup": AGE_CODES[row["vehicle_age_group"]],
                "symptoms": symptoms,
            },
            "serviceContext": ["collision_damage_reported"] if row["accident_damage"] == "1" else [],
            "labels": {
                "faultCategory": fault,
                "faultBasis": "scenario_by_design" if fault else "insufficient_evidence",
                "referenceService": "undetermined" if fault else "towing",
                "reviewStatus": "pending",
            },
        })

    if len(source_dates) != 1 or not records:
        raise ValueError("Expected one source date and at least one row with a supported symptom.")

    bundle = {
        "schemaVersion": "0.1.0",
        "taxonomyVersion": "0.1.0",
        "datasetId": "workbook-v1-synthetic",
        "datasetVersion": "0.1.0",
        "createdOn": next(iter(source_dates)),
        "purpose": "fixture",
        "provenance": {
            "sourceKind": "synthetic",
            "sourceReference": f"User-supplied workbook v1 fault_dataset.csv, SHA-256 {source_sha256}",
            "creationMethod": "The supplied generator sampled reports from workbook symptom ratings and authored scenario families.",
            "methodVersion": "0.1.0",
            "seed": 42,
            "permissionReference": "Supplied by the user for local RoadRescue development and verification.",
            "permittedUses": ["schema_validation", "pipeline_smoke_test"],
            "transformations": [
                "Mapped supported pre-assistance reports to the Phase 2 vocabulary.",
                "Preserved scenario grouping and set ambiguous age bands to unknown.",
                "Mapped C9 to a towing service reference with no fault label.",
                "Omitted rows with no supported symptom from the prepared bundle.",
            ],
        },
        "records": records,
    }
    audit = {
        "sourceSha256": source_sha256,
        "sourceRecords": len(record_ids),
        "sourceFamilies": len(scenario_ids),
        "excludedNoSupportedSymptomBySourceLabel": dict(sorted(excluded.items())),
        "preparedRecords": len(records),
        "preparedFamilies": len({record["familyId"] for record in records}),
    }
    return bundle, audit
