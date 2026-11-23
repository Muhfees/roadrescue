# RoadRescue — Phase 1 Supervisor Briefing & Executive Pack

**Project Title**: Context-Aware Breakdown Assistance and Fault Classification Prototype  
**Institution**: Department of ICT, Faculty of Technological Studies, University of Vavuniya, Sri Lanka  
**Researchers**: Mr. M.N.M. Rahman (Reg No: 2021/ICTS/127) & Mr. J.A.M. Hasif (Reg No: 2021/ICTS/70)  
**Supervisor**: Mr. V. Senthooran  
**Date**: November 2026  
**Document Version**: 1.0.0 (Phase 1 Final Review Handout)

---

## 1. Executive Summary & Review Status

This briefing accompanies the formal **Phase 1 Deliverables Pack** for the RoadRescue research prototype under Design Science Research Methodology (DSRM). All technical, architectural, and quality foundations for Phase 1 have been completed and verified against the initial proposal.

### Technical Preparation Status (7/12 Tasks Complete — 58.3%)
* **System Requirements**: 21 Functional Requirements (FR-01 to FR-21) and 12 Non-Functional Requirements (NFR-01 to NFR-12) formalized in [requirements.md](../../requirements.md) and mapped to verification tests in [verification-matrix.csv](verification-matrix.csv).
* **System Architecture & Design**: 5 formal architectural diagrams (Use Case, System Architecture, Logical ER, Request Lifecycle State Machine, Sequential Request Flow) verified and rendered to SVG/PNG in [outputs/phase-1-review/diagrams/](../../outputs/phase-1-review/diagrams/index.html).
* **API Specification**: Formal OpenAPI 3.0.3 contract ([openapi.yaml](../../openapi.yaml)) covering 32 endpoints with strict schema validation.
* **Automated Quality Checks**: 22 automated contract, schema, and taxonomy checks executed and 100% passed via `tools/phase1/validate_phase1.py` ([validation-results.json](../../outputs/phase-1-review/validation-results.json)).
* **Research Instruments**: Complete 18-question Traveler Survey and 14-question Mechanic Semi-Structured Interview guide authored in [research-instruments.md](../../research-instruments.md).
* **ML Baseline Pipeline**: Pipeline smoke test validated on 1,944 synthetic cases across 8 fault classes, establishing benchmark performance (Logistic Regression Macro F1: 0.945; Random Forest Macro F1: 0.891; Decision Tree Macro F1: 0.832; Baseline: 0.043).

---

## 2. Key Architectural Decisions for Supervisor Confirmation (D01–D12)

We seek formal approval or guidance on the following 12 key project decisions:

### Core Scope & Taxonomy
| Decision ID | Item | Proposed Stance / Recommendation | Rationale & Proposal Alignment | Supervisor Approval |
|---|---|---|---|---|
| **D01** | Fault Categories & Vehicle Scope | Retain **8 broad fault categories** (Battery/Starting, Electrical, Engine, Cooling/Overheating, Tyre/Wheel, Brake, Fuel/Delivery, Transmission/Drivetrain) + separate Towing Service. Restrict scope to **Cars and Motorcycles**. | Prevents unsupported component-level diagnosis claims; aligns with Proposal Section 7.3 & 13. | `[ ] Approved  [ ] Modify` |
| **D02** | Provider Selection Flow | Traveler chooses from ranked eligible candidates; system dispatches an offer to **one provider at a time** with a short timeout. | Resolves broadcast spamming; prevents race conditions and double-booking. Aligns with FR-10 and FR-11. | `[ ] Approved  [ ] Modify` |
| **D03** | Symptom Input Method | Plain-language structured **multi-select symptom codes**; free-text NLP classification deferred to future work. | Eliminates reliance on complex multilingual clinical/mechanical NLP while ensuring deterministic validation. | `[ ] Approved  [ ] Modify` |
| **D04** | Classifier Input Features | Feature vector uses **Vehicle Type** (Car/Motorcycle), **Vehicle Age Band**, and **Observed Symptoms**. Make and model are stored in user profile but excluded from ML training. | Prevents high-cardinality overfitting given limited regional dataset size while capturing primary mechanical variance. | `[ ] Approved  [ ] Modify` |

### Location Privacy & State Management
| Decision ID | Item | Proposed Stance / Recommendation | Rationale & Proposal Alignment | Supervisor Approval |
|---|---|---|---|---|
| **D05** | Provider Discovery Location | Use provider's **consented fixed workshop/base coordinate** for candidate discovery radius; stream live GPS only during an active, accepted request. | Minimizes continuous background location surveillance and battery drain. Satisfies NFR-06 (Privacy). | `[ ] Approved  [ ] Modify` |
| **D06** | Towing Escalation Capacity | When roadside mechanic escalates to towing, the mechanic's active capacity remains reserved until handoff; original request closes once towing request completes. | Prevents premature mechanic reassignment before roadside vehicle safety is secured. | `[ ] Approved  [ ] Modify` |
| **D07** | State Machine & Cancellation | Enforce formal atomic state transitions with separate actor permissions and distinct parent/child towing cancellation paths. | Precludes dangling requests, orphaned socket rooms, and ambiguous state synchronization. | `[ ] Approved  [ ] Modify` |

### Quality Thresholds & Evaluation Standards
| Decision ID | Item | Proposed Stance / Recommendation | Rationale & Proposal Alignment | Supervisor Approval |
|---|---|---|---|---|
| **D08** | Performance & Usability Targets | **NFR-02**: 95% of API responses under 3.0s on local testbed (excluding external routing API). **NFR-04**: System Usability Scale (SUS) threshold set at $\ge 68$ (industry benchmark). | Establishes objective, testable prototype criteria prior to empirical measurement. | `[ ] Approved  [ ] Modify` |
| **D09** | Fieldwork Sampling Targets | Target **30–50 Vehicle Travelers** (survey) and **8–15 Mechanics / Providers** (semi-structured interviews) within Vavuniya/Northern Province. | Feasible academic sample size providing sufficient qualitative saturation and descriptive statistics. | `[ ] Approved  [ ] Modify` |
| **D10** | Ethics & Data Governance | Store coded data in encrypted institutional repositories; exclude personal identifiers, vehicle plates, and exact GPS coordinates from public dissertation. 2-year retention. | Complies with university data protection and ethics guidelines. | `[ ] Approved  [ ] Modify` |
| **D11** | ML Model Validation Rigor | Treat current synthetic results solely as engineering pipeline evidence; final dissertation evaluation requires reviewed real-world or expert-annotated scenarios. | Eliminates risk of synthetic generator bias being mistaken for real-world classifier accuracy. | `[ ] Approved  [ ] Modify` |
| **D12** | Overlapping Development Schedule | Permit Phase 2 (Data Preparation) and Phase 4 (Backend Implementation) to run concurrently with Phase 1 Fieldwork (Weeks 5–12). | Avoids critical path project bottlenecks while field surveys and interviews are underway. | `[ ] Approved  [ ] Modify` |

---

## 3. System Architecture Blueprint

```
                      +------------------------------------------+
                      |         Client Applications              |
                      |  Traveler App (React Native)             |
                      |  Provider App (React Native)             |
                      |  Admin Dashboard (React / Vite)          |
                      +--------------------+---------------------+
                                           |
                              HTTPS / WSS (Socket.IO)
                                           |
                                           v
+-----------------------------------------------------------------------------------+
|                           Express.js Application Gateway                          |
|  +--------------------+  +---------------------+  +----------------------------+  |
|  | Auth (JWT / RBAC)  |  | Request Lifecycle   |  | Towing Escalation Rules    |  |
|  +--------------------+  +---------------------+  +----------------------------+  |
|  +-----------------------------------------------------------------------------+  |
|  | Multi-Criteria Provider Ranking Engine (AHP / Weighted Distance + Skills)   |  |
|  +--------------------+------------------------+-------------------------------+  |
+-----------------------|------------------------|----------------------------------+
                        |                        |
         Prediction API |                        | MongoDB Driver
                        v                        v
        +-------------------------------+   +---------------------------------------+
        | FastAPI Machine Learning Svc  |   | MongoDB Replica Set                   |
        | - Scikit-Learn Pipeline       |   | - Users, Vehicles, Providers          |
        | - Versioned Fault Classifier  |   | - Requests, Status Events, Ratings    |
        | - Uncertainty Flag Generator  |   | - Location Logs (Ephemeral / Coded)   |
        +-------------------------------+   +---------------------------------------+
```

---

## 4. Immediate Next Steps for Candidate Team

Upon receiving supervisor guidance on the table above:
1. **P1-07 Sign-off**: Record agreed decisions and file the signed copy in the project records.
2. **P1-09 Submission**: Submit the finalized Faculty Ethics Application form (attached in `docs/phase-1/ethics-submission-package.md`).
3. **P1-10 & P1-11 Launch**: Distribute digital invitations to vehicle driver groups and schedule in-person mechanic interviews across local workshops.
4. **Phase 2 & Phase 4 Parallel Execution**: Initiate the data ingestion pipeline and Express.js / FastAPI core service scaffolding.

---
**Supervisor Comments & Directives**:
\
\
\
\
**Supervisor Signature**: ___________________________ &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; **Date**: ___________________
