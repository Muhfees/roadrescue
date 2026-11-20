# Fault taxonomy and data dictionary

Draft taxonomy and schema version `0.1.0`. The codes in the [dataset schema](fault-dataset.schema.json) are the reference for dataset validation. The examples below are draft descriptions for mechanic review.

## Broad fault categories

| Code | Category | Scope for labelling |
| --- | --- | --- |
| `battery_starting` | Battery or starting | Trouble starting where scenario details support this service area. Weak cranking and clicking are examples of observations. |
| `electrical` | Other electrical | Power, lighting, charging or accessory concerns beyond an isolated starting report. Review overlap with battery and starting. |
| `engine` | Engine operation | Rough running, stalling or loss of power where the evidence supports this category. These observations can also occur with fuel or electrical issues. |
| `cooling_overheating` | Cooling or overheating | High-temperature reports and related cooling concerns. Steam or a leak alone may be ambiguous. |
| `tyre_wheel` | Tyre or wheel | Pressure loss, visible tyre damage or a supported wheel concern. Vibration by itself leaves several possibilities open. |
| `brake` | Braking | Poor braking, a braking noise or other specifically reported braking concern. Assess the service response separately. |
| `fuel_delivery` | Fuel or fuel delivery | Reports with specific fuel-related evidence. Stalling or a failure to start can occur in several categories. |
| `transmission_drivetrain` | Transmission or drivetrain | Difficulty changing gear or the drive failing to engage, where the case supports a drivetrain service category. |

Use one broad category where supported. Use JSON `null` for an unresolved reference label and record the competing interpretations in the review form. The runtime prediction communicates uncertainty separately. `towing` is an available service selection and reference service outcome.

## Controlled observations

Use observations the traveler already noticed before requesting help. Select all applicable codes. The entries describe observations and require no vehicle inspection or attempt to reproduce a symptom.

| Code | Report wording |
| --- | --- |
| `does_not_start` | The engine did not start. |
| `weak_cranking` | The engine turned over slowly or weakly during an attempted start. |
| `clicking_on_start` | There was a clicking sound during an attempted start. |
| `dim_lights` | The lights looked unusually dim. |
| `electrical_accessories_fail` | The dashboard, lights or another electrical accessory did not work. |
| `intermittent_electrical_power` | Electrical power cut out and came back. |
| `warning_light` | A warning light appeared. Use a more specific observation too when known. |
| `loss_of_power` | The vehicle had less power than usual while running. |
| `stalling` | The engine stopped unexpectedly while running. |
| `rough_running` | The engine ran unevenly. |
| `unusual_noise` | There was a new or unusual sound. |
| `vibration` | There was unusual shaking or vibration. |
| `high_temperature_indication` | The gauge, display or warning indicated high temperature. |
| `steam` | Steam was visible. |
| `smoke` | Smoke was visible. |
| `visible_leak` | There was a visible fluid leak. |
| `tyre_pressure_loss` | A tyre looked flat or had lost pressure. |
| `visible_tyre_damage` | Visible tyre damage was already noticed. |
| `poor_braking` | The brakes responded poorly or differently from usual. |
| `brake_noise` | A new or unusual noise occurred during braking. |
| `low_fuel_indication` | A gauge or warning indicated that fuel was low or empty. |
| `difficulty_shifting` | Changing gear was unusually difficult. |
| `drive_not_engaging` | The engine ran but the vehicle did not move when drive was engaged. |

`observations.symptoms` is a list of 1–30 unique codes. An omitted code means the symptom was unreported. An unchecked option does not establish that a mechanic checked for that symptom. With no supported symptoms, the traveler can skip prediction and select a service or towing. Such a request is outside the classification dataset.

## Bundle and record fields

| Field | Meaning |
| --- | --- |
| `schemaVersion`, `taxonomyVersion` | Required independently so structure and vocabulary can evolve separately. Both are `0.1.0` in this draft. |
| `datasetId`, `datasetVersion`, `createdOn` | Stable bundle identifier, release version and creation date in `YYYY-MM-DD`. |
| `purpose` | `fixture` for schema and pipeline checks, `candidate` for material under curation, `research` for a frozen release approved for its recorded uses. |
| `provenance` | One source kind and permission basis per bundle. Record the source reference, creation method and version, random seed or `null`, permission reference, permitted uses and transformations. |
| `records[].recordId` | Unique case-record code within the bundle. Use a project code that cannot identify a person, vehicle or service request. |
| `records[].familyId` | Shared code for an original incident or authored scenario and its variants, even across bundles. Use it to keep related records in one data split. |
| `records[].sourceKind` | Same value as the bundle's source kind. Retain it when material is exported for analysis. |
| `observations.vehicleType` | `car` or `motorcycle`. |
| `observations.ageGroup` | Completed years in `under_5_years` (0–4), `5_to_9_years` (5–9), `10_plus_years` (10 or more), or `unknown` when unavailable. |
| `observations.symptoms` | Controlled set of pre-assistance observations. Its order has no meaning. |
| `serviceContext` | Optional list of known service facts. Values are `vehicle_immobilized`, `collision_damage_reported`, `roadside_work_concern`, and `tow_requested`. Omitted flags are unreported. These facts support review of the reference service. |
| `labels.faultCategory` | One broad fault category, or `null` if the evidence leaves it unresolved. |
| `labels.faultBasis` | `scenario_by_design` for an authored assumption, `expert_judgment` for a documented expert judgement, `documented_service_evidence` for a permitted case with supporting service evidence, or `insufficient_evidence` for a null category. |
| `labels.referenceService` | `roadside_assistance`, `towing` or `undetermined` for the scenario as defined. Roadside assistance denotes seeking on-site professional help. |
| `labels.reviewStatus`, `labels.reviewRef` | `pending` while review is outstanding, or `reviewed` with an anonymized review code. A reviewed case may remain unresolved. |

Only `observations` feeds the first classifier. The remaining fields describe provenance, case grouping, service context and reference outcomes. Record source kinds are `synthetic`, `expert_specified`, `licensed_public` and `observed_case`. A public source's documentation must identify whether its cases are authored or observed.
