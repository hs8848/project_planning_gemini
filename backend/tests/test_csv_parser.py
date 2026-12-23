"""Unit tests for CSV parsing (Capacity and Estimates)."""

from datetime import date
from pathlib import Path

import pytest
from fastapi import HTTPException

from app.csv_parser import (
    format_date,
    format_sprint_code,
    parse_capacity_csv,
    parse_date,
    parse_estimates_csv,
)

SAMPLE_DIR = Path(__file__).resolve().parent.parent.parent / "inputs" / "sample_inputs"


def test_format_sprint_code_and_date() -> None:
    assert format_sprint_code(1) == "S-001"
    assert format_sprint_code(26) == "S-026"
    assert format_date(date(2027, 1, 4)) == "04-Jan-27"
    assert parse_date("04-Jan-27") == date(2027, 1, 4)
    assert parse_date("2027-01-04") == date(2027, 1, 4)


def test_parse_date_invalid() -> None:
    with pytest.raises(ValueError):
        parse_date("not-a-date")


def test_parse_sample_capacity_csv() -> None:
    sample_file = SAMPLE_DIR / "Capacity.csv"
    if not sample_file.exists():
        pytest.skip("Sample Capacity.csv not present")
    sprints, extended_count, skipped = parse_capacity_csv(sample_file.read_bytes())
    assert len(sprints) == 26
    assert extended_count == 0
    assert skipped == 0
    assert sprints[0].sprint_code == "S-001"
    assert sprints[0].start_date == "04-Jan-27"
    assert sprints[0].end_date == "15-Jan-27"
    assert sprints[0].total_sp == 11.0
    assert sprints[-1].sprint_code == "S-026"


def test_parse_capacity_csv_extends_to_year_end() -> None:
    csv_text = (
        "Sprint,Sprint Start Date,Sprint End Date,BA SP,Dev SP,QA SP\n"
        "1,04-Jan-27,15-Jan-27,3,5,3\n"
        "2,18-Jan-27,29-Jan-27,4,6,2\n"
    )
    sprints, extended_count, skipped = parse_capacity_csv(csv_text.encode("utf-8"))
    assert skipped == 0
    assert extended_count == 24
    assert len(sprints) == 26
    assert sprints[2].extended is True
    assert sprints[2].ba_sp == 4.0
    assert sprints[2].dev_sp == 6.0
    assert sprints[2].qa_sp == 2.0
    assert sprints[2].total_sp == 12.0
    assert sprints[-1].sprint_code == "S-026"
    assert sprints[-1].end_date == "31-Dec-27"


def test_parse_capacity_csv_skips_invalid_rows() -> None:
    csv_text = (
        "Sprint,Sprint Start Date,Sprint End Date,BA SP,Dev SP,QA SP\n"
        "1,04-Jan-27,15-Jan-27,3,5,3\n"
        "bad,04-Jan-27,15-Jan-27,3,5,3\n"
        "short-row\n"
        "2,18-Jan-27,29-Jan-27,-1,5,3\n"
    )
    sprints, _ext, skipped = parse_capacity_csv(csv_text.encode("utf-8"))
    assert skipped == 3
    assert len([s for s in sprints if not s.extended]) == 1


def test_parse_capacity_csv_errors() -> None:
    with pytest.raises(HTTPException) as exc:
        parse_capacity_csv(b"")
    assert exc.value.status_code == 400

    with pytest.raises(HTTPException) as exc2:
        parse_capacity_csv(b"Wrong,Headers\n1,2\n")
    assert exc2.value.status_code == 400

    with pytest.raises(HTTPException) as exc3:
        parse_capacity_csv(b"Sprint,Sprint Start Date,Sprint End Date,BA SP,Dev SP,QA SP\n")
    assert exc3.value.status_code == 400


def test_parse_sample_estimates_csv() -> None:
    sample_file = SAMPLE_DIR / "Feature_Estimates.csv"
    if not sample_file.exists():
        pytest.skip("Sample Feature_Estimates.csv not present")
    estimates, header_row, skipped = parse_estimates_csv(sample_file.read_bytes())
    assert header_row == 1
    assert skipped == 0
    assert len(estimates) == 25
    assert estimates[0].feature_id == "10001"
    assert estimates[0].stream == "Equities"
    assert estimates[0].total_effort_estimate == 6.0


def test_parse_estimates_header_row_3_and_blanks() -> None:
    csv_text = (
        "Project Plan Export\n"
        "Generated on 01-Jan-27\n"
        "Stream,Feature ID,Feature,BA SP,Dev SP,QA SP,Total Effort Estimate,Extra Col\n"
        "Equities,20001,New Feature,,3,2,,ignored\n"
        ",20002,Missing Stream,1,1,1,3,x\n"
        "FX,20003,Bad Number,abc,1,1,2,x\n"
        "short\n"
    )
    estimates, header_row, skipped = parse_estimates_csv(csv_text.encode("utf-8"))
    assert header_row == 3
    assert skipped == 3
    assert len(estimates) == 1
    assert estimates[0].ba_sp == 0.0
    assert estimates[0].dev_sp == 3.0
    assert estimates[0].qa_sp == 2.0
    assert estimates[0].total_effort_estimate == 5.0


def test_parse_estimates_csv_empty() -> None:
    with pytest.raises(HTTPException) as exc:
        parse_estimates_csv(b"")
    assert exc.value.status_code == 400
