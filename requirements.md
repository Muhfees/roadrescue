# Phase 1 — Requirements and traceability

## Purpose and boundaries

RoadRescue is a research prototype for car and motorcycle breakdown assistance. A traveler reports observable symptoms and basic vehicle details. A supervised model suggests a **broad service/fault category**, with uncertainty communicated; it does not diagnose a component or replace a professional inspection. The backend finds eligible nearby providers and ranks them using documented context. A provider accepts or rejects an offer, coordinates assistance, and can escalate to towing. The prototype and the research around it are evaluated under DSRM.

Included: 6–10 broad categories, user-entered symptoms, provider availability, contextual ranking, requests, status and location updates during active requests, towing escalation, and ML/matching/quality/usability evaluation. Excluded or future: component diagnosis, OBD-II, raw sensor or acoustic deep learning, emergency-service dispatch, insurance claims, production payment processing, nationwide rollout, and the future enhancements listed in proposal section 14.

Actors: **traveler**, **provider** (mechanic and/or towing capabilities), **administrator**, and external routing/notification services. The ML model is a service, not an actor making a diagnosis. Priorities: Must = essential prototype; Should = valuable if feasible; Could = optional within scope. All requirements remain subject to supervisor and stakeholder review.

## Functional requirements

| ID | Priority | Requirement | Verification |
|---|---|---|---|
| FR-01 | Must | Travelers and providers can register and authenticate; protected operations enforce their assigned role. Provider capability approval is separate from registration. | API authorization tests |
| FR-02 | Must | A traveler can create, view, edit and remove their own car or motorcycle profile with basic attributes. | CRUD and ownership tests |
| FR-03 | Must | A traveler can enter observable symptoms, select a vehicle and request a broad category prediction. | Form/API tests |
| FR-04 | Must | The prediction response includes category probabilities, model version, an uncertainty flag and a decision-support disclaimer. The traveler can override the category. | Contract and threshold tests |
| FR-05 | Must | The traveler can continue with a manually selected category or explicit towing request when a prediction is uncertain or unavailable. | Failure-path test |
| FR-06 | Must | A provider can maintain approved vehicle types, specialties, towing/equipment capabilities, service area, workload limit and optional price information. Admin approval is required before a provider is searchable. | Profile and approval tests |
| FR-07 | Must | A provider can set Online, Busy or Offline; acceptance and completion update workload and effective availability consistently. | State transition and concurrency tests |
| FR-08 | Must | With location permission, find candidates within the configured radius, Online and available, under workload limit, and compatible with vehicle and selected service. | Filter boundary tests |
| FR-09 | Must | Rank eligible candidates by a documented configurable weighted score covering ETA, skill, availability, vehicle match, rating, workload, optional price and relevant towing/equipment capability. | Ranking, normalization and missing-value tests |
| FR-10 | Must | Show the traveler candidate details and an estimated arrival time when available, then allow one provider to be requested. | UI and API tests |
| FR-11 | Must | An eligible provider can accept or reject an offered request; only one valid acceptance may assign it. Expired or stale offers cannot be accepted. | Concurrency, expiry and access tests |
| FR-12 | Must | Traveler and assigned provider receive authorized real-time request status updates; location is shared only with permission and during an active request. | Socket authorization and lifecycle tests |
| FR-13 | Must | The request records creation, offer, assignment, arrival, service and completion or cancellation transitions with timestamps and actor. | State machine and audit tests |
| FR-14 | Must | A traveler or provider can request towing escalation; configurable rules can suggest it for a severe situation or no compatible mechanic. The system does not automatically contact emergency services. | Escalation decision and no-provider tests |
| FR-15 | Must | Traveler can rate a completed service once; ratings are associated with the completed request. | Ownership and duplicate tests |
| FR-16 | Must | An admin can review provider profiles, approve/suspend providers, and inspect authorized operational records. | Admin permission and audit tests |
| FR-17 | Should | Notify eligible providers of an offer using push notifications when configured; socket delivery or an in-app refresh supports an online session. | Mock FCM and event tests |
| FR-18 | Must | Provide consent and permission controls, and stop live sharing on request completion, cancellation or withdrawal. | Permission and termination tests |
| FR-19 | Must | Log minimal operational and research events without credentials or unnecessary personal/location data; enforce access and retention policy. | Log inspection and access tests |
| FR-20 | Must | Support a research comparison against the nearest **available** provider using the same scenario inputs, and preserve the provenance of results. | Reproducibility and metric tests |
| FR-21 | Should | When no candidate exists or routing fails, explain the outcome and allow retry, radius adjustment within configured bounds, or towing request; do not invent an ETA. | Empty and dependency-failure tests |

### Ranking clarification

Filtering is a hard eligibility gate. If vehicle, availability or basic specialty are binary gates, their values are identical across eligible candidates and those score terms cannot influence ordering. During Phase 5 we will define meaningful graded measures where evidence exists, or assign zero influence and document the decision. Missing prices/ratings must not silently become zero or imply free/high-quality service. Weights are provisional until justified; AHP inputs must be identified as judgments rather than observed participant results.

## Non-functional requirements

Quantitative targets below are **proposed test targets for the prototype**, not measured results or proposal commitments. Revise after environment and stakeholder review.

| ID | Quality characteristic | Requirement and proposed verification |
|---|---|---|
| NFR-01 | Functional suitability | Trace each Must requirement to at least one passing test or record an explicit unresolved defect. |
| NFR-02 | Performance efficiency | On a documented test device and local/test network, record median and 95th-percentile prediction and recommendation response times; proposed target: 95% under 3 seconds per API operation excluding external routing latency. Report sample size and failures. |
| NFR-03 | Reliability | Concurrent offers cannot produce two assigned providers for one request. Test disconnect, retry, duplicate submissions and reconnection; report failures. |
| NFR-04 | Interaction capability | A participant can complete reporting, provider selection and tracking tasks; document task completion and SUS using real consenting participants. Predefine the acceptability threshold with the supervisor before examining scores. |
| NFR-05 | Security | Hash passwords with a modern password-hashing algorithm; use TLS in deployed environments, short-lived authenticated sessions, role/ownership checks, input validation and secret management. Test unauthorized access and common injection attempts. |
| NFR-06 | Privacy | Obtain location permission, limit live sharing to authorized active-request participants, minimize stored locations, and enforce a retention/deletion policy approved for the study. Do not place exact coordinates in routine logs. |
| NFR-07 | Maintainability | Separate mobile, API, matching and ML services; version model and API; document setup; run automated tests in each component. |
| NFR-08 | Compatibility | Specify tested mobile OS versions, devices and network conditions; verify the prototype on the devices actually available. |
| NFR-09 | Safety and transparency | Clearly label the prediction as decision support, display uncertainty, allow correction and provide a path to towing/professional help without promising safety or a diagnosis. |
| NFR-10 | Reproducibility | Record dataset provenance, versions, random seeds, split method, configuration and experiment outputs. Never label simulated data or results as field evidence. |
| NFR-11 | Data integrity | Validate request transitions, store timestamps in UTC and use atomic updates for provider assignment. |
| NFR-12 | Resource use | Use open-source software and available free tiers for the prototype; record actual limits and costs before choosing a hosted service. |

These characteristics are a selected evaluation subset of ISO/IEC 25010:2023. Specific test thresholds and results are project decisions, not values mandated by the standard.

## User stories and acceptance criteria

1. **Traveler reports symptoms.** As a traveler I want to select symptoms with plain-language labels so I can seek an appropriate service. **Accept:** choose a supported vehicle, submit at least one valid symptom code for prediction, see the category, confidence/uncertain indication and disclaimer, and edit the category (FR-02–05). A manually selected service or towing request may have no symptoms. Free-text classification is outside the initial API contract.
2. **Traveler chooses help.** As a traveler I want compatible available providers with ETA information so I can make a choice. **Accept:** only eligible providers appear, explanations distinguish unavailable ETA, and no results offers retry/towing (FR-08–10, 21).
3. **Provider handles an offer.** As a provider I want to change status and accept or reject an offer so I control my workload. **Accept:** only an eligible intended provider acts before expiry, acceptance assigns once, rejection closes the offer, and both parties receive the update (FR-07, 11–12).
4. **Traveler follows a request.** As a traveler I want to see request progress and authorized provider location during an active job. **Accept:** location requires permission, access is restricted, and sharing stops on completion/cancellation or withdrawal (FR-12–13, 18).
5. **Provider escalates.** As a provider I want to request towing if roadside repair is not feasible. **Accept:** a towing request is recorded, compatible towing candidates can be found, and the parent request remains traceable (FR-14).
6. **Tow provider responds.** As a towing provider I want only requests matching my vehicle and equipment capability. **Accept:** my capability is reviewed and filtering excludes unsupported requests (FR-06, 08, 14).
7. **Traveler rates completed work.** As a traveler I want to rate a completed service. **Accept:** only the request owner can submit one rating after completion (FR-15).
8. **Admin controls provider access.** As an admin I want to review, approve and suspend providers. **Accept:** pending/suspended providers are excluded from discovery and status changes are auditable (FR-06, 16).
9. **Researcher evaluates.** As a researcher I want repeatable model and matching comparisons so findings can be assessed. **Accept:** data source, seed, versions and baseline are recorded; simulations and real observations are separately labelled (FR-20, NFR-10).

## Research traceability and evidence

| Question / hypothesis | Evidence planned | Dependency or limitation |
|---|---|---|
| RQ1 | Questionnaire and mechanic interview themes | Real consenting participants; report sample and limitations. |
| RQ2–RQ3; H1 | Held-out classification results, per-class metrics, cross-validation, confusion matrix, majority baseline and predeclared paired statistical comparison | Synthetic test data measures performance on generated patterns, not real-world validity. Avoid duplicates or related templates crossing splits. |
| RQ4–RQ5; H2–H4 | Controlled paired scenarios, compatibility, successful/failed matches, assignment time and estimated response time; nearest-available baseline and focused ablations | Simulation only unless independently collected field evidence exists. Define outcomes and stochastic assumptions before runs. |
| RQ6 | Towing-rule scenario tests and escalation outcomes | Mechanic validation needed; no claim of clinical/mechanical safety certification. |
| RQ7 | Documented functional, performance, reliability, security and usability tests | Specify environment, coverage and limitations. |
| RQ8; H5 | Consenting user/provider task observations, SUS and open feedback | No invented scores; agree an acceptability threshold and analysis before reviewing real data. |

For H1, statistical significance, effect size, sampling unit and uncertainty must be specified before evaluation. For H2–H3, compare appropriately controlled variants rather than attributing the whole system-versus-baseline difference to one feature.

## Phase 1 review baseline

Reviewed locally on 23 November 2026. [Requirement verification matrix](docs/phase-1/verification-matrix.csv) maps all 21 functional and 12 non-functional requirements to their design/contract responsibility and a planned verification case. These are planned implementation tests, not executed application tests. [Review decisions](docs/phase-1/supervisor-review.md) identify the choices requiring supervisor or stakeholder agreement. The [Phase 1 review pack](docs/phase-1/README.md) records technical evidence and the remaining participant work.
