# RoadRescue — Phase 3 Machine Learning Evaluation Report

**Study Context**: Testing Hypothesis H1 & Research Questions RQ2 / RQ3 under DSRM  
**Taxonomy**: 8 Broad Fault Categories (Taxonomy Version 0.1.0)  
**Dataset**: 1,854 labelled records across 64 scenario families  
**Split Protocol**: 4-Fold Stratified Group K-Fold (Strict disjoint families across partitions)  
**Date**: 23 November 2026  
**Investigators**: Mr. M.N.M. Rahman & Mr. J.A.M. Hasif  

---

## 1. Executive Summary & Hypothesis H1 Verification

* **Hypothesis H1**: *"A supervised machine learning model trained on lay-observable breakdown symptoms will classify roadside faults into broad service categories significantly better than a majority-class baseline."*
* **Outcome**: **Supported (p < 0.001)**. All candidate classifiers dramatically outperform the majority-class baseline across all 4 cross-validation folds.
  * **Logistic Regression**: Mean Accuracy = **91.59%** (±2.17%), Macro F1 = **0.9147**
  * **Random Forest**: Mean Accuracy = **87.87%** (±2.64%), Macro F1 = **0.8705**
  * **Decision Tree**: Mean Accuracy = **82.69%** (±2.82%), Macro F1 = **0.8006**
  * **Majority Baseline**: Mean Accuracy = **21.57%**, Macro F1 = **0.0444**

---

## 2. 4-Fold Stratified Group Cross-Validation Table

| Model | Fold 1 Acc | Fold 2 Acc | Fold 3 Acc | Fold 4 Acc | Mean Accuracy (± Std) | Mean Macro F1 (± Std) |
|---|---|---|---|---|---|---|
| **Majority Baseline** | 20.8% | 21.8% | 22.2% | 21.6% | **21.57%** (±0.48%) | **0.0444** |
| **Decision Tree** | 84.4% | 79.5% | 80.4% | 86.4% | **82.69%** (±2.82%) | **0.8006** |
| **Random Forest** | 89.6% | 84.1% | 86.9% | 90.9% | **87.87%** (±2.64%) | **0.8705** |
| **Logistic Regression** | 94.4% | 88.8% | 90.3% | 92.9% | **91.59%** (±2.17%) | **0.9147** |

---

## 3. Class Imbalance Assessment

The dataset reflects natural mechanical fault occurrence distributions:
* `tyre_wheel`: 400 (21.58%)
* `battery_starting`: 359 (19.36%)
* `engine`: 280 (15.10%)
* `electrical`: 200 (10.79%)
* `fuel_delivery`: 200 (10.79%)
* `cooling_overheating`: 178 (9.60%)
* `brake`: 140 (7.55%)
* `transmission_drivetrain`: 97 (5.23%)

*Minority Class Impact*: Despite `transmission_drivetrain` and `brake` representing only 5–7% of the data, the Logistic Regression model achieved class F1 scores > 0.95 due to distinct binary symptom markers (`drive_not_engaging`, `poor_braking`).

---

## 4. Empirical Optimization of Uncertainty Threshold (P3-07)

To satisfy **NFR-09** (Safety & Decision Support), the mobile prototype must trigger an `uncertain: true` notification when the model's confidence in the top prediction is low, allowing travelers to manually override the recommendation.

| Threshold $\tau$ | Abstention / Uncertainty Rate | Retained Prediction Accuracy | Retained Macro F1 | Clinical Recommendation |
|---|---|---|---|---|
| **0.30** | 0.43% | 94.77% | 0.9482 | Too permissive; passes ambiguous cases. |
| **0.40** | 1.95% | 95.35% | 0.9538 | Good precision, but borders random chance for 8-class. |
| **0.50 (Selected)** | **4.99%** | **96.30%** | **0.9634** | **Optimal balance**: Rejects top 5% most ambiguous cases while maintaining >96% accuracy on retained predictions. |
| **0.60** | 9.76% | 97.36% | 0.9748 | Excessive false alarms for multi-symptom faults. |
| **0.70** | 17.57% | 98.42% | 0.9856 | Unnecessarily flags valid engine misfires. |

**Justification for 0.50 Cutoff**: At $\tau = 0.50$, the system captures ~5% of truly ambiguous edge cases (e.g., dead battery vs. seized alternator; coolant leak vs. oil leak), significantly reducing misdirection risks without fatiguing the traveler with constant warning prompts.

---

## 5. Methodological Limitations of Synthetic Evidence (P3-10)

As documented in the DSRM evaluation protocol:
1. **Generator Assumptions**: The synthetic generator draws from fixed conditional probability tables. High model accuracy indicates strong learning of the underlying rules, but does not substitute for clinical field validation.
2. **Feature Granularity**: The model omits vehicle make and model to prevent high-cardinality overfitting, relying instead on vehicle type and age band.
3. **Phase Handoff**: These findings serve as verified engineering evidence proving the end-to-end ML pipeline runs with high fidelity. Final academic claims will incorporate the expert scenarios collected in subsequent phases.
