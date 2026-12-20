from __future__ import annotations

import json
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts"))

from scrape import ScrapeError, scrape  # noqa: E402
from validate import ValidationError, validate_dataset  # noqa: E402

FIXTURES = ROOT / "tests" / "fixtures"


def write_minimal_dataset(directory: Path, course_count: int = 2) -> None:
    directory.mkdir(parents=True, exist_ok=True)
    courses = []
    for index in range(course_count):
        courses.append(
            {
                "id": f"1271-TEST-100-0{index+1}",
                "academicYear": "2026-27",
                "semester": "fall",
                "strm": "1271",
                "subject": "TEST",
                "number": "100",
                "section": f"0{index+1}",
                "sectionType": "LEC",
                "title": "Sample Course",
                "instructors": ["Ada Lovelace"],
                "meetings": [
                    {
                        "days": ["M"],
                        "startMinutes": 600,
                        "endMinutes": 650,
                        "kind": "class",
                        "tba": False,
                    }
                ],
                "division": "III",
                "requirements": {"ws": False, "dpe": False, "qfr": True},
                "enrollment": "Open",
                "consent": "None",
                "classNumber": str(1000 + index),
                "crossListed": [],
                "url": "https://catalog.williams.edu/test/detail/?cn=100",
                "cancelled": False,
                "tba": False,
                "componentRole": "standalone",
                "requiresSecondary": False,
            }
        )
    (directory / "2026-fall.json").write_text(json.dumps({"courses": courses}), encoding="utf-8")
    (directory / "terms.json").write_text(
        json.dumps(
            {
                "updatedAt": "2026-12-20T00:00:00Z",
                "catalogYear": "2026-27",
                "terms": [
                    {
                        "id": "2026-fall",
                        "strm": "1271",
                        "label": "Fall 2026",
                        "academicYear": "2026-27",
                        "semester": "fall",
                        "file": "2026-fall.json",
                        "updatedAt": "2026-12-20T00:00:00Z",
                        "courseCount": course_count,
                    }
                ],
            }
        ),
        encoding="utf-8",
    )


def test_validator_accepts_complete_dataset(tmp_path: Path):
    write_minimal_dataset(tmp_path)
    summary = validate_dataset(tmp_path, min_courses_by_semester={"fall": 1})
    assert summary["courseCount"] == 2


def test_validator_rejects_empty_or_incomplete_dataset(tmp_path: Path):
    write_minimal_dataset(tmp_path, course_count=1)
    payload = json.loads((tmp_path / "2026-fall.json").read_text(encoding="utf-8"))
    payload["courses"] = []
    (tmp_path / "2026-fall.json").write_text(json.dumps(payload), encoding="utf-8")
    with pytest.raises(ValidationError):
        validate_dataset(tmp_path, min_courses_by_semester={"fall": 1})


def test_failed_extraction_preserves_previous_dataset(tmp_path: Path):
    data_dir = tmp_path / "data"
    write_minimal_dataset(data_dir, course_count=2)
    original = (data_dir / "terms.json").read_text(encoding="utf-8")

    bad_html = tmp_path / "html"
    bad_html.mkdir()
    (bad_html / "list.html").write_text("<html><title>Just a moment...</title></html>", encoding="utf-8")

    with pytest.raises(ScrapeError):
        scrape(data_dir, html_dir=bad_html)

    assert (data_dir / "terms.json").read_text(encoding="utf-8") == original
    preserved = json.loads((data_dir / "2026-fall.json").read_text(encoding="utf-8"))
    assert len(preserved["courses"]) == 2


def test_fixture_scrape_detects_semesters(tmp_path: Path):
    html_dir = tmp_path / "html"
    html_dir.mkdir()
    (html_dir / "catalog-home-sample.html").write_text(
        (FIXTURES / "catalog-home-sample.html").read_text(encoding="utf-8"), encoding="utf-8"
    )
    (html_dir / "catalog-list-sample.html").write_text(
        (FIXTURES / "catalog-list-sample.html").read_text(encoding="utf-8"), encoding="utf-8"
    )
    (html_dir / "registrar-hours-sample.html").write_text(
        (FIXTURES / "registrar-hours-sample.html").read_text(encoding="utf-8"), encoding="utf-8"
    )
    data_dir = tmp_path / "data"
    with pytest.raises(ScrapeError):
        # Sample fixtures are intentionally small and should fail production minimums
        # without replacing a previous dataset.
        scrape(data_dir, html_dir=html_dir)
