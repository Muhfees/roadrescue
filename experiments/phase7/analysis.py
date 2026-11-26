"""Paired family-level inference and request-level operational summaries."""
from collections import Counter, defaultdict
from statistics import mean

import matplotlib
import numpy as np
from scipy.stats import binomtest
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix

matplotlib.use("Agg")
from matplotlib import pyplot as plt
from matplotlib.ticker import PercentFormatter

POLICIES = ("full", "nearest", "without_fault", "stale")
BOOTSTRAP_SEED = 7302
RESAMPLES = 10_000


def classification_scores(cases, categories):
    labelled = [c for c in cases if c["fold"] is not None]
    truth = [c["referenceService"] for c in labelled]
    scores = {}
    for model in ("prediction", "majority"):
        predictions = [c[model] for c in labelled]
        by_class = classification_report(truth, predictions, labels=categories,
                                         output_dict=True, zero_division=0)
        scores[model] = {
            "accuracy": accuracy_score(truth, predictions), "macroF1": by_class["macro avg"]["f1-score"],
            "perClass": {name: by_class[name] for name in categories},
            "confusionMatrix": confusion_matrix(truth, predictions, labels=categories).tolist(),
        }
    return {"labelsInMatrixOrder": categories, "rows": len(labelled),
            "families": len({c["familyId"] for c in labelled}),
            "testRowsWithTrainingVector": sum(c["seenVector"] for c in labelled), "models": scores}


def summarize_policy(rows):
    accepted = [r for r in rows if r["assigned"] is not None]
    offers = sum(r["attempts"] for r in rows)
    suitable = sum(r["success"] for r in rows)
    outcomes = Counter()
    for row in rows:
        for event in row["trace"].split("|"):
            if event:
                outcomes[event.split(":")[1]] += 1
    return {
        "requests": len(rows), "assigned": len(accepted), "suitable": suitable, "offers": offers,
        "emptySearches": sum(r["eligible"] == 0 for r in rows),
        "exhaustedSearches": sum(r["eligible"] > 0 and r["assigned"] is None for r in rows),
        "offerOutcomes": dict(outcomes), "acceptedUnsuitable": len(accepted) - suitable,
        "compatibilityRate": suitable / len(accepted) if accepted else None,
        "successRate": suitable / len(rows),
        "failedOfferRate": (offers - suitable) / offers if offers else None,
        "meanAssignmentSeconds": mean(r["assignmentSeconds"] for r in accepted) if accepted else None,
        "meanEtaMinutes": mean(r["etaMinutes"] for r in accepted) if accepted else None,
    }


def family_effect(pairs, rng):
    # Summing integer differences first makes ties exact even when group sizes differ.
    by_family = defaultdict(list)
    for family, left, right in pairs:
        by_family[family].append(int(left) - int(right))
    if not by_family:
        raise ValueError("No paired cases for a primary endpoint")
    differences = np.array([mean(by_family[key]) for key in sorted(by_family)])
    wins, losses = int(sum(differences > 0)), int(sum(differences < 0))
    resampled = rng.choice(differences, size=(RESAMPLES, len(differences)), replace=True).mean(axis=1)
    return {
        "requests": len(pairs), "families": len(by_family), "wins": wins, "losses": losses,
        "ties": len(by_family) - wins - losses, "meanDifference": float(differences.mean()),
        "ci95": np.quantile(resampled, [0.025, 0.975]).tolist(),
        "p": binomtest(wins, wins + losses, 0.5).pvalue if wins + losses else 1.0,
    }


def adjust_holm(tests):
    previous = 0.0
    for index, test in enumerate(sorted(tests.values(), key=lambda t: t["p"])):
        previous = max(previous, min(1.0, (len(tests) - index) * test["p"]))
        test["adjustedP"] = previous
        test["supportsDirection"] = bool(previous < .05 and test["wins"] > test["losses"]
                                         and test["meanDifference"] > 0)


def analyze(cases, dispatch_rows, categories):
    expected_ids = {c["recordId"] for c in cases}
    by_id = defaultdict(dict)
    for row in dispatch_rows:
        policies = by_id[row["recordId"]]
        if row["policy"] in policies:
            raise ValueError("Duplicate policy result for " + row["recordId"])
        policies[row["policy"]] = row
    if set(by_id) != expected_ids or any(set(p) != set(POLICIES) for p in by_id.values()):
        raise ValueError("Incomplete paired replay")

    comparisons = {name: [] for name in ("H1", "H2", "H3", "H4")}
    proximity_pairs = []
    for case in cases:
        family = case["familyId"]
        full, near, no_fault, stale = (by_id[case["recordId"]][key] for key in POLICIES)
        if case["fold"] is not None:
            truth = case["referenceService"]
            comparisons["H1"].append((family, case["prediction"] == truth, case["majority"] == truth))
            if full["assigned"] and no_fault["assigned"]:
                comparisons["H2"].append((family, full["compatible"], no_fault["compatible"]))
            if full["assigned"] and near["assigned"]:
                proximity_pairs.append((full["compatible"], near["compatible"]))
        if full["attempts"] and stale["attempts"]:
            comparisons["H3"].append((family, stale["firstOutcome"] != "accepted", full["firstOutcome"] != "accepted"))
        comparisons["H4"].append((family, full["success"], near["success"]))

    rng = np.random.default_rng(BOOTSTRAP_SEED)
    tests = {key: family_effect(pairs, rng) for key, pairs in comparisons.items()}
    adjust_holm(tests)
    operational, joint_time, strata = {}, {}, {}
    for policy in POLICIES:
        rows = [by_id[c["recordId"]][policy] for c in cases]
        operational[policy] = summarize_policy(rows)
        groups = defaultdict(list)
        for case, row in zip(cases, rows, strict=True):
            groups[case["stratum"]].append(row)
        strata[policy] = {key: summarize_policy(group) for key, group in sorted(groups.items())}
        if policy != "full":
            pairs = [(p["full"], p[policy]) for p in by_id.values() if p["full"]["assigned"] and p[policy]["assigned"]]
            joint_time[policy] = {"jointAssignments": len(pairs)}
            for field in ("assignmentSeconds", "etaMinutes"):
                joint_time[policy][field + "FullMinusComparator"] = mean(a[field] - b[field] for a, b in pairs) if pairs else None
    return {
        "classification": classification_scores(cases, categories), "hypotheses": tests,
        "policies": operational, "byConfidenceAndTow": strata, "pairedTimeDifferences": joint_time,
        "h2ProximityCheck": {"jointLabelledAssignments": len(proximity_pairs),
                             "fullCompatibility": mean(a for a, b in proximity_pairs) if proximity_pairs else None,
                             "nearestCompatibility": mean(b for a, b in proximity_pairs) if proximity_pairs else None},
    }


def plot_results(result, path):
    fig, (effects, rates) = plt.subplots(1, 2, figsize=(11, 4.5), layout="constrained")
    for axis in (effects, rates):
        axis.spines[["top", "right", "left"]].set_visible(False)
        axis.tick_params(axis="y", length=0)
        axis.grid(axis="x", color="#dae0df", linewidth=0.7)
        axis.set_axisbelow(True)
    effects.axvline(0, color="#666666", linewidth=0.8)
    for y, test in enumerate(result["hypotheses"].values()):
        low, high = test["ci95"]
        effects.hlines(y, low * 100, high * 100, color="#164f45", linewidth=2)
        effects.plot(test["meanDifference"] * 100, y, "o", color="#164f45")
    effects.set_yticks(range(4), ["H1  Classification", "H2  Fault information", "H3  Live availability", "H4  Overall match"])
    effects.set_ylim(3.6, -0.6)
    effects.set_xlabel("Improvement (percentage points)")
    effects.set_title("Paired effects and 95% family intervals", fontsize=12)
    values = [result["policies"][p]["successRate"] for p in POLICIES]
    bars = rates.barh(range(4), values, height=0.5, color=["#164f45", "#6d8592", "#6d8592", "#6d8592"])
    rates.bar_label(bars, labels=[f"{v:.1%}" for v in values], padding=4)
    rates.set_yticks(range(4), ["Full", "Nearest available", "Without fault", "Stale availability"])
    rates.invert_yaxis()
    rates.set_xlim(0, 1)
    rates.xaxis.set_major_formatter(PercentFormatter(1))
    rates.set_xlabel("Suitable assignments / all requests")
    rates.set_title("Successful matching by policy", fontsize=12)
    fig.suptitle("RoadRescue  |  Synthetic controlled comparison", fontsize=15, fontweight="bold")
    fig.savefig(path, dpi=160)
    plt.close(fig)
