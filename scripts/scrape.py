#!/usr/bin/env python3
"""Fetch and normalize Williams College course data into public/data JSON files."""

from __future__ import annotations

import argparse
import json
import shutil
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from urllib.robotparser import RobotFileParser

import requests

from catalog_parser import (
    CATALOG_BASE,
    ParseError,
    assign_component_roles,
    attach_cross_listings,
    detect_terms,
    is_challenge_page,
    merge_registrar_details,
    parse_catalog_list,
    parse_catalog_year,
    parse_registrar_hours,
)
from validate import ValidationError, validate_dataset

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_DATA_DIR = ROOT / "public" / "data"
CACHE_DIR = Path(__file__).resolve().parent / ".cache"
USER_AGENT = (
    "WilliamsCourseFinder/1.0 "
    "(educational student project; +https://github.com/marksivan/williams-course-filter)"
)
REQUEST_TIMEOUT = 30
REQUEST_DELAY_SECONDS = 1.5
CATALOG_HOME = "https://catalog.williams.edu/"
CATALOG_LIST = "https://catalog.williams.edu/list/"
REGISTRAR_HOURS = "https://registrar.williams.edu/course-information/class-hours/"
ROBOTS_URLS = [
    "https://catalog.williams.edu/robots.txt",
    "https://registrar.williams.edu/robots.txt",
]


class ScrapeError(RuntimeError):
    pass


def utc_now() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")


def read_html_file(directory: Path, *names: str) -> str | None:
    for name in names:
        path = directory / name
        if path.exists():
            return path.read_text(encoding="utf-8")
    return None


class Fetcher:
    def __init__(self, cache_dir: Path, delay: float = REQUEST_DELAY_SECONDS) -> None:
        self.session = requests.Session()
        self.session.headers.update(
            {
                "User-Agent": USER_AGENT,
                "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
                "Accept-Language": "en-US,en;q=0.9",
            }
        )
        self.cache_dir = cache_dir
        self.cache_dir.mkdir(parents=True, exist_ok=True)
        self.delay = delay
        self._last_request = 0.0

    def _cache_path(self, url: str) -> Path:
        safe = url.replace("https://", "").replace("/", "_")
        return self.cache_dir / f"{safe}.html"

    def get(self, url: str, use_cache: bool = True) -> str:
        cache_path = self._cache_path(url)
        if use_cache and cache_path.exists():
            cached = cache_path.read_text(encoding="utf-8")
            if cached and not is_challenge_page(cached):
                return cached

        elapsed = time.monotonic() - self._last_request
        if self._last_request and elapsed < self.delay:
            time.sleep(self.delay - elapsed)

        try:
            response = self.session.get(url, timeout=REQUEST_TIMEOUT)
        except requests.RequestException as exc:
            raise ScrapeError(f"Request failed for {url}: {exc}") from exc
        self._last_request = time.monotonic()

        if response.status_code != 200:
            raise ScrapeError(f"Unexpected status {response.status_code} for {url}")
        html = response.text
        if is_challenge_page(html) or response.headers.get("cf-mitigated") == "challenge":
            raise ScrapeError(
                f"Automated retrieval of {url} was blocked by a bot challenge. "
                "Keeping the last successfully published dataset."
            )
        cache_path.write_text(html, encoding="utf-8")
        return html


def robots_allow(fetcher: Fetcher, url: str) -> bool:
    parsed_host = url.split("/")[2]
    robots_url = f"https://{parsed_host}/robots.txt"
    parser = RobotFileParser()
    try:
        robots_txt = fetcher.get(robots_url)
    except ScrapeError as exc:
        raise ScrapeError(f"Could not verify robots.txt at {robots_url}: {exc}") from exc
    parser.parse(robots_txt.splitlines())
    return parser.can_fetch(USER_AGENT, url)


def ensure_scraping_permitted(fetcher: Fetcher) -> None:
    targets = [CATALOG_HOME, CATALOG_LIST, REGISTRAR_HOURS]
    for url in targets:
        if not robots_allow(fetcher, url):
            raise ScrapeError(f"robots.txt disallows fetching {url}")


def build_dataset(
    home_html: str | None,
    list_html: str,
    hours_html: str | None,
    updated_at: str,
) -> tuple[dict, dict[str, dict]]:
    terms = detect_terms(home_html, list_html, hours_html)
    academic_year = (
        parse_catalog_year(home_html or "")
        or parse_catalog_year(list_html)
        or terms[0]["academicYear"]
    )
    terms_by_strm = {term["strm"]: term for term in terms}
    sections = parse_catalog_list(list_html, academic_year, terms_by_strm)
    if hours_html:
        merge_registrar_details(sections, parse_registrar_hours(hours_html))
    attach_cross_listings(sections)
    assign_component_roles(sections)

    files: dict[str, dict] = {}
    term_entries = []
    for term in terms:
        courses = [section.to_dict() for section in sections if section.strm == term["strm"]]
        courses.sort(key=lambda course: (course["subject"], course["number"], course["section"]))
        files[term["file"]] = {
            "term": term,
            "updatedAt": updated_at,
            "source": {
                "catalogList": CATALOG_LIST,
                "catalogHome": CATALOG_HOME,
                "registrarHours": REGISTRAR_HOURS,
            },
            "courses": courses,
        }
        term_entries.append(
            {
                **term,
                "updatedAt": updated_at,
                "courseCount": len(courses),
            }
        )

    manifest = {
        "updatedAt": updated_at,
        "catalogYear": academic_year,
        "terms": term_entries,
    }
    return manifest, files


def write_dataset(output_dir: Path, manifest: dict, files: dict[str, dict]) -> None:
    output_dir.mkdir(parents=True, exist_ok=True)
    for filename, payload in files.items():
        (output_dir / filename).write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")
    (output_dir / "terms.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")


def preserve_existing_on_failure(data_dir: Path, backup_dir: Path) -> None:
    if backup_dir.exists():
        if data_dir.exists():
            shutil.rmtree(data_dir)
        shutil.copytree(backup_dir, data_dir)


def scrape(
    data_dir: Path,
    html_dir: Path | None = None,
    cache_dir: Path = CACHE_DIR,
    skip_robots: bool = False,
) -> dict:
    updated_at = utc_now()
    backup_dir = data_dir.parent / ".data-backup"
    if data_dir.exists():
        if backup_dir.exists():
            shutil.rmtree(backup_dir)
        shutil.copytree(data_dir, backup_dir)

    staging_dir = data_dir.parent / ".data-staging"
    if staging_dir.exists():
        shutil.rmtree(staging_dir)

    try:
        if html_dir:
            home_html = read_html_file(html_dir, "home.raw_initial.html", "catalog-home-sample.html", "home.html")
            list_html = read_html_file(html_dir, "list.raw_initial.html", "catalog-list-sample.html", "list.html")
            hours_html = read_html_file(html_dir, "hours.raw_initial.html", "registrar-hours-sample.html", "hours.html")
            if not list_html:
                raise ScrapeError(f"No catalog list HTML found in {html_dir}")
        else:
            fetcher = Fetcher(cache_dir)
            if not skip_robots:
                ensure_scraping_permitted(fetcher)
            home_html = fetcher.get(CATALOG_HOME)
            list_html = fetcher.get(CATALOG_LIST)
            hours_html = fetcher.get(REGISTRAR_HOURS)

        manifest, files = build_dataset(home_html, list_html, hours_html, updated_at)
        write_dataset(staging_dir, manifest, files)
        summary = validate_dataset(staging_dir, data_dir if data_dir.exists() else None)
        if data_dir.exists():
            shutil.rmtree(data_dir)
        shutil.move(str(staging_dir), str(data_dir))
        if backup_dir.exists():
            shutil.rmtree(backup_dir)
        return summary
    except (ScrapeError, ParseError, ValidationError, OSError) as exc:
        if staging_dir.exists():
            shutil.rmtree(staging_dir)
        preserve_existing_on_failure(data_dir, backup_dir)
        if backup_dir.exists():
            shutil.rmtree(backup_dir)
        raise ScrapeError(str(exc)) from exc


def main() -> int:
    parser = argparse.ArgumentParser(description="Scrape Williams College course data")
    parser.add_argument("--data-dir", default=str(DEFAULT_DATA_DIR))
    parser.add_argument("--html-dir", help="Parse previously saved HTML instead of fetching live pages")
    parser.add_argument("--skip-robots", action="store_true", help="Skip robots.txt checks (tests only)")
    args = parser.parse_args()
    try:
        summary = scrape(
            Path(args.data_dir),
            html_dir=Path(args.html_dir) if args.html_dir else None,
            skip_robots=args.skip_robots,
        )
    except ScrapeError as exc:
        print(f"Scrape failed: {exc}", file=sys.stderr)
        return 1
    print(json.dumps(summary, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
