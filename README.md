# Williams Course Finder

Williams Course Finder helps Williams College students discover courses that fit their availability and academic requirements. Students choose a semester, add one or more time ranges, and optionally filter by department, division, WS/DPE/QFR, course type, enrollment, consent, or keyword.

The app is a static React site. Course filtering happens entirely in the browser. There is no backend server, database, or login.

## Setup

```bash
npm install
pip install -r scripts/requirements.txt
npm run dev
```

Then open the local Vite URL shown in the terminal.

Useful commands:

```bash
npm test                 # TypeScript tests
python3 -m pytest tests/python -q
python3 scripts/validate.py
npm run build
```

## Architecture

- `src/components/` — semester selector, availability picker, filters, and results
- `src/hooks/` — loading `terms.json` and semester datasets, plus live search state
- `src/lib/` — availability merging, academic filters, and course matching
- `src/types/` — TypeScript interfaces for courses, terms, and filters
- `scripts/` — Python scraper, parser, and JSON validator
- `public/data/` — one JSON file per semester plus `terms.json`
- `tests/` — Vitest and pytest coverage
- `.github/workflows/` — CI, scheduled data refresh, and GitHub Pages deployment

Meeting times are stored as integer minutes since midnight. A meeting fits an availability window when its start is at or after the window start, its end is at or before the window end, and the meeting day is included. Overlapping or adjacent windows on the same day are merged first. A course is a confirmed match only when every required recurring meeting fits the combined availability. Organizational meetings (`RORG`, `FORG`) are ignored. TBA times and unverified lab/conference requirements appear as potential matches.

## Data sources

The scraper reads the official public pages:

- [https://catalog.williams.edu/](https://catalog.williams.edu/) for the current catalog year and published terms
- [https://catalog.williams.edu/list/](https://catalog.williams.edu/list/) for the class grid
- [https://registrar.williams.edu/course-information/class-hours/](https://registrar.williams.edu/course-information/class-hours/) for full titles and classrooms

`robots.txt` on both hosts allows these paths. The scraper checks that permission before requesting pages, waits between requests, uses timeouts, and caches successful responses.

The catalog class grid is server-rendered HTML (`ul.Rtable` rows), not a `<table>`. Each row id begins with a term code such as `1271` for Fall 2026. Cross-listed prefixes share a `crsid` in the course detail URL. Lab and conference sections are treated as required secondary components when the same course also has a primary section.

Newly published semesters are detected from the catalog homepage term list and from term codes in the class grid, so a new semester does not require a source-code change.

## Data updates

Refresh locally with:

```bash
python3 scripts/scrape.py
python3 scripts/validate.py
```

If a live request is blocked or validation fails, the scraper keeps the last successful files in `public/data/`.

To rebuild JSON from saved HTML instead of fetching:

```bash
python3 scripts/scrape.py --html-dir /path/to/saved-html
```

The GitHub Actions workflow `Update data and deploy` runs daily and can also be started manually. It scrapes, validates, commits refreshed JSON when the data changed, builds the React app, and deploys to GitHub Pages. If scraping fails, the workflow validates and publishes the last successful dataset.

## Deployment

The site is hosted on GitHub Pages. The deploy workflow enables Pages and publishes from GitHub Actions. The production build uses the repository base path `/williams-course-filter/`.

After the workflow succeeds, the site is available at:

`https://marksivan.github.io/williams-course-filter/`
