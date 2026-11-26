# Phase 7 paired experiment protocol

Version 1, 25 November 2026. The implementation under study is the Phase 6 gateway at `52419f88157b8c71e950d6e2741a1d59e7983fad`. This protocol fixes the Phase 7 comparisons before the first simulation run. The Phase 3 classification results were already known. The study uses synthetic inputs throughout. [Proposal, sections 7.8 and 12](../../docs/research/RoadRescue_ML_Research_Proposal.pdf) · [Research requirements](../../requirements.md)

## Cases and predictions

Use every record in the versioned workbook-v1 bundle. For H1, use the 1,854 labelled car and motorcycle cases. Reuse the Phase 3 feature encoder, four stratified family-disjoint folds, shuffle seed 42 and logistic regression with 1,000 maximum iterations. Fit the majority classifier on the training labels of each fold. Predict each held-out row once, save its fold, prediction and confidence, and count held-out feature vectors also seen in training. The deployed model was fitted to all labelled rows, so use the fold models for this experiment. [Workbook data provenance](../../data/synthetic/workbook-v1/README.md) · [Grouped splitter](https://scikit-learn.org/stable/modules/generated/sklearn.model_selection.StratifiedGroupKFold.html)

For dispatch, assume that the traveler explicitly confirms the suggested category, including suggestions below the app's 0.50 confidence threshold. Report outcomes separately for high- and low-confidence predictions. The remaining 90 unresolved cases enter as explicit towing requests. Their reference service supplies the traveler’s requested action. Towing cases contribute to H3 and H4. The study population follows the proposal's car and motorcycle scope.

## Simulated providers and offers

Generate one independent provider pool for each record from seed 7301 and its permanent record ID. All four policies see the same pickup, providers and potential responses. Scenarios start afresh. Draw provider characteristics independently of the request's fault, observed symptoms and prediction.

| Input | Fixed simulation assumption |
| --- | --- |
| Supply and location | Select 4, 12 or 24 providers with equal probability. Place their bases uniformly by area in a 30 km disk around a synthetic pickup at 8.75° N, 80.49° E. The traveler searches within 25 km. Each provider's radius is 10, 25 or 40 km with equal probability. |
| Capabilities | A provider serves cars only (35%), motorcycles only (30%) or both (35%). Draw 1–4 distinct specialties uniformly from the eight fault categories. The probability of towing equipment is 35%. |
| Profile | Approval probability is 95%, discovery consent 90%, and the rating is uniform from 3 to 5. Use the gateway's existing weights, including its constant price contribution. |
| Availability | Capacity is uniform over 1–3. In the earlier snapshot, status is online (70%), busy (15%) or offline (15%), with active jobs uniform from zero through capacity. At request time, redraw status and active jobs jointly with probability 25%. A redraw can reproduce the earlier values. |
| Offer responses | Pre-draw each provider’s response once for this request. An available provider times out with probability 10%, declines with probability 15%, and otherwise accepts. Reply time is a uniform integer from 5 to 60 seconds, or 90 seconds for timeout. Every attempt incurs one simulated second for dispatch. Dispatch detects an unavailable or full provider immediately after that second. |

Try up to three distinct providers in rank order. Retry after unavailability, decline or timeout. Stop at the first acceptance, even when the provider lacks the reference specialty. Evaluate suitability only after ranking and dispatch. A suitable provider serves the vehicle and has the reference specialty, or towing capability for an explicit tow. This definition models a capability match. Actual ability to repair a vehicle would require field evidence.

## Policies

| Policy | Information and ordering |
| --- | --- |
| Full | Run the gateway ranker with the confirmed prediction or towing request, current availability and workload. |
| Nearest available | Use the same live eligibility filters as Full, including approval, consent, vehicle type, towing capability, capacity and both radii. Order solely by unrounded great-circle distance. |
| Without fault | Use Full with the specialty contribution held constant for all providers. Retain the explicit towing filter. |
| Stale availability | Use Full with the earlier status and active-job count for filtering and scoring. At dispatch, check the same actual current state that applies to every policy. |

Ties retain provider generation order. Policies receive no reference fault or potential response. The complete case and provider generator, package versions, protocol and source checksums accompany the run.

## Endpoints and decision rules

For each contrast, compute both binary outcomes on the same requests, subtract within requests, and average those differences within each scenario family. The reported primary effect is the equally weighted mean of the family differences. A positive effect favors Full (or logistic regression for H1). Report the number of included requests and families for each endpoint.

| Hypothesis | Primary paired contrast | Denominator |
| --- | --- | --- |
| H1 · Fault classification | Logistic regression correct minus training-fold majority correct | All labelled requests |
| H2 · Fault information | Suitable assignment with Full minus suitable assignment Without fault | Labelled requests where **both** policies assigned a provider. Also describe Full versus Nearest on jointly assigned labelled requests for the proposal's proximity comparison. |
| H3 · Live availability and workload | First-offer nonacceptance with Stale availability minus first-offer nonacceptance with Full | Requests where **both** policies attempted an offer. Nonacceptance includes unavailability, decline and expiry. |
| H4 · Overall matching | Suitable assignment with Full minus suitable assignment with Nearest available | All requests, including empty searches and exhausted retries as failures |

Use a two-sided exact sign test on nonzero family differences, with null probability 0.5. Ties contribute to the effect and interval. An all-tie comparison has p = 1. Adjust the four primary p-values using Holm's step-down method at 0.05. Count a hypothesis as supported in this simulation when the mean difference and the majority of non-tied family differences favor the specified direction and the adjusted p-value is below 0.05. Compute pointwise 95% percentile intervals for the mean difference by resampling whole families with replacement 10,000 times (NumPy seed 7302). The sign test addresses direction across families, and the interval estimates effect magnitude. Both are conditional on the synthetic generator and fitted folds. [Exact binomial test](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.binomtest.html)

For each policy also report compatibility among accepted assignments, successful matches per request, failed attempts per offer (nonacceptance or unsuitable acceptance), and the number of empty searches. Report mean elapsed assignment seconds and gateway ETA in minutes among accepted assignments, with their denominator. Report time comparisons on jointly assigned requests as a check on selection. An unassigned request has no assignment time or ETA. Report pooled held-out accuracy, macro F1, precision and recall per class, and confusion matrices for H1. Descriptive subgroup summaries and timing comparisons have no additional significance tests.
