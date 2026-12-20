import { X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { AvailabilityPanel } from "./components/AvailabilityPanel";
import { CourseCard } from "./components/CourseCard";
import { CourseResults } from "./components/CourseResults";
import { FilterPanel, sidebarFilterCount } from "./components/FilterPanel";
import { Footer } from "./components/Footer";
import { Header } from "./components/Header";
import { ResultsToolbar } from "./components/ResultsToolbar";
import { SavedCourses } from "./components/SavedCourses";
import { SemesterSelect } from "./components/SemesterSelect";
import { WeeklyCalendar } from "./components/WeeklyCalendar";
import { useAvailability } from "./hooks/useAvailability";
import { useCourseData } from "./hooks/useCourseData";
import { useCourseSearch } from "./hooks/useCourseSearch";
import { useSavedCourses } from "./hooks/useSavedCourses";
import { useTheme } from "./hooks/useTheme";
import { splitMatchGroups } from "./lib/matchGroups";
import { DEFAULT_PAGE_SIZE } from "./lib/pagination";
import { DEFAULT_SORT, sortResults, type SortKey } from "./lib/sort";
import type { CourseOffering } from "./types/course";

const STALE_AFTER_MS = 14 * 24 * 60 * 60 * 1000;

export default function App() {
  const { terms, selectedTermId, courses, updatedAt, loading, error, setSelectedTermId } =
    useCourseData();
  const availability = useAvailability(selectedTermId);
  const { ranges, setRanges, draft, setDraft, commitments, setCommitments } = availability;
  const originTermLabel = terms.find((term) => term.id === availability.importMeta?.originTermId)?.label;
  const { filters, setFilters, results } = useCourseSearch(courses, ranges);
  const saved = useSavedCourses(selectedTermId, courses);
  const { theme, toggleTheme } = useTheme();
  const [view, setView] = useState<"search" | "saved">("search");
  const [resultsView, setResultsView] = useState<"list" | "calendar">("list");
  const [selectedOffering, setSelectedOffering] = useState<CourseOffering | null>(null);
  const [previewOffering, setPreviewOffering] = useState<CourseOffering | null>(null);
  const [sortKey, setSortKey] = useState<SortKey>(DEFAULT_SORT);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [excludeUnknownTimes, setExcludeUnknownTimes] = useState(false);
  const filtersButtonRef = useRef<HTMLButtonElement>(null);
  const filtersCloseRef = useRef<HTMLButtonElement>(null);

  const stale = Boolean(updatedAt && Date.now() - new Date(updatedAt).getTime() > STALE_AFTER_MS);
  const conflictedIds = useMemo(
    () =>
      new Set(
        saved.conflicts
          .filter((conflict) => !conflict.uncertain)
          .flatMap((conflict) => [conflict.leftId, conflict.rightId]),
      ),
    [saved.conflicts],
  );

  const hasAvailability = ranges.length > 0;
  const groups = useMemo(() => splitMatchGroups(results, hasAvailability), [results, hasAvailability]);
  const confirmedResults = useMemo(() => sortResults(groups.confirmed, sortKey), [groups.confirmed, sortKey]);
  const potentialResults = useMemo(() => sortResults(groups.potential, sortKey), [groups.potential, sortKey]);
  const visibleResults = useMemo(
    () =>
      hasAvailability
        ? excludeUnknownTimes
          ? confirmedResults
          : [...confirmedResults, ...potentialResults]
        : sortResults(results, sortKey),
    [confirmedResults, excludeUnknownTimes, hasAvailability, potentialResults, results, sortKey],
  );
  const filterCount = sidebarFilterCount(filters);
  const countLabel = loading
    ? "Loading courses…"
    : hasAvailability
      ? `${confirmedResults.length} confirmed ${
          confirmedResults.length === 1 ? "match" : "matches"
        }${
          excludeUnknownTimes
            ? ""
            : ` · ${potentialResults.length} unconfirmed`
        }`
      : `${visibleResults.length} ${visibleResults.length === 1 ? "offering" : "offerings"}`;

  const calendarCourses = [
    ...saved.offerings.map((offering) => ({
      offering,
      conflicted: conflictedIds.has(offering.id),
    })),
    ...(previewOffering && !saved.isSaved(previewOffering.id)
      ? [{ offering: previewOffering, conflicted: false, preview: true }]
      : []),
  ];

  useEffect(() => {
    if (!selectedOffering) {
      return;
    }
    document.getElementById("calendar-course-details")?.scrollIntoView({ block: "start" });
  }, [selectedOffering]);

  useEffect(() => {
    if (!filtersOpen) {
      return;
    }
    filtersCloseRef.current?.focus();
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setFiltersOpen(false);
        filtersButtonRef.current?.focus();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [filtersOpen]);

  const sidebar = (
    <div className="space-y-4">
      <section className="rounded-2xl border border-line bg-card p-4">
        <SemesterSelect terms={terms} value={selectedTermId} onChange={setSelectedTermId} />
      </section>
      <AvailabilityPanel
        ranges={ranges}
        draft={draft}
        onDraftChange={setDraft}
        onRangesChange={setRanges}
        onApplyAvailability={availability.applyImportedAvailability}
        onClearAvailability={availability.clearAvailability}
        commitments={commitments}
        importMeta={availability.importMeta}
        reusableSchedule={availability.reusableSchedule}
        originTermLabel={originTermLabel}
        onCommitmentsChange={setCommitments}
        onSaveImport={availability.saveImportedSchedule}
        onImportHoursChange={availability.updateImportHours}
        onImportOptionsChange={availability.updateImportOptions}
        onReuseSchedule={availability.reusePreviousSchedule}
        onClearImport={availability.clearImport}
      />
      <FilterPanel courses={courses} filters={filters} onChange={setFilters} />
    </div>
  );

  return (
    <div className="flex min-h-screen flex-col bg-page text-ink">
      <Header
        updatedAt={updatedAt}
        stale={stale}
        view={view}
        savedCount={saved.savedIds.length}
        theme={theme}
        onViewChange={setView}
        onToggleTheme={toggleTheme}
      />
      <main className="mx-auto grid w-full max-w-[96rem] flex-1 gap-6 px-4 py-5 lg:grid-cols-[minmax(300px,340px)_minmax(0,1fr)] lg:px-6">
        <aside className="sidebar-scroll hidden min-w-0 lg:sticky lg:top-4 lg:block lg:max-h-[calc(100vh-2rem)] lg:self-start lg:overflow-y-auto lg:pr-1">
          {sidebar}
        </aside>

        <div className="min-w-0 space-y-4">
          {view === "search" && (
            <ResultsToolbar
              keyword={filters.keyword}
              onKeywordChange={(keyword) => setFilters({ ...filters, keyword })}
              countLabel={countLabel}
              sortKey={sortKey}
              onSortChange={setSortKey}
              pageSize={pageSize}
              onPageSizeChange={setPageSize}
              resultsView={resultsView}
              onResultsViewChange={setResultsView}
              filterCount={filterCount}
              onOpenFilters={() => setFiltersOpen(true)}
              filtersButtonRef={filtersButtonRef}
            />
          )}

          <div className="space-y-4 lg:hidden">
            <section className="rounded-2xl border border-line bg-card p-4">
              <SemesterSelect terms={terms} value={selectedTermId} onChange={setSelectedTermId} />
            </section>
            <AvailabilityPanel
              ranges={ranges}
              draft={draft}
              onDraftChange={setDraft}
              onRangesChange={setRanges}
              onApplyAvailability={availability.applyImportedAvailability}
              onClearAvailability={availability.clearAvailability}
              commitments={commitments}
              importMeta={availability.importMeta}
              reusableSchedule={availability.reusableSchedule}
              originTermLabel={originTermLabel}
              onCommitmentsChange={setCommitments}
              onSaveImport={availability.saveImportedSchedule}
              onImportHoursChange={availability.updateImportHours}
              onImportOptionsChange={availability.updateImportOptions}
              onReuseSchedule={availability.reusePreviousSchedule}
              onClearImport={availability.clearImport}
            />
          </div>

          {view === "saved" ? (
            <SavedCourses
              offerings={saved.offerings}
              conflicts={saved.conflicts}
              loading={loading}
              onToggleSave={saved.toggle}
              onFindCourses={() => setView("search")}
            />
          ) : resultsView === "calendar" ? (
            <section className="min-w-0 overflow-hidden rounded-2xl border border-line bg-card p-4">
              <div className="mb-3 flex items-end justify-between gap-3">
                <h2 className="text-base font-semibold text-ink">Weekly calendar</h2>
                <p className="text-sm text-muted">
                  {saved.offerings.length === 0
                    ? "Save courses to place them on the calendar."
                    : `${saved.offerings.length} saved ${saved.offerings.length === 1 ? "course" : "courses"}`}
                </p>
              </div>
              {saved.offerings.length === 0 && (
                <div className="mb-3 rounded-xl border border-dashed border-line bg-page p-4 text-center">
                  <p className="text-sm text-muted">No saved courses yet. Find a course and use the bookmark to add it here.</p>
                  <button
                    type="button"
                    className="mt-3 rounded-lg bg-williams px-3 py-2 text-sm font-medium text-white hover:bg-williams-secondary"
                    onClick={() => setResultsView("list")}
                  >
                    Find courses
                  </button>
                </div>
              )}
              {(saved.offerings.length > 0 || previewOffering || commitments.length > 0 || ranges.length > 0) && (
                <WeeklyCalendar
                  availability={ranges}
                  commitments={commitments}
                  commitmentsAreConstraints={availability.importMeta?.reused === true}
                  courses={calendarCourses}
                  onSelectCourse={setSelectedOffering}
                  selectedOfferingId={selectedOffering?.id ?? null}
                />
              )}
              {saved.conflicts.some((conflict) => !conflict.uncertain) && (
                <p className="mt-3 text-sm text-closed" role="status">
                  Some saved courses overlap. Conflicting blocks are outlined in red.
                </p>
              )}
              {selectedOffering && (
                <div className="mt-3" id="calendar-course-details">
                  <CourseCard
                    result={{
                      offering: selectedOffering,
                      course: selectedOffering.representative,
                      status: "available",
                      compatibleSecondaries: [],
                      reasons: [],
                    }}
                    saved={saved.isSaved(selectedOffering.id)}
                    conflicted={conflictedIds.has(selectedOffering.id)}
                    onToggleSave={() => saved.toggle(selectedOffering.id)}
                  />
                </div>
              )}
            </section>
          ) : (
            <CourseResults
              results={visibleResults}
              loading={loading}
              error={error}
              hasAvailability={hasAvailability}
              excludeUnknownTimes={excludeUnknownTimes}
              onExcludeUnknownTimesChange={setExcludeUnknownTimes}
              resetKey={`${selectedTermId}|${JSON.stringify(ranges)}|${JSON.stringify(filters)}|${sortKey}`}
              savedIds={saved.savedIds}
              conflictedIds={conflictedIds}
              onToggleSave={saved.toggle}
              pageSize={pageSize}
              onPreview={(offeringId) => {
                if (!window.matchMedia("(hover: hover)").matches) {
                  return;
                }
                const match = visibleResults.find((result) => result.offering.id === offeringId);
                setPreviewOffering(match?.offering ?? null);
              }}
            />
          )}
        </div>
      </main>
      <Footer />

      {filtersOpen && (
        <div className="fixed inset-0 z-30 lg:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-ink/40"
            aria-label="Close filters"
            onClick={() => setFiltersOpen(false)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="mobile-filters-title"
            className="absolute inset-y-0 left-0 flex w-[min(100%,22rem)] flex-col bg-page p-4 shadow-sm"
          >
            <div className="mb-3 flex items-center justify-between">
              <h2 id="mobile-filters-title" className="text-base font-semibold text-ink">
                Filters
              </h2>
              <button
                ref={filtersCloseRef}
                type="button"
                className="rounded-lg p-2 text-muted hover:bg-card hover:text-ink"
                aria-label="Close filters"
                onClick={() => {
                  setFiltersOpen(false);
                  filtersButtonRef.current?.focus();
                }}
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto">
              <FilterPanel courses={courses} filters={filters} onChange={setFilters} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
