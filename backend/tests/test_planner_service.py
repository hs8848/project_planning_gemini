"""Unit tests for planner domain service."""

from app.models import CapacitySprint, FeatureEstimate, ProjectData
from app.planner_service import (
    allocate_feature_skillset,
    compute_remaining_estimates,
    compute_sprint_summary,
)


def _sample_project() -> ProjectData:
    return ProjectData(
        id="demo",
        name="Demo",
        createdAt="04-Jan-27",
        updatedAt="04-Jan-27",
        capacity=[
            CapacitySprint(
                sprintNumber=1,
                sprintCode="S-001",
                startDate="04-Jan-27",
                endDate="15-Jan-27",
                baSp=3,
                devSp=5,
                qaSp=3,
                totalSp=11,
            )
        ],
        estimates=[
            FeatureEstimate(
                stream="Equities",
                featureId="10001",
                feature="Buy and Sell",
                baSp=2,
                devSp=6,
                qaSp=3,
                totalEffortEstimate=11,
            )
        ],
        allocations=[],
    )


def test_allocate_and_remaining_estimates() -> None:
    project = _sample_project()

    alloc_ba = allocate_feature_skillset(project, "10001", "S-001", "BA")
    assert alloc_ba is not None
    assert alloc_ba.task == "Analysis"
    assert alloc_ba.ba_sp == 2
    assert alloc_ba.dev_sp == 0

    # Re-allocating BA when remaining is 0 is silently blocked
    assert allocate_feature_skillset(project, "10001", "S-001", "BA") is None
    # Unknown feature returns None
    assert allocate_feature_skillset(project, "99999", "S-001", "BA") is None

    rem = compute_remaining_estimates(project.estimates, project.allocations)
    assert len(rem) == 1
    assert rem[0].ba_sp == 0
    assert rem[0].dev_sp == 6
    assert rem[0].qa_sp == 3

    assert allocate_feature_skillset(project, "10001", "S-001", "Dev") is not None
    assert allocate_feature_skillset(project, "10001", "S-001", "QA") is not None

    # Fully allocated feature disappears from remaining tasks
    assert compute_remaining_estimates(project.estimates, project.allocations) == []


def test_compute_sprint_summary_surplus_balanced_deficit() -> None:
    project = _sample_project()
    allocate_feature_skillset(project, "10001", "S-001", "BA")   # 2 of 3 -> surplus +1
    allocate_feature_skillset(project, "10001", "S-001", "Dev")  # 6 of 5 -> deficit -1
    allocate_feature_skillset(project, "10001", "S-001", "QA")   # 3 of 3 -> balanced 0

    summary = compute_sprint_summary(project.capacity[0], project.allocations)
    assert summary.estimate_ba == 2
    assert summary.estimate_dev == 6
    assert summary.estimate_qa == 3
    assert summary.estimate_total == 11
    assert summary.surplus_ba == 1
    assert summary.surplus_dev == -1
    assert summary.surplus_qa == 0
    assert summary.surplus_total == 0
