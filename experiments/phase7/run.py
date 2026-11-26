"""Run the Phase 7 synthetic experiment from the repository root."""
import argparse
import csv
import gzip
import hashlib
import json
import platform
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory

import matplotlib
import numpy as np
import scipy
import sklearn
from sklearn.dummy import DummyClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import StratifiedGroupKFold

from data.schemas.validate_dataset import SCHEMA_PATH, load_validator, read_json, validate_bundle
from experiments.ml.workbook_experiment import encode_observations
from .analysis import BOOTSTRAP_SEED, RESAMPLES, analyze, plot_results
from .scenarios import PROVIDER_SEED, make_scenario

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
BUNDLE = ROOT / "experiments/ml/runs/workbook-v1/fault-bundle.json"
CV_SEED = 42


def out_of_fold_cases(records, definitions):
    cases = {}
    labelled = []
    for r in records:
        fault = r["labels"]["faultCategory"]
        if fault is None and r["labels"]["referenceService"] != "towing":
            raise ValueError(f"Missing reference service for {r['recordId']}")
        cases[r["recordId"]] = {
            "recordId": r["recordId"], "familyId": r["familyId"], "vehicleType": r["observations"]["vehicleType"],
            "referenceService": fault or "towing", "stratum": "explicit_tow", "fold": None,
            "prediction": None, "confidence": None, "majority": None, "seenVector": None,
        }
        if fault is not None:
            labelled.append(r)

    names, x = encode_observations(labelled, definitions)
    y = np.array([r["labels"]["faultCategory"] for r in labelled])
    families = np.array([r["familyId"] for r in labelled])
    folds = []
    split = StratifiedGroupKFold(n_splits=4, shuffle=True, random_state=CV_SEED)
    for number, (train, test) in enumerate(split.split(x, y, families), start=1):
        train_ids, test_ids = set(families[train]), set(families[test])
        if train_ids & test_ids:
            raise ValueError("A scenario family crossed the fold boundary")
        model = LogisticRegression(max_iter=1000, random_state=CV_SEED).fit(x[train], y[train])
        majority = DummyClassifier(strategy="most_frequent").fit(x[train], y[train]).predict(x[test])
        probabilities = model.predict_proba(x[test])
        predicted = model.classes_[probabilities.argmax(axis=1)]
        confidence = probabilities.max(axis=1)
        training_vectors = {r.tobytes() for r in x[train]}
        for i, idx in enumerate(test):
            case = cases[labelled[idx]["recordId"]]
            if case["fold"] is not None:
                raise ValueError("Duplicate held-out prediction")
            case.update({
                "fold": number, "prediction": str(predicted[i]), "majority": str(majority[i]),
                "confidence": float(confidence[i]), "seenVector": x[idx].tobytes() in training_vectors,
                "stratum": "low_confidence" if confidence[i] < .50 else "high_confidence",
            })
        folds.append({
            "fold": number, "trainRows": len(train), "testRows": len(test),
            "heldOutFamilies": sorted(test_ids), "majorityLabel": str(majority[0]),
            "logisticAccuracy": float(np.mean(predicted == y[test])),
            "majorityAccuracy": float(np.mean(majority == y[test])),
        })
    if sum(c["fold"] is not None for c in cases.values()) != len(labelled):
        raise ValueError("Missing held-out predictions")
    return list(cases.values()), folds, names


def write_csv(path, rows):
    with path.open("w", encoding="utf-8", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=rows[0], lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)


def write_worlds(path, cases, categories):
    with path.open("wb") as raw, gzip.GzipFile(filename="", fileobj=raw, mode="wb", mtime=0) as stream:
        for case in cases:
            world = make_scenario(case, categories)
            stream.write((json.dumps(world, separators=(",", ":"), allow_nan=False) + "\n").encode("utf-8"))


def digest(path, *, normalize_text=False):
    data = path.read_bytes()
    if normalize_text:
        data = data.replace(b"\r\n", b"\n")
    return hashlib.sha256(data).hexdigest()


def run(output):
    validator = load_validator()
    bundle = read_json(BUNDLE)
    errors = validate_bundle(bundle, validator)
    if errors or bundle["provenance"]["sourceKind"] != "synthetic":
        raise ValueError(f"Expected a validated synthetic dataset. {errors[:3]}")
    cases, folds, features = out_of_fold_cases(bundle["records"], validator.schema["$defs"])
    categories = validator.schema["$defs"]["FaultCategory"]["enum"]
    worlds = output / "scenarios.jsonl.gz"
    write_worlds(worlds, cases, categories)
    replay = subprocess.run(["node", str(HERE / "dispatch.cjs"), str(worlds)], check=True,
                            stdout=subprocess.PIPE, encoding="utf-8")
    rows = [row for line in replay.stdout.splitlines() for row in json.loads(line)]
    result = analyze(cases, rows, categories)
    write_csv(output / "cases.csv", cases)
    write_csv(output / "dispatch.csv", rows)
    plot_results(result, output / "comparison.png")
    source_files = [HERE / name for name in ("protocol.md", "run.py", "analysis.py", "scenarios.py", "dispatch.cjs", "requirements.txt")]
    source_files += [SCHEMA_PATH, ROOT / "experiments/ml/workbook_experiment.py",
                     ROOT / "backend/src/services/matchingEngine.js"]
    result["provenance"] = {
        "evidence": "Synthetic workbook records and simulated provider responses",
        "datasetId": bundle["datasetId"], "datasetVersion": bundle["datasetVersion"],
        "taxonomyVersion": bundle["taxonomyVersion"], "inputBundleSha256": digest(BUNDLE),
        "sourceSha256LF": {p.relative_to(ROOT).as_posix(): digest(p, normalize_text=True) for p in source_files},
        "outputSha256": {p.name: digest(p) for p in sorted(output.iterdir())},
        "foldSeed": CV_SEED, "providerSeed": PROVIDER_SEED, "bootstrapSeed": BOOTSTRAP_SEED,
        "bootstrapReplicates": RESAMPLES, "features": features, "folds": folds,
        "versions": {"python": platform.python_version(), "node": subprocess.check_output(["node", "--version"], text=True).strip(),
                     "numpy": np.__version__, "scipy": scipy.__version__, "scikitLearn": sklearn.__version__,
                     "matplotlib": matplotlib.__version__},
    }
    (output / "summary.json").write_bytes((json.dumps(result, indent=2, allow_nan=False) + "\n").encode("utf-8"))
    print(f"{len(cases)} synthetic requests, {len(rows)} policy replays")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output-dir", type=Path, default=HERE / "results")
    destination = parser.parse_args().output_dir.resolve()
    destination.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=destination.parent) as scratch:
        stage = Path(scratch)
        run(stage)
        # Publish the summary with its checksums only after every output has been generated.
        for entry in sorted(stage.iterdir(), key=lambda p: p.name == "summary.json"):
            entry.replace(destination / entry.name)
    print(destination / "summary.json")


if __name__ == "__main__":
    main()
