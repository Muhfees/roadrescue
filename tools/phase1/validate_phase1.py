"""Check Phase 1 documents and contracts, without claiming application tests."""
import csv
import hashlib
import json
import re
from datetime import datetime, timezone
from importlib.metadata import version
from pathlib import Path

import yaml
from jsonschema import RefResolver
from openapi_schema_validator import OAS30Validator
from openapi_spec_validator import validate_spec

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "outputs/phase-1-review"
spec = yaml.safe_load((ROOT / "openapi.yaml").read_text(encoding="utf-8-sig"))
checks = []


def check(name, condition, detail):
    checks.append({"check": name, "status": "passed" if condition else "failed", "detail": detail})


validate_spec(spec)
check("OpenAPI 3.0.3 formal validation", True, "Complete specification accepted by openapi-spec-validator.")
schema = spec["components"]["schemas"]
dataset = json.loads((ROOT / "data/schemas/fault-dataset.schema.json").read_text())
for key in ("FaultCategory", "SymptomCode"):
    check(f"{key} agrees with dataset", schema[key]["enum"] == dataset["$defs"][key]["enum"], "Compared all codes and their order.")
requirements = (ROOT / "requirements.md").read_text(encoding="utf-8")
ids = re.findall(r"^\| ((?:FR|NFR)-\d+) \|", requirements, re.M)
with (ROOT / "docs/phase-1/verification-matrix.csv").open(encoding="utf-8-sig", newline="") as stream:
    matrix = list(csv.DictReader(stream))
matrix_ids = [r["requirement_id"] for r in matrix]
check("All requirements have unique planned verification cases",
      len(ids) == 33 and sorted(ids) == sorted(matrix_ids) and len(set(matrix_ids)) == 33
      and len({r["verification_id"] for r in matrix}) == 33
      and all(r["planned_verification"] and r["design_or_contract"] for r in matrix),
      "21 functional and 12 non-functional requirements; implementation cases remain unexecuted.")
design = (ROOT / "design.md").read_text(encoding="utf-8")
state_source = re.search(r"```mermaid\s+stateDiagram-v2([\s\S]*?)```", design).group(1)
pairs = re.findall(r"^\s*(\w+|\[\*\]) --> (\w+|\[\*\])", state_source, re.M)
states = {state for pair in pairs for state in pair if state != "[*]"}
check("State diagram agrees with API", states == set(schema["ServiceRequest"]["properties"]["state"]["enum"]), "Compared every request-state name.")
render = json.loads((OUT / "diagrams/render-results.json").read_text())
check("All five diagrams parsed and rendered",
      len(render["diagrams"]) == 5 and all(d["parse"] == d["render"] == "passed" for d in render["diagrams"])
      and render["sourceSha256"] == hashlib.sha256((ROOT / "design.md").read_bytes()).hexdigest(),
      "Render evidence matches the current design checksum; visual review is recorded separately.")

resolver = RefResolver.from_schema(spec)


def validate_case(name, selected_schema, value, expect_valid):
    errors = list(OAS30Validator(selected_schema, resolver=resolver).iter_errors(value))
    valid = not errors
    detail = "Accepted as intended." if valid else "Rejected as intended." if not expect_valid else "; ".join(e.message for e in errors)
    check(name, valid == expect_valid, detail)


def body(route, method="post"):
    return spec["paths"][route][method]["requestBody"]["content"]["application/json"]["schema"]


manual = {"vehicleId": "fixture-vehicle", "symptoms": [], "selectedCategory": "towing",
          "searchPoint": {"latitude": 8.75, "longitude": 80.5}, "locationConsent": True, "towingRequired": True}
validate_case("Manual towing permits empty symptoms", body("/requests"), manual, True)
validate_case("Unknown symptom rejected", body("/requests"), dict(manual, symptoms=["invented_symptom"]), False)
validate_case("Prediction requires a symptom", body("/predictions"), {"vehicleId": "fixture-vehicle", "symptoms": []}, False)
validate_case("Supported prediction symptoms accepted", body("/predictions"), {"vehicleId": "fixture-vehicle", "symptoms": ["does_not_start"]}, True)
validate_case("Duplicate prediction symptoms rejected", body("/predictions"), {"vehicleId": "fixture-vehicle", "symptoms": ["does_not_start", "does_not_start"]}, False)
recommendation = {k: v for k, v in manual.items() if k != "symptoms"}
recommendation["radiusKm"] = 10
validate_case("Discovery requires traveler consent", body("/recommendations"), dict(recommendation, locationConsent=False), False)
validate_case("Radius over 100 km rejected", body("/recommendations"), dict(recommendation, radiusKm=101), False)
validate_case("Invalid coordinates rejected", body("/recommendations"), dict(recommendation, searchPoint={"latitude": 91, "longitude": 80.5}), False)
profile = {"displayName": "Fixture provider", "vehicleTypes": ["car"], "specialties": [], "equipment": [],
           "towing": True, "workloadLimit": 1, "serviceBase": {"latitude": 8.75, "longitude": 80.5},
           "serviceRadiusKm": 20, "serviceLocationConsent": False}
validate_case("Withheld provider consent accepted", schema["ProviderProfileInput"], profile, True)
validate_case("Provider radius must be positive", schema["ProviderProfileInput"], dict(profile, serviceRadiusKm=0), False)
validate_case("Discovery consent withdrawal accepted", body("/providers/me/location-consent", "put"), {"serviceLocationConsent": False}, True)
validate_case("Tow escalation needs a version", body("/requests/{requestId}/tow-escalations"), {"reason": "Fixture tow request"}, False)
validate_case("Tow reason and version accepted", body("/requests/{requestId}/tow-escalations"), {"reason": "Fixture tow request", "expectedVersion": 0}, True)
validate_case("Public admin registration rejected", body("/auth/register"), {"email": "fixture@example.invalid", "password": "fixture-password", "role": "admin"}, False)
validate_case("Rating above five rejected", body("/requests/{requestId}/ratings"), {"score": 6}, False)
check("Request response retains towing and history", {"towingRequired", "history"} <= set(schema["ServiceRequest"]["required"]), "Required fields support service context and FR-13.")
sources = ["requirements.md", "design.md", "openapi.yaml", "research-instruments.md", "docs/phase-1/verification-matrix.csv"]
report = {
    "checkedAtUtc": datetime.now(timezone.utc).isoformat(),
    "purpose": "Phase 1 document and contract checks; no application or participant evaluation",
    "versions": {name: version(name) for name in ("openapi-spec-validator", "openapi-schema-validator", "PyYAML")},
    "checks": checks,
    "passed": sum(c["status"] == "passed" for c in checks),
    "failed": sum(c["status"] == "failed" for c in checks),
    "sourceSha256": {name: hashlib.sha256((ROOT / name).read_bytes()).hexdigest() for name in sources},
    "limitations": ["Schema examples do not execute authorization, transitions or capacity handling.",
                    "These checks do not establish supervisor approval, ethics approval or participant findings."]
}
OUT.mkdir(parents=True, exist_ok=True)
(OUT / "validation-results.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
print(json.dumps({"passed": report["passed"], "failed": report["failed"]}))
if report["failed"]:
    print(json.dumps([c for c in checks if c["status"] == "failed"], indent=2))
    raise SystemExit(1)
