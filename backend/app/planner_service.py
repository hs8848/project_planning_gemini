"""Core planning domain logic: allocations, remaining effort, and sprint summaries."""

from __future__ import annotations

import uuid

from app.models import (
    Allocation,
    CapacitySprint,
    FeatureEstimate,
    ProjectData,
    SKILLSET_TO_TASK,
    Skillset,
    SprintSummary,
)


def compute_remaining_estimates(
    estimates: list[FeatureEstimate],
    allocations: list[Allocation],
) -> list[FeatureEstimate]:
    """Return Features that still have unallocated SP (> 0) with remaining SP values."""
    allocated: dict[str, dict[str, float]] = {}
    for alloc in allocations:
        bucket = allocated.setdefault(alloc.feature_id, {"BA": 0.0, "Dev": 0.0, "QA": 0.0})
        if alloc.skillset == "BA":
            bucket["BA"] += alloc.ba_sp
        elif alloc.skillset == "Dev":
            bucket["Dev"] += alloc.dev_sp
        elif alloc.skillset == "QA":
            bucket["QA"] += alloc.qa_sp

    remaining: list[FeatureEstimate] = []
    for est in estimates:
        used = allocated.get(est.feature_id, {"BA": 0.0, "Dev": 0.0, "QA": 0.0})
        rem_ba = max(0.0, round(est.ba_sp - used["BA"], 2))
        rem_dev = max(0.0, round(est.dev_sp - used["Dev"], 2))
        rem_qa = max(0.0, round(est.qa_sp - used["QA"], 2))
        rem_total = round(rem_ba + rem_dev + rem_qa, 2)
        if rem_total > 0:
            remaining.append(
                FeatureEstimate(
                    stream=est.stream,
                    featureId=est.feature_id,
                    feature=est.feature,
                    baSp=rem_ba,
                    devSp=rem_dev,
                    qaSp=rem_qa,
                    totalEffortEstimate=rem_total,
                )
            )
    return remaining


def allocate_feature_skillset(
    project: ProjectData,
    feature_id: str,
    sprint_code: str,
    skillset: Skillset,
) -> Allocation | None:
    """Allocate a Feature's remaining SP for a single skillset into a Sprint.

    Returns None (silently blocked) when remaining SP for that skillset is 0.
    """
    remaining = {f.feature_id: f for f in compute_remaining_estimates(project.estimates, project.allocations)}
    feature = remaining.get(feature_id)
    if not feature:
        return None

    sp_map = {
        "BA": feature.ba_sp,
        "Dev": feature.dev_sp,
        "QA": feature.qa_sp,
    }
    sp_value = sp_map[skillset]
    if sp_value <= 0:
        return None

    allocation = Allocation(
        id=str(uuid.uuid4()),
        sprintCode=sprint_code,
        stream=feature.stream,
        featureId=feature.feature_id,
        feature=feature.feature,
        skillset=skillset,
        task=SKILLSET_TO_TASK[skillset],
        baSp=sp_value if skillset == "BA" else 0.0,
        devSp=sp_value if skillset == "Dev" else 0.0,
        qaSp=sp_value if skillset == "QA" else 0.0,
    )
    project.allocations.append(allocation)
    return allocation


def compute_sprint_summary(
    sprint: CapacitySprint,
    allocations: list[Allocation],
) -> SprintSummary:
    """Compute estimate totals, capacity totals, and surplus/deficit (Capacity - Estimate)."""
    sprint_allocs = [a for a in allocations if a.sprint_code == sprint.sprint_code]
    est_ba = round(sum(a.ba_sp for a in sprint_allocs), 2)
    est_dev = round(sum(a.dev_sp for a in sprint_allocs), 2)
    est_qa = round(sum(a.qa_sp for a in sprint_allocs), 2)
    est_total = round(est_ba + est_dev + est_qa, 2)

    cap_ba = round(sprint.ba_sp, 2)
    cap_dev = round(sprint.dev_sp, 2)
    cap_qa = round(sprint.qa_sp, 2)
    cap_total = round(cap_ba + cap_dev + cap_qa, 2)

    return SprintSummary(
        sprintCode=sprint.sprint_code,
        estimateBa=est_ba,
        estimateDev=est_dev,
        estimateQa=est_qa,
        estimateTotal=est_total,
        capacityBa=cap_ba,
        capacityDev=cap_dev,
        capacityQa=cap_qa,
        capacityTotal=cap_total,
        surplusBa=round(cap_ba - est_ba, 2),
        surplusDev=round(cap_dev - est_dev, 2),
        surplusQa=round(cap_qa - est_qa, 2),
        surplusTotal=round(cap_total - est_total, 2),
    )
