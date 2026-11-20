"""Run a grouped model comparison on the supplied synthetic workbook fixture."""

import argparse
from collections import Counter
import csv
from hashlib import sha256
import json
from pathlib import Path
import platform
from tempfile import NamedTemporaryFile

import numpy as np
import scipy
import sklearn
from sklearn.dummy import DummyClassifier
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix
from sklearn.model_selection import StratifiedGroupKFold
from sklearn.tree import DecisionTreeClassifier

from data.schemas.validate_dataset import load_validator, validate_bundle
from experiments.ml.workbook_dataset import build_bundle


SEED = 42
N_SPLITS = 4
DEFAULT_OUTPUT = Path(__file__).resolve().parent / "runs" / "workbook-v1"


def encode_observations(records, definitions):
    vehicle_types = definitions["VehicleType"]["enum"]
    age_groups = definitions["AgeGroup"]["enum"]
    symptom_codes = definitions["SymptomCode"]["enum"]
    names = [
        *(f"vehicleType={value}" for value in vehicle_types),
        *(f"ageGroup={value}" for value in age_groups),
        *symptom_codes,
    ]
    features = []
    for record in records:
        observation = record["observations"]
        symptoms = set(observation["symptoms"])
        features.append([
            *(observation["vehicleType"] == value for value in vehicle_types),
            *(observation["ageGroup"] == value for value in age_groups),
            *(code in symptoms for code in symptom_codes),
        ])
    return names, np.asarray(features, dtype=np.uint8)


def compare_models(bundle, definitions):
    records = [record for record in bundle["records"] if record["labels"]["faultCategory"] is not None]
    category_codes = definitions["FaultCategory"]["enum"]
    targets = np.asarray([record["labels"]["faultCategory"] for record in records])
    families = np.asarray([record["familyId"] for record in records])
    feature_names, features = encode_observations(records, definitions)
    expected = set(category_codes)
    split = StratifiedGroupKFold(n_splits=N_SPLITS, shuffle=True, random_state=SEED)
    # Choose by label coverage before any model is fitted.
    for fold, (train, test) in enumerate(split.split(features, targets, families), start=1):
        if set(targets[train]) == expected and set(targets[test]) == expected:
            break
    else:
        raise ValueError("No grouped split has all eight fault categories in both partitions.")

    train_families = set(families[train])
    test_families = set(families[test])
    if train_families & test_families:
        raise ValueError("Training and test partitions share a scenario family.")
    training_vectors = {row.tobytes() for row in features[train]}
    matching_test_vectors = sum(row.tobytes() in training_vectors for row in features[test])

    models = {
        "majority_class": DummyClassifier(strategy="most_frequent"),
        "logistic_regression": LogisticRegression(max_iter=1000),
        "decision_tree": DecisionTreeClassifier(random_state=SEED),
        "random_forest": RandomForestClassifier(n_estimators=100, random_state=SEED),
    }
    scores = {}
    for name, model in models.items():
        model.fit(features[train], targets[train])
        predicted = model.predict(features[test])
        by_class = classification_report(
            targets[test], predicted, labels=category_codes, output_dict=True, zero_division=0
        )
        scores[name] = {
            "parameters": model.get_params(deep=False),
            "accuracy": accuracy_score(targets[test], predicted),
            "macroF1": by_class["macro avg"]["f1-score"],
            "perClass": {code: by_class[code] for code in category_codes},
            "confusionMatrix": confusion_matrix(targets[test], predicted, labels=category_codes).tolist(),
        }

    return {
        "purpose": "pipeline_smoke_test",
        "evidence": "Synthetic reports and labels sampled from shared workbook rules.",
        "datasetId": bundle["datasetId"],
        "datasetVersion": bundle["datasetVersion"],
        "taxonomyVersion": bundle["taxonomyVersion"],
        "versions": {
            "python": platform.python_version(),
            "numpy": np.__version__,
            "scipy": scipy.__version__,
            "scikit-learn": sklearn.__version__,
        },
        "features": feature_names,
        "unresolvedFaultRowsExcludedFromFit": len(bundle["records"]) - len(records),
        "split": {
            "method": "StratifiedGroupKFold",
            "seed": SEED,
            "folds": N_SPLITS,
            "heldOutFold": fold,
            "trainRows": len(train),
            "testRows": len(test),
            "trainFamilyIds": sorted(train_families),
            "testFamilyIds": sorted(test_families),
            "trainClassCounts": dict(Counter(targets[train])),
            "testClassCounts": dict(Counter(targets[test])),
            "testRowsWithTrainingObservationVector": matching_test_vectors,
        },
        "categoryOrder": category_codes,
        "models": scores,
    }


def write_json(path, contents):
    encoded = (json.dumps(contents, indent=2, allow_nan=False) + "\n").encode("utf-8")
    temporary = None
    try:
        with NamedTemporaryFile(dir=path.parent, suffix=".tmp", delete=False) as stream:
            temporary = Path(stream.name)
            stream.write(encoded)
        temporary.replace(path)
    finally:
        if temporary is not None:
            temporary.unlink(missing_ok=True)
    return sha256(encoded).hexdigest()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output-dir", type=Path, default=DEFAULT_OUTPUT)
    args = parser.parse_args()

    try:
        bundle, audit = build_bundle()
        validator = load_validator()
        errors = validate_bundle(bundle, validator)
        if errors:
            raise ValueError("Prepared bundle failed schema validation. " + " ".join(errors[:3]))
        report = compare_models(bundle, validator.schema["$defs"])
        report["importAudit"] = audit
        args.output_dir.mkdir(parents=True, exist_ok=True)
        report["bundleSha256"] = write_json(args.output_dir / "fault-bundle.json", bundle)
        write_json(args.output_dir / "comparison.json", report)
    except (csv.Error, OSError, ValueError) as error:
        parser.exit(1, f"{error}\n")

    partition = report["split"]
    print(f"Synthetic fixture: {audit['sourceRecords']} source rows, {audit['preparedRecords']} prepared")
    print(f"Fault comparison: {partition['trainRows']} train rows, {partition['testRows']} held-out rows")
    print(f"Results: {args.output_dir / 'comparison.json'}")


if __name__ == "__main__":
    main()
