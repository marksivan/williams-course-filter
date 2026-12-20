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
  pageSize?: number;
  onPreview?: (offeringId: string) => void;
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
  pageSize = DEFAULT_PAGE_SIZE,
  onPreview,
}: CourseResultsProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const [page, setPage] = useState(1);

  useEffect(() => {
    setPage(1);
  }, [resetKey, pageSize]);

  const pageResults = paginate(results, page, pageSize);
  const noun = hasAvailability
    ? results.length === 1
      ? "course"
      : "courses"
    : results.length === 1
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
      <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
        {error}
      </p>
    );
  }

  return (
    <section ref={sectionRef} aria-live="polite" className="scroll-mt-4 space-y-3">
      {results.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-card p-5 text-sm text-muted">
          No courses match this semester, availability, and filters.
        </div>
      ) : (
        <>
          <Pagination
            page={page}
            pageSize={pageSize}
            total={results.length}
            noun={noun}
            onPageChange={goToPage}
          />
          <div className="space-y-3">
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
            total={results.length}
            noun={noun}
            onPageChange={goToPage}
          />
        </>
      )}
    </section>
  );
}
