"""FastAPI application entry point for the Project Planning backend."""

from __future__ import annotations

import json
from fastapi import Depends, FastAPI, File, Header, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response

from app.auth import authenticate, logout, verify_token
from app.csv_parser import parse_capacity_csv, parse_estimates_csv
from app.models import (
    CapacityUploadResponse,
    CreateProjectRequest,
    EstimatesUploadResponse,
    LoginRequest,
    LoginResponse,
    ProjectData,
    ProjectSummary,
    ProjectVersionSummary,
)
from app.storage import ProjectStorage

app = FastAPI(title="Project Planning API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

storage = ProjectStorage()


def get_storage() -> ProjectStorage:
    return storage


@app.get("/api/health")
def health_check() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/api/auth/login", response_model=LoginResponse)
def login_endpoint(payload: LoginRequest) -> LoginResponse:
    token = authenticate(payload.user_id, payload.password)
    return LoginResponse(token=token, userId=payload.user_id)


@app.post("/api/auth/logout")
def logout_endpoint(authorization: str | None = Header(default=None)) -> dict[str, str]:
    token = authorization.removeprefix("Bearer ").strip() if authorization else None
    logout(token)
    return {"status": "logged_out"}


@app.get("/api/projects", response_model=list[ProjectSummary])
def list_projects(
    _user: str = Depends(verify_token),
    store: ProjectStorage = Depends(get_storage),
) -> list[ProjectSummary]:
    return store.list_projects()


@app.post("/api/projects", response_model=ProjectData, status_code=201)
def create_project(
    payload: CreateProjectRequest,
    _user: str = Depends(verify_token),
    store: ProjectStorage = Depends(get_storage),
) -> ProjectData:
    return store.create_project(payload.name)


@app.get("/api/projects/{project_id}", response_model=ProjectData)
def get_project(
    project_id: str,
    _user: str = Depends(verify_token),
    store: ProjectStorage = Depends(get_storage),
) -> ProjectData:
    return store.load_project(project_id)


@app.get("/api/projects/{project_id}/versions", response_model=list[ProjectVersionSummary])
def list_project_versions(
    project_id: str,
    _user: str = Depends(verify_token),
    store: ProjectStorage = Depends(get_storage),
) -> list[ProjectVersionSummary]:
    return store.list_versions(project_id)


@app.get("/api/projects/{project_id}/versions/{version}", response_model=ProjectData)
def get_project_version(
    project_id: str,
    version: str,
    _user: str = Depends(verify_token),
    store: ProjectStorage = Depends(get_storage),
) -> ProjectData:
    return store.load_project(project_id, version=version)


@app.put("/api/projects/{project_id}", response_model=ProjectData)
def save_project(
    project_id: str,
    payload: ProjectData,
    _user: str = Depends(verify_token),
    store: ProjectStorage = Depends(get_storage),
) -> ProjectData:
    if payload.id != project_id:
        raise HTTPException(status_code=400, detail="Project ID in path and body must match")
    return store.save_project(payload)


@app.post("/api/projects/import", response_model=ProjectData)
async def import_project(
    file: UploadFile = File(...),
    _user: str = Depends(verify_token),
    store: ProjectStorage = Depends(get_storage),
) -> ProjectData:
    content = await file.read()
    return store.import_project_json(content)


@app.get("/api/projects/{project_id}/export")
def export_project(
    project_id: str,
    _user: str = Depends(verify_token),
    store: ProjectStorage = Depends(get_storage),
) -> Response:
    project = store.load_project(project_id)
    body = json.dumps(project.model_dump(by_alias=True), indent=2)
    filename = f"{project.id}_{project.version or 'latest'}.json"
    return Response(
        content=body,
        media_type="application/json",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@app.post("/api/projects/{project_id}/capacity/upload", response_model=CapacityUploadResponse)
async def upload_capacity_csv(
    project_id: str,
    file: UploadFile = File(...),
    _user: str = Depends(verify_token),
    store: ProjectStorage = Depends(get_storage),
) -> CapacityUploadResponse:
    content = await file.read()
    sprints, extended_count, skipped = parse_capacity_csv(content)
    project = store.load_project(project_id)
    project.capacity = sprints
    store.save_project(project)
    return CapacityUploadResponse(
        sprints=sprints,
        extendedCount=extended_count,
        skippedRows=skipped,
    )


@app.post("/api/projects/{project_id}/estimates/upload", response_model=EstimatesUploadResponse)
async def upload_estimates_csv(
    project_id: str,
    file: UploadFile = File(...),
    _user: str = Depends(verify_token),
    store: ProjectStorage = Depends(get_storage),
) -> EstimatesUploadResponse:
    content = await file.read()
    estimates, header_row, skipped = parse_estimates_csv(content)
    project = store.load_project(project_id)
    project.estimates = estimates
    store.save_project(project)
    return EstimatesUploadResponse(
        estimates=estimates,
        headerRow=header_row,
        skippedRows=skipped,
    )
