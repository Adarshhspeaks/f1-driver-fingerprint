"""Guess the driver (teammates) from one lap of F1 telemetry.
Install: pip install requests pandas scikit-learn matplotlib
Run:     python f1_fingerprint.py
"""
import json
import os
import time

import matplotlib.pyplot as plt
import pandas as pd
import requests
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score, balanced_accuracy_score, confusion_matrix
from sklearn.model_selection import LeaveOneGroupOut, cross_val_predict

YEAR = 2024
DRIVERS = ["VER", "PER"]
NUMBERS = {"VER": 1, "PER": 11}
API = "https://api.openf1.org/v1/"

os.makedirs("cache", exist_ok=True)


def fetch(query):
    """Download from OpenF1 once, then reuse the saved copy."""
    safe = "".join(c if c.isalnum() else "_" for c in query)
    path = os.path.join("cache", safe + ".json")
    if os.path.exists(path):
        with open(path) as f:
            return json.load(f)
    for attempt in range(5):
        time.sleep(2.1)  # free limit: 30 requests per minute
        response = requests.get(API + query, timeout=60)
        if response.status_code != 429:
            break
        time.sleep(30)
    response.raise_for_status()
    result = response.json()
    with open(path, "w") as f:
        json.dump(result, f)
    return result


def lap_features(tel):
    """Turn one lap of telemetry into a few numbers."""
    throttle = tel["throttle"]
    brake = tel["brake"] > 0
    return {
        "full_throttle": (throttle >= 98).mean(),
        "part_throttle": ((throttle > 5) & (throttle < 98)).mean(),
        "coasting": ((throttle <= 5) & ~brake).mean(),
        "braking": brake.mean(),
        "brake_presses": (brake.astype(int).diff() == 1).sum(),
        "min_speed": tel["speed"].min(),
        "mean_speed": tel["speed"].mean(),
        "max_speed": tel["speed"].max(),
        "mean_rpm": tel["rpm"].mean(),
        "gear_changes": (tel["n_gear"].diff().fillna(0) != 0).sum(),
    }


rows = []
for session in fetch(f"sessions?year={YEAR}&session_name=Qualifying"):
    key = session["session_key"]
    race = session["location"]
    try:
        print(f"Loading {race}...")
        laps, cars = {}, {}
        for driver in DRIVERS:
            query = f"session_key={key}&driver_number={NUMBERS[driver]}"
            laps[driver] = [lap for lap in fetch("laps?" + query)
                            if lap["lap_duration"] and lap["date_start"]
                            and not lap["is_pit_out_lap"]]
            tel = pd.DataFrame(fetch("car_data?" + query))
            tel["date"] = pd.to_datetime(tel["date"], format="ISO8601")
            cars[driver] = tel.sort_values("date")
        best = min(lap["lap_duration"] for d in DRIVERS for lap in laps[d])
        for driver in DRIVERS:
            for lap in laps[driver]:
                if lap["lap_duration"] > best * 1.07:  # skip slow laps
                    continue
                begin = pd.to_datetime(lap["date_start"], format="ISO8601")
                end = begin + pd.Timedelta(seconds=lap["lap_duration"])
                date = cars[driver]["date"]
                tel = cars[driver][(date >= begin) & (date < end)]
                if len(tel) < 100:
                    continue
                row = lap_features(tel)
                row.update(driver=driver, race=race)
                rows.append(row)
    except Exception as error:
        print(f"Skipped {race}: {error}")

data = pd.DataFrame(rows)
if data.empty or data["race"].nunique() < 2:
    raise SystemExit("Not enough data. Check your internet and run again.")
print(data.groupby(["race", "driver"]).size())

features = [c for c in data.columns if c not in ("driver", "race")]
# Every track is different, so compare each lap with that session's average
X = data[features] - data.groupby("race")[features].transform("mean")
y = data["driver"]

# Each round: train on all races but one, test on the unseen race
model = RandomForestClassifier(n_estimators=300, min_samples_leaf=3, class_weight="balanced",
                               random_state=42)
pred = cross_val_predict(model, X, y, groups=data["race"], cv=LeaveOneGroupOut())

print(f"\nLaps: {len(data)}")
print(f"Accuracy on unseen races: {accuracy_score(y, pred):.1%}")
print(f"Balanced accuracy (coin flip = 50%): {balanced_accuracy_score(y, pred):.1%}")
print(f"Baseline (always guess one driver): {y.value_counts(normalize=True).max():.1%}")
print(pd.DataFrame(confusion_matrix(y, pred, labels=DRIVERS),
                   index=[f"true {d}" for d in DRIVERS],
                   columns=[f"guess {d}" for d in DRIVERS]))

model.fit(X, y)
pd.Series(model.feature_importances_, index=features).sort_values().plot.barh()
plt.title(f"What separates {DRIVERS[0]} from {DRIVERS[1]}")
plt.tight_layout()
plt.savefig("feature_importance.png", dpi=150)
data.to_csv("laps.csv", index=False)
print("Saved feature_importance.png and laps.csv")
