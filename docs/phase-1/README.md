# Phase 1 review pack

Prepared 23 November 2026. Technical preparation and validation are finished. Phase 1 as defined in the tracker remains open until supervisor review, ethics permission, participant research and analysis are evidenced.

## Current status

Seven of twelve Phase 1 tasks are complete (58.3%). Five remain. The project tracker counts tasks equally; this percentage is not a measure of research validity. Across the project, 13 of 72 tasks are complete (18.1%).

| Task | Status | Result or next step |
|---|---|---|
| P1-01 to P1-06 | Done: draft deliverables | Requirements, quality/traceability, stories, diagrams, API and research instruments prepared. Supervisor acceptance is separate. |
| P1-07 | Awaiting review | Record supervisor decisions using [the review record](supervisor-review.md). |
| P1-08 | Done, 23 Nov 2026 | Five diagrams parsed/rendered and visually reviewed; complete OpenAPI validation and 22 document/contract checks passed. |
| P1-09 | In progress | [Ethics submission preparation](ethics-submission.md) ready; contacts, institutional decisions, actual submission and approval remain. |
| P1-10 | Not started | Actual user recruitment and survey responses required. Blank invitation/register/survey templates are prepared. |
| P1-11 | Not started | Actual consented mechanic/provider interviews required. Interview guide and blank coding template are prepared. |
| P1-12 | Not started | Analyze actual responses and interviews using [the collection/analysis guide](collection-analysis.md). |

## What changed in this review

- Fixed a Mermaid sequence syntax error and exported all five diagrams to SVG and PNG with an offline gallery. Corrected unreadable ER relationship-label colors in the renderer and visually rechecked the result.
- Made towing transitions, permitted actors, parent/child closure, provider-capacity reservation and cancellation explicit. Added the missing assigned-provider relationship to the ER diagram.
- Updated the API to draft 0.3.0: provider service radius, reversible discovery consent, expected-version checks for tow escalation, persisted towing requirement and authorized request history.
- Aligned symptom-entry stories with the coded-input API. Manual service/towing requests can still have no reported symptoms.
- Corrected survey Q4 skip logic and made all nine Q12 rating factors independent of Q11 selections. Filled proposal-supplied researcher, institution and supervisor identities; unprovided contacts/approvals remain identified as missing.
- Mapped all 21 functional and 12 non-functional requirements to planned verification cases. Prepared supervisor decisions, ethics inputs, recruitment and analysis materials.
- Added a focused publisher-source [desk review](desk-review.md) and made three proposal/design choices explicit for supervisor confirmation.

## Review files and evidence

- [Requirements](../../requirements.md), [system design](../../design.md), [OpenAPI contract](../../openapi.yaml), and [research instruments](../../research-instruments.md).
- [Five rendered diagrams](../../outputs/phase-1-review/diagrams/index.html), including scalable SVGs and Mermaid source.
- [Requirement verification matrix](verification-matrix.csv). These are planned application tests, not application tests claimed to have passed.
- [Technical validation results](../../outputs/phase-1-review/validation-results.json), with tool versions and source checksums.
- [Visual and document review record](validation-review.md).
- [Supervisor review record](supervisor-review.md), [ethics preparation](ethics-submission.md), [collection and analysis guide](collection-analysis.md), and [blank templates](templates/).
- [Updated project tracker](../../outputs/roadrescue-project-tracker/RoadRescue_Project_Tracker.xlsx).

The supplied proposal is retained unchanged. The review pack does not contain participant responses, signed consent, approval letters or invented quotations. Those records must come from the actual study.

## Fastest path to Phase 1 closure

1. Give the supervisor this pack and record D01-D12 decisions, including the institution's ethics process and missing contacts/storage terms.
2. Complete and submit the required institutional materials, resolve feedback, and record the actual permission and its scope.
3. Conduct the approved user survey and provider interviews. The proposal's targets are 30-50 users and 8-15 providers, subject to feasibility and documented changes.
4. Analyze actual responses with question denominators and a coding trail; revise requirements using the evidence-to-requirement log. Record the resulting acceptance and close the remaining tracker items.

These steps can overlap only where the approved protocol permits. No completion date is promised for external reviews or recruitment.
