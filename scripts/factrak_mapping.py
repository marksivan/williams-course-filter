#!/usr/bin/env python3
"""Refresh the Factrak professor directory used for profile links.

WSO identifies professors by numeric user ID. The public Factrak profile path is
/factrak/professor/{id}. The professor listing API requires a Bearer token, so
this script contacts WSO only when WSO_API_TOKEN is set. It stores identity
fields only: professor ID, name, unix ID, and nickname. Ratings and reviews are
discarded.
"""

from __future__ import annotations

import argparse
import json
import os
import sys
from datetime import datetime, timezone
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_DATA_DIR = ROOT / "public" / "data"
DIRECTORY_NAME = "factrak-professors.json"
PROFESSORS_URL = "https://wso.williams.edu/api/v2/factrak/professors"
PAGE_SIZE = 100
MAX_PAGES = 50
USER_AGENT = (
    "WilliamsCourseFinder/1.0 "
    "(educational student project; +https://github.com/marksivan/williams-course-filter)"
)
class MappingError(RuntimeError):
    pass


def utc_now() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")


def empty_directory() -> dict:
    return {
        "updatedAt": None,
        "source": PROFESSORS_URL,
        "professors": [],
    }


def directory_path(data_dir: Path) -> Path:
    return data_dir / DIRECTORY_NAME


def load_directory(data_dir: Path) -> dict:
    path = directory_path(data_dir)
    if not path.exists():
        return empty_directory()
    payload = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(payload, dict):
        raise MappingError(f"{path} must be an object")
    professors = payload.get("professors")
    if not isinstance(professors, list):
        raise MappingError(f"{path} must include a professors list")
    return {
        "updatedAt": payload.get("updatedAt"),
        "source": payload.get("source") or PROFESSORS_URL,
        "professors": [sanitize_professor(item) for item in professors if sanitize_professor(item)],
    }


def sanitize_professor(record: object) -> dict | None:
    if not isinstance(record, dict):
        return None
    professor_id = record.get("id")
    name = record.get("name")
    if not isinstance(professor_id, int) or professor_id <= 0:
        return None
    if not isinstance(name, str) or not name.strip():
        return None
    professor_type = record.get("type")
    if professor_type not in (None, "professor"):
        return None
    cleaned = {"id": professor_id, "name": name.strip()}
    unix_id = record.get("unixID", record.get("unixId"))
    if isinstance(unix_id, str) and unix_id.strip():
        cleaned["unixId"] = unix_id.strip()
    nickname = record.get("nickname")
    if isinstance(nickname, str) and nickname.strip():
        cleaned["nickname"] = nickname.strip()
    return cleaned


def write_directory(data_dir: Path, directory: dict) -> None:
    data_dir.mkdir(parents=True, exist_ok=True)
    directory_path(data_dir).write_text(json.dumps(directory, indent=2) + "\n", encoding="utf-8")


def fetch_professor_page(token: str, offset: int) -> list[dict]:
    query = urlencode({"limit": PAGE_SIZE, "offset": offset})
    request = Request(
        f"{PROFESSORS_URL}?{query}",
        headers={
            "User-Agent": USER_AGENT,
            "Accept": "application/json",
            "Authorization": f"Bearer {token}",
        },
    )
    try:
        with urlopen(request, timeout=30) as response:
            payload = json.loads(response.read().decode("utf-8"))
    except HTTPError as exc:
        raise MappingError(f"WSO professor listing returned HTTP {exc.code}") from exc
    except (URLError, TimeoutError, json.JSONDecodeError) as exc:
        raise MappingError(f"Could not read the WSO professor listing: {exc}") from exc
    if not isinstance(payload, list):
        raise MappingError("WSO professor listing did not return a list")
    return payload


def fetch_professors(token: str) -> list[dict]:
    professors: list[dict] = []
    seen: set[int] = set()
    for page in range(MAX_PAGES):
        batch = fetch_professor_page(token, page * PAGE_SIZE)
        if not batch:
            break
        for record in batch:
            cleaned = sanitize_professor(record)
            if not cleaned or cleaned["id"] in seen:
                continue
            seen.add(cleaned["id"])
            professors.append(cleaned)
        if len(batch) < PAGE_SIZE:
            break
    else:
        raise MappingError("WSO professor listing exceeded the page limit")
    professors.sort(key=lambda item: item["id"])
    return professors


def refresh_directory(data_dir: Path, token: str | None) -> dict:
    existing = load_directory(data_dir)
    if not token:
        if not directory_path(data_dir).exists():
            write_directory(data_dir, existing)
        return existing
    professors = fetch_professors(token)
    directory = {
        "updatedAt": utc_now(),
        "source": PROFESSORS_URL,
        "professors": professors,
    }
    write_directory(data_dir, directory)
    return directory


def main() -> int:
    parser = argparse.ArgumentParser(description="Refresh Factrak professor identity mappings")
    parser.add_argument("--data-dir", default=str(DEFAULT_DATA_DIR))
    args = parser.parse_args()
    token = os.environ.get("WSO_API_TOKEN", "").strip() or None
    try:
        directory = refresh_directory(Path(args.data_dir), token)
    except (MappingError, OSError, json.JSONDecodeError) as exc:
        print(f"Factrak mapping refresh failed: {exc}", file=sys.stderr)
        print("Keeping the last professor mapping.", file=sys.stderr)
        return 1
    if token:
        print(json.dumps({"professorCount": len(directory["professors"]), "updatedAt": directory["updatedAt"]}))
    else:
        print("No WSO_API_TOKEN set; kept the existing Factrak professor mapping.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
