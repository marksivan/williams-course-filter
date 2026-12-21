"""Parse Williams College catalog and registrar HTML into normalized course records."""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from html import unescape
from typing import Iterable
from urllib.parse import parse_qs, urljoin, urlparse

from bs4 import BeautifulSoup, Tag

CATALOG_BASE = "https://catalog.williams.edu"
DAY_ORDER = ["M", "T", "W", "R", "F"]
DAY_RANGE = {
    "M-F": ["M", "T", "W", "R", "F"],
    "M-R": ["M", "T", "W", "R"],
    "T-F": ["T", "W", "R", "F"],
}
ORG_CODES = {"RORG", "FORG"}
SECONDARY_TYPES = {"LAB", "CON", "LSN"}
TERM_LETTERS = {"F": "fall", "W": "winter", "S": "spring"}
TIME_RE = re.compile(
    r"(?P<days>(?:RORG|FORG|[MTWRF](?:-?[MTWRF])?)+)\s+"
    r"(?P<start>\d{1,2}:\d{2}\s*[ap]m)\s*-\s*"
    r"(?P<end>\d{1,2}:\d{2}\s*[ap]m)",
    re.IGNORECASE,
)
CLOCK_RE = re.compile(r"(?P<hour>\d{1,2}):(?P<minute>\d{2})\s*(?P<ampm>[ap]m)", re.IGNORECASE)
COURSE_CODE_RE = re.compile(
    r"^(?P<subject>[A-Z]{2,5})\s+(?P<number>[0-9A-Z]+)\s+-\s+(?P<section>[0-9A-Z]+)"
    r"(?:\s+\((?P<term>[FWS])\))?\s+(?P<section_type>[A-Z]{2,4})\s+(?P<title>.+)$"
)
YEAR_RE = re.compile(r"(20\d{2})\s*[-–]\s*(\d{2})")
STRM_TERM_RE = re.compile(
    r"(?P<label>(Fall|Winter(?: Study)?|Spring)\s+(?P<year>20\d{2}))",
    re.IGNORECASE,
)


class ParseError(ValueError):
    """Raised when catalog HTML cannot be parsed into course records."""


@dataclass
class Meeting:
    days: list[str]
    day_codes: str
    start_minutes: int | None
    end_minutes: int | None
    start_label: str | None
    end_label: str | None
    classroom: str | None
    kind: str
    tba: bool
    raw: str

    def to_dict(self) -> dict:
        return {
            "days": self.days,
            "dayCodes": self.day_codes,
            "startMinutes": self.start_minutes,
            "endMinutes": self.end_minutes,
            "startLabel": self.start_label,
            "endLabel": self.end_label,
            "classroom": self.classroom,
            "kind": self.kind,
            "tba": self.tba,
            "raw": self.raw,
        }


@dataclass
class CourseSection:
    id: str
    academic_year: str
    semester: str
    strm: str
    subject: str
    number: str
    section: str
    section_type: str
    title: str
    short_title: str
    instructors: list[str]
    meetings: list[Meeting]
    division: str | None
    writing_skills: bool
    difference_power_equity: bool
    quantitative_formal_reasoning: bool
    enrollment: str
    consent: str
    class_number: str
    classroom: str | None
    crsid: str | None
    url: str
    cancelled: bool
    tba: bool
    cross_listed: list[dict] = field(default_factory=list)
    component_role: str = "standalone"
    requires_secondary: bool = False
    instructor_unix_ids: list[str | None] = field(default_factory=list)

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "academicYear": self.academic_year,
            "semester": self.semester,
            "strm": self.strm,
            "subject": self.subject,
            "number": self.number,
            "section": self.section,
            "sectionType": self.section_type,
            "title": self.title,
            "shortTitle": self.short_title,
            "instructors": self.instructors,
            **(
                {"instructorUnixIds": self.instructor_unix_ids}
                if any(self.instructor_unix_ids)
                else {}
            ),
            "meetings": [meeting.to_dict() for meeting in self.meetings],
            "division": self.division,
            "requirements": {
                "ws": self.writing_skills,
                "dpe": self.difference_power_equity,
                "qfr": self.quantitative_formal_reasoning,
            },
            "enrollment": self.enrollment,
            "consent": self.consent,
            "classNumber": self.class_number,
            "classroom": self.classroom,
            "crsid": self.crsid,
            "crossListed": self.cross_listed,
            "url": self.url,
            "cancelled": self.cancelled,
            "tba": self.tba,
            "componentRole": self.component_role,
            "requiresSecondary": self.requires_secondary,
        }


def soupify(html: str) -> BeautifulSoup:
    return BeautifulSoup(html, "lxml")


def is_challenge_page(html: str) -> bool:
    lowered = html.lower()
    return "just a moment" in lowered or "cf-mitigated" in lowered or "challenge-platform" in lowered


def normalize_space(value: str) -> str:
    return " ".join(unescape(value).replace("\xa0", " ").split())


def parse_clock_to_minutes(value: str) -> int:
    match = CLOCK_RE.search(value.strip())
    if not match:
        raise ParseError(f"Unrecognized clock time: {value}")
    hour = int(match.group("hour"))
    minute = int(match.group("minute"))
    ampm = match.group("ampm").lower()
    if hour == 12:
        hour = 0
    if ampm == "pm":
        hour += 12
    return hour * 60 + minute


def format_clock(minutes: int) -> str:
    hour = minutes // 60
    minute = minutes % 60
    suffix = "am" if hour < 12 else "pm"
    display_hour = hour % 12 or 12
    return f"{display_hour}:{minute:02d} {suffix}"


def expand_day_codes(day_codes: str) -> tuple[list[str], str]:
    raw = day_codes.upper().replace(" ", "")
    if raw in ORG_CODES:
        return [], "organizational"
    if raw in DAY_RANGE:
        return DAY_RANGE[raw][:], "class"

    days: list[str] = []
    index = 0
    kind = "class"
    while index < len(raw):
        if raw.startswith("RORG", index):
            kind = "mixed"
            index += 4
            continue
        if raw.startswith("FORG", index):
            kind = "mixed"
            index += 4
            continue
        char = raw[index]
        if char == "-":
            index += 1
            continue
        if char not in DAY_ORDER:
            raise ParseError(f"Unrecognized day code: {day_codes}")
        if char not in days:
            days.append(char)
        index += 1
    days.sort(key=DAY_ORDER.index)
    if not days and kind != "class":
        return [], "organizational"
    return days, "class" if kind == "class" else kind


def parse_meeting_chunk(chunk_html: str) -> Meeting:
    text = normalize_space(BeautifulSoup(chunk_html, "lxml").get_text(" ", strip=True))
    classroom = None
    if "<br" in chunk_html.lower():
        after_break = re.split(r"<br\s*/?>", chunk_html, flags=re.IGNORECASE, maxsplit=1)
        if len(after_break) == 2:
            classroom_text = normalize_space(BeautifulSoup(after_break[1], "lxml").get_text(" ", strip=True))
            classroom = classroom_text or None

    if not text or text.upper() == "TBA" or text.upper().startswith("TBA "):
        if text.upper().startswith("TBA ") and not classroom:
            classroom = text[4:].strip() or None
        return Meeting([], "", None, None, None, None, classroom, "class", True, text or "TBA")

    if text.lower() == "cancelled":
        return Meeting([], "", None, None, None, None, classroom, "class", False, "Cancelled")

    match = TIME_RE.search(text)
    if not match:
        return Meeting([], "", None, None, None, None, classroom, "class", True, text)

    days, kind = expand_day_codes(match.group("days"))
    start_minutes = parse_clock_to_minutes(match.group("start"))
    end_minutes = parse_clock_to_minutes(match.group("end"))
    if classroom is None:
        remainder = normalize_space(text[match.end() :])
        classroom = remainder or None
    return Meeting(
        days=days,
        day_codes=match.group("days").upper(),
        start_minutes=start_minutes,
        end_minutes=end_minutes,
        start_label=format_clock(start_minutes),
        end_label=format_clock(end_minutes),
        classroom=classroom,
        kind="organizational" if kind == "organizational" else "class",
        tba=False,
        raw=text,
    )


def parse_meetings_from_cell(cell: Tag | None) -> list[Meeting]:
    if cell is None:
        return [Meeting([], "", None, None, None, None, None, "class", True, "TBA")]
    html = "".join(str(child) for child in cell.contents)
    chunks = re.split(r"<hr\s*/?>", html, flags=re.IGNORECASE)
    meetings = [parse_meeting_chunk(chunk) for chunk in chunks if normalize_space(BeautifulSoup(chunk, "lxml").get_text(" ", strip=True)) or "<br" in chunk.lower()]
    return meetings or [parse_meeting_chunk(html)]


def parse_catalog_year(html: str) -> str | None:
    match = YEAR_RE.search(html)
    if not match:
        return None
    start = match.group(1)
    end = match.group(2)
    return f"{start}-{end}"


def parse_terms_from_homepage(html: str) -> list[dict]:
    soup = soupify(html)
    terms: list[dict] = []
    for radio in soup.select('input[name="strm"]'):
        strm = (radio.get("value") or "").strip()
        if not strm or strm == "9999":
            continue
        label_tag = soup.find("label", attrs={"for": radio.get("id")})
        label = normalize_space(label_tag.get_text(" ", strip=True) if label_tag else "")
        if not label:
            continue
        terms.append(term_from_label(strm, label))
    return terms


def parse_terms_from_registrar(html: str) -> list[dict]:
    soup = soupify(html)
    terms: list[dict] = []
    for item in soup.select("li.expando"):
        button = item.find("button")
        listing = item.find("ul", id=re.compile(r"^classes-\d+$"))
        if not button or not listing:
            continue
        strm = listing.get("id", "").split("-", 1)[-1]
        label = normalize_space(button.get_text(" ", strip=True))
        if strm and label:
            terms.append(term_from_label(strm, label))
    return terms


def term_from_label(strm: str, label: str) -> dict:
    match = STRM_TERM_RE.search(label)
    year = match.group("year") if match else ""
    lowered = label.lower()
    if "winter" in lowered:
        semester = "winter"
        academic_year = f"{int(year) - 1}-{str(year)[-2:]}" if year else ""
        display = f"Winter Study {year}" if year else label
    elif "spring" in lowered:
        semester = "spring"
        academic_year = f"{int(year) - 1}-{str(year)[-2:]}" if year else ""
        display = f"Spring {year}" if year else label
    else:
        semester = "fall"
        academic_year = f"{year}-{str(int(year) + 1)[-2:]}" if year else ""
        display = f"Fall {year}" if year else label
    slug = f"{academic_year.split('-')[0]}-{semester}" if academic_year else f"{strm}-{semester}"
    return {
        "id": slug,
        "strm": strm,
        "label": display,
        "academicYear": academic_year,
        "semester": semester,
        "file": f"{slug}.json",
    }


def infer_terms_from_list(html: str, catalog_year: str | None) -> list[dict]:
    soup = soupify(html)
    found: dict[str, str] = {}
    for row in soup.select("ul.Rtable > li[id]"):
        row_id = row.get("id") or ""
        parts = row_id.split("-")
        if len(parts) < 4:
            continue
        strm = parts[0]
        accordion = row.select_one("a.Accordion")
        text = normalize_space(accordion.get_text(" ", strip=True) if accordion else "")
        letter_match = re.search(r"\(([FWS])\)", text)
        if strm and letter_match:
            found[strm] = letter_match.group(1)
    terms = []
    year = catalog_year or parse_catalog_year(html) or ""
    start_year = year.split("-")[0] if year else ""
    for strm, letter in sorted(found.items()):
        semester = TERM_LETTERS[letter]
        if semester == "fall" and start_year:
            label = f"Fall {start_year}"
        elif semester == "winter" and start_year:
            label = f"Winter Study {int(start_year) + 1}"
        elif semester == "spring" and start_year:
            label = f"Spring {int(start_year) + 1}"
        else:
            label = f"{semester.title()} {strm}"
        terms.append(term_from_label(strm, label))
    return terms


def parse_division_and_requirements(cell: Tag | None) -> tuple[str | None, bool, bool, bool]:
    division = None
    ws = dpe = qfr = False
    if cell is None:
        return division, ws, dpe, qfr
    for span in cell.select("span.dreq"):
        classes = span.get("class") or []
        title = (span.get("title") or "").lower()
        if "DIV_D1" in classes or title == "division i":
            division = "I"
        elif "DIV_D2" in classes or title == "division ii":
            division = "II"
        elif "DIV_D3" in classes or title == "division iii":
            division = "III"
        elif "DIV_D6" in classes or "no division" in title:
            division = None
        if "WAC_WAC" in classes or "writing skills" in title:
            ws = True
        if "DPE_DPE" in classes or "difference, power, and equity" in title:
            dpe = True
        if "QFR_QFR" in classes or "quantitative/formal reasoning" in title:
            qfr = True
    return division, ws, dpe, qfr


UNIX_PROFILE_RE = re.compile(r"/profile/([A-Za-z][A-Za-z0-9]{1,15})/?$", re.IGNORECASE)


def instructor_unix_id(href: str | None) -> str | None:
    if not href:
        return None
    match = UNIX_PROFILE_RE.search(urlparse(href).path)
    return match.group(1).lower() if match else None


def parse_instructor_entries(cell: Tag | None) -> list[tuple[str, str | None]]:
    if cell is None:
        return []
    entries: list[tuple[str, str | None]] = []
    for link in cell.find_all("a"):
        name = normalize_space(link.get_text(" ", strip=True))
        if name:
            entries.append((name, instructor_unix_id(link.get("href"))))
    if entries:
        return entries
    text = normalize_space(cell.get_text(" ", strip=True))
    return [(text, None)] if text else []


def parse_instructors(cell: Tag | None) -> list[str]:
    return [name for name, _unix_id in parse_instructor_entries(cell)]


def parse_course_code(text: str) -> dict:
    match = COURSE_CODE_RE.match(normalize_space(text))
    if not match:
        raise ParseError(f"Unrecognized course heading: {text}")
    return match.groupdict()


def extract_crsid(href: str | None) -> str | None:
    if not href:
        return None
    query = parse_qs(urlparse(href).query)
    values = query.get("crsid") or []
    return values[0] if values else None


def parse_catalog_list(html: str, academic_year: str, terms_by_strm: dict[str, dict]) -> list[CourseSection]:
    if is_challenge_page(html):
        raise ParseError("Catalog list HTML is a Cloudflare challenge page")
    soup = soupify(html)
    rows = soup.select("ul.Rtable > li[id]")
    if not rows:
        raise ParseError("Catalog list page did not contain course rows")

    sections: list[CourseSection] = []
    for row in rows:
        row_id = row.get("id") or ""
        accordion = row.select_one("a.Accordion")
        heading = normalize_space(accordion.get_text(" ", strip=True) if accordion else "")
        parsed = parse_course_code(heading)
        strm = row_id.split("-", 1)[0]
        term = terms_by_strm.get(strm)
        letter = parsed.get("term")
        semester = term["semester"] if term else TERM_LETTERS.get(letter or "", "")
        year = term["academicYear"] if term else academic_year
        link = row.select_one("a.classinfo")
        href = link.get("href") if link else None
        url = urljoin(CATALOG_BASE, href) if href else f"{CATALOG_BASE}/{parsed['subject'].lower()}/detail/?cn={parsed['number']}"
        division, ws, dpe, qfr = parse_division_and_requirements(row.select_one(".attr"))
        meetings = parse_meetings_from_cell(row.select_one(".times"))
        enroll_cell = row.select_one(".EnrlStat")
        enrollment = normalize_space(enroll_cell.get_text(" ", strip=True) if enroll_cell else "")
        consent_cell = row.select_one(".Consent")
        consent = normalize_space(consent_cell.get_text(" ", strip=True) if consent_cell else "")
        class_cell = None
        for cell in row.select(".Rtable-cell"):
            classes = cell.get("class") or []
            if "Class" in classes and "Nbr" in classes:
                class_cell = cell
                break
        class_number = normalize_space(class_cell.get_text(" ", strip=True) if class_cell else "")
        cancelled = enrollment.lower() == "cancelled" or any(meeting.raw.lower() == "cancelled" for meeting in meetings)
        tba = (not cancelled) and any(meeting.tba for meeting in meetings)
        classrooms = [meeting.classroom for meeting in meetings if meeting.classroom]
        sections.append(
            CourseSection(
                id=row_id,
                academic_year=year,
                semester=semester,
                strm=strm,
                subject=parsed["subject"],
                number=parsed["number"],
                section=parsed["section"],
                section_type=parsed["section_type"],
                title=parsed["title"],
                short_title=parsed["title"],
                instructors=[name for name, _unix_id in parse_instructor_entries(row.select_one(".instructors"))],
                instructor_unix_ids=[unix_id for _name, unix_id in parse_instructor_entries(row.select_one(".instructors"))],
                meetings=meetings,
                division=division,
                writing_skills=ws,
                difference_power_equity=dpe,
                quantitative_formal_reasoning=qfr,
                enrollment=enrollment or ("Cancelled" if cancelled else "Unknown"),
                consent=consent or "None",
                class_number=class_number,
                classroom=classrooms[0] if classrooms else None,
                crsid=extract_crsid(href),
                url=url,
                cancelled=cancelled,
                tba=tba,
            )
        )
    return sections


def parse_registrar_hours(html: str) -> dict[str, dict]:
    if is_challenge_page(html):
        raise ParseError("Registrar class-hours HTML is a Cloudflare challenge page")
    soup = soupify(html)
    records: dict[str, dict] = {}
    for listing in soup.select('ul[id^="classes-"]'):
        strm = listing.get("id", "").split("-", 1)[-1]
        for row in listing.select("li"):
            if "Rtable-header" in (row.get("class") or []):
                continue
            link = row.select_one(".classes a")
            if not link:
                continue
            code = normalize_space(link.get_text(" ", strip=True))
            title = normalize_space(link.get("title") or "")
            full_text = normalize_space(row.select_one(".classes").get_text(" ", strip=True) if row.select_one(".classes") else "")
            if not title and full_text.startswith(code):
                title = full_text[len(code) :].strip()
            class_number = normalize_space(row.select_one(".classnumber").get_text(" ", strip=True) if row.select_one(".classnumber") else "")
            classroom = normalize_space(row.select_one(".classrooms").get_text(" ", strip=True) if row.select_one(".classrooms") else "")
            times = normalize_space(row.select_one(".times").get_text(" ", strip=True) if row.select_one(".times") else "")
            instructor_entries = parse_instructor_entries(row.select_one(".instructors"))
            key = f"{strm}:{class_number}" if class_number else f"{strm}:{code}"
            records[key] = {
                "strm": strm,
                "code": code,
                "title": title,
                "classroom": None if classroom.lower() in {"", "cancelled"} else classroom,
                "times": times,
                "cancelled": classroom.lower() == "cancelled" or times.lower() == "cancelled",
                "crsid": extract_crsid(link.get("href")),
                "instructors": [name for name, _unix_id in instructor_entries],
                "instructorUnixIds": [unix_id for _name, unix_id in instructor_entries],
            }
    if not records:
        raise ParseError("Registrar class-hours page did not contain course rows")
    return records


def merge_registrar_details(sections: Iterable[CourseSection], registrar: dict[str, dict]) -> None:
    for section in sections:
        extra = registrar.get(f"{section.strm}:{section.class_number}") or registrar.get(
            f"{section.strm}:{section.subject} {section.number} - {section.section}"
        )
        if not extra:
            continue
        if extra.get("title"):
            section.title = extra["title"]
        if extra.get("classroom") and not section.classroom:
            section.classroom = extra["classroom"]
            if section.meetings and not section.meetings[0].classroom:
                section.meetings[0].classroom = extra["classroom"]
        if extra.get("crsid") and not section.crsid:
            section.crsid = extra["crsid"]
        registrar_unix_ids = extra.get("instructorUnixIds") or []
        if (
            registrar_unix_ids
            and len(registrar_unix_ids) == len(section.instructors)
            and not any(section.instructor_unix_ids)
        ):
            section.instructor_unix_ids = list(registrar_unix_ids)


def attach_cross_listings(sections: list[CourseSection]) -> None:
    groups: dict[tuple[str, str], list[CourseSection]] = {}
    for section in sections:
        if not section.crsid:
            continue
        groups.setdefault((section.strm, section.crsid), []).append(section)

    for group in groups.values():
        listings = []
        seen = set()
        for section in group:
            key = (section.subject, section.number)
            if key in seen:
                continue
            seen.add(key)
            listings.append(
                {
                    "subject": section.subject,
                    "number": section.number,
                    "division": section.division,
                    "url": section.url,
                }
            )
        listings.sort(key=lambda item: (item["subject"], item["number"]))
        if len(listings) < 2:
            continue
        for section in group:
            section.cross_listed = listings


def assign_component_roles(sections: list[CourseSection]) -> None:
    offerings: dict[tuple[str, str, str], list[CourseSection]] = {}
    for section in sections:
        offerings.setdefault((section.strm, section.subject, section.number), []).append(section)

    for group in offerings.values():
        active = [section for section in group if not section.cancelled]
        has_primary = any(section.section_type not in SECONDARY_TYPES for section in active)
        has_secondary = any(section.section_type in SECONDARY_TYPES for section in active)
        for section in group:
            if section.section_type in SECONDARY_TYPES:
                section.component_role = "secondary"
                section.requires_secondary = False
            elif has_primary and has_secondary:
                section.component_role = "primary"
                section.requires_secondary = True
            else:
                section.component_role = "standalone"
                section.requires_secondary = False


def detect_terms(home_html: str | None, list_html: str, hours_html: str | None) -> list[dict]:
    terms: list[dict] = []
    if home_html and not is_challenge_page(home_html):
        terms = parse_terms_from_homepage(home_html)
    if not terms and hours_html and not is_challenge_page(hours_html):
        terms = parse_terms_from_registrar(hours_html)
    catalog_year = parse_catalog_year(home_html or "") or parse_catalog_year(list_html)
    inferred = infer_terms_from_list(list_html, catalog_year)
    by_strm = {term["strm"]: term for term in terms}
    for term in inferred:
        by_strm.setdefault(term["strm"], term)
    ordered = sorted(by_strm.values(), key=lambda term: term["strm"])
    if not ordered:
        raise ParseError("Could not detect any published semesters")
    return ordered
