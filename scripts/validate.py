#!/usr/bin/env python3
"""Validate generated Williams Course Finder JSON datasets."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

REQUIRED_COURSE_FIELDS = [
    "id",
    "academicYear",
    "semester",
    "strm",
    "subject",
    "number",
    "section",
    "sectionType",
    "title",
    "instructors",
    "meetings",
    "division",
    "requirements",
    "enrollment",
    "consent",
    "classNumber",
    "crossListed",
    "url",
    "cancelled",
    "tba",
    "componentRole",
    "requiresSecondary",
]
MIN_COURSES_BY_SEMESTER = {
    "fall": 200,
    "winter": 50,
    "spring": 200,
}


class ValidationError(ValueError):
    pass


def load_json(path: Path) -> dict | list:
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except FileNotFoundError as exc:
        raise ValidationError(f"Missing file: {path}") from exc
    except json.JSONDecodeError as exc:
        raise ValidationError(f"Invalid JSON in {path}: {exc}") from exc


def validate_meeting(meeting: dict, course_id: str) -> None:
    for key in ["days", "startMinutes", "endMinutes", "kind", "tba"]:
        if key not in meeting:
            raise ValidationError(f"{course_id} meeting missing {key}")
    if meeting["tba"]:
        return
    if meeting["kind"] == "organizational":
        return
    if meeting["startMinutes"] is None or meeting["endMinutes"] is None:
        raise ValidationError(f"{course_id} has a meeting without normalized times")
    if not isinstance(meeting["startMinutes"], int) or not isinstance(meeting["endMinutes"], int):
        raise ValidationError(f"{course_id} meeting times must be integer minutes")
    if meeting["endMinutes"] <= meeting["startMinutes"]:
        raise ValidationError(f"{course_id} meeting ends before it starts")


def validate_course(course: dict) -> None:
    course_id = course.get("id", "<unknown>")
    for field in REQUIRED_COURSE_FIELDS:
        if field not in course:
            raise ValidationError(f"{course_id} missing field {field}")
    requirements = course["requirements"]
    for key in ["ws", "dpe", "qfr"]:
        if key not in requirements:
            raise ValidationError(f"{course_id} missing requirement flag {key}")
    if not isinstance(course["meetings"], list) or not course["meetings"]:
        raise ValidationError(f"{course_id} must include at least one meeting record")
    if course.get("cancelled"):
        return
    for meeting in course["meetings"]:
        validate_meeting(meeting, course_id)
    if not str(course["url"]).startswith("https://catalog.williams.edu/"):
        raise ValidationError(f"{course_id} is missing an official catalog URL")
    instructor_links = course.get("instructorLinks")
    if instructor_links is not None:
        if not isinstance(instructor_links, list) or len(instructor_links) != len(course["instructors"]):
            raise ValidationError(f"{course_id} instructorLinks must align with instructors")
        for link in instructor_links:
            if not isinstance(link, dict) or link.get("name") not in course["instructors"]:
                raise ValidationError(f"{course_id} has an invalid instructor link")
            professor_id = link.get("factrakProfessorId")
            profile_url = link.get("factrakProfileUrl")
            if professor_id is None and profile_url is None:
                continue
            if not isinstance(professor_id, int) or professor_id <= 0:
                raise ValidationError(f"{course_id} has an invalid Factrak professor ID")
            expected = f"https://wso.williams.edu/factrak/professor/{professor_id}"
            if profile_url != expected:
                raise ValidationError(f"{course_id} has an unverified Factrak profile URL")


def validate_dataset(
    data_dir: Path,
    previous_dir: Path | None = None,
    min_courses_by_semester: dict[str, int] | None = None,
) -> dict:
    terms_path = data_dir / "terms.json"
    payload = load_json(terms_path)
    if not isinstance(payload, dict):
        raise ValidationError("terms.json must be an object")
    terms = payload.get("terms")
    if not isinstance(terms, list) or not terms:
        raise ValidationError("terms.json must list at least one semester")
    if not payload.get("updatedAt"):
        raise ValidationError("terms.json must include updatedAt")

    mapping_path = data_dir / "factrak-professors.json"
    if mapping_path.exists():
        mapping = load_json(mapping_path)
        if not isinstance(mapping, dict) or not isinstance(mapping.get("professors"), list):
            raise ValidationError("factrak-professors.json must include a professors list")
        for professor in mapping["professors"]:
            if not isinstance(professor, dict):
                raise ValidationError("Factrak professor mapping entries must be objects")
            if set(professor) - {"id", "name", "unixId", "nickname"}:
                raise ValidationError("Factrak professor mapping contains unsupported fields")
            if not isinstance(professor.get("id"), int) or professor["id"] <= 0:
                raise ValidationError("Factrak professor mapping is missing a verified professor ID")
            if not isinstance(professor.get("name"), str) or not professor["name"].strip():
                raise ValidationError("Factrak professor mapping is missing a professor name")

    summary = {"terms": [], "courseCount": 0}
    for term in terms:
        for field in ["id", "strm", "label", "academicYear", "semester", "file", "updatedAt", "courseCount"]:
            if field not in term:
                raise ValidationError(f"Term entry missing {field}")
        term_path = data_dir / term["file"]
        term_payload = load_json(term_path)
        courses = term_payload.get("courses") if isinstance(term_payload, dict) else None
        if not isinstance(courses, list) or not courses:
            raise ValidationError(f"{term['file']} does not contain courses")
        minimums = min_courses_by_semester or MIN_COURSES_BY_SEMESTER
        minimum = minimums.get(term["semester"], 1)
        if len(courses) < minimum:
            raise ValidationError(
                f"{term['file']} has {len(courses)} courses, below the minimum of {minimum}"
            )
        if term["courseCount"] != len(courses):
            raise ValidationError(f"{term['file']} courseCount does not match terms.json")
        seen_ids = set()
        for course in courses:
            validate_course(course)
            if course["id"] in seen_ids:
                raise ValidationError(f"Duplicate course id {course['id']} in {term['file']}")
            seen_ids.add(course["id"])
            if course["strm"] != term["strm"]:
                raise ValidationError(f"{course['id']} strm does not match {term['id']}")
        summary["terms"].append({"id": term["id"], "courseCount": len(courses)})
        summary["courseCount"] += len(courses)

        if previous_dir:
            previous_terms_path = previous_dir / "terms.json"
            if previous_terms_path.exists():
                previous_terms = load_json(previous_terms_path)
                previous = next((item for item in previous_terms.get("terms", []) if item.get("id") == term["id"]), None)
                if previous and previous.get("courseCount"):
                    if len(courses) < max(20, int(previous["courseCount"] * 0.5)):
                        raise ValidationError(
                            f"{term['file']} dropped from {previous['courseCount']} to {len(courses)} courses"
                        )
    return summary


def main() -> int:
    parser = argparse.ArgumentParser(description="Validate Williams Course Finder JSON data")
    parser.add_argument("--data-dir", default="public/data")
    parser.add_argument("--previous-dir")
    args = parser.parse_args()
    try:
        summary = validate_dataset(Path(args.data_dir), Path(args.previous_dir) if args.previous_dir else None)
    except ValidationError as exc:
        print(f"Validation failed: {exc}", file=sys.stderr)
        return 1
    print(json.dumps(summary, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
