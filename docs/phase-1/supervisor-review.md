# Phase 1 supervisor review record

Prepared: 23 November 2026. Status: awaiting an actual review. This document records proposed decisions; no approval or meeting is implied.

Research team: Mr. M.N.M. Rahman (2021/ICTS/127) and Mr. J.A.M. Hasif (2021/ICTS/70). Supervisor named in the proposal: Mr. V. Senthooran. Department of ICT, Faculty of Technological Studies, University of Vavuniya, Sri Lanka.

## Material for review

Read the [requirements](../../requirements.md), [design](../../design.md), [API contract](../../openapi.yaml), [research instruments](../../research-instruments.md), [verification matrix](verification-matrix.csv), [desk review](desk-review.md), and [diagram gallery](../../outputs/phase-1-review/diagrams/index.html). The automated validation record is in `outputs/phase-1-review/validation-results.json`.

## Decisions to record

| ID | Proposed decision / question | Reason and affected work | Supervisor decision / evidence |
|---|---|---|---|
| D01 | Keep cars and motorcycles, eight broad fault classes and a separate towing service choice. | Proposal sections 7.3 and 13; prevent component-diagnosis claims. | Pending |
| D02 | Traveler chooses a provider; offer to one eligible provider at a time. | Resolves the proposal's alternative notification workflows. FR-10/11. | Pending |
| D03 | Use plain-language symptom selection; free-text classification is outside the first API. | Matches the available dataset and prevents an unsupported NLP requirement. FR-03. | Pending |
| D04 | Treat the first model as vehicle type, age band and symptom based. Retain make/model in profiles. | Proposal overview mentions make/model; the available synthetic model does not use those features. Agree scope before claiming proposal alignment. | Pending |
| D05 | Use consented provider base points for discovery; live tracking only for assigned requests. | Reduces pre-assignment location exposure. Confirm whether live GPS discovery is required. | Pending |
| D06 | Keep capacity reserved while the original job awaits towing; explicitly close it after the linked tow completes. | Avoids premature reassignment; confirm the operational impact with providers. | Pending |
| D07 | Adopt the actor/state table and separate parent/child cancellation. | Prevents duplicate assignments, ambiguous closure and silent tow cancellation. | Pending |
| D08 | Agree proposed response-time target, test environment and usability acceptability criterion. | NFR-02 and NFR-04 are proposed targets, not established results. | Pending |
| D09 | Confirm study eligibility, languages, recruitment channels, consent method, recording and compensation. | Required before invitations or collection. Target 30-50 users and 8-15 providers, subject to feasibility. | Pending |
| D10 | Identify the institution's required review process and approved storage, access, retention and withdrawal terms. | Needed to complete the information sheet and ethics submission. | Pending |
| D11 | Treat synthetic ML results as pipeline evidence; obtain independently reviewed evaluation cases. | Shared generator assumptions and repeated observations limit validity. Phases 2-3. | Pending |
| D12 | Confirm that fieldwork may overlap weeks 5-12 while technical development proceeds. | Phase 1 tracker includes collection and analysis beyond the overview's weeks 1-6. | Pending |

## Meeting record to complete after the review

- Meeting date and attendees: pending.
- Exact document versions reviewed: pending.
- Decisions approved, rejected or deferred (reference D01-D12): pending.
- Required revisions, owner and agreed due date: pending.
- Supervisor confirmation reference and date: pending.
- Follow-up review needed: pending.

Close P1-07 only after feedback and decisions are recorded and required Phase 1 corrections are resolved or explicitly deferred by the supervisor. A prepared review pack alone does not close this task. No calendar deadline is invented here.
