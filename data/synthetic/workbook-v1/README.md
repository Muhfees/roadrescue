# Workbook v1 synthetic source

These are the three files supplied for RoadRescue on 2026-11-20. The workbook holds the draft category and symptom assumptions. The generator reads its `Mapping` and `Settings` sheets and samples reports with seed 42. The CSV contains 2,000 synthetic rows from 72 generated scenario families, eight per source label. All labels are unrated and the reviewer column is empty. The workbook's `Expert Scenarios` sheet contains a template and one example.

The original files are retained to reproduce the fixture for local development.

| File | SHA-256 as supplied |
| --- | --- |
| [Planning workbook](RoadRescue_Fault_Categories_Dataset_Plan.xlsx) | `008fe621acde531bbec3f5133a32e039f4ed4428ad7e43c685601713859c15d1` |
| [Generator](generate_fault_dataset.py) | `4b7142f2a91ce21625a55118b2602e869ddd330501cd0c1d9eb50bb814a4d00a` |
| [Synthetic CSV](fault_dataset.csv) | `cb666778f5d9fafd572e8332980f5609f44c79ad8faa6d91a8478c3aa25a7c3d` |

## Import to the Phase 2 schema

| Workbook label | Fault category code | Reference service |
| --- | --- | --- |
| C1 Battery / Starting | `battery_starting` | Undetermined |
| C2 Electrical | `electrical` | Undetermined |
| C3 Engine | `engine` | Undetermined |
| C4 Overheating / Cooling | `cooling_overheating` | Undetermined |
| C5 Tyre / Wheel | `tyre_wheel` | Undetermined |
| C6 Brake | `brake` | Undetermined |
| C7 Fuel / Delivery | `fuel_delivery` | Undetermined |
| C8 Transmission / Drivetrain | `transmission_drivetrain` | Undetermined |
| C9 Towing Required / Severe | Unresolved (`null`) | Towing |

- Map observations that have an equivalent in the [project data dictionary](../../schemas/data-dictionary.md). For example, starter clicking maps to two observations, warning types share a warning code, and a flat tyre maps to pressure loss. Collapse repeated codes within a row. Keep unsupported details in the original CSV.
- Map `<3` to `under_5_years` and `>12` to `10_plus_years`. The `3-7` and `8-12` bands cross Phase 2 boundaries and map to `unknown`.
- Preserve the source `scenario_id` as a namespaced family ID. Keep generator metadata, secondary labels and service flags outside model inputs. A reported collision is retained as service context. The compound `immobilised_unsafe` flag has no exact equivalent in the current schema.
- The current import retains 1,944 rows across all 72 families. It omits 56 rows with no supported symptoms, including 50 of the 140 C9 rows. The 90 retained C9 rows are towing fixtures. The remaining 1,854 rows across 64 families have a fault label for the comparison.

The workbook's symptom ratings and class shares are design assumptions. The generator samples symptoms from the assigned labels, including overlap and omission noise. It uses class-specific vehicle and age distributions and shared symptom patterns across its families. The comparison scores measure agreement with those assumptions and serve as engineering evidence that the pipeline runs. The workbook's `Confusion Pairs`, `Car vs Motorcycle`, and towing examples can inform the [mechanic review](../../templates/mechanic-review.md).

## Reproduce the CSV

From the repository root, set up the environment in the [ML experiment guide](../../../experiments/ml/README.md), then write to a separate file and compare hashes.

```powershell
$fixture = 'data/synthetic/workbook-v1'
$rebuilt = 'experiments/ml/runs/rebuilt-fault-dataset.csv'
New-Item -ItemType Directory -Force -Path 'experiments/ml/runs' | Out-Null
.\.venv\Scripts\python.exe "$fixture/generate_fault_dataset.py" "$fixture/RoadRescue_Fault_Categories_Dataset_Plan.xlsx" $rebuilt
Get-FileHash -Algorithm SHA256 -LiteralPath "$fixture/fault_dataset.csv", $rebuilt
```

This reproduced the supplied CSV byte for byte with Python 3.14.8 and openpyxl 3.1.5. The source script uses saved cell values for formula-driven class counts, so edits to the workbook need to be recalculated and saved before rerunning that script. [openpyxl workbook loading documentation](https://openpyxl.readthedocs.io/en/stable/api/openpyxl.reader.excel.html#openpyxl.reader.excel.load_workbook)
