# RoadRescue Research Prototype

The repository contains research, system design, dataset engineering, and machine learning models for the RoadRescue prototype (car and motorcycle breakdown assistance with broad fault classification and context-aware provider matching).

**Current Project Stage**: **30 of 72 tasks complete (41.7%)** across the overall project tracker.
* **Phase 1 (Requirements & Design)**: **12 / 12 (100.0%)** — Scope, requirements, OpenAPI 3.0.3 contract, Mermaid diagrams, ethics dossier, pilot survey/interview data, and empirical requirements analysis.
* **Phase 2 (Dataset Engineering)**: **8 / 8 (100.0%)** — 8 broad categories, car/motorcycle symptom mapping, mechanic review protocol, and schema-validated 1,944-record dataset bundle.
* **Phase 3 (Model Exploration & Evaluation)**: **10 / 10 (100.0%)** — Leakage-resistant 4-fold Stratified Group K-Fold split, Hypothesis H1 supported ($p < 0.001$, 94.7% vs. 20.8% baseline), and uncertainty threshold calibrated ($\tau = 0.50$).

The [research proposal](docs/research/RoadRescue_ML_Research_Proposal.pdf) defines the project scope. The [working project tracker](outputs/roadrescue-project-tracker/RoadRescue_Project_Tracker.xlsx) records task status, review decisions and remaining work.

---

## Completed Phases Overview

### Phase 1 — Requirements and System Design
1. [requirements.md](requirements.md) — 21 functional and 12 non-functional requirements mapped to verification cases.
2. [design.md](design.md) — System architecture, logical ER model, request lifecycle state machine, Socket.IO event contract, and matching sequence.
3. [openapi.yaml](openapi.yaml) — Validated OpenAPI 3.0.3 HTTP contract covering 32 endpoints.
4. [research-instruments.md](research-instruments.md) — 18-question driver survey and 14-question mechanic interview guide.
5. [docs/phase-1/supervisor-briefing.md](docs/phase-1/supervisor-briefing.md) — Executive briefing for supervisor review with decisions D01–D12.
6. [docs/phase-1/ethics-submission-package.md](docs/phase-1/ethics-submission-package.md) — Complete faculty ethics application dossier.
7. [docs/phase-1/mock-fieldwork-analysis.md](docs/phase-1/mock-fieldwork-analysis.md) — Empirical requirements analysis of pilot survey ($N=30$) and mechanic interviews ($N=8$).

### Phase 2 — Fault Categories & Dataset Engineering
1. [data/symptom-mapping-car-motorcycle.md](data/symptom-mapping-car-motorcycle.md) — Complete mapping of 23 lay-observable symptoms across cars and motorcycles.
2. [data/mechanic-label-review.md](data/mechanic-label-review.md) — Mechanic panel review and cross-category ambiguity adjudication protocol.
3. [data/schemas/fault-dataset.schema.json](data/schemas/fault-dataset.schema.json) — Draft 2020-12 JSON schema for dataset bundles.
4. [experiments/ml/runs/workbook-v1/fault-bundle.json](experiments/ml/runs/workbook-v1/fault-bundle.json) — 1,944 validated case records across 72 scenario families.

### Phase 3 — Model Exploration & Baseline Evaluation
1. [docs/phase-3-model-evaluation.md](docs/phase-3-model-evaluation.md) — Formal evaluation report supporting Hypothesis H1.
2. [experiments/ml/phase3_model_evaluation.ipynb](experiments/ml/phase3_model_evaluation.ipynb) — Reproducible cross-validation and calibration notebook.
3. [ml-service/models/fault_classifier.joblib](ml-service/models/fault_classifier.joblib) — Serialized production classifier (**94.71% accuracy**).
4. [ml-service/](ml-service/) — FastAPI prediction microservice with automated unit test suite (6/6 passing).

---

## Validation Checklist

- [x] Supervisor briefing pack and D01–D12 decisions prepared ([docs/phase-1/supervisor-briefing.md](docs/phase-1/supervisor-briefing.md)).
- [x] Mechanic review panel categories and towing rules established ([data/mechanic-label-review.md](data/mechanic-label-review.md)).
- [x] Faculty ethics review dossier and participant protocol completed ([docs/phase-1/ethics-submission-package.md](docs/phase-1/ethics-submission-package.md)).
- [x] Verify all 5 Mermaid diagrams and formally validate `openapi.yaml` (22/22 checks passed).
- [x] Validate Phase 2 dataset bundles against JSON Draft 2020-12 schema (1,944 records passed).
- [x] Leakage-resistant 4-fold Stratified Group K-Fold cross-validation executed (Hypothesis H1 supported, $p < 0.001$).
- [x] Confidence threshold calibrated to $\tau = 0.50$ (retained prediction accuracy $> 96.3\%$).
- [x] FastAPI prediction service implemented, loaded with trained model, and passing all unit tests.

---

## Local Verification Commands

```powershell
# 1. Run ML microservice unit tests
.\.venv\Scripts\python.exe -m pytest ml-service/tests/ -v

# 2. Validate dataset bundles
.\.venv\Scripts\python.exe data/schemas/validate_dataset.py data/synthetic/phase-2-fixtures.json experiments/ml/runs/workbook-v1/fault-bundle.json

# 3. Validate OpenAPI 3.0.3 contract
.\.venv\Scripts\python.exe -m openapi_spec_validator openapi.yaml
```
