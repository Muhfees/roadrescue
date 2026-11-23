# Phase 1 desk research and proposal alignment

Reviewed 23 November 2026. This focused review supports requirements and design choices. It is not a claim that every reference in the proposal has been verified or that participant requirements have been collected.

| Source checked | Relevant evidence | RoadRescue implication and limit |
|---|---|---|
| Roy et al. (2020), [An Empirical Recommendation Framework to Support Location-Based Services](https://www.mdpi.com/1999-5903/12/9/154), Future Internet 12(9), 154, DOI 10.3390/fi12090154 | Uses geographic and preference information for point-of-interest recommendations. | Supports studying contextual discovery. Its POI results do not establish suitability or response time for roadside providers. FR-08/09. |
| Sulaiman et al. (2024), [FIXEL: TOPSIS-Driven Mobile Application for Roadside Assistance Provider Decision Making](https://jcrinn.com/index.php/jcrinn/article/view/431), DOI 10.24191/jcrinn.v9i2.431 | Identifies availability, price, distance and ratings as provider-selection criteria. | Supports eliciting multiple criteria. RoadRescue still needs its own weighting rationale and controlled comparison; these criteria alone do not validate its scores. FR-09/20. |
| Gong et al. (2022), [How to Implement Automotive Fault Diagnosis Using Artificial Intelligence Scheme](https://www.mdpi.com/2072-666X/13/9/1380), Micromachines 13(9), 1380, DOI 10.3390/mi13091380 | Reviews AI approaches to vehicle-system fault detection and diagnosis, including sensor-oriented settings. | Supports model comparison and careful input definition. A sensor-based diagnosis study does not validate a driver-reported symptom classifier. FR-03/04; NFR-09/10. |
| ISO, [ISO/IEC 25010:2023 product quality model](https://www.iso.org/standard/78176.html) | The public standard description identifies a product-quality reference model for specifying and evaluating quality. | Supports organizing quality requirements and tests. It does not supply RoadRescue's three-second target or prove certification. NFR-01 through NFR-12. |

The source summaries above use the publisher pages and public abstract/standard description. They do not substitute for a full critical literature review in the dissertation. No quantitative result from those sources is claimed for RoadRescue.

## Proposal alignment decisions

The supplied proposal, pages 7-10 and 14-15, supports DSRM, requirements questionnaires/interviews, a small broad-category classifier, cars and motorcycles, provider availability and matching, and towing escalation. The API and design cover these intended prototype functions. The 33-row verification matrix makes planned checks explicit.

Three choices need explicit supervisor confirmation: the proposal overview mentions vehicle make/model but the current pipeline uses type and age; the proposal permits alternative provider notification workflows but the draft uses traveler selection and one active offer; and provider discovery currently uses consented base points rather than continuous GPS. These are D02, D04 and D05 in supervisor-review.md. They are not silently presented as approved changes.

The proposal's Phase 1 includes actual requirements gathering and analysis. Draft forms, literature synthesis and synthetic ML data cannot replace that evidence. Recruitment and interviews remain conditional on the institution's approved process. Its 24-week schedule permits overlap; the tracker includes Phase 1 collection in weeks 5-10 and analysis in weeks 7-12.

