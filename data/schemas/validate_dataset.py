"""Validate RoadRescue dataset bundles against the draft schema and source rules."""

import argparse
import json
from collections import Counter
from pathlib import Path

from jsonschema import Draft202012Validator


SCHEMA_PATH = Path(__file__).with_name("fault-dataset.schema.json")


def reject_duplicate_keys(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError(f"duplicate JSON key {key!r}")
        result[key] = value
    return result


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8"), object_pairs_hook=reject_duplicate_keys)


def load_validator():
    schema = read_json(SCHEMA_PATH)
    Draft202012Validator.check_schema(schema)
    return Draft202012Validator(schema, format_checker=Draft202012Validator.FORMAT_CHECKER)


def validate_bundle(bundle, validator):
    """Return errors for one bundle, including constraints across records."""
    errors = [f"{error.json_path}: {error.message}" for error in validator.iter_errors(bundle)]
    if errors:
        return errors

    records = bundle["records"]
    record_counts = Counter(record["recordId"] for record in records)
    for record_id, count in record_counts.items():
        if count > 1:
            errors.append(f"duplicate recordId {record_id!r}")

    source_kind = bundle["provenance"]["sourceKind"]
    for index, record in enumerate(records):
        if record["sourceKind"] != source_kind:
            errors.append(f"records[{index}].sourceKind differs from provenance.sourceKind")
        if source_kind == "synthetic" and record["labels"]["faultBasis"] == "documented_service_evidence":
            errors.append(f"records[{index}] credits service evidence to a synthetic record")
    return errors


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("bundles", type=Path, nargs="+", help="JSON dataset bundle(s)")
    args = parser.parse_args()

    validator = load_validator()
    failed = False

    for path in args.bundles:
        try:
            bundle = read_json(path)
        except (OSError, ValueError) as error:
            print(f"{path}: {error}")
            failed = True
            continue
        errors = validate_bundle(bundle, validator)
        if errors:
            for error in errors:
                print(f"{path}: {error}")
            failed = True
            continue
        records = bundle["records"]
        families = {record["familyId"] for record in records}
        print(f"{path}: {len(records)} records in {len(families)} families passed validation")

    return int(failed)


if __name__ == "__main__":
    raise SystemExit(main())
