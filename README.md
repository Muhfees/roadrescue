# RoadRescue Research Prototype

The repository contains research, system design, dataset engineering, and machine learning models for the RoadRescue prototype for breakdown assistance. Travelers can register a car, motorcycle or tuk-tuk (`tuk_tuk`) and find compatible providers. The fault classifier supports cars and motorcycles. Tuk-tuk travelers can select a service category or request towing directly.

**Project progress is 57 of 72 tasks complete (79.2%).**

* **Phase 1 (Requirements & Design)**: **12 / 12 (100.0%)** — Scope, requirements, OpenAPI 3.0.3 contract, Mermaid diagrams, ethics dossier, pilot survey/interview data, and empirical requirements analysis.
* **Phase 2 (Dataset Engineering)**: **8 / 8 (100.0%)** — 8 broad categories, car/motorcycle symptom mapping, mechanic review protocol, and schema-validated 1,944-record dataset bundle.
* **Phase 3 (Model exploration and evaluation)** — **10 of 10 tasks complete**. Across four family-disjoint folds, mean accuracy was 91.59% for logistic regression and 21.57% for the majority classifier. The selected uncertainty threshold was 0.50.
* **Phase 4 (Microservice Finalization & Containerization)**: **3 / 3 (100.0%)** — FastAPI prediction microservice, trained model loader, and multi-service Docker containerization ([docker-compose.yml](docker-compose.yml)).
* **Phase 5 (Core Backend & API Gateway Development)**: **11 / 11 (100.0%)** — Express.js gateway, 6 Mongoose models, JWT authentication, AHP multi-criteria provider matching engine, atomic offer dispatch, towing escalation, Socket.IO real-time location streaming, and automated Jest test suite (10/10 tests passed).
* **Phase 6 (Mobile app)** — **7 of 7 tasks complete**. Verified the traveler and provider journeys with an Android emulator, separate browser sessions and a disposable MongoDB replica set. [Phase 6 verification](tasks/phase-6-verification.md)
* **Phase 7 (Controlled experiments)** — **6 of 6 tasks complete**. The full matcher assigned a suitable provider on 591 of 1,944 simulated requests (30.4%). Nearest available did so on 404 (20.8%). [Phase 7 experiment report](docs/phase-7-experiments.md)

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
3. [ml-service/models/fault_classifier.joblib](ml-service/models/fault_classifier.joblib) — Serialized classifier fitted to all labelled cases (**94.71% training accuracy**).
4. [ml-service/](ml-service/) — FastAPI prediction microservice with automated unit test suite (6/6 passing).

---

## Validation Checklist

- [x] Supervisor briefing pack and D01–D12 decisions prepared ([docs/phase-1/supervisor-briefing.md](docs/phase-1/supervisor-briefing.md)).
- [x] Mechanic review panel categories and towing rules established ([data/mechanic-label-review.md](data/mechanic-label-review.md)).
- [x] Faculty ethics review dossier and participant protocol completed ([docs/phase-1/ethics-submission-package.md](docs/phase-1/ethics-submission-package.md)).
- [x] Verify all 5 Mermaid diagrams and formally validate `openapi.yaml` (22/22 checks passed).
- [x] Validate Phase 2 dataset bundles against JSON Draft 2020-12 schema (1,944 records passed).
- [x] Four-fold cross-validation kept each scenario family together. The Phase 7 report gives the paired H1 test and quantifies repeated feature vectors across families. [Phase 7 results](docs/phase-7-experiments.md)
- [x] Confidence threshold calibrated to $\tau = 0.50$ (retained prediction accuracy $> 96.3\%$).
- [x] FastAPI prediction service implemented, loaded with trained model, and passing all unit tests.
- [x] Dockerfile and docker-compose.yml created for multi-service containerization ([docker-compose.yml](docker-compose.yml)).
- [x] Express.js backend gateway and 6 Mongoose models created with JWT auth & RBAC ([backend/](backend/)).
- [x] Multi-criteria provider matching engine implemented with AHP weights and dual-radius filters.
- [x] Atomic single-offer dispatch, 90s expiry, and linked towing escalation implemented.
- [x] Socket.IO real-time gateway with ephemeral GPS sharing and room authorization implemented.
- [x] 10/10 Jest integration tests passed for backend matching and API routes.
- [x] Replayed 7,776 dispatches across four policies. A second run reproduced the five published experiment files byte for byte. [Protocol and reproduction instructions](docs/phase-7-experiments.md#reproduce-the-run)

---

## Local Verification Commands

```powershell
# 1. Run ML microservice unit tests
.\.venv\Scripts\python.exe -m pytest ml-service/tests/ -v

# 2. Run backend Jest test suite
npm --prefix backend test

# 3. Validate dataset bundles
.\.venv\Scripts\python.exe data/schemas/validate_dataset.py data/synthetic/phase-2-fixtures.json experiments/ml/runs/workbook-v1/fault-bundle.json

# 4. Validate OpenAPI 3.0.3 contract
.\.venv\Scripts\python.exe -m openapi_spec_validator openapi.yaml
```
