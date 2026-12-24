import math
from datetime import datetime, timedelta, timezone

import pandas as pd
import pytest
from fastapi.testclient import TestClient

import api


def _make_lap_telemetry(start_dt, count=110, speed_offset=0):
    rows = []
    for i in range(count):
        ts = (start_dt + timedelta(milliseconds=i * 250)).isoformat().replace("+00:00", "Z")
        rows.append(
            {
                "date": ts,
                "speed": 200 + speed_offset + (i % 50),
                "throttle": 100 if i % 4 != 0 else 40,
                "brake": 100 if i % 10 == 0 else 0,
                "n_gear": 4 + (i % 4),
            }
        )
    return rows


def _make_location(start_dt, count=60):
    pts = []
    for i in range(count):
        ts = (start_dt + timedelta(milliseconds=i * 450)).isoformat().replace("+00:00", "Z")
        angle = (i / count) * 2 * math.pi
        pts.append({"date": ts, "x": round(1000 * math.cos(angle), 1), "y": round(1000 * math.sin(angle), 1)})
    return pts


@pytest.fixture
def client(monkeypatch):
    races = [
        {"location": "Alpha", "session_key": 1001},
        {"location": "Beta", "session_key": 1002},
    ]

    t0 = datetime(2024, 3, 2, 15, 0, 0, tzinfo=timezone.utc)
    laps_by_session = {}
    cars_by_session = {}
    loc_by_session = {}

    for s_idx, sess in enumerate(races):
        key = sess["session_key"]
        for d_code, d_num in api.NUMBERS.items():
            laps = []
            cars = []
            locs = []
            for l_idx in range(2):
                start = t0 + timedelta(minutes=s_idx * 30 + (d_num % 2) * 10 + l_idx * 3)
                duration = 28.0 + l_idx * 0.5 + (0.2 if d_code == "PER" else 0.0)
                laps.append(
                    {
                        "lap_number": l_idx + 1,
                        "lap_duration": duration,
                        "date_start": start.isoformat().replace("+00:00", "Z"),
                        "is_pit_out_lap": False,
                    }
                )
                cars.extend(_make_lap_telemetry(start, count=110, speed_offset=10 if d_code == "VER" else 0))
                locs.extend(_make_location(start, count=60))
            laps_by_session[(key, d_num)] = laps
            cars_by_session[(key, d_num)] = cars
            loc_by_session[(key, d_num)] = locs

    def fake_fetch(query):
        if query == "sessions?year=2024&session_name=Qualifying":
            return races
        if query.startswith("laps?session_key="):
            parts = dict(p.split("=") for p in query.split("?")[1].split("&"))
            return laps_by_session[(int(parts["session_key"]), int(parts["driver_number"]))]
        if query.startswith("car_data?session_key="):
            parts = dict(p.split("=") for p in query.split("?")[1].split("&"))
            return cars_by_session[(int(parts["session_key"]), int(parts["driver_number"]))]
        if query.startswith("location?session_key="):
            parts = dict(p.split("=") for p in query.split("?")[1].split("&") if "=" in p)
            return loc_by_session[(int(parts["session_key"]), int(parts["driver_number"]))]
        raise AssertionError(f"Unexpected OpenF1 fetch query: {query}")

    fixture_rows = [
        {"mean_speed": 220.0, "full_throttle": 0.65, "driver": "VER", "race": "Alpha"},
        {"mean_speed": 222.0, "full_throttle": 0.67, "driver": "VER", "race": "Alpha"},
        {"mean_speed": 210.0, "full_throttle": 0.55, "driver": "PER", "race": "Alpha"},
        {"mean_speed": 212.0, "full_throttle": 0.57, "driver": "PER", "race": "Alpha"},
        {"mean_speed": 180.0, "full_throttle": 0.60, "driver": "VER", "race": "Beta"},
        {"mean_speed": 184.0, "full_throttle": 0.64, "driver": "VER", "race": "Beta"},
        {"mean_speed": 170.0, "full_throttle": 0.50, "driver": "PER", "race": "Beta"},
        {"mean_speed": 174.0, "full_throttle": 0.54, "driver": "PER", "race": "Beta"},
    ]
    fixture_df = pd.DataFrame(fixture_rows)

    monkeypatch.setattr(api, "fetch", fake_fetch)
    monkeypatch.setattr(api, "data", fixture_df)
    monkeypatch.setattr(api, "features", ["mean_speed", "full_throttle"])
    api.race_laps.cache_clear()
    api.predictions.cache_clear()
    api.feature_comparison.cache_clear()

    yield TestClient(api.app)

    api.race_laps.cache_clear()
    api.predictions.cache_clear()
    api.feature_comparison.cache_clear()


def test_races_endpoint(client):
    res = client.get("/api/races")
    assert res.status_code == 200
    assert res.json() == ["Alpha", "Beta"]


def test_race_info_and_404(client):
    res = client.get("/api/race/Alpha")
    assert res.status_code == 200
    body = res.json()
    assert len(body["VER"]) == 2
    assert len(body["PER"]) == 2
    assert body["VER"][0]["number"] == 1

    missing = client.get("/api/race/UnknownCircuit")
    assert missing.status_code == 404


def test_lap_payload_and_feature_comparison_excludes_current_race(client):
    res = client.get("/api/lap/Alpha/VER/0")
    assert res.status_code == 200
    body = res.json()

    for key in ("duration", "t", "speed", "throttle", "brake", "gear", "path", "guess", "features"):
        assert key in body

    assert len(body["speed"]) == len(body["t"])
    assert len(body["path"]) > 0
    probs = body["guess"]
    assert abs((probs["VER"] + probs["PER"]) - 1.0) < 1e-6

    # Beta mean_speed is (180 + 184 + 170 + 174) / 4 = 177.0
    # Beta VER centred mean_speed avg = ((180 - 177) + (184 - 177)) / 2 = +5.0
    # Beta PER centred mean_speed avg = ((170 - 177) + (174 - 177)) / 2 = -5.0
    train_avg = body["features"]["train_avg"]
    assert math.isclose(train_avg["VER"]["mean_speed"], 5.0, abs_tol=1e-6)
    assert math.isclose(train_avg["PER"]["mean_speed"], -5.0, abs_tol=1e-6)


def test_lap_out_of_range_returns_404(client):
    res = client.get("/api/lap/Alpha/VER/99")
    assert res.status_code == 404


def test_unknown_api_route_returns_404(client):
    res = client.get("/api/does-not-exist")
    assert res.status_code == 404


def test_root_serves_react_app(client, monkeypatch, tmp_path):
    (tmp_path / "index.html").write_text("<!doctype html><title>Apex ID</title>", encoding="utf-8")
    monkeypatch.setattr(api, "DIST_DIR", str(tmp_path))

    res = client.get("/")
    assert res.status_code == 200
    assert "text/html" in res.headers["content-type"]
    assert "Apex ID" in res.text


def test_fetch_creates_missing_cache_dir(monkeypatch, tmp_path):
    cache_dir = tmp_path / "missing_cache"
    assert not cache_dir.exists()

    calls = []

    class DummyResponse:
        status_code = 200
        headers = {}

        def raise_for_status(self):
            return None

        def json(self):
            return [{"ok": True}]

    def fake_get(url, timeout=60):
        calls.append(url)
        return DummyResponse()

    monkeypatch.setattr(api, "CACHE_DIR", str(cache_dir))
    monkeypatch.setattr(api, "_last_fetch_time", 0.0)
    monkeypatch.setattr(api.time, "sleep", lambda _: None)
    monkeypatch.setattr(api.requests, "get", fake_get)

    first = api.fetch("sessions?year=2024&session_name=Qualifying")
    assert cache_dir.is_dir()
    assert first == [{"ok": True}]
    assert len(calls) == 1

    second = api.fetch("sessions?year=2024&session_name=Qualifying")
    assert second == [{"ok": True}]
    assert len(calls) == 1


def test_fetch_retries_on_429_and_raises_503(monkeypatch, tmp_path):
    cache_dir = tmp_path / "retry_cache"
    monkeypatch.setattr(api, "CACHE_DIR", str(cache_dir))
    monkeypatch.setattr(api, "_last_fetch_time", 0.0)
    sleeps = []
    monkeypatch.setattr(api.time, "sleep", lambda s: sleeps.append(s))

    attempts = {"count": 0}

    class Response429:
        status_code = 429
        headers = {}

    class ResponseOK:
        status_code = 200
        headers = {}

        def raise_for_status(self):
            return None

        def json(self):
            return [{"recovered": True}]

    def fake_get_recover(url, timeout=60):
        attempts["count"] += 1
        if attempts["count"] < 3:
            return Response429()
        return ResponseOK()

    monkeypatch.setattr(api.requests, "get", fake_get_recover)
    result = api.fetch("laps?session_key=1&driver_number=1")
    assert result == [{"recovered": True}]
    assert attempts["count"] == 3
    assert any(s > 0 for s in sleeps)

    always_429 = {"count": 0}

    def fake_get_fail(url, timeout=60):
        always_429["count"] += 1
        return Response429()

    monkeypatch.setattr(api.requests, "get", fake_get_fail)
    with pytest.raises(api.HTTPException) as exc_info:
        api.fetch("laps?session_key=2&driver_number=1")
    assert exc_info.value.status_code == 503
    assert "OpenF1" in exc_info.value.detail
    assert always_429["count"] == api.MAX_RETRIES
