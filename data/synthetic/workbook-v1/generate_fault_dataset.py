"""
RoadRescue synthetic fault dataset generator.
Reads the S/M/W Mapping and Settings from the planning workbook and writes fault_dataset.csv.
ALL rows are synthetic (source = synthetic). Do not report results on them as real-world performance.
Usage: python generate_fault_dataset.py [workbook.xlsx] [output.csv]
"""
import sys, random, csv
from collections import defaultdict
from openpyxl import load_workbook

WB = sys.argv[1] if len(sys.argv) > 1 else "RoadRescue_Fault_Categories_Dataset_Plan.xlsx"
OUT = sys.argv[2] if len(sys.argv) > 2 else "fault_dataset.csv"
SEED = 42
CREATED = "2026-11-20"
N_SCEN_PER_CLASS = 8          # 9 x 8 = 72 base scenarios (plan: 40-80)
OVERLAP_PROB = 0.10           # share of rows that borrow symptoms from a confusable class
MEMBER_PROB = 0.80            # chance each member of a symptom group appears when the group fires

rng = random.Random(SEED)

FEATURES = ["vehicle_type","vehicle_age_group","start_behavior","lights_dim","electrical_accessories_fail",
 "intermittent_power","warning_battery","warning_check_engine","warning_temperature","warning_brake","warning_oil",
 "temp_gauge_high","steam_visible","smoke_type","burning_smell","fuel_smell","fuel_low_or_empty","fluid_leak_type",
 "stalling","loss_of_power","rough_running","abnormal_engine_noise","flat_tyre","tyre_pressure_loss",
 "tyre_visible_damage","vibration","steering_pull","poor_braking","spongy_or_hard_pedal_lever","brake_noise",
 "gear_difficulty","clutch_slipping","grinding_gear_or_chain_noise","accident_damage","immobilised_unsafe",
 "fuel_added_recently"]
BASELINE = {"start_behavior":"starts_normally","smoke_type":"none","fluid_leak_type":"none","vibration":"none"}
CATS = ["C%d" % i for i in range(1, 10)]

# Mapping row label -> (members, mode). member = (feature, value); value 1 for binary features.
G = {
 "clicks_only / cranks_slowly": ([("start_behavior","clicks_only"),("start_behavior","cranks_slowly")], "one"),
 "no_sound on start": ([("start_behavior","no_sound")], "all"),
 "cranks_no_start": ([("start_behavior","cranks_no_start")], "all"),
 "lights_dim": ([("lights_dim",1)], "all"),
 "electrical_accessories_fail": ([("electrical_accessories_fail",1)], "all"),
 "intermittent_power": ([("intermittent_power",1)], "all"),
 "warning_battery": ([("warning_battery",1)], "all"),
 "warning_check_engine": ([("warning_check_engine",1)], "all"),
 "warning_temperature, temp_gauge_high": ([("warning_temperature",1),("temp_gauge_high",1)], "some"),
 "steam_visible, coolant leak": ([("steam_visible",1),("fluid_leak_type","coolant")], "some"),
 "smoke white": ([("smoke_type","white")], "all"),
 "smoke black / blue": ([("smoke_type","black"),("smoke_type","blue")], "one"),
 "burning smell": ([("burning_smell",1)], "all"),
 "fuel_smell, fuel leak": ([("fuel_smell",1),("fluid_leak_type","fuel")], "some"),
 "fuel_low_or_empty": ([("fuel_low_or_empty",1)], "all"),
 "stalling": ([("stalling",1)], "all"),
 "loss_of_power": ([("loss_of_power",1)], "all"),
 "rough_running": ([("rough_running",1)], "all"),
 "abnormal_engine_noise": ([("abnormal_engine_noise",1)], "all"),
 "flat_tyre, pressure_loss, visible_damage": ([("flat_tyre",1),("tyre_pressure_loss",1),("tyre_visible_damage",1)], "some"),
 "vibration (wheel/steering)": ([("vibration","VIB")], "all"),
 "steering_pull": ([("steering_pull",1)], "all"),
 "poor_braking, spongy pedal": ([("poor_braking",1),("spongy_or_hard_pedal_lever",1)], "some"),
 "warning_brake, brake_noise, brake fluid leak": ([("warning_brake",1),("brake_noise",1),("fluid_leak_type","brake_fluid")], "some"),
 "gear_difficulty, clutch_slipping, grinding": ([("gear_difficulty",1),("clutch_slipping",1),("grinding_gear_or_chain_noise",1)], "some"),
 "accident_damage, immobilised_unsafe": ([("accident_damage",1),("immobilised_unsafe",1)], "some"),
}
# Extra groups NOT in the Mapping sheet (my additions; see README note). prob per class index 1..9.
EXTRA = {
 "warning_oil": ([("warning_oil",1)], "all", {3:0.25}),
 "oil leak": ([("fluid_leak_type","oil")], "all", {3:0.15}),
 "fuel_added_recently": ([("fuel_added_recently",1)], "all", {7:0.35, 3:0.10}),
}
EXTRA_BG = {"warning_oil":0.02, "oil leak":0.01, "fuel_added_recently":0.05}
COOLING = {"warning_temperature, temp_gauge_high","steam_visible, coolant leak","smoke white"}
LIGHTS = {"warning_battery","warning_check_engine"}
VIB_BY_CLASS = {5:["wheel_area","steering_wheel"], 3:["whole_vehicle"], 6:["steering_wheel"]}
PAIRS = {1:[2],2:[1],3:[7,4],4:[3],5:[6],6:[5,9],7:[3],9:[6]}
P_MOTO = {1:.5,2:.45,3:.45,4:.25,5:.55,6:.4,7:.5,8:.45,9:.4}
AGES = ["<3","3-7","8-12",">12"]
AGE_W = {1:[.10,.25,.30,.35]}; AGE_DEFAULT = [.20,.35,.30,.15]

# ---- read workbook ----
wb = load_workbook(WB, data_only=True)
st = wb["Settings"]
P = {"S": st["B5"].value, "M": st["B6"].value, "W": st["B7"].value, "": st["B8"].value}
NOISE_LO, NOISE_HI = st["B9"].value, st["B10"].value
class_rows = [int(st.cell(16 + i, 4).value) for i in range(9)]
mp = wb["Mapping"]
prob = {}   # (group, class_idx) -> probability
for r in range(5, 5 + len(G)):
    label = mp.cell(r, 1).value
    assert label in G, f"Unknown mapping row: {label}"
    for c in range(1, 10):
        rating = mp.cell(r, c + 1).value or ""
        prob[(label, c)] = P[rating]
for name, (_, _, d) in EXTRA.items():
    for c in range(1, 10):
        prob[(name, c)] = d.get(c, EXTRA_BG[name])
GROUPS = dict(G); GROUPS.update({k: (v[0], v[1]) for k, v in EXTRA.items()})
S_GROUPS = {c: [g for g in G if prob[(g, c)] >= P["S"]] for c in range(1, 10)}

def fire(group, c, moto, forced=False, scale=1.0):
    p = prob[(group, c)] * scale
    if moto:
        if group in COOLING: p *= 0.4
        if group in LIGHTS: p *= 0.6
    return forced or rng.random() < p

def apply_group(group, c, assign):
    members, mode = GROUPS[group]
    if mode == "one":
        chosen = [rng.choice(members)]
    elif mode == "all":
        chosen = list(members)
    else:
        chosen = [m for m in members if rng.random() < MEMBER_PROB] or [rng.choice(members)]
    for f, v in chosen:
        if v == "VIB":
            v = rng.choice(VIB_BY_CLASS.get(c, ["steering_wheel","wheel_area","whole_vehicle"]))
        assign[f].append(v)

def make_row(c, scen, noise):
    moto = scen["moto"]
    assign = defaultdict(list)
    anchors = set(scen["anchors"])
    for g in GROUPS:
        if fire(g, c, moto, forced=(g in anchors)):
            apply_group(g, c, assign)
    secondary = ""
    if c in PAIRS and rng.random() < OVERLAP_PROB:
        partner = rng.choice(PAIRS[c]); secondary = "C%d" % partner
        for g in GROUPS:
            if fire(g, partner, moto, scale=0.6):
                apply_group(g, partner, assign)
    row = {}
    for f in FEATURES:
        if f == "vehicle_type": row[f] = "motorcycle" if moto else "car"
        elif f == "vehicle_age_group": row[f] = rng.choices(AGES, AGE_W.get(c, AGE_DEFAULT))[0]
        elif f in BASELINE:
            row[f] = rng.choice(assign[f]) if assign[f] else BASELINE[f]
        else:
            row[f] = 1 if assign[f] else 0
    # reporting noise: drop reported symptoms
    for f in FEATURES:
        if f in ("vehicle_type", "vehicle_age_group"): continue
        if f in BASELINE:
            if row[f] != BASELINE[f] and rng.random() < noise: row[f] = BASELINE[f]
        elif row[f] == 1 and rng.random() < noise:
            row[f] = 0
    n_sym = sum(1 for f in FEATURES if f not in ("vehicle_type","vehicle_age_group")
                and row[f] != BASELINE.get(f, 0))
    return row, secondary, n_sym

# ---- build scenarios and rows ----
records = []
for c in range(1, 10):
    total = class_rows[c - 1]
    scens = []
    for k in range(N_SCEN_PER_CLASS):
        pool = S_GROUPS[c]
        n_anchor = min(len(pool), rng.choice([1, 2]))
        scens.append({"id": "SC-C%d-%02d" % (c, k + 1), "moto": rng.random() < P_MOTO[c],
                      "anchors": rng.sample(pool, n_anchor) if pool else [],
                      "w": rng.uniform(0.6, 1.4)})
    wsum = sum(s["w"] for s in scens)
    counts = [int(total * s["w"] / wsum) for s in scens]
    for i in range(total - sum(counts)): counts[i % len(counts)] += 1
    for s, n in zip(scens, counts):
        for _ in range(n):
            noise = rng.uniform(NOISE_LO, NOISE_HI)
            row, sec, n_sym = make_row(c, s, noise)
            row.update({"label": "C%d" % c, "secondary_label": sec, "source": "synthetic",
                        "label_confidence": "unrated", "validated_by": "",
                        "scenario_id": s["id"], "created_at": CREATED})
            records.append(row)

rng.shuffle(records)
cols = ["record_id"] + FEATURES + ["label","secondary_label","source","label_confidence","validated_by","scenario_id","created_at"]
with open(OUT, "w", newline="") as fh:
    w = csv.DictWriter(fh, fieldnames=cols); w.writeheader()
    for i, r in enumerate(records, 1):
        r["record_id"] = "RR-%06d" % i; w.writerow(r)
print(f"wrote {len(records)} rows to {OUT}")
