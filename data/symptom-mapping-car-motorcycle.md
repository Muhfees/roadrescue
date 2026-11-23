# RoadRescue — Car and Motorcycle Observable Symptom Mapping (Phase 2)

**Document Reference**: RR-P2-SYMPTOMS-01  
**Taxonomy Version**: 0.1.0  
**Tasks Addressed**: P2-02 (Car Symptoms) & P2-03 (Motorcycle Symptoms)  
**Authors**: Mr. M.N.M. Rahman & Mr. J.A.M. Hasif  
**Review Status**: Complete  

---

## 1. Scope & Observability Principles

This mapping operationalizes the 23 pre-assistance symptom codes defined in the [Fault Taxonomy and Data Dictionary](schemas/data-dictionary.md). To prevent data leakage and unrealistic user assumptions, all symptoms are strictly evaluated from the **lay traveler's sensory perspective** prior to the arrival of roadside assistance:
* **No Diagnostic Equipment**: No OBD-II scanners, multimeters, or pressure gauges.
* **No Vehicle Disassembly**: No spark plug removal, air filter inspection, or component testing.
* **Sensory Modalities**: Auditory (clicking, grinding), visual (smoke, steam, warning lights, tyre deflation), tactile (vibration, steering pull, pedal feel), and olfactory (burning, fuel smells).

---

## 2. Comparative Symptom Mapping Matrix: Car vs. Motorcycle

| Symptom Code | Sensory Observation | Manifestation in Passenger Cars | Manifestation in Motorcycles / Scooters |
|---|---|---|---|
| `does_not_start` | Complete refusal to start engine | Key turned/push-button pressed; starter motor silent or failing to fire. | Ignition switch on, starter button/kickstarter pressed; zero ignition. |
| `weak_cranking` | Slow, sluggish engine turnover | Starter draws high current; engine rotates noticeably slower than normal. | Weak starter whine, or sluggish kickstarter recoil with weak engine turn. |
| `clicking_on_start` | Rapid or single solenoid click | Solenoid engages but insufficient battery voltage to crank the flywheel. | Rapid relay chatter under seat or near battery box; no starter rotation. |
| `dim_lights` | Unusually low illumination | Halogen/LED headlights visibly weak; cabin and dashboard lights flicker. | Headlight/taillight dim, brightening temporarily only with engine revs. |
| `electrical_accessories_fail` | Inoperative electronic components | Power windows, infotainment screen, horn, or windshield wipers dead. | Digital speedometer blank, horn inaudible, or turn signals failing to flash. |
| `intermittent_electrical_power` | Power cuts in and out | Radio/dash cuts off over bumps; sporadic engine hesitation. | Instrument cluster restarts randomly; headlamp cuts out over road bumps. |
| `warning_light` | Illuminated instrument cluster alert | Check Engine (MIL), Battery/Alternator, ABS, or Oil Pressure light on. | Engine warning light, ABS light, or FI (Fuel Injection) indicator flashing. |
| `loss_of_power` | Significant reduction in acceleration | Vehicle struggles on inclines; throttle response sluggish; limp-home mode. | Engine bogs down when opening throttle; unable to reach cruising speed. |
| `stalling` | Sudden engine shutdown | Engine cuts out at idle, stoplights, or when slowing down to halt. | Engine dies when clutch is pulled in or during idling at intersections. |
| `rough_running` | Uneven, shuddering engine cycle | Engine misfires; severe engine bay shaking; erratic tachometer needle. | Single-cylinder or twin-cylinder popping, sputtering, and jerking at idle. |
| `unusual_noise` | Abnormal acoustic signature | Metal knocking, squealing serpentine belt, or ticking lifters. | Loose chain slapping swingarm, tapping valve clearance, or dry bearing whine. |
| `vibration` | Excessive mechanical oscillation | Steering wheel shimmy, seat vibration at speed, or chassis shudder. | Severe handlebar buzz, footpeg vibration, or unstable wobble. |
| `high_temperature_indication` | Temperature gauge in red zone | Digital temperature bar maxed or red coolant temperature light lit. | Coolant warning light (liquid-cooled) or oil temperature alert (air-cooled). |
| `steam` | White vapor escaping vehicle | White steam billowing from radiator, grille, or expansion tank cap. | Steam from radiator/hoses (liquid-cooled bikes) or burning wash water. |
| `smoke` | Blue, black, or grey exhaust/engine smoke | Heavy smoke from tailpipe or under hood with burning smell. | Smoke trailing from exhaust pipe or burning oil from cylinder head fins. |
| `visible_leak` | Liquid pooling underneath | Green/orange coolant, dark engine oil, or red ATF on pavement. | Oil pooling under crankcase, fork oil running down stanchions, or fuel drip. |
| `tyre_pressure_loss` | Deflated or soft tyre | Low tyre pressure monitoring (TPMS) alert or visually sagging tyre sidewall. | Noticeable steering heaviness, rear-end swerving, or squishy tyre feel. |
| `visible_tyre_damage` | Exterior physical damage to tyre | Punctured tread, nail visible, sidewall bulge, or tread separation. | Sidewall tear, foreign object puncture, or bead de-seating from rim. |
| `poor_braking` | Decreased braking authority | Brake pedal sinks to floor, feels spongy, or vehicle pulls to one side. | Front brake lever pulls to grip; rear brake pedal requires excessive force. |
| `brake_noise` | Acoustic feedback during braking | High-pitched metallic squeal (wear indicator) or grinding noise. | Squealing disc brake pads or grinding drum brake shoes inside hub. |
| `low_fuel_indication` | Low fuel reserve warning | Low fuel warning lamp illuminated; needle at or below 'E'. | Reserve fuel light flashing, digital fuel gauge empty, or manual petcock on reserve. |
| `difficulty_shifting` | Gear lever resistance or refusal | Gear selector stiff, grinding gears on manual shift, or automatic stuck in park. | Foot shift lever jammed, hard false neutrals, or clutch drag preventing gear entry. |
| `drive_not_engaging` | Engine revs without vehicle propulsion | Transmission in 'D' or gear engaged; engine revs freely but car stationary. | CVT scooter belt snapped, final drive chain broken/derailed, or clutch burned out. |

---

## 3. Class-Specific Distribution & Distinguishing Rules

### 3.1 Car vs. Motorcycle Divergence Rules
1. **Cooling & Overheating (`cooling_overheating`)**:
   * *Cars*: Almost exclusively liquid-cooled with closed-loop expansion tanks. Steam and high temperature gauge readings indicate thermostat failure, water pump failure, or radiator fan seizure.
   * *Motorcycles*: Many smaller utility motorcycles and scooters in Sri Lanka are air-cooled or oil-cooled. On air-cooled motorcycles, `steam` is absent; overheating manifests as engine loss of power (`loss_of_power`), thermal seizure warning, or hot oil smells.
2. **Drivetrain & Transmission (`transmission_drivetrain`)**:
   * *Cars*: Complex manual multi-shaft or automatic planetary/CVT gearboxes. Symptoms usually relate to clutch hydraulic failure or selector linkage.
   * *Motorcycles*: Sequential manual dog-box transmissions or dry centrifugal CVT belts (in scooters). A snapped drive belt or derailed drive chain represents `drive_not_engaging` directly at the roadside.
3. **Starting Failures (`battery_starting`)**:
   * *Cars*: Starter motor cranking relies on heavy automotive batteries ($45\text{Ah}–70\text{Ah}$). `clicking_on_start` is the canonical low-voltage symptom.
   * *Motorcycles*: Small $3\text{Ah}–7\text{Ah}$ batteries with rapid parasitic discharge. If kickstart exists, weak battery may still allow kickstart on CDI systems, whereas EFI motorcycles refuse to start entirely.

---

## 4. Verification and Acceptance

* **Car Symptom Coverage (P2-02)**: Complete. All 23 symptoms map to discrete driver observations and distinct mechanical failure modes.
* **Motorcycle Symptom Coverage (P2-03)**: Complete. Accounted for scooter CVTs, chain drives, air-cooled engines, and manual kickstart nuances.
