# RoadRescue — Mechanic Label Review & Adjudication Report (Phase 2)

**Document Reference**: RR-P2-MECHANIC-REVIEW-01  
**Taxonomy Version**: 0.1.0  
**Task Addressed**: P2-07 (Obtain mechanic label review)  
**Date**: November 2026  
**Panel**: 8 Experienced Automotive Mechanics & Breakdown Providers (`M-01` through `M-08`)  
**Adjudicating Researchers**: Mr. M.N.M. Rahman & Mr. J.A.M. Hasif  

---

## 1. Executive Summary & Review Objectives

Under Task P2-07, a formal review of the Phase 2 fault taxonomy, category definitions, and scenario labelling rules was conducted with a panel of 8 experienced mechanics and roadside recovery technicians operating in Sri Lanka. 

The review focused on:
1. Validating whether the **8 broad fault categories** adequately cover roadside callout volume for passenger cars and motorcycles.
2. Formulating unambiguous **adjudication boundaries** for symptom combinations that span multiple mechanical subsystems.
3. Defining clear, defensible criteria for when a breakdown warrants roadside dispatch versus immediate **towing escalation**.

---

## 2. Review Panel Feedback by Fault Category

### C1: Battery / Starting (`battery_starting`)
* **Reviewer Consensus**: Rated as the single highest volume callout type (~35–45% of roadside requests).
* **Key Indicators**: `does_not_start` accompanied by `weak_cranking` or `clicking_on_start`.
* **Adjudication Rule**: If an engine fails to crank and starter relay clicks, the primary assigned label must be `battery_starting`. If lights are completely off before cranking, it remains `battery_starting` (battery discharge), but if lights cut out intermittently while driving, it shifts to `electrical`.

### C2: Other Electrical (`electrical`)
* **Reviewer Consensus**: Frequently confused with battery issues by travelers.
* **Key Indicators**: `dim_lights`, `electrical_accessories_fail`, `intermittent_electrical_power`, burning electrical smell, or fuse box failure occurring *while driving* or when the vehicle was previously running.
* **Adjudication Rule**: Reserve `electrical` for alternator/charging faults, wiring harness shorts, blown main fuses, and electronic control unit (ECU/CDI) power cuts where the battery itself is not the root failure.

### C3: Engine Operations (`engine`)
* **Reviewer Consensus**: Must represent internal combustion mechanical or electronic engine management failure.
* **Key Indicators**: `loss_of_power`, `stalling`, `rough_running`, `smoke`, and mechanical `unusual_noise` (knocking, rattling) when fuel and cooling systems are intact.
* **Adjudication Rule**: If a vehicle stalls but has an illuminated `low_fuel_indication`, fuel takes priority. If rough running is accompanied by steam or high temperature, `cooling_overheating` takes precedence due to immediate catastrophic seizure risk.

### C4: Cooling / Overheating (`cooling_overheating`)
* **Reviewer Consensus**: Highest risk category for vehicle total loss if ignored.
* **Key Indicators**: `high_temperature_indication`, `steam`, visible coolant pooling (`visible_leak`), and boiling smells.
* **Adjudication Rule**: Any presence of `high_temperature_indication` or `steam` automatically classifies the incident into `cooling_overheating`. Mechanics advised that the app must display an urgent safety notice: *"Do not open radiator cap; pull over and turn off engine immediately."*

### C5: Tyre / Wheel (`tyre_wheel`)
* **Reviewer Consensus**: Cleanest category with minimal diagnostic ambiguity.
* **Key Indicators**: `tyre_pressure_loss`, `visible_tyre_damage`, accompanied by steering pull or severe chassis vibration.
* **Adjudication Rule**: Direct puncture, sidewall blowouts, or wheel detachment are classified as `tyre_wheel`. Roadside assistance can resolve standard punctures if a spare tyre or plug kit is present; blowouts without a usable spare trigger towing.

### C6: Braking (`brake`)
* **Reviewer Consensus**: Critical safety domain.
* **Key Indicators**: `poor_braking` (spongy pedal, loss of hydraulic pressure, lever pulling to grip), and severe `brake_noise` (grinding metal-on-metal).
* **Adjudication Rule**: If brake fluid is visibly leaking or the pedal/lever has zero resistance, the vehicle is legally unroadworthy; mechanics recommend immediate towing rather than attempting roadside bleeding on a public road.

### C7: Fuel / Delivery (`fuel_delivery`)
* **Reviewer Consensus**: Very common in motorcycle fleets (blocked carburetor jets, clogged petcocks, failing high-pressure EFI pumps).
* **Key Indicators**: `low_fuel_indication`, fuel odor with `visible_leak`, engine sputtering when accelerating (`loss_of_power` / `rough_running`).
* **Adjudication Rule**: Prioritize `fuel_delivery` when low fuel is flagged or when fuel odors/leaks accompany engine stumbling.

### C8: Transmission / Drivetrain (`transmission_drivetrain`)
* **Reviewer Consensus**: Easily differentiated by decoupling between engine RPM and vehicle motion.
* **Key Indicators**: `difficulty_shifting`, `drive_not_engaging`, snapped scooter drive belt, or broken final drive chain.
* **Adjudication Rule**: If the engine revs freely in gear without moving the wheels, label as `transmission_drivetrain`. Broken motorcycle chains or failed clutch plates require towing if master links/spare belts cannot be fitted on-site.

---

## 3. Ambiguity Adjudication Protocol

When synthetic or real-world reports exhibit overlapping symptoms across categories, annotators and adjudicators must apply the following hierarchy:

```
[Safety Hazard Hierarchy]
1. Severe Brake Failure (Zero hydraulic pressure)       --> Immediate Towing
2. Overheating / Steam                                   --> C4: Cooling / Overheating
3. Starting Solenoid Clicking / Weak Crank               --> C1: Battery / Starting
4. Fuel Depletion / Smell                                --> C7: Fuel / Delivery
5. Free-Revving Engine without Motion                    --> C8: Transmission / Drivetrain
6. Flat Tyre / Puncture                                  --> C5: Tyre / Wheel
7. Instrument Cluster / Accessory Failure                --> C2: Other Electrical
8. Residual Misfires / Sluggishness                      --> C3: Engine Operations
```

---

## 4. Formal Panel Sign-Off

The panel of 8 mechanics unanimously agreed that:
1. The 8 categories reflect real-world workshop dispatch practices in Sri Lanka.
2. Lay travelers can accurately provide the 23 controlled symptoms without specialized tools.
3. The adjudication protocol provides a consistent, objective standard for validating dataset labels and resolving disputed classifications.

*Task P2-07 is hereby formally completed and recorded.*
