"""CSV parsing and validation for Capacity and Feature Estimates files."""

from __future__ import annotations

import csv
import io
import re
from datetime import date, datetime, timedelta

from fastapi import HTTPException

from app.models import CapacitySprint, FeatureEstimate

DATE_OUTPUT_FMT = "%d-%b-%y"
DEFAULT_SPRINT_START = date(2027, 1, 4)

CAPACITY_REQUIRED = {
    "sprint": "sprint",
    "sprint start date": "start_date",
    "sprint end date": "end_date",
    "ba sp": "ba_sp",
    "dev sp": "dev_sp",
    "qa sp": "qa_sp",
}

ESTIMATES_REQUIRED = {
    "stream": "stream",
    "feature id": "feature_id",
    "feature": "feature",
    "ba sp": "ba_sp",
    "dev sp": "dev_sp",
    "qa sp": "qa_sp",
    "total effort estimate": "total_effort_estimate",
}

_DATE_FORMATS = (
    "%d-%b-%y",
    "%d-%b-%Y",
    "%Y-%m-%d",
    "%d/%m/%Y",
    "%d/%m/%y",
    "%m/%d/%Y",
    "%d-%m-%Y",
    "%d-%m-%y",
)


def format_sprint_code(sprint_number: int) -> str:
    """Format an integer sprint number as S-xxx (e.g. 1 -> S-001)."""
    return f"S-{sprint_number:03d}"


def format_date(value: date) -> str:
    """Format a date object as dd-mmm-yy (e.g. 04-Jan-27)."""
    return value.strftime(DATE_OUTPUT_FMT)


def parse_date(raw: str) -> date:
    """Parse common date strings into a date object."""
    text = raw.strip()
    for fmt in _DATE_FORMATS:
        try:
            return datetime.strptime(text, fmt).date()
        except ValueError:
            continue
    raise ValueError(f"Unrecognized date format: '{raw}'")


def _parse_number(raw: str | None) -> float:
    """Parse a numeric SP value; blank values become 0."""
    if raw is None:
        return 0.0
    text = raw.strip()
    if text == "":
        return 0.0
    val = float(text)
    if val < 0:
        raise ValueError(f"SP value cannot be negative: '{raw}'")
    return round(val, 2)


def _parse_sprint_number(raw: str) -> int:
    """Extract positive integer sprint number from strings like '1', 'S-001', 'Sprint-02'."""
    match = re.search(r"\d+", raw.strip())
    if not match:
        raise ValueError(f"Invalid sprint identifier: '{raw}'")
    num = int(match.group())
    if num < 1:
        raise ValueError(f"Sprint number must be >= 1: '{raw}'")
    return num


def _normalize_header(col: str) -> str:
    return re.sub(r"\s+", " ", col.strip().lstrip("\ufeff")).lower()


def _decode_csv(content: bytes) -> list[list[str]]:
    try:
        text = content.decode("utf-8-sig")
    except UnicodeDecodeError:
        text = content.decode("latin-1")
    reader = csv.reader(io.StringIO(text))
    return [row for row in reader]


def _find_header_row(
    rows: list[list[str]],
    required_map: dict[str, str],
    max_row: int = 3,
) -> tuple[int, dict[str, int]]:
    """Find a header row within the first `max_row` rows (1-indexed 1..3)."""
    required_keys = set(required_map.keys())
    limit = min(len(rows), max_row)
    for idx in range(limit):
        normalized = [_normalize_header(c) for c in rows[idx]]
        col_index: dict[str, int] = {}
        for col_pos, col_name in enumerate(normalized):
            if col_name in required_map and required_map[col_name] not in col_index:
                col_index[required_map[col_name]] = col_pos
        if len(col_index) == len(required_keys):
            return idx, col_index
    missing_hint = ", ".join(required_map.keys())
    raise HTTPException(
        status_code=400,
        detail=f"Could not find required header columns in rows 1-{max_row}. Expected: {missing_hint}",
    )


def parse_capacity_csv(content: bytes) -> tuple[list[CapacitySprint], int, int]:
    """Parse a Capacity CSV and extend the last known capacity through year-end.

    Returns (sprints, extended_count, skipped_rows).
    """
    rows = _decode_csv(content)
    if not rows:
        raise HTTPException(status_code=400, detail="Capacity CSV file is empty")

    header_idx, col_map = _find_header_row(rows, CAPACITY_REQUIRED, max_row=3)
    sprints: list[CapacitySprint] = []
    skipped = 0

    for row in rows[header_idx + 1 :]:
        if not row or all(cell.strip() == "" for cell in row):
            continue
        max_col = max(col_map.values())
        if len(row) <= max_col:
            skipped += 1
            continue
        try:
            sprint_num = _parse_sprint_number(row[col_map["sprint"]])
            start_dt = parse_date(row[col_map["start_date"]])
            end_dt = parse_date(row[col_map["end_date"]])
            ba_sp = _parse_number(row[col_map["ba_sp"]])
            dev_sp = _parse_number(row[col_map["dev_sp"]])
            qa_sp = _parse_number(row[col_map["qa_sp"]])
        except ValueError:
            skipped += 1
            continue

        total_sp = round(ba_sp + dev_sp + qa_sp, 2)
        sprints.append(
            CapacitySprint(
                sprintNumber=sprint_num,
                sprintCode=format_sprint_code(sprint_num),
                startDate=format_date(start_dt),
                endDate=format_date(end_dt),
                baSp=ba_sp,
                devSp=dev_sp,
                qaSp=qa_sp,
                totalSp=total_sp,
                extended=False,
            )
        )

    if not sprints:
        raise HTTPException(status_code=400, detail="No valid sprint rows found in Capacity CSV")

    sprints.sort(key=lambda s: s.sprint_number)

    # Extend last known sprint capacity through the end of the target year
    last = sprints[-1]
    last_start = parse_date(last.start_date)
    last_end = parse_date(last.end_date)
    target_year = last_start.year
    next_num = last.sprint_number + 1
    next_start = last_start + timedelta(days=14)
    next_end = last_end + timedelta(days=14)
    extended_count = 0

    while next_start.year == target_year and next_end.year == target_year:
        sprints.append(
            CapacitySprint(
                sprintNumber=next_num,
                sprintCode=format_sprint_code(next_num),
                startDate=format_date(next_start),
                endDate=format_date(next_end),
                baSp=last.ba_sp,
                devSp=last.dev_sp,
                qaSp=last.qa_sp,
                totalSp=round(last.ba_sp + last.dev_sp + last.qa_sp, 2),
                extended=True,
            )
        )
        next_num += 1
        next_start += timedelta(days=14)
        next_end += timedelta(days=14)
        extended_count += 1

    return sprints, extended_count, skipped


def parse_estimates_csv(content: bytes) -> tuple[list[FeatureEstimate], int, int]:
    """Parse a Feature Estimates CSV with header detection in rows 1, 2, or 3.

    Returns (estimates, header_row_1_indexed, skipped_rows).
    """
    rows = _decode_csv(content)
    if not rows:
        raise HTTPException(status_code=400, detail="Estimates CSV file is empty")

    header_idx, col_map = _find_header_row(rows, ESTIMATES_REQUIRED, max_row=3)
    estimates: list[FeatureEstimate] = []
    skipped = 0
    max_col = max(col_map.values())

    for row in rows[header_idx + 1 :]:
        if not row or all(cell.strip() == "" for cell in row):
            continue
        if len(row) <= max_col:
            skipped += 1
            continue

        stream = row[col_map["stream"]].strip()
        feature_id = row[col_map["feature_id"]].strip()
        feature = row[col_map["feature"]].strip()

        if not stream or not feature_id or not feature:
            skipped += 1
            continue

        try:
            ba_sp = _parse_number(row[col_map["ba_sp"]])
            dev_sp = _parse_number(row[col_map["dev_sp"]])
            qa_sp = _parse_number(row[col_map["qa_sp"]])
            raw_total = row[col_map["total_effort_estimate"]].strip()
            total = _parse_number(raw_total) if raw_total != "" else round(ba_sp + dev_sp + qa_sp, 2)
        except ValueError:
            skipped += 1
            continue

        estimates.append(
            FeatureEstimate(
                stream=stream,
                featureId=feature_id,
                feature=feature,
                baSp=ba_sp,
                devSp=dev_sp,
                qaSp=qa_sp,
                totalEffortEstimate=total,
            )
        )

    return estimates, header_idx + 1, skipped
