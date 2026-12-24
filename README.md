# F1 Driver Fingerprint

Can a model tell Verstappen and Pérez apart from one qualifying lap of telemetry (2024)?

## Run
    pip install -r requirements.txt
    python f1_fingerprint.py

## Method
- Data: OpenF1 API (speed, throttle, brake, RPM, gear)
- Model: Random Forest
- Test: leave one race out, so each race is predicted by a model that never trained on it
- Features are compared with the race average to reduce track differences

## Output
Accuracy and balanced accuracy, `feature_importance.png`, `laps.csv`

## Results
Add your numbers after running.

## Limits
Differences can come from pace, car setup or parts, not only driving style.
