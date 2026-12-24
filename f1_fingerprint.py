"""Guess the driver (teammates) from one lap of F1 telemetry.
Install: pip install fastf1 pandas scikit-learn matplotlib
Run:     python f1_fingerprint.py
"""
import os

import fastf1
import matplotlib.pyplot as plt
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score, balanced_accuracy_score, confusion_matrix
from sklearn.model_selection import LeaveOneGroupOut, cross_val_predict

YEAR = 2024
DRIVERS = ["VER", "PER"]
RACES = ["Bahrain", "Saudi Arabia", "Australia", "Japan", "Miami",
         "Spain", "Austria", "Great Britain", "Hungary", "Italy",
         "Singapore", "Abu Dhabi"]

os.makedirs("cache", exist_ok=True)
fastf1.Cache.enable_cache("cache")


def lap_features(tel):
    """Turn one lap of telemetry into a few numbers."""
    throttle = tel["Throttle"]
    brake = tel["Brake"].astype(bool)
    return {
        "full_throttle": (throttle >= 98).mean(),
        "part_throttle": ((throttle > 5) & (throttle < 98)).mean(),
        "coasting": ((throttle <= 5) & ~brake).mean(),
        "braking": brake.mean(),
        "brake_presses": (brake.astype(int).diff() == 1).sum(),
        "min_speed": tel["Speed"].min(),
        "mean_speed": tel["Speed"].mean(),
        "max_speed": tel["Speed"].max(),
        "mean_rpm": tel["RPM"].mean(),
        "gear_changes": (tel["nGear"].diff().fillna(0) != 0).sum(),
    }


rows = []
for race in RACES:
    try:
        session = fastf1.get_session(YEAR, race, "Q")
        session.load(weather=False)
        for driver in DRIVERS:
            laps = session.laps.pick_drivers(driver).pick_wo_box().pick_quicklaps()
            for _, lap in laps.iterlaps():
                row = lap_features(lap.get_car_data())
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
