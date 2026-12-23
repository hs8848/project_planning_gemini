"""Pydantic data models for the Project Planning Application."""

from __future__ import annotations

from typing import Literal
from pydantic import BaseModel, Field

Skillset = Literal["BA", "Dev", "QA"]
TaskType = Literal["Analysis", "Build", "Testing"]

SKILLSET_TO_TASK: dict[Skillset, TaskType] = {
    "BA": "Analysis",
    "Dev": "Build",
    "QA": "Testing",
}


class LoginRequest(BaseModel):
    user_id: str = Field(..., alias="userId")
    password: str

    model_config = {"populate_by_name": True}


class LoginResponse(BaseModel):
    token: str
    user_id: str = Field(..., alias="userId")

    model_config = {"populate_by_name": True}


class CapacitySprint(BaseModel):
    sprint_number: int = Field(..., alias="sprintNumber", ge=1)
    sprint_code: str = Field(..., alias="sprintCode")
    start_date: str = Field(..., alias="startDate")
    end_date: str = Field(..., alias="endDate")
    ba_sp: float = Field(0, alias="baSp", ge=0)
    dev_sp: float = Field(0, alias="devSp", ge=0)
    qa_sp: float = Field(0, alias="qaSp", ge=0)
    total_sp: float = Field(0, alias="totalSp", ge=0)
    extended: bool = False

    model_config = {"populate_by_name": True}


class FeatureEstimate(BaseModel):
    stream: str
    feature_id: str = Field(..., alias="featureId")
    feature: str
    ba_sp: float = Field(0, alias="baSp", ge=0)
    dev_sp: float = Field(0, alias="devSp", ge=0)
    qa_sp: float = Field(0, alias="qaSp", ge=0)
    total_effort_estimate: float = Field(0, alias="totalEffortEstimate", ge=0)

    model_config = {"populate_by_name": True}


class Allocation(BaseModel):
    id: str
    sprint_code: str = Field(..., alias="sprintCode")
    stream: str
    feature_id: str = Field(..., alias="featureId")
    feature: str
    skillset: Skillset
    task: TaskType
    ba_sp: float = Field(0, alias="baSp", ge=0)
    dev_sp: float = Field(0, alias="devSp", ge=0)
    qa_sp: float = Field(0, alias="qaSp", ge=0)

    model_config = {"populate_by_name": True}


class ProjectData(BaseModel):
    id: str
    name: str
    created_at: str = Field(..., alias="createdAt")
    updated_at: str = Field(..., alias="updatedAt")
    version: str | None = None
    capacity: list[CapacitySprint] = Field(default_factory=list)
    estimates: list[FeatureEstimate] = Field(default_factory=list)
    allocations: list[Allocation] = Field(default_factory=list)

    model_config = {"populate_by_name": True}


class ProjectVersionSummary(BaseModel):
    version: str
    saved_at: str = Field(..., alias="savedAt")
    file_name: str = Field(..., alias="fileName")

    model_config = {"populate_by_name": True}


class ProjectSummary(BaseModel):
    id: str
    name: str
    created_at: str = Field(..., alias="createdAt")
    updated_at: str = Field(..., alias="updatedAt")
    latest_version: str = Field(..., alias="latestVersion")
    version_count: int = Field(0, alias="versionCount")
    versions: list[ProjectVersionSummary] = Field(default_factory=list)

    model_config = {"populate_by_name": True}


class CreateProjectRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)


class CapacityUploadResponse(BaseModel):
    sprints: list[CapacitySprint]
    extended_count: int = Field(0, alias="extendedCount")
    skipped_rows: int = Field(0, alias="skippedRows")

    model_config = {"populate_by_name": True}


class EstimatesUploadResponse(BaseModel):
    estimates: list[FeatureEstimate]
    header_row: int = Field(..., alias="headerRow")
    skipped_rows: int = Field(0, alias="skippedRows")

    model_config = {"populate_by_name": True}


class SprintSummary(BaseModel):
    sprint_code: str = Field(..., alias="sprintCode")
    estimate_ba: float = Field(0, alias="estimateBa")
    estimate_dev: float = Field(0, alias="estimateDev")
    estimate_qa: float = Field(0, alias="estimateQa")
    estimate_total: float = Field(0, alias="estimateTotal")
    capacity_ba: float = Field(0, alias="capacityBa")
    capacity_dev: float = Field(0, alias="capacityDev")
    capacity_qa: float = Field(0, alias="capacityQa")
    capacity_total: float = Field(0, alias="capacityTotal")
    surplus_ba: float = Field(0, alias="surplusBa")
    surplus_dev: float = Field(0, alias="surplusDev")
    surplus_qa: float = Field(0, alias="surplusQa")
    surplus_total: float = Field(0, alias="surplusTotal")

    model_config = {"populate_by_name": True}
