# RoadRescue data

Start with the [Phase 2 dataset design](dataset-design.md). Version `0.1.0` is a draft. The synthetic sources support pipeline checks while expert and observed case collection remain pending.

## Directory contents

- [Data dictionary](schemas/data-dictionary.md) and [dataset schema](schemas/fault-dataset.schema.json) define the fault categories, symptom codes, missing values and labelling fields.
- [Synthetic fixture](synthetic/phase-2-fixtures.json) provides fictional reports for schema and pipeline checks. Each record is explicitly marked `synthetic`.
- [Workbook v1 synthetic source](synthetic/workbook-v1/README.md) preserves the supplied planning workbook, generator and 2,000-row CSV with their provenance and conversion rules. Run the [ML pipeline check](../experiments/ml/README.md) to prepare a compatible bundle and compare models.
- [Expert-specified scenarios](expert-specified/README.md) describes how to add permitted, de-identified examples and preserve their provenance.
- [Mechanic review](templates/mechanic-review.md) and [scenario collection](templates/scenario-collection.md) are blank forms for use under the approved study process.

## Validate a bundle

From the repository root, install `jsonschema` in your development environment and run:

```powershell
python -m pip install jsonschema
python data/schemas/validate_dataset.py data/synthetic/phase-2-fixtures.json
```

The validator checks the [Draft 2020-12 schema](https://json-schema.org/draft/2020-12), date format, record ID uniqueness within a bundle, and consistency of source labels. It accepts other bundle paths as arguments. Permission references, label quality, and shared families across bundles require review.

## Provenance and permissions

Each bundle records its source kind, source reference, creation date and method, versions, permission reference, permitted uses, and transformations. For generated data, document the generator or method, parameters, and random seed where applicable. Link a completed review with an anonymized reference. Verify permission for storage, research use, and any redistribution before committing material.

## Handling rules

- Do not commit personal or confidential information, signed consent forms, credentials, or identifiable location traces. Collect and use study data only under the applicable permissions and consent.
- Keep sensitive or restricted research material in approved, access-controlled storage. The ignored `data/private/` path can prevent accidental staging of local working copies. Use the approved storage controls to protect those records.
- Share only material that has been approved for the intended audience. Remove identifiers where required, and assess whether indirect identifiers or precise locations could re-identify someone.
- Keep the data dictionary and provenance records current when data is created, revised, or transformed.
