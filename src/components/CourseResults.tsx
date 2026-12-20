import { useEffect, useRef, useState } from "react";
import { DEFAULT_PAGE_SIZE, paginate } from "../lib/pagination";
import type { MatchResult } from "../types/course";
import { CourseCard } from "./CourseCard";
import { Pagination } from "./Pagination";

interface CourseResultsProps {
  results: MatchResult[];
  loading: boolean;
  error: string | null;
  hasAvailability: boolean;
  resetKey: string;
  savedIds: string[];
  conflictedIds: Set<string>;
  onToggleSave: (offeringId: string) => void;
}

export function CourseResults({
  results,
  loading,
  error,
  hasAvailability,
  resetKey,
  savedIds,
  conflictedIds,
  onToggleSave,
}: CourseResultsProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);

  useEffect(() => {
    setPage(1);
  }, [resetKey, pageSize]);

  const confirmed = results.filter((result) => result.status === "confirmed");
  const available = results.filter((result) => result.status === "available");
  const potential = results.filter((result) => result.status === "potential");
  const ordered = hasAvailability ? [...confirmed, ...potential] : [...available, ...potential];
  const pageResults = paginate(ordered, page, pageSize);
  const pageConfirmed = pageResults.filter((result) => result.status === "confirmed");
  const pageAvailable = pageResults.filter((result) => result.status === "available");
  const pagePotential = pageResults.filter((result) => result.status === "potential");

  function goToPage(nextPage: number) {
    setPage(nextPage);
    sectionRef.current?.scrollIntoView?.({ block: "start" });
  }

  if (loading) {
    return (
      <p className="rounded-lg border border-slate-200 bg-white px-3 py-4 text-sm text-slate-600" role="status">
        Loading courses…
      </p>
    );
  }
  if (error) {
    return (
      <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
        {error}
      </p>
    );
  }

  const noun = hasAvailability
    ? results.length === 1
      ? "course"
      : "courses"
    : results.length === 1
      ? "offering"
      : "offerings";
  const countLabel = `${results.length} ${
    hasAvailability ? (results.length === 1 ? "matching course" : "matching courses") : noun
  }`;

  return (
    <section ref={sectionRef} aria-live="polite" className="scroll-mt-3">
      <div className="mb-3 flex items-end justify-between gap-3">
        <h2 className="text-base font-semibold text-slate-900">
          {hasAvailability ? "Results" : "Available offerings"}
        </h2>
        <p className="text-sm text-slate-600">{countLabel}</p>
      </div>

      {results.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-white p-4 text-sm text-slate-600">
          No courses match this semester, availability, and filters.
        </div>
      ) : (
        <div className="space-y-4">
          <ResultGroup
            title={hasAvailability && pagePotential.length > 0 ? "Courses that fit your times" : ""}
            results={hasAvailability ? pageConfirmed : pageAvailable}
            savedIds={savedIds}
            conflictedIds={conflictedIds}
            onToggleSave={onToggleSave}
          />
          <ResultGroup
            title="Potential matches"
            results={pagePotential}
            savedIds={savedIds}
            conflictedIds={conflictedIds}
            onToggleSave={onToggleSave}
          />
          <Pagination
            page={page}
            pageSize={pageSize}
            total={ordered.length}
            noun={noun}
            onPageChange={goToPage}
            onPageSizeChange={setPageSize}
          />
        </div>
      )}
    </section>
  );
}

function ResultGroup({
  title,
  results,
  savedIds,
  conflictedIds,
  onToggleSave,
}: {
  title: string;
  results: MatchResult[];
  savedIds: string[];
  conflictedIds: Set<string>;
  onToggleSave: (offeringId: string) => void;
}) {
  if (results.length === 0) {
    return null;
  }
  return (
    <div className="space-y-2">
      {title && <h3 className="text-sm font-semibold text-slate-600">{title}</h3>}
      {results.map((result) => (
        <CourseCard
          key={result.offering.id}
          result={result}
          saved={savedIds.includes(result.offering.id)}
          conflicted={conflictedIds.has(result.offering.id)}
          onToggleSave={() => onToggleSave(result.offering.id)}
        />
      ))}
    </div>
  );
}
