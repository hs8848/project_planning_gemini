"""Timestamped JSON file persistence for projects under data/projects/<project_id>/."""

from __future__ import annotations

import json
import re
from datetime import datetime
from pathlib import Path

from fastapi import HTTPException

from app.csv_parser import format_date
from app.models import ProjectData, ProjectSummary, ProjectVersionSummary

DEFAULT_DATA_DIR = Path(__file__).resolve().parent.parent.parent / "data" / "projects"


def _slugify(name: str) -> str:
    slug = re.sub(r"[^a-zA-Z0-9]+", "-", name.strip().lower()).strip("-")
    return slug or "project"


def _timestamp_version() -> str:
    return datetime.now().strftime("%Y%m%d_%H%M%S_%f")[:19]


def _display_saved_at(version: str) -> str:
    try:
        dt = datetime.strptime(version[:15], "%Y%m%d_%H%M%S")
        return f"{dt.strftime('%d-%b-%y')} {dt.strftime('%H:%M:%S')}"
    except ValueError:
        return version


class ProjectStorage:
    """Manages timestamped JSON versions of projects on disk."""

    def __init__(self, base_dir: Path | None = None) -> None:
        self.base_dir = Path(base_dir) if base_dir else DEFAULT_DATA_DIR
        self.base_dir.mkdir(parents=True, exist_ok=True)

    def _project_dir(self, project_id: str) -> Path:
        safe_id = _slugify(project_id)
        return self.base_dir / safe_id

    def create_project(self, name: str) -> ProjectData:
        """Create a new project directory and persist its initial timestamped JSON."""
        clean_name = name.strip()
        if not clean_name:
            raise HTTPException(status_code=400, detail="Project name cannot be empty")

        base_id = _slugify(clean_name)
        project_id = base_id
        counter = 2
        while (self.base_dir / project_id).exists():
            project_id = f"{base_id}-{counter}"
            counter += 1

        now_str = format_date(datetime.now().date())
        project = ProjectData(
            id=project_id,
            name=clean_name,
            createdAt=now_str,
            updatedAt=now_str,
            capacity=[],
            estimates=[],
            allocations=[],
        )
        return self.save_project(project)

    def save_project(self, project: ProjectData) -> ProjectData:
        """Save a new timestamped JSON version for the project."""
        proj_dir = self._project_dir(project.id)
        proj_dir.mkdir(parents=True, exist_ok=True)

        version = _timestamp_version()
        file_path = proj_dir / f"{version}.json"
        while file_path.exists():
            version = f"{version}_1"
            file_path = proj_dir / f"{version}.json"

        project.updated_at = format_date(datetime.now().date())
        project.version = version

        payload = project.model_dump(by_alias=True)
        file_path.write_text(json.dumps(payload, indent=2), encoding="utf-8")
        return project

    def list_versions(self, project_id: str) -> list[ProjectVersionSummary]:
        proj_dir = self._project_dir(project_id)
        if not proj_dir.exists():
            raise HTTPException(status_code=404, detail=f"Project '{project_id}' not found")

        json_files = sorted(proj_dir.glob("*.json"), key=lambda p: p.stem, reverse=True)
        return [
            ProjectVersionSummary(
                version=p.stem,
                savedAt=_display_saved_at(p.stem),
                fileName=p.name,
            )
            for p in json_files
        ]

    def load_project(self, project_id: str, version: str | None = None) -> ProjectData:
        proj_dir = self._project_dir(project_id)
        if not proj_dir.exists():
            raise HTTPException(status_code=404, detail=f"Project '{project_id}' not found")

        if version:
            target = proj_dir / f"{version}.json"
            if not target.exists():
                raise HTTPException(
                    status_code=404,
                    detail=f"Version '{version}' not found for project '{project_id}'",
                )
        else:
            json_files = sorted(proj_dir.glob("*.json"), key=lambda p: p.stem, reverse=True)
            if not json_files:
                raise HTTPException(status_code=404, detail=f"No saved versions for project '{project_id}'")
            target = json_files[0]

        raw = json.loads(target.read_text(encoding="utf-8"))
        raw["version"] = target.stem
        return ProjectData.model_validate(raw)

    def list_projects(self) -> list[ProjectSummary]:
        summaries: list[ProjectSummary] = []
        if not self.base_dir.exists():
            return summaries

        for child in sorted(self.base_dir.iterdir()):
            if not child.is_dir():
                continue
            json_files = sorted(child.glob("*.json"), key=lambda p: p.stem, reverse=True)
            if not json_files:
                continue
            latest_file = json_files[0]
            try:
                raw = json.loads(latest_file.read_text(encoding="utf-8"))
            except (json.JSONDecodeError, OSError):
                continue

            versions = [
                ProjectVersionSummary(
                    version=p.stem,
                    savedAt=_display_saved_at(p.stem),
                    fileName=p.name,
                )
                for p in json_files
            ]
            summaries.append(
                ProjectSummary(
                    id=raw.get("id", child.name),
                    name=raw.get("name", child.name),
                    createdAt=raw.get("createdAt", ""),
                    updatedAt=raw.get("updatedAt", ""),
                    latestVersion=latest_file.stem,
                    versionCount=len(versions),
                    versions=versions,
                )
            )

        summaries.sort(key=lambda s: s.latest_version, reverse=True)
        return summaries

    def import_project_json(self, content: bytes) -> ProjectData:
        """Import an uploaded JSON snapshot and save it as a new version."""
        try:
            raw = json.loads(content.decode("utf-8"))
            project = ProjectData.model_validate(raw)
        except Exception as exc:
            raise HTTPException(status_code=400, detail=f"Invalid project JSON file: {exc}") from exc
        return self.save_project(project)
