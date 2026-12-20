from __future__ import annotations

import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts"))

from catalog_parser import (  # noqa: E402
    ParseError,
    assign_component_roles,
    attach_cross_listings,
    detect_terms,
    expand_day_codes,
    merge_registrar_details,
    parse_catalog_list,
    parse_clock_to_minutes,
    parse_meetings_from_cell,
    parse_registrar_hours,
    parse_terms_from_homepage,
    soupify,
)

FIXTURES = ROOT / "tests" / "fixtures"


def read_fixture(name: str) -> str:
    return (FIXTURES / name).read_text(encoding="utf-8")


def test_clock_times_normalize_to_minutes():
    assert parse_clock_to_minutes("9:00 am") == 9 * 60
    assert parse_clock_to_minutes("12:00 pm") == 12 * 60
    assert parse_clock_to_minutes("12:00 am") == 0
    assert parse_clock_to_minutes("2:35 pm") == 14 * 60 + 35


def test_day_codes_and_organizational_meetings():
    assert expand_day_codes("MWF") == (["M", "W", "F"], "class")
    assert expand_day_codes("TR") == (["T", "R"], "class")
    assert expand_day_codes("M-F") == (["M", "T", "W", "R", "F"], "class")
    assert expand_day_codes("RORG") == ([], "organizational")
    assert expand_day_codes("FORG") == ([], "organizational")


def test_homepage_detects_published_semesters():
    terms = parse_terms_from_homepage(read_fixture("catalog-home-sample.html"))
    labels = [term["label"] for term in terms]
    assert labels == ["Fall 2026", "Winter Study 2027", "Spring 2027"]
    assert [term["strm"] for term in terms] == ["1271", "1272", "1273"]


def test_catalog_list_parses_real_rows():
    html = read_fixture("catalog-list-sample.html")
    terms = detect_terms(read_fixture("catalog-home-sample.html"), html, None)
    sections = parse_catalog_list(html, "2026-27", {term["strm"]: term for term in terms})
    by_id = {section.id: section for section in sections}

    lecture = by_id["1271-CSCI-136-01"]
    assert lecture.subject == "CSCI"
    assert lecture.class_number == "1110"
    assert lecture.section_type == "LEC"
    assert lecture.meetings[0].days == ["M", "W", "F"]
    assert lecture.meetings[0].start_minutes == 9 * 60
    assert lecture.meetings[0].end_minutes == 9 * 60 + 50
    assert lecture.quantitative_formal_reasoning is True
    assert lecture.division == "III"
    assert lecture.url.startswith("https://catalog.williams.edu/csci/detail/")

    lab = by_id["1271-CSCI-136-03"]
    assert lab.section_type == "LAB"
    cancelled_lab = by_id["1271-CSCI-136-04"]
    assert cancelled_lab.cancelled is True

    tutorial = by_id["1271-AFR-150-T1"]
    assert tutorial.tba is True
    assert tutorial.writing_skills is True
    assert tutorial.section == "T1"

    cancelled = by_id["1271-AAS-373-01"]
    assert cancelled.cancelled is True
    assert cancelled.enrollment == "Cancelled"

    multi = by_id["1272-AFR-40-01"]
    assert len(multi.meetings) == 2
    assert multi.meetings[0].days == ["M", "T", "W", "R"]


def test_cross_listings_and_secondary_sections():
    html = read_fixture("catalog-list-sample.html")
    terms = detect_terms(read_fixture("catalog-home-sample.html"), html, None)
    sections = parse_catalog_list(html, "2026-27", {term["strm"]: term for term in terms})
    registrar = parse_registrar_hours(read_fixture("registrar-hours-sample.html"))
    merge_registrar_details(sections, registrar)
    attach_cross_listings(sections)
    assign_component_roles(sections)
    by_id = {section.id: section for section in sections}

    afr = by_id["1271-AFR-150-T1"]
    prefixes = {(item["subject"], item["number"]) for item in afr.cross_listed}
    assert ("AFR", "150") in prefixes
    assert ("AMST", "151") in prefixes
    assert ("REL", "150") in prefixes
    assert afr.title == "Black Atlantic Yogas"

    lecture = by_id["1271-CSCI-136-01"]
    lab = by_id["1271-CSCI-136-03"]
    assert lecture.component_role == "primary"
    assert lecture.requires_secondary is True
    assert lab.component_role == "secondary"

    conference = by_id["1271-AMST-406-02"]
    seminar = by_id["1271-AMST-406-01"]
    assert seminar.requires_secondary is True
    assert conference.component_role == "secondary"


def test_challenge_page_is_rejected():
    with pytest.raises(ParseError):
        parse_catalog_list("<html><title>Just a moment...</title></html>", "2026-27", {})


def test_organizational_meeting_cell():
    soup = soupify('<div class="times"><span>RORG 7:00 pm - 8:00 pm<br/>Griffin 3</span></div>')
    meetings = parse_meetings_from_cell(soup.select_one(".times"))
    assert meetings[0].kind == "organizational"
    assert meetings[0].days == []
    assert meetings[0].start_minutes == 19 * 60
