"""Read-only comparison against the pre-update tracker backup."""
import json
from pathlib import Path

from openpyxl import load_workbook

root = Path(__file__).resolve().parents[2]
before = load_workbook(root / "tmp/phase1/tracker-before.xlsx")
after_path = root / "outputs/roadrescue-project-tracker/RoadRescue_Project_Tracker.xlsx"
after = load_workbook(after_path)
cached = load_workbook(after_path, data_only=True)
allowed = {
    "Overview": {"A24"},
    "Task checklist": {*(f"I{r}" for r in range(9, 18)), "H13", "K13", "H14", "L14"},
    "Progress log": {f"{c}{r}" for c in "ABCDEFGH" for r in range(13, 17)},
    "24-week timeline": set(),
}
assert before.sheetnames == after.sheetnames, "Sheet order changed"
changes = []
errors = []
for name in before.sheetnames:
    old, new = before[name], after[name]
    if old.freeze_panes != new.freeze_panes:
        errors.append(f"{name}: freeze panes changed")
    if {t.name: t.ref for t in old.tables.values()} != {t.name: t.ref for t in new.tables.values()}:
        errors.append(f"{name}: table ranges changed")
    if str(old.merged_cells) != str(new.merged_cells):
        errors.append(f"{name}: merged ranges changed")
    if len(old.data_validations.dataValidation) != len(new.data_validations.dataValidation):
        errors.append(f"{name}: validation count changed")
    if len(old.conditional_formatting) != len(new.conditional_formatting):
        errors.append(f"{name}: conditional-format ranges changed")
    for row in old:
        for cell in row:
            other = new[cell.coordinate]
            if cell.value != other.value:
                changes.append(f"{name}!{cell.coordinate}")
                if cell.coordinate not in allowed[name]:
                    errors.append(f"Unexpected value/formula change: {name}!{cell.coordinate}")
    if name == "24-week timeline":
        for row in old:
            for cell in row:
                other = new[cell.coordinate]
                for component in ("font", "fill", "border", "alignment", "number_format"):
                    if str(getattr(cell, component)) != str(getattr(other, component)):
                        errors.append(f"Timeline style differs: {cell.coordinate}/{component}")
assert cached["Overview"]["B5"].value == 13
assert cached["Overview"]["B6"].value == 72
assert cached["Overview"]["E12"].value == 7
assert cached["Overview"]["F12"].value == 12
assert after["Task checklist"]["H13"].value == "Done"
assert after["Task checklist"]["H14"].value == "In progress"
assert after["Task checklist"]["K13"].value.strftime("%Y-%m-%d") == "2026-11-23"
print(json.dumps({"changed_cells": len(changes), "errors": errors[:30], "error_count": len(errors), "cached_totals": "13/72 overall; 7/12 Phase 1"}, indent=2))
if errors:
    raise SystemExit(1)
