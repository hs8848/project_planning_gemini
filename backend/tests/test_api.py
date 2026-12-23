"""API integration tests using FastAPI TestClient."""

import json
from pathlib import Path

from fastapi.testclient import TestClient

from app.auth import clear_sessions
from app.main import app, get_storage
from app.storage import ProjectStorage


def _client_with_tmp_storage(tmp_path: Path) -> tuple[TestClient, dict[str, str]]:
    clear_sessions()
    tmp_store = ProjectStorage(base_dir=tmp_path)
    app.dependency_overrides[get_storage] = lambda: tmp_store
    client = TestClient(app)

    login_res = client.post("/api/auth/login", json={"userId": "user", "password": "password"})
    assert login_res.status_code == 200
    token = login_res.json()["token"]
    return client, {"Authorization": f"Bearer {token}"}


def teardown_function() -> None:
    app.dependency_overrides.clear()
    clear_sessions()


def test_health_and_auth_flow(tmp_path: Path) -> None:
    client, headers = _client_with_tmp_storage(tmp_path)
    assert client.get("/api/health").status_code == 200
    assert client.get("/api/projects").status_code == 401
    assert client.get("/api/projects", headers=headers).status_code == 200
    assert client.post("/api/auth/logout", headers=headers).status_code == 200
    assert client.get("/api/projects", headers=headers).status_code == 401


def test_project_crud_upload_export_import(tmp_path: Path) -> None:
    client, headers = _client_with_tmp_storage(tmp_path)

    create_res = client.post("/api/projects", json={"name": "Q1 Release"}, headers=headers)
    assert create_res.status_code == 201
    proj = create_res.json()
    pid = proj["id"]

    # Upload capacity CSV
    cap_csv = (
        "Sprint,Sprint Start Date,Sprint End Date,BA SP,Dev SP,QA SP\n"
        "1,04-Jan-27,15-Jan-27,3,5,3\n"
    ).encode("utf-8")
    cap_res = client.post(
        f"/api/projects/{pid}/capacity/upload",
        files={"file": ("capacity.csv", cap_csv, "text/csv")},
        headers=headers,
    )
    assert cap_res.status_code == 200
    assert len(cap_res.json()["sprints"]) == 26
    assert cap_res.json()["extendedCount"] == 25

    # Upload estimates CSV
    est_csv = (
        "Stream,Feature ID,Feature,BA SP,Dev SP,QA SP,Total Effort Estimate\n"
        "Equities,10001,Trade UI,2,3,1,6\n"
    ).encode("utf-8")
    est_res = client.post(
        f"/api/projects/{pid}/estimates/upload",
        files={"file": ("estimates.csv", est_csv, "text/csv")},
        headers=headers,
    )
    assert est_res.status_code == 200
    assert len(est_res.json()["estimates"]) == 1

    # Save updated project
    loaded = client.get(f"/api/projects/{pid}", headers=headers).json()
    mismatch = client.put("/api/projects/wrong-id", json=loaded, headers=headers)
    assert mismatch.status_code == 400
    save_res = client.put(f"/api/projects/{pid}", json=loaded, headers=headers)
    assert save_res.status_code == 200

    # Versions list & get specific version
    versions = client.get(f"/api/projects/{pid}/versions", headers=headers).json()
    assert len(versions) >= 3
    v_res = client.get(f"/api/projects/{pid}/versions/{versions[0]['version']}", headers=headers)
    assert v_res.status_code == 200

    # Export & import
    export_res = client.get(f"/api/projects/{pid}/export", headers=headers)
    assert export_res.status_code == 200
    exported_data = json.loads(export_res.text)
    assert exported_data["id"] == pid

    imp_res = client.post(
        "/api/projects/import",
        files={"file": ("plan.json", export_res.content, "application/json")},
        headers=headers,
    )
    assert imp_res.status_code == 200
    assert imp_res.json()["id"] == pid
