# RoadRescue research prototype

The repository contains draft research and design materials for supervisor review. See the [Phase 2 dataset design](data/dataset-design.md), the [data directory guide](data/README.md) and the [synthetic fault classifier experiment](experiments/ml/README.md).

The [research proposal](docs/research/RoadRescue_ML_Research_Proposal.pdf) defines the project scope. The [working project tracker](outputs/roadrescue-project-tracker/RoadRescue_Project_Tracker.xlsx) records task status, review decisions and remaining work.

The [Phase 1 review pack](docs/phase-1/README.md), updated 23 November 2026, contains checked diagrams, contract validation, a requirement verification matrix and prepared supervisor/ethics/collection materials. Phase 1 is 7/12 complete; actual approvals and participant research remain open.

## Phase 1 — Requirements and design

1. `requirements.md` — scope, functional and non-functional requirements, stories, traceability and verification.
2. `design.md` — architecture, use cases, entity relationships, request sequence, state and design decisions. Diagrams use Mermaid.
3. `openapi.yaml` — draft OpenAPI 3.0.3 HTTP contract. Socket.IO event contracts are in `design.md`.
4. `research-instruments.md` — recruitment and data-collection plan, participant information and consent text, questionnaire and mechanic interview guide.

Open Markdown files in a Mermaid-capable viewer such as GitHub or VS Code with a Mermaid preview extension. View `openapi.yaml` in an OpenAPI editor or use a validator installed locally. Do not paste participant data or credentials into an online validator.

## Decisions to confirm during Phase 1

- Supervisor/ethics committee: eligibility, local-language translation, consent and storage/retention period, recruitment, whether audio recording is permitted, and local safety procedures.
- Mechanic reviewers: symptom wording, initial categories, unsafe situations, equipment requirements and towing rules. The proposed examples are not validated mechanical rules.
- Project team: final map/routing provider and free-tier limits; a documented fallback for missing routing data; weighting process; model confidence threshold; and the real-world evaluation sample available. These are deferred to the relevant phases.

## Assumptions for the draft

- The traveler selects a provider from eligible recommendations. Requests are offered to one provider at a time; an atomic acceptance prevents double assignment.
- The provider account has one or more capabilities, including mechanic and/or towing. Roles are traveler, provider and admin; provider capabilities distinguish mechanic and tow service. This implements the proposal's mechanic role without requiring a separate authentication role for towing.
- A selected category can be changed by the traveler. Low-confidence output is marked uncertain; the user may select a category or request assistance/towing without being forced to accept a prediction.
- Live location sharing is opt-in and limited to an active request with an authorized counterparty. Location retention duration requires an approved institutional policy.

## Validation checklist

- [ ] Supervisor checks requirements and the provider-selection workflow against the proposal.
- [ ] A mechanic reviews categories, safety wording and towing examples.
- [ ] Ethics committee approves recruitment, instruments, consent and data handling before collection.
- [ ] Team checks API contract against implementation as later phases proceed.
- [x] Verify all five diagrams and formally validate `openapi.yaml`; see the [validation record](docs/phase-1/validation-review.md) for the 23 November checks.

## Local contract check

To check the OpenAPI draft from the repository root with the validator installed:

```powershell
python -m openapi_spec_validator openapi.yaml
```
