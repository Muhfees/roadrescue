# Fault classifier pipeline check

This local experiment imports the [workbook v1 synthetic CSV](../../data/synthetic/workbook-v1/README.md), validates it against the Phase 2 schema, and compares a majority-class baseline, logistic regression, a decision tree and a random forest. It uses vehicle type, age band and reported symptom codes as inputs.

From the repository root on Windows, with Python 3.14 as tested:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r experiments/ml/requirements.txt
.\.venv\Scripts\python.exe -m experiments.ml.workbook_experiment
```

The run writes `fault-bundle.json` and `comparison.json` to `experiments/ml/runs/workbook-v1/`. Use `--output-dir` to keep another run in a separate folder. The report identifies the source and bundle checksums, library versions, input features, model parameters, exclusions, class counts and family assignments. It includes accuracy, macro F1, per-class precision and recall, and confusion matrices. Matrix rows are reference labels and columns are predictions, both in `categoryOrder`.

The [saved comparison](runs/workbook-v1/comparison.json) and [input bundle](runs/workbook-v1/fault-bundle.json) document the synthetic run referenced in the project tracker.

The comparison takes the first holdout from a four-fold stratified group split with all eight classes represented in both partitions. The split is decided before fitting, and all four models use the same rows. Family IDs are disjoint. The shared generator can produce identical observations in different families, so the report also counts held-out rows whose encoded observations occur in training. [StratifiedGroupKFold documentation](https://scikit-learn.org/stable/modules/generated/sklearn.model_selection.StratifiedGroupKFold.html)

Use these results for pipeline checks. The [research comparison](../../data/dataset-design.md#phase-3-handoff) needs reviewed and versioned cases, with independently authored or observed cases for an evaluation beyond the generator's assumptions.
