import csv
import gzip
import hashlib
import json
import unittest
from collections import defaultdict
from pathlib import Path

import numpy as np

from .analysis import POLICIES, adjust_holm, family_effect

RESULTS = Path(__file__).with_name("results")


class PairedStatisticsTests(unittest.TestCase):
    def test_unequal_family_sizes_and_zero_differences(self):
        pairs = [("large", 1, 0)] * 10 + [("small", 0, 1), ("tie", 1, 1)]
        effect = family_effect(pairs, np.random.default_rng(8))
        self.assertEqual(effect["meanDifference"], 0)
        self.assertEqual((effect["wins"], effect["losses"], effect["ties"]), (1, 1, 1))
        self.assertEqual(effect["p"], 1)
        all_tied = family_effect([("a", 0, 0)], np.random.default_rng(8))
        self.assertEqual((all_tied["p"], all_tied["ci95"]), (1, [0, 0]))

    def test_holm_adjustment_is_monotone_in_raw_p(self):
        tests = {i: {"p": p, "wins": 5, "losses": 0, "meanDifference": 0.1}
                 for i, p in enumerate([0.50, 0.01, 0.012, 0.04])}
        adjust_holm(tests)
        np.testing.assert_allclose([t["adjustedP"] for t in tests.values()], [0.50, 0.04, 0.04, 0.08])
        self.assertEqual([t["supportsDirection"] for t in tests.values()], [False, True, True, False])


class PublishedEvidenceTests(unittest.TestCase):
    def test_held_out_cases_and_output_checksums(self):
        summary = json.loads((RESULTS / "summary.json").read_bytes())
        for name, digest in summary["provenance"]["outputSha256"].items():
            self.assertEqual(hashlib.sha256((RESULTS / name).read_bytes()).hexdigest(), digest, name)
        with (RESULTS / "cases.csv").open(newline="", encoding="utf-8") as f:
            cases = list(csv.DictReader(f))
        self.assertEqual(len(cases), len({c["recordId"] for c in cases}))
        labelled = [c for c in cases if c["fold"]]
        self.assertEqual(len(labelled), summary["classification"]["rows"])
        expected = {}
        for fold in summary["provenance"]["folds"]:
            for family in fold["heldOutFamilies"]:
                self.assertNotIn(family, expected)
                expected[family] = str(fold["fold"])
        self.assertEqual({c["familyId"] for c in labelled}, set(expected))
        self.assertTrue(all(c["fold"] == expected[c["familyId"]] for c in labelled))
        self.assertTrue(all(c["referenceService"] == "towing" and not c["prediction"] for c in cases if not c["fold"]))

    def test_every_offer_against_its_archived_provider_and_response(self):
        rows = defaultdict(list)
        with (RESULTS / "dispatch.csv").open(newline="", encoding="utf-8") as f:
            for row in csv.DictReader(f):
                rows[row["recordId"]].append(row)
        with (RESULTS / "cases.csv").open(newline="", encoding="utf-8") as f:
            self.assertEqual(set(rows), {c["recordId"] for c in csv.DictReader(f)})
        with gzip.open(RESULTS / "scenarios.jsonl.gz", "rt", encoding="utf-8") as f:
            for line in f:
                world = json.loads(line)
                policies = rows.pop(world["recordId"])
                self.assertCountEqual([r["policy"] for r in policies], POLICIES)
                providers = {p["_id"]: p for p in world["providers"]}
                for row in policies:
                    events = [event.split(":") for event in row["trace"].split("|") if event]
                    self.assertEqual(len(events), int(row["attempts"]))
                    self.assertLessEqual(len(events), min(3, int(row["eligible"])))
                    self.assertEqual(len({p for p, _ in events}), len(events))
                    self.assertEqual(row["firstOutcome"], events[0][1] if events else "no_candidate")
                    elapsed = 0
                    assigned = ""
                    suitable = False
                    for i, (pid, outcome) in enumerate(events):
                        p, response = providers[pid], world["responses"][pid]
                        available = p["status"] == "online" and p["activeJobs"] < p["workloadLimit"]
                        self.assertEqual(outcome, response["decision"] if available else "unavailable")
                        elapsed += 1 + (response["seconds"] if available else 0)
                        if outcome == "accepted":
                            self.assertEqual(i, len(events) - 1)
                            assigned = pid
                            required = world["requiredService"]
                            suitable = p["towing"] if required == "towing" else required in p["specialties"]
                            self.assertIn(world["criteria"]["vehicleType"], p["vehicleTypes"])
                    self.assertEqual(int(row["elapsedSeconds"]), elapsed)
                    self.assertEqual(row["assigned"], assigned)
                    self.assertEqual(int(row["success"]), int(suitable))
                    self.assertEqual(row["compatible"], str(int(suitable)) if assigned else "")
                    self.assertEqual(row["assignmentSeconds"], str(elapsed) if assigned else "")
                    self.assertEqual(bool(row["etaMinutes"]), bool(assigned))
        self.assertFalse(rows)
