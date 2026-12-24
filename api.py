import json, os, threading, time
from functools import lru_cache

import pandas as pd
import requests
from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from sklearn.ensemble import RandomForestClassifier

API = "https://api.openf1.org/v1/"
NUMBERS = {"VER": 1, "PER": 11}
DIST_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "web", "dist")
CACHE_DIR = "cache"
MIN_REQUEST_INTERVAL = 2.1  # <= ~28.5/min and < 3/sec
MAX_RETRIES = 5
_fetch_lock = threading.Lock()
_last_fetch_time = 0.0
app = FastAPI()
data = pd.read_csv("laps.csv")
features = [c for c in data.columns if c not in ("driver", "race")]


def fetch(query):
    """Cached OpenF1 fetch with directory creation, rate limiting, and 429 retries."""
    global _last_fetch_time
    path = os.path.join(CACHE_DIR, "".join(c if c.isalnum() else "_" for c in query) + ".json")
    if os.path.exists(path):
        with open(path) as f:
            return json.load(f)

    with _fetch_lock:
        if os.path.exists(path):
            with open(path) as f:
                return json.load(f)

        last_error = None
        for attempt in range(MAX_RETRIES):
            wait = MIN_REQUEST_INTERVAL - (time.monotonic() - _last_fetch_time)
            if wait > 0:
                time.sleep(wait)
            try:
                _last_fetch_time = time.monotonic()
                response = requests.get(API + query, timeout=60)
            except requests.RequestException as exc:
                last_error = exc
                time.sleep(min(30.0, 2.0 ** attempt))
                continue

            if response.status_code == 429:
                last_error = f"HTTP 429 (attempt {attempt + 1}/{MAX_RETRIES})"
                retry_after = response.headers.get("Retry-After")
                if retry_after and retry_after.isdigit():
                    time.sleep(min(30.0, float(retry_after)))
                else:
                    time.sleep(min(30.0, 2.0 ** attempt))
                continue

            try:
                response.raise_for_status()
                result = response.json()
            except (requests.RequestException, ValueError) as exc:
                last_error = exc
                break

            os.makedirs(CACHE_DIR, exist_ok=True)
            with open(path, "w") as f:
                json.dump(result, f)
            return result

    raise HTTPException(
        status_code=503,
        detail=f"Upstream OpenF1 telemetry API is temporarily unavailable ({last_error}). Please try again.",
    )


def stamp(values):
    return pd.to_datetime(values, format="ISO8601")


@lru_cache
def race_laps(race):
    """Rebuild the laps in the same order as laps.csv."""
    keys = {s["location"]: s["session_key"]
            for s in fetch("sessions?year=2024&session_name=Qualifying")}
    if race not in set(data.race) or race not in keys:
        raise HTTPException(404, "Unknown race")
    key, laps, cars = keys[race], {}, {}
    for d, n in NUMBERS.items():
        query = f"session_key={key}&driver_number={n}"
        laps[d] = [l for l in fetch("laps?" + query)
                   if l["lap_duration"] and l["date_start"] and not l["is_pit_out_lap"]]
        cars[d] = pd.DataFrame(fetch("car_data?" + query))
        cars[d]["date"] = stamp(cars[d]["date"])
        cars[d] = cars[d].sort_values("date")
    best = min(l["lap_duration"] for d in NUMBERS for l in laps[d])
    out = {}
    for d in NUMBERS:
        out[d] = []
        for l in laps[d]:
            begin = stamp(l["date_start"])
            end = begin + pd.Timedelta(seconds=l["lap_duration"])
            tel = cars[d][(cars[d].date >= begin) & (cars[d].date < end)]
            if l["lap_duration"] <= best * 1.07 and len(tel) >= 100:
                out[d].append({"lap": l, "tel": tel, "key": key, "begin": begin, "end": end})
    return out


@lru_cache
def predictions(race):
    """Train without this race, then predict its laps."""
    centred = data[features] - data.groupby("race")[features].transform("mean")
    train = data.race != race
    model = RandomForestClassifier(n_estimators=300, min_samples_leaf=3,
                                   class_weight="balanced", random_state=42)
    model.fit(centred[train], data.driver[train])
    probs = model.predict_proba(centred[~train])
    rows = data[~train]
    return {d: [dict(zip(model.classes_, map(float, p)))
                for p, name in zip(probs, rows.driver) if name == d] for d in NUMBERS}


@lru_cache
def feature_comparison(race):
    """Centred features for this race's laps and training-race averages per driver."""
    centred = data[features] - data.groupby("race")[features].transform("mean")
    train = data.race != race
    train_avg = {
        d: {f: float(v) for f, v in centred[train & (data.driver == d)][features].mean().items()}
        for d in NUMBERS
    }
    race_rows = centred[~train][features]
    race_drivers = data.loc[~train, "driver"]
    laps_by_driver = {
        d: [
            {f: float(v) for f, v in row.items()}
            for (_, row), name in zip(race_rows.iterrows(), race_drivers)
            if name == d
        ]
        for d in NUMBERS
    }
    return {"train_avg": train_avg, "laps": laps_by_driver}


@app.get("/")
def home():
    index_path = os.path.join(DIST_DIR, "index.html")
    if not os.path.isfile(index_path):
        raise HTTPException(503, "Frontend build not found. Run 'npm run build' in web/.")
    return FileResponse(index_path)


@app.get("/api/races")
def races():
    return list(data.race.unique())


@app.get("/api/race/{race}")
def race_info(race: str):
    return {d: [{"number": x["lap"]["lap_number"], "time": x["lap"]["lap_duration"]} for x in v]
            for d, v in race_laps(race).items()}


@app.get("/api/lap/{race}/{driver}/{i}")
def lap(race: str, driver: str, i: int):
    laps = race_laps(race).get(driver, [])
    if not 0 <= i < len(laps):
        raise HTTPException(404, "Unknown lap")
    x = laps[i]
    fmt = "%Y-%m-%dT%H:%M:%S.%f"
    path = fetch(f"location?session_key={x['key']}&driver_number={NUMBERS[driver]}"
                 f"&date>{x['begin'].strftime(fmt)}&date<{x['end'].strftime(fmt)}")
    tel = x["tel"]
    seconds = lambda dates: [(t - x["begin"]).total_seconds() for t in dates]
    return {
        "duration": x["lap"]["lap_duration"],
        "t": seconds(tel.date),
        "speed": tel.speed.tolist(), "throttle": tel.throttle.tolist(),
        "brake": tel.brake.tolist(), "gear": tel.n_gear.tolist(),
        "path": [[s, p["x"], p["y"]] for s, p in zip(seconds(stamp([p["date"] for p in path])), path)],
        "guess": predictions(race)[driver][i],
        "features": {
            "lap": feature_comparison(race)["laps"][driver][i],
            "train_avg": feature_comparison(race)["train_avg"],
        },
    }


_assets_dir = os.path.join(DIST_DIR, "assets")
if os.path.isdir(_assets_dir):
    app.mount("/assets", StaticFiles(directory=_assets_dir), name="assets")


@app.get("/{full_path:path}")
def spa_fallback(full_path: str):
    if full_path == "api" or full_path.startswith("api/"):
        raise HTTPException(404, "Not found")
    dist_real = os.path.realpath(DIST_DIR)
    candidate = os.path.realpath(os.path.join(dist_real, full_path))
    if candidate.startswith(dist_real + os.sep) and os.path.isfile(candidate):
        return FileResponse(candidate)
    index_path = os.path.join(DIST_DIR, "index.html")
    if os.path.isfile(index_path):
        return FileResponse(index_path)
    raise HTTPException(404, "Not found")
