# Williams Course Finder

Williams Course Finder helps Williams College students discover courses that fit their availability and academic requirements. Students choose a semester, enter time ranges or import an ICS/CSV schedule, filter by one or more departments and divisions, save a shortlist, and compare courses in list or calendar view.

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

- `src/components/` — semester selector, availability, schedule import, filters, results, saved courses, and weekly calendar
- `src/data/` — course source interface; the current implementation loads static JSON so a future authorized WSO course API can replace it without changing matching logic
- `src/hooks/` — loading semester datasets through the course source, live search state, saved-course persistence, and light/dark theme
- `src/lib/` — availability merging, academic filters, cross-list grouping, course matching, and browser-only schedule import
- `src/types/` — TypeScript interfaces for courses, terms, and filters
- `scripts/` — Python scraper, parser, and JSON validator
- `public/data/` — one JSON file per semester plus `terms.json`
- `tests/` — Vitest and pytest coverage
- `.github/workflows/` — CI, scheduled data refresh, and GitHub Pages deployment

Meeting times are stored as integer minutes since midnight. A meeting fits an availability window when its start is at or after the window start, its end is at or before the window end, and the meeting day is included. Overlapping or adjacent windows on the same day are merged first. A course is a confirmed match only when every required recurring meeting fits the combined availability. Organizational meetings (`RORG`, `FORG`) are ignored. TBA times, tutorials with unknown meeting times, and unverified lab/conference requirements appear as potential matches. Cross-listed prefixes that share a catalog `crsid` and section are shown as one offering, with each prefix and division preserved. When no availability is set, results are labeled as available offerings rather than confirmed matches.

Manually entered availability is stored in the browser and stays in place when the semester, filters, or views change. Start and end times can be typed or chosen from a 5-minute dropdown. Imported ICS and CSV schedules stay on the student's device, including event titles, meeting times, the source filename, and the semester they were imported for. Returning to that semester restores the import automatically. Another semester can reuse the saved schedule as availability constraints without treating those meetings as current enrollment. Students can replace or clear an import without losing a schedule that is still attached to another semester. Students can switch time labels between 12-hour and 24-hour formats without changing the underlying meeting times.

When availability is set, confirmed matches appear first and courses with unconfirmed schedules stay in a separate collapsible section with their own pagination. Students can exclude unknown meeting times entirely. Sorting applies independently within each group. When no availability is set, the list shows eligible offerings without claiming that their schedules were verified.

Schedule import accepts ICS and CSV files and parses them in the browser. ICS imports can use a chosen week, recurring events only, or the entire imported schedule. The selected mode, week, and commitments stay on the student's device. The import panel includes export steps for WSO Factrak and Google Calendar and still accepts generic calendar files. Students can enter times manually or import a file from the same availability card. A sample CSV is available at `public/sample-schedule.csv`. Imported schedule data stays on the student's device. Keyword search sits above the results. List results are sorted and then paginated in the browser after filters are applied. Saved courses stay in `localStorage` and are stored separately for each semester. The interface uses centralized color tokens, light and dark mode, a department multi-select, and a weekly calendar of saved courses, imported commitments, and availability.

## Data sources

The scraper reads the official public pages:

- [https://catalog.williams.edu/](https://catalog.williams.edu/) for the current catalog year and published terms
- [https://catalog.williams.edu/list/](https://catalog.williams.edu/list/) for the class grid
- [https://registrar.williams.edu/course-information/class-hours/](https://registrar.williams.edu/course-information/class-hours/) for full titles and classrooms

`robots.txt` on both hosts allows these paths. The scraper checks that permission before requesting pages, waits between requests, uses timeouts, and caches successful responses.

Instructor names link to WSO Factrak profiles only when a verified professor ID is available. WSO identifies professors by numeric user ID, and the profile path is `https://wso.williams.edu/factrak/professor/{id}`. The professor listing API requires a Bearer token, so Course Finder does not call WSO from the browser and does not guess IDs. `scripts/factrak_mapping.py` refreshes `public/data/factrak-professors.json` only when `WSO_API_TOKEN` is set. The saved directory keeps professor ID, name, unix ID, and nickname. Ratings and reviews are not stored. Names that are missing or ambiguous stay plain text. Opening a profile lets WSO handle its own login.

The catalog class grid is server-rendered HTML (`ul.Rtable` rows), not a `<table>`. Each row id begins with a term code such as `1271` for Fall 2026. Cross-listed prefixes share a `crsid` in the course detail URL. Lab and conference sections are treated as required secondary components when the same course also has a primary section.

Newly published semesters are detected from the catalog homepage term list and from term codes in the class grid, so a new semester does not require a source-code change.

## Data updates

Refresh locally with:

```bash
python3 scripts/scrape.py
python3 scripts/factrak_mapping.py
python3 scripts/validate.py
```

If a live request is blocked or validation fails, the scraper keeps the last successful files in `public/data/`.

To rebuild JSON from saved HTML instead of fetching:

```bash
python3 scripts/scrape.py --html-dir /path/to/saved-html
```

The GitHub Actions workflow `Update data and deploy` runs daily and can also be started manually. It scrapes, refreshes Factrak professor mappings when the `WSO_API_TOKEN` secret is available, validates, commits refreshed JSON when the data changed, builds the React app, and deploys to GitHub Pages. If scraping fails, the workflow validates and publishes the last successful dataset. If the mapping refresh cannot run, the last professor directory is kept and unmatched instructor names stay plain text.

## Deployment

The site is hosted on GitHub Pages. The deploy workflow enables Pages and publishes from GitHub Actions. The production build uses the repository base path `/williams-course-finder/`.

After the workflow succeeds, the site is available at:

`https://marksivan.github.io/williams-course-finder/`
