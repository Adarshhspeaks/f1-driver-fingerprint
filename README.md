# F1 Driver Fingerprint (Apex ID)

[![CI](https://github.com/Adarshhspeaks/f1-driver-fingerprint/actions/workflows/ci.yml/badge.svg)](https://github.com/Adarshhspeaks/f1-driver-fingerprint/actions/workflows/ci.yml)

**Live Demo:** [https://f1-driver-fingerprint.onrender.com/](https://f1-driver-fingerprint.onrender.com/)

> Note: Hosted on a free Render instance that sleeps when idle, so the first load can be slow while the server wakes up.

Can a machine learning model tell Max Verstappen (`VER`) from Sergio Pérez (`PER`) using only one qualifying lap of 2024 telemetry?

This project pairs a Python telemetry/ML pipeline (`f1_fingerprint.py` + FastAPI `api.py`) with a broadcast-style React replay dashboard (`web/`).

![Broadcast Telemetry Replay demo showing Verstappen and Pérez racing around Sakhir with live timing gap, radial speed dials, gear, throttle and brake telemetry, followed by the AI driver fingerprint verdict and feature comparison](docs/demo.gif)

## Screenshots

### Home — Cinematic 3D Circuit Hero
Full-screen hero with tilted 3D-style circuit built from real 2024 path data, chasing `VER`/`PER` cars with long trails, live telemetry ticker, scroll story, and mystery-lap teaser.

![Home Cinematic Hero](docs/home.png)

### Broadcast Telemetry Replay
Timing tower with path-based live gap, glowing circuit replay with overlapping marker separation and fading trails, and synced live HUD (`speed`, `gear`, `throttle`, discrete `ON`/`OFF` `brake`).

![Broadcast Telemetry Replay](docs/replay.png)

### AI Verdict & Feature Comparison
Unseen-circuit prediction with confidence meter (`Low confidence` below 60%), training-race feature comparison bars (descriptive comparison, not the model's exact decision path), and interactive telemetry charts.

![AI Verdict and Feature Comparison](docs/ai-verdict.png)

### You vs AI (10-Round Blind Game)
Blind qualifying telemetry with driver name, team colours, and lap time hidden. Guess `VER` or `PER`, then compare your score against the model.

![You vs AI Blind Telemetry Challenge](docs/you-vs-ai.png)

### Model Report
Leave-One-Race-Out evaluation metrics, confusion matrix, and limitations.

![Model Report](docs/model-report.png)

## Architecture

```text
f1-driver-fingerprint/
├── f1_fingerprint.py   # Fetches OpenF1 data, builds laps.csv, evaluates model
├── api.py              # FastAPI backend (/api/*) + serves built web/dist app
├── laps.csv            # 260 clean 2024 qualifying laps (10 features + driver + race)
├── requirements.txt    # Python dependencies
├── tests/
│   └── test_api.py     # Fixture-based pytest suite (no network calls)
├── .github/workflows/
│   └── ci.yml          # Runs pytest and web npm run build on push/PR
└── web/                # Vite + React frontend
    ├── src/
    │   ├── Navbar.jsx
    │   ├── Hero.jsx
    │   ├── RoundPicker.jsx
    │   ├── TimingTower.jsx
    │   ├── Track.jsx
    │   ├── Hud.jsx
    │   ├── ReplayControls.jsx
    │   ├── Chart.jsx
    │   ├── SpeedDeltaChart.jsx
    │   ├── Verdict.jsx
    │   ├── YouVsAi.jsx
    │   ├── ModelReport.jsx
    │   ├── HowItWorks.jsx
    │   ├── telemetry.js
    │   └── style.css
    └── dist/           # Built static bundle served by api.py
```

## Run Locally

### 1. Install dependencies

```bash
pip install -r requirements.txt
cd web
npm install
npm run build
cd ..
```

### 2. Run the app (single server)

`api.py` serves both `/api/*` and the built React app from `web/dist`:

```bash
python -m uvicorn api:app --reload
```

Open `http://127.0.0.1:8000`.

### 3. Development mode (hot reload)

In two terminals:

```bash
# Terminal 1 (project root)
python -m uvicorn api:app --reload

# Terminal 2 (web/)
cd web
npm run dev
```

Open the URL Vite prints (typically `http://localhost:5173/`). Vite proxies `/api` requests to `http://127.0.0.1:8000`.

### 4. Run tests

```bash
pip install pytest httpx
pytest -v
```

### 5. Re-run the offline model script

```bash
python f1_fingerprint.py
```

## Method

- **Data**: 2024 Qualifying telemetry from the OpenF1 API (`speed`, `throttle`, `brake`, `rpm`, `n_gear`, and `location`) for `VER` (#1) and `PER` (#11). Pit-out laps and laps slower than 107% of session best are filtered out, leaving **260 laps** across **24 circuits**.
- **Features**: 10 per-lap summary features — `full_throttle`, `part_throttle`, `coasting`, `braking`, `brake_presses`, `min_speed`, `mean_speed`, `max_speed`, `mean_rpm`, and `gear_changes` — centered by subtracting each circuit's mean to reduce track-specific differences.
- **Model**: `RandomForestClassifier(n_estimators=300, min_samples_leaf=3, class_weight="balanced", random_state=42)`.
- **Validation**: Leave-One-Race-Out cross-validation (`LeaveOneGroupOut`), so every circuit is predicted by a model trained strictly on the other 23 circuits.

## Results

| Metric | Value |
| --- | --- |
| Qualifying laps | **260** |
| Accuracy on unseen races | **73.5%** |
| Balanced accuracy | **73.3%** |
| Majority-class baseline | **56.2%** |

### Confusion Matrix (Leave-One-Race-Out)

| Actual \ Predicted | VER | PER | Summary |
| --- | --- | --- | --- |
| **VER (146)** | **109** | 37 | 109 right · 37 wrong |
| **PER (114)** | 32 | **82** | 82 right · 32 wrong |

## Limitations

- Telemetry reflects more than driving style alone: **pace differences, car setup choices, track evolution, and traffic** can all shift throttle, braking, RPM, and speed distributions.
- Feature comparison bars shown in the UI are a descriptive comparison against each driver's average on training races only (excluding the current circuit), **not** the Random Forest's exact decision path.
