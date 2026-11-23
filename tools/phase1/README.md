# Reproduce Phase 1 technical checks

From the repository root, use a Python virtual environment and install `tools/phase1/requirements.txt`. Run:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r tools/phase1/requirements.txt
.\.venv\Scripts\python.exe tools/phase1/validate_phase1.py
```

The validator reads the saved diagram-render evidence and verifies its source hash. To regenerate diagrams after a design change, make Playwright available to Node, install its Chromium browser (or set `PHASE1_BROWSER_PATH` to an installed Chrome/Edge executable), then run `node tools/phase1/render_diagrams.mjs` first. The renderer loads pinned Mermaid 11.12.2 from jsDelivr. Generated SVG/PNG files and the gallery work offline. The [official Mermaid usage documentation](https://mermaid.js.org/config/usage.html) describes the parse/render API used here.

`update_tracker.mjs --preview` backs up and renders the original tracker in ignored `tmp/phase1/`. The one-time update without that flag requires passing validation and updates the specific 23 November review entries. It uses the documented `@oai/artifact-tool` package and deliberately refuses to overwrite a populated log row. It is not a general-purpose progress calculator or a source of approval evidence.

The checker uses OpenAPI schema examples and a requirement mapping check, not application runtime tests. Actual runtime cases remain in the verification matrix for later implementation phases.
