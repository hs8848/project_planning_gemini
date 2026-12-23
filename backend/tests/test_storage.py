"""Unit tests for timestamped JSON project storage."""

import json
import time
from pathlib import Path

import pytest
from fastapi import HTTPException

from app.storage import ProjectStorage


def test_create_save_versions_and_load(tmp_path: Path) -> None:
    store = ProjectStorage(base_dir=tmp_path)
    p1 = store.create_project("Alpha Plan")
    assert p1.id == "alpha-plan"
    v1 = p1.version
    assert v1 is not None

    time.sleep(0.01)
    p1.name = "Alpha Plan Updated"
    p2 = store.save_project(p1)
    v2 = p2.version
    assert v2 != v1

    versions = store.list_versions("alpha-plan")
    assert len(versions) == 2

    loaded_v1 = store.load_project("alpha-plan", version=v1)
    assert loaded_v1.name == "Alpha Plan"

    loaded_latest = store.load_project("alpha-plan")
    assert loaded_latest.name == "Alpha Plan Updated"

    # Duplicate project name gets unique slug
    dup = store.create_project("Alpha Plan")
    assert dup.id == "alpha-plan-2"

    all_projects = store.list_projects()
    assert len(all_projects) == 2


def test_storage_error_cases(tmp_path: Path) -> None:
    store = ProjectStorage(base_dir=tmp_path)

    with pytest.raises(HTTPException) as exc1:
        store.create_project("   ")
    assert exc1.value.status_code == 400

    with pytest.raises(HTTPException) as exc2:
        store.load_project("missing")
    assert exc2.value.status_code == 404

    with pytest.raises(HTTPException) as exc3:
        store.list_versions("missing")
    assert exc3.value.status_code == 404

    p = store.create_project("Beta")
    with pytest.raises(HTTPException) as exc4:
        store.load_project(p.id, version="no-such-version")
    assert exc4.value.status_code == 404

    with pytest.raises(HTTPException) as exc5:
        store.import_project_json(b"{not valid json")
    assert exc5.value.status_code == 400


def test_import_project_json(tmp_path: Path) -> None:
    store = ProjectStorage(base_dir=tmp_path)
    payload = {
        "id": "imported-plan",
        "name": "Imported Plan",
        "createdAt": "04-Jan-27",
        "updatedAt": "04-Jan-27",
        "capacity": [],
        "estimates": [],
        "allocations": [],
    }
    imported = store.import_project_json(json.dumps(payload).encode("utf-8"))
    assert imported.id == "imported-plan"
    assert store.load_project("imported-plan").name == "Imported Plan"
