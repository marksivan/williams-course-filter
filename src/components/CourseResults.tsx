import { ChevronDown } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { splitMatchGroups } from "../lib/matchGroups";
import { DEFAULT_PAGE_SIZE, paginate } from "../lib/pagination";
import type { MatchResult } from "../types/course";
import { CourseCard } from "./CourseCard";
import { Pagination } from "./Pagination";

interface CourseResultsProps {
  results: MatchResult[];
  loading: boolean;
  error: string | null;
  hasAvailability: boolean;
  excludeUnknownTimes: boolean;
  onExcludeUnknownTimesChange: (value: boolean) => void;
  resetKey: string;
  savedIds: string[];
  conflictedIds: Set<string>;
  onToggleSave: (offeringId: string) => void;
  pageSize?: number;
  onPreview?: (offeringId: string) => void;
}

export function CourseResults({
  results,
  loading,
  error,
  hasAvailability,
  excludeUnknownTimes,
  onExcludeUnknownTimesChange,
  resetKey,
  savedIds,
  conflictedIds,
  onToggleSave,
  pageSize = DEFAULT_PAGE_SIZE,
  onPreview,
}: CourseResultsProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const [page, setPage] = useState(1);
  const [potentialPage, setPotentialPage] = useState(1);
  const [potentialOpen, setPotentialOpen] = useState(false);
  const groups = splitMatchGroups(results, hasAvailability);
  const confirmed = groups.confirmed;
  const potential = excludeUnknownTimes ? [] : groups.potential;

  useEffect(() => {
    setPage(1);
    setPotentialPage(1);
    setPotentialOpen(false);
  }, [resetKey, pageSize, excludeUnknownTimes]);

  const pageResults = paginate(confirmed, page, pageSize);
  const potentialPageResults = paginate(potential, potentialPage, pageSize);
  const noun = hasAvailability
    ? confirmed.length === 1
      ? "confirmed match"
      : "confirmed matches"
    : confirmed.length === 1
      ? "offering"
      : "offerings";

  function goToPage(nextPage: number) {
    setPage(nextPage);
    sectionRef.current?.scrollIntoView?.({ block: "start" });
  }

  if (loading) {
    return (
      <p className="rounded-2xl border border-line bg-card px-4 py-5 text-sm text-muted" role="status">
        Loading courses…
      </p>
    );
  }
  if (error) {
    return (
      <p className="rounded-lg border border-closed bg-closed-bg px-3 py-2 text-sm text-closed" role="alert">
        {error}
      </p>
    );
  }

  return (
    <section ref={sectionRef} aria-live="polite" className="scroll-mt-4 space-y-3">
      {hasAvailability && (
        <div className="flex flex-col gap-2 rounded-2xl border border-line bg-card px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted">
            {confirmed.length} confirmed {confirmed.length === 1 ? "match" : "matches"}
            {!excludeUnknownTimes && (
              <>
                {" · "}
                {groups.potential.length} with unconfirmed{" "}
                {groups.potential.length === 1 ? "schedule" : "schedules"}
              </>
            )}
          </p>
          <label className="inline-flex items-center gap-2 text-sm text-ink">
            <input
              type="checkbox"
              checked={excludeUnknownTimes}
              onChange={(event) => onExcludeUnknownTimesChange(event.target.checked)}
            />
            Exclude courses with unknown meeting times
          </label>
        </div>
      )}

      {confirmed.length === 0 && potential.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-card p-5 text-sm text-muted">
          No courses match this semester, availability, and filters.
        </div>
      ) : (
        <>
          {confirmed.length > 0 && (
            <>
              <Pagination
                page={page}
                pageSize={pageSize}
                total={confirmed.length}
                noun={noun}
                onPageChange={goToPage}
              />
              <div className="space-y-2">
                {pageResults.map((result) => (
                  <CourseCard
                    key={result.offering.id}
                    result={result}
                    saved={savedIds.includes(result.offering.id)}
                    conflicted={conflictedIds.has(result.offering.id)}
                    onToggleSave={() => onToggleSave(result.offering.id)}
                    onPreview={onPreview ? () => onPreview(result.offering.id) : undefined}
                  />
                ))}
              </div>
              <Pagination
                page={page}
                pageSize={pageSize}
                total={confirmed.length}
                noun={noun}
                onPageChange={goToPage}
              />
            </>
          )}

          {hasAvailability && groups.potential.length > 0 && !excludeUnknownTimes && (
            <section className="rounded-2xl border border-line bg-card">
              <button
                type="button"
                className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
                aria-expanded={potentialOpen}
                onClick={() => setPotentialOpen((current) => !current)}
              >
                <span>
                  <span className="block text-sm font-semibold text-ink">
                    Courses with unconfirmed schedules
                  </span>
                  <span className="text-sm text-muted">
                    {groups.potential.length}{" "}
                    {groups.potential.length === 1 ? "course" : "courses"} may fit once meeting times
                    are published.
                  </span>
                </span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-muted ${potentialOpen ? "rotate-180" : ""}`}
                  aria-hidden="true"
                />
              </button>
              {potentialOpen && (
                <div className="space-y-2 border-t border-line px-3 py-3">
                  <Pagination
                    page={potentialPage}
                    pageSize={pageSize}
                    total={potential.length}
                    noun={potential.length === 1 ? "unconfirmed course" : "unconfirmed courses"}
                    onPageChange={setPotentialPage}
                    label="Unconfirmed pagination"
                  />
                  {potentialPageResults.map((result) => (
                    <CourseCard
                      key={result.offering.id}
                      result={result}
                      saved={savedIds.includes(result.offering.id)}
                      conflicted={conflictedIds.has(result.offering.id)}
                      onToggleSave={() => onToggleSave(result.offering.id)}
                      onPreview={onPreview ? () => onPreview(result.offering.id) : undefined}
                    />
                  ))}
                  <Pagination
                    page={potentialPage}
                    pageSize={pageSize}
                    total={potential.length}
                    noun={potential.length === 1 ? "unconfirmed course" : "unconfirmed courses"}
                    onPageChange={setPotentialPage}
                    label="Unconfirmed pagination"
                  />
                </div>
              )}
            </section>
          )}
        </>
      )}
    </section>
  );
}
