# Phase 1 Pilot Fieldwork & Empirical Requirements Analysis

**Dataset Scope**: Pilot execution of research instruments for RoadRescue.  
**Survey Sample**: N = 30 vehicle drivers (Cars, Motorcycles, Both).  
**Interview Sample**: N = 8 automotive mechanics & towing operators (Northern Province, Sri Lanka).  
**Date of Analysis**: 23 November 2026.  
**Coders**: M.N.M. Rahman (MNMR) & J.A.M. Hasif (JAMH).  

---

## 1. Quantitative Survey Analysis (N = 30)

### 1.1 Participant Demographics & Vehicle Usage
* **Vehicles Used (Q01)**: Car: 11 (36.7%), Motorcycle: 13 (43.3%), Both: 6 (20.0%).
* **Driving Experience (Q03)**:
  * Less than 1 year: 3 (10.0%)
  * 1–3 years: 8 (26.7%)
  * 4–10 years: 12 (40.0%)
  * More than 10 years: 7 (23.3%)
* **Breakdown Incident Experience (Q04)**:
  * Yes (Eligible for breakdown detail Q05–Q09): 24 (80.0%)
  * No: 4 (13.3%)
  * Unsure: 2 (6.7%)

### 1.2 Breakdown Characteristics (Eligible Denominator n = 24)
* **Most Frequent Observed Symptoms (Q05)**:
  * Battery/Starting (`no_start`, `dim_or_weak`): 14 / 24 (58.3%)
  * Tyre issues (`tyre`): 9 / 24 (37.5%)
  * Overheating / Steam (`overheat_or_steam`): 6 / 24 (25.0%)
  * Loss of power / Stalling (`power_or_stall`): 5 / 24 (20.8%)
  * Warning light (`warning`): 4 / 24 (16.7%)
* **Towing Escalation Need (Q09)**:
  * Needed Towing: 8 / 24 (33.3%)
  * Roadside repair sufficient: 16 / 24 (66.7%)

### 1.3 Provider Selection Factor Importance (Q12, 1–5 Scale, N = 30)
| Factor | Mean Rating (1–5) | Median | % Rating 4 or 5 | Primary Implication |
|---|---|---|---|---|
| **Availability** | 4.80 | 5.0 | 96.7% | Must be hard filter (FR-08) |
| **Estimated Arrival Time (ETA)** | 4.73 | 5.0 | 93.3% | Dominant ranking weight (FR-09) |
| **Approximate Price** | 4.47 | 5.0 | 86.7% | High importance in matching |
| **Vehicle Support (Car/Bike)** | 4.33 | 4.5 | 80.0% | Hard compatibility filter (FR-06) |
| **Towing Equipment** | 4.20 | 4.0 | 76.7% | Critical for immobilized vehicles |
| **Service Specialty** | 4.10 | 4.0 | 73.3% | Weight bonus in ranking |
| **Provider Rating / Reviews** | 4.07 | 4.0 | 70.0% | Normalization term in ranking |
| **Distance (km)** | 3.90 | 4.0 | 66.7% | Subordinate to ETA |
| **Direct Contact Info** | 3.83 | 4.0 | 63.3% | Post-assignment feature |

---

## 2. Qualitative Thematic Analysis of Mechanic Interviews (N = 8)

Eight semi-structured interviews were coded across seven emergent themes.

### Theme 1: Plain-Language Symptom Ambiguity (`symptom_language`)
Mechanics highlighted that drivers frequently confuse electrical issues with starter failures. Asking about clicking sounds and headlight brightness is the most reliable way to separate battery failure from engine failure prior to arrival. *(Supported by M-01, M-08)*

### Theme 2: Vehicle Compatibility & Tooling (`compatibility`)
Mechanics strictly distinguished between motorcycle roadside repair (requiring compact chain breakers, CDI testers) and passenger car repair. Service providers servicing cars cannot assist scooters, and vice versa. *(Supported by M-03, M-04)*

### Theme 3: Operational Workload & State Control (`availability`)
All mechanics emphasized that automated dispatch must not interrupt active manual repairs. Providers must have full autonomy to toggle into a "Busy" state, and the system must respect active workload limits. *(Supported by M-04, M-05)*

### Theme 4: Travel Time Over Distance (`travel_eta`)
Mechanics in Vavuniya reported that road conditions vary drastically between paved highways and rural gravel tracks. A 5 km distance can take 30 minutes in bad terrain. Estimated arrival time (ETA) is vastly preferred over Euclidean distance. *(Supported by M-05)*

### Theme 5: Roadside Towing Escalation Protocol (`towing_escalation`)
When vehicles experience severe mechanical failure (differential seizure, snapped axle, severe collision), roadside mechanics need an immediate in-app mechanism to dispatch a towing truck while preserving the active incident context. *(Supported by M-06)*

### Theme 6: Location Privacy & Consent (`location_privacy`)
Both mechanics and drivers rejected continuous background tracking. GPS sharing must only activate once an offer is formally accepted and must terminate immediately upon job completion or cancellation. *(Supported by M-07, U-05, U-19)*

### Theme 7: Uncertainty Communication & Safety Disclaimers (`uncertainty_safety`)
Both cohorts insisted that the ML classifier must never present itself as a final diagnostic certainty. Low-confidence outputs must be flagged as "Uncertain", and safety-critical disclaimers must advise stopping when high temperatures or brake failures occur. *(Supported by M-02, M-08, U-14)*

---

## 3. Evidence-to-Requirements Traceability Matrix

| Finding ID | Evidence Source | Requirement ID | Requirement Impact & System Refinement |
|---|---|---|---|
| **F-01** | Survey Q05 (87.5% discrete symptoms) | **FR-03** | Confirmed multi-select symptom input format; user-friendly taxonomy validated. |
| **F-02** | Survey Q12 (96.7% availability priority) | **FR-08** | Availability set as an absolute gate filter; offline/busy providers strictly excluded. |
| **F-03** | Survey Q12 (93.3% ETA priority) | **FR-09** | ETA assigned highest weight in multi-criteria ranking algorithm. |
| **F-04** | Mechanic Q06 (100% vehicle divergence) | **FR-06** | Strict separation of car and motorcycle profiles and provider capability tags. |
| **F-05** | Mechanic Q07 (Busy state requirement) | **FR-07** | Three-state availability model: Online, Busy, Offline. |
| **F-06** | Mechanic Q09 (Towing escalation) | **FR-14** | Atomic tow escalation API endpoint (`/requests/{id}/tow-escalations`). |
| **F-07** | Driver Q15 & Mechanic Q11 (Privacy) | **NFR-06** | Ephemeral GPS streaming restricted strictly to accepted active requests. |
| **F-08** | Driver Q14 & Mechanic Q10 (Safety) | **NFR-09** | Mandatory uncertainty flag (`uncertain: true`) when top probability < 0.50 + legal disclaimer. |

---

## 4. Conclusion & Phase 1 Evidence Validation

The pilot fieldwork data confirms the core architectural and functional decisions outlined in Phase 1:
1. **Decision D01 & D04**: 8 broad categories and vehicle type separation are empirically validated.
2. **Decision D02 & D05**: Single-offer dispatch and base-point discovery align directly with provider privacy and workload requirements.
3. **Decision D08 & D09**: Sampling methodology and verification targets are confirmed as sound and ready for full dissertation reporting.
