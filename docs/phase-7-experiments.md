# Phase 7 controlled matching experiments

On 25 November 2026, RoadRescue assigned a suitably equipped provider to **591 of 1,944 synthetic requests (30.4%)**. Choosing the nearest available provider succeeded on **404 (20.8%)**. Both policies saw the same providers and responses and applied the same eligibility rules. The full matcher gained 187 suitable assignments and added 2.29 minutes to the mean estimated arrival time on requests both policies assigned. [Experiment protocol](../experiments/phase7/protocol.md) · [Results and checksums](../experiments/phase7/results/summary.json)

## Hypotheses

Each effect below is the average of the within-family differences, giving each scenario family equal weight. The intervals use 10,000 whole-family bootstrap samples. The two-sided sign tests count families that favored each policy, omit ties from the test, and use a Holm correction across the four hypotheses. All four met the protocol’s decision rule in this simulation.

| Hypothesis and comparison | Paired requests | Families | Effect in percentage points (95% interval) | Families favoring / opposing / tied | Adjusted p |
| --- | ---: | ---: | ---: | ---: | ---: |
| H1 · Correct classification, logistic regression versus the training-fold majority | 1,854 | 64 | +78.76 (70.33 to 86.17) | 56 / 5 / 3 | 1.13 × 10⁻¹¹ |
| H2 · Compatible provider, using the predicted fault versus hiding it | 1,207 | 64 | +15.39 (13.65 to 17.23) | 62 / 0 / 2 | 1.73 × 10⁻¹⁸ |
| H3 · Reduction in first offers that failed, current versus stale availability and workload | 1,346 | 72 | +5.96 (3.85 to 8.31) | 40 / 5 / 27 | 7.88 × 10⁻⁸ |
| H4 · Suitable assignment per request, full matcher versus nearest available | 1,944 | 72 | +9.25 (7.77 to 10.74) | 60 / 0 / 12 | 5.20 × 10⁻¹⁸ |

![Family-weighted effects and 95% intervals for H1 to H4 alongside the percentage of all requests receiving a suitable provider under each policy.](../experiments/phase7/results/comparison.png)

**H1.** Across the four held-out folds, logistic regression classified 1,698 of 1,854 requests correctly (91.59%). The training-fold majority classifier chose tyre/wheel in every fold and classified 400 correctly (21.57%). Macro F1 was 0.916 and 0.044, respectively. Electrical faults had the lowest model recall (77.5%) and precision (82.4%). The pooled accuracy gain was 70.01 percentage points. Giving each family equal weight produced the H1 estimate in the table. Per-class precision, recall and both confusion matrices are available in the results. [Classification results](../experiments/phase7/results/summary.json) · [Held-out predictions](../experiments/phase7/results/cases.csv)

**H2.** Among the 1,207 labelled requests assigned by both the full matcher and the version with fault information hidden, the full matcher assigned a provider with the reference specialty on 554 (45.9%). Hiding the fault reduced that count to 371 (30.7%). In the separate comparison with nearest available, compatibility was 45.9% versus 30.5% on 1,207 jointly assigned labelled requests. H2 describes assignments conditional on both policies finding a provider. [Offer records](../experiments/phase7/results/dispatch.csv)

**H3.** Among the 1,346 requests where both policies could make an offer, the first offer went unaccepted on 349 (25.9%) with current availability and 433 (32.2%) with stale availability. Across all attempts, the stale policy sent 224 offers to providers who had gone offline, were busy or had reached capacity. [Offer records](../experiments/phase7/results/dispatch.csv)

## Dispatch outcomes

A suitable assignment requires an acceptance by a provider with the reference specialty, or a tow-equipped provider for an explicit tow. The gateway treats specialty as a ranking preference. Under the full policy, 653 accepted assignments lacked the reference specialty, 528 searches returned no eligible provider, and 172 searches found candidates but ended without an acceptance. Those requests all count in H4. [Gateway ranking rules](../backend/src/services/matchingEngine.js) · [Policy totals](../experiments/phase7/results/summary.json)

| Policy | Assigned | Suitable / all 1,944 | Suitable / assigned | Empty searches | Failed offers / all offers¹ | Mean assignment seconds² | Mean ETA minutes² |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Full matcher | 1,244 | 591 (30.4%) | 47.5% | 528 | 1,073 / 1,664 (64.5%) | 43.22 | 29.68 |
| Nearest available | 1,243 | 404 (20.8%) | 32.5% | 528 | 1,250 / 1,654 (75.6%) | 42.15 | 27.38 |
| Without fault information | 1,243 | 407 (20.9%) | 32.7% | 528 | 1,251 / 1,658 (75.5%) | 42.59 | 28.40 |
| Stale availability | 1,145 | 527 (27.1%) | 46.0% | 543 | 1,225 / 1,752 (69.9%) | 41.45 | 29.73 |

¹ A failed offer includes an unavailable provider, decline, timeout or unsuitable acceptance. A request can incur several failed offers.

² Means include accepted assignments only. On the 1,243 requests both Full and Nearest assigned, Full took 0.93 additional simulated seconds to secure acceptance and selected a provider with an ETA 2.29 minutes longer on average. ETA uses the gateway’s distance-based estimate.

Under the full policy, suitable assignments occurred on 543 of 1,792 requests at or above the 0.50 prediction threshold (30.3%), 12 of 62 below it (19.4%), and 36 of 90 explicit towing requests (40.0%). Only 30 of the 62 low-confidence fault predictions were correct. The simulation assumed every traveler confirmed the suggested category. The low-confidence figures therefore describe that specific choice. [Subgroup results](../experiments/phase7/results/summary.json)

## Evidence and limits

The provider simulator uses the Phase 6 gateway ranker at commit `52419f8`. Each of the 1,944 requests has its own saved pool of 4, 12 or 24 providers, a previous and current availability snapshot, and one potential response per provider. Each policy can offer the job to up to three distinct providers. Nearest available sorts eligible providers by unrounded distance. The two other comparisons change only the specialty signal or the availability and workload snapshot. [Saved scenarios](../experiments/phase7/results/scenarios.jsonl.gz) · [Dispatch implementation](../experiments/phase7/dispatch.cjs)

- **Fault labels and generalization.** The car and motorcycle cases come from one synthetic generator and await independent mechanic review. The model never trained on a held-out case’s family, but 857 of 1,854 held-out rows shared an encoded input vector with a training row. Accuracy was 816/857 (95.2%) on repeated vectors and 882/997 (88.5%) on the others. The Phase 3 classification results were known when the Phase 7 protocol was written. Independent field cases would be needed to estimate diagnostic accuracy in practice. [Dataset provenance](../data/synthetic/workbook-v1/README.md)
- **Provider assumptions.** Capabilities, density, response rates, and the 25% probability of redrawing availability come from the protocol. Each request starts with a fresh pool. The experiment omits competing requests, provider movement and persistent queues. Current availability is observed perfectly at dispatch. H3 measures the effect of those assumptions. [Simulation protocol](../experiments/phase7/protocol.md)
- **Outcome and timing.** Suitability measures listed equipment or specialty. Repair completion, traveler safety, actual response times and road travel times require separate observation. Assignment times come from simulated responses and ETA comes from straight-line distance at an assumed speed. The pointwise intervals quantify variation across synthetic families within this run. [Experiment protocol](../experiments/phase7/protocol.md)

## Reproduce the run

From the repository root, use Python 3.12 and Node.js 24. The published run used fold seed 42, provider seed 7301 and bootstrap seed 7302. A second run in the recorded environment reproduced all five files byte for byte. The results include the exact package versions and SHA-256 hashes of the input bundle, study code and outputs. [Version and checksum manifest](../experiments/phase7/results/summary.json)

```powershell
.\.venv\Scripts\python.exe -m pip install -r experiments/phase7/requirements.txt
.\.venv\Scripts\python.exe -m experiments.phase7.run --output-dir tmp/phase7-replay
node --test experiments/phase7/dispatch.test.cjs
.\.venv\Scripts\python.exe -m unittest experiments.phase7.test_evidence -v
```

The runner’s default output directory is `experiments/phase7/results`. The two test commands check ranking, dispatch accounting, paired statistics, and the integrity of the published evidence. [Runner](../experiments/phase7/run.py) · [Published results](../experiments/phase7/results/summary.json)
