from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts"))

from catalog_parser import instructor_unix_id, parse_instructor_entries, soupify  # noqa: E402
from factrak_mapping import load_directory, refresh_directory, sanitize_professor  # noqa: E402
from validate import validate_dataset  # noqa: E402


def test_sanitize_professor_keeps_identity_fields_only():
    cleaned = sanitize_professor(
        {
            "id": 1802,
            "name": "Ada Lovelace",
            "unixID": "al1",
            "nickname": "Ada",
            "type": "professor",
            "factrakScore": 4.9,
            "williamsEmail": "ada@williams.edu",
        }
    )
    assert cleaned == {
        "id": 1802,
        "name": "Ada Lovelace",
        "unixId": "al1",
        "nickname": "Ada",
    }


def test_sanitize_professor_rejects_non_professors_and_missing_ids():
    assert sanitize_professor({"id": 12, "name": "Student", "type": "student"}) is None
    assert sanitize_professor({"name": "No ID", "type": "professor"}) is None


def test_refresh_without_token_keeps_existing_mapping(tmp_path: Path):
    existing = {
        "updatedAt": "2026-12-01T00:00:00Z",
        "source": "https://wso.williams.edu/api/v2/factrak/professors",
        "professors": [{"id": 1802, "name": "Ada Lovelace"}],
    }
    (tmp_path / "factrak-professors.json").write_text(json.dumps(existing), encoding="utf-8")
    directory = refresh_directory(tmp_path, None)
    assert directory["professors"] == [{"id": 1802, "name": "Ada Lovelace"}]
    assert load_directory(tmp_path)["professors"][0]["id"] == 1802


def test_registrar_profile_links_expose_unix_ids():
    html = """
    <div class="instructors">
      <span><a href="https://american-studies.williams.edu/profile/ef9/">Fukuto, Ethan</a></span>
    </div>
    """
    cell = soupify(html).select_one(".instructors")
    assert parse_instructor_entries(cell) == [("Fukuto, Ethan", "ef9")]
    assert instructor_unix_id("https://csci.williams.edu/people/faculty/james-bern/") is None


def test_validator_accepts_identity_only_mapping(tmp_path: Path):
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    from test_validate_and_scrape import write_minimal_dataset

    write_minimal_dataset(tmp_path, course_count=1)
    (tmp_path / "factrak-professors.json").write_text(
        json.dumps(
            {
                "updatedAt": None,
                "source": "https://wso.williams.edu/api/v2/factrak/professors",
                "professors": [],
            }
        ),
        encoding="utf-8",
    )
    summary = validate_dataset(tmp_path, min_courses_by_semester={"fall": 1})
    assert summary["courseCount"] == 1
