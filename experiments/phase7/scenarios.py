"""Generate synthetic, paired potential outcomes independent of the required service."""
import math
import random

PROVIDER_SEED = 7301
PICKUP = {"latitude": 8.75, "longitude": 80.49}


def service_base(rng):
    arc = 30 * math.sqrt(rng.random()) / 6371
    bearing = rng.uniform(0, 2 * math.pi)
    lat = math.radians(PICKUP["latitude"])
    lon = math.radians(PICKUP["longitude"])
    end_lat = math.asin(math.sin(lat) * math.cos(arc)
                        + math.cos(lat) * math.sin(arc) * math.cos(bearing))
    end_lon = lon + math.atan2(math.sin(bearing) * math.sin(arc) * math.cos(lat),
                               math.cos(arc) - math.sin(lat) * math.sin(end_lat))
    return {"latitude": math.degrees(end_lat), "longitude": math.degrees(end_lon)}


def snapshot(rng, capacity):
    return {
        "status": rng.choices(["online", "busy", "offline"], weights=[70, 15, 15])[0],
        "activeJobs": rng.randint(0, capacity),
    }


def make_scenario(case, categories):
    # Per-record streams keep the world reproducible when one case is replayed in isolation.
    rng = random.Random(f"{PROVIDER_SEED}/{case['recordId']}")
    providers, previous, responses = [], {}, {}
    for i in range(rng.choice([4, 12, 24])):
        provider_id = f"p{i + 1:02d}"
        capacity = rng.randint(1, 3)
        old = snapshot(rng, capacity)
        current = snapshot(rng, capacity) if rng.random() < 0.25 else old
        previous[provider_id] = old
        providers.append({
            "_id": provider_id, "displayName": provider_id,
            "vehicleTypes": rng.choices([["car"], ["motorcycle"], ["car", "motorcycle"]],
                                        weights=[35, 30, 35])[0],
            "specialties": rng.sample(categories, rng.randint(1, 4)), "towing": rng.random() < 0.35,
            "approvalStatus": "approved" if rng.random() < 0.95 else "pending",
            "serviceLocationConsent": rng.random() < 0.90, "workloadLimit": capacity, **current,
            "ratingAverage": rng.uniform(3, 5), "ratingCount": 1,
            "serviceRadiusKm": rng.choice([10, 25, 40]), "serviceBase": service_base(rng),
        })
        decision = rng.choices(["expired", "declined", "accepted"], weights=[10, 15, 75])[0]
        seconds = 90 if decision == "expired" else rng.randint(5, 60)
        responses[provider_id] = {"decision": decision, "seconds": seconds}
    return {
        "recordId": case["recordId"], "pickup": PICKUP,
        "criteria": {"vehicleType": case["vehicleType"], "category": case["prediction"] or "towing",
                     "maxRadiusKm": 25},
        "requiredService": case["referenceService"], "providers": providers,
        "previous": previous, "responses": responses,
    }
