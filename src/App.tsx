import { useMemo, useState } from "react";
import { AvailabilityPicker } from "./components/AvailabilityPicker";
import { CourseResults } from "./components/CourseResults";
import { FilterPanel } from "./components/FilterPanel";
import { Header } from "./components/Header";
import { SavedCourses } from "./components/SavedCourses";
import { ScheduleImport } from "./components/ScheduleImport";
import { SemesterSelect } from "./components/SemesterSelect";
import { WeeklyCalendar } from "./components/WeeklyCalendar";
import { useCourseData } from "./hooks/useCourseData";
import { useCourseSearch } from "./hooks/useCourseSearch";
import { useSavedCourses } from "./hooks/useSavedCourses";
import type { CourseOffering, ScheduleCommitment } from "./types/course";
import { CourseCard } from "./components/CourseCard";

const STALE_AFTER_MS = 14 * 24 * 60 * 60 * 1000;

export default function App() {
  const { terms, selectedTermId, courses, updatedAt, loading, error, setSelectedTermId } =
    useCourseData();
  const { ranges, setRanges, filters, setFilters, results } = useCourseSearch(courses);
  const saved = useSavedCourses(selectedTermId, courses);
  const [view, setView] = useState<"search" | "saved">("search");
  const [resultsView, setResultsView] = useState<"list" | "calendar">("list");
  const [commitments, setCommitments] = useState<ScheduleCommitment[]>([]);
  const [selectedOffering, setSelectedOffering] = useState<CourseOffering | null>(null);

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

  const calendarCourses = saved.offerings.map((offering) => ({
    offering,
    conflicted: conflictedIds.has(offering.id),
  }));

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Header
        updatedAt={updatedAt}
        stale={stale}
        view={view}
        savedCount={saved.savedIds.length}
        onViewChange={setView}
      />
      <main className="mx-auto grid max-w-6xl gap-4 px-4 py-4 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-3 lg:sticky lg:top-3 lg:max-h-[calc(100vh-1.5rem)] lg:self-start lg:overflow-y-auto lg:pr-1">
          <section className="rounded-lg border border-slate-200 bg-white p-3">
            <SemesterSelect terms={terms} value={selectedTermId} onChange={setSelectedTermId} />
            <p className="mt-2 text-sm text-slate-600 lg:hidden">
              {loading
                ? "Loading courses…"
                : ranges.length === 0
                  ? `${results.length} offerings`
                  : `${results.length} matching courses`}
            </p>
          </section>
          <AvailabilityPicker ranges={ranges} onChange={setRanges} />
          <ScheduleImport
            commitments={commitments}
            onCommitmentsChange={setCommitments}
            onApplyAvailability={setRanges}
          />
          <FilterPanel courses={courses} filters={filters} onChange={setFilters} />
        </div>

        <div className="min-w-0 space-y-3">
          {view === "search" && (
            <div className="flex gap-2">
              <button
                type="button"
                className={`rounded-md px-3 py-1.5 text-sm font-medium ${
                  resultsView === "list" ? "bg-[#4f0083] text-white" : "border border-slate-300 bg-white"
                }`}
                onClick={() => setResultsView("list")}
              >
                List
              </button>
              <button
                type="button"
                className={`rounded-md px-3 py-1.5 text-sm font-medium ${
                  resultsView === "calendar"
                    ? "bg-[#4f0083] text-white"
                    : "border border-slate-300 bg-white"
                }`}
                onClick={() => setResultsView("calendar")}
              >
                Calendar
              </button>
            </div>
          )}

          {view === "saved" ? (
            <SavedCourses
              offerings={saved.offerings}
              conflicts={saved.conflicts}
              loading={loading}
              onToggleSave={saved.toggle}
            />
          ) : resultsView === "calendar" ? (
            <section className="min-w-0 overflow-hidden rounded-lg border border-slate-200 bg-white p-3">
              <div className="mb-2 flex items-end justify-between gap-3">
                <h2 className="text-base font-semibold">Weekly calendar</h2>
                <p className="text-sm text-slate-600">
                  {saved.offerings.length === 0
                    ? "Save courses to place them on the calendar."
                    : `${saved.offerings.length} saved ${saved.offerings.length === 1 ? "course" : "courses"}`}
                </p>
              </div>
              <WeeklyCalendar
                availability={ranges}
                commitments={commitments}
                courses={calendarCourses}
                conflicts={saved.conflicts}
                onSelectCourse={setSelectedOffering}
              />
              {selectedOffering && (
                <div className="mt-3">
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
              results={results}
              loading={loading}
              error={error}
              hasAvailability={ranges.length > 0}
              savedIds={saved.savedIds}
              conflictedIds={conflictedIds}
              onToggleSave={saved.toggle}
            />
          )}
        </div>
      </main>
    </div>
  );
}
