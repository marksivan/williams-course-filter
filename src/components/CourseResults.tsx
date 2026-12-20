import type { MatchResult } from "../types/course";
import { CourseCard } from "./CourseCard";

interface CourseResultsProps {
  results: MatchResult[];
  loading: boolean;
  error: string | null;
  hasAvailability: boolean;
  savedIds: string[];
  conflictedIds: Set<string>;
  onToggleSave: (offeringId: string) => void;
}

export function CourseResults({
  results,
  loading,
  error,
  hasAvailability,
  savedIds,
  conflictedIds,
  onToggleSave,
}: CourseResultsProps) {
  const confirmed = results.filter((result) => result.status === "confirmed");
  const available = results.filter((result) => result.status === "available");
  const potential = results.filter((result) => result.status === "potential");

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

  const countLabel = hasAvailability
    ? `${results.length} matching ${results.length === 1 ? "course" : "courses"}`
    : `${results.length} available ${results.length === 1 ? "offering" : "offerings"}`;

  return (
    <section aria-live="polite">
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
            title={hasAvailability ? "Courses that fit your times" : ""}
            results={hasAvailability ? confirmed : available}
            savedIds={savedIds}
            conflictedIds={conflictedIds}
            onToggleSave={onToggleSave}
          />
          <ResultGroup
            title="Potential matches"
            results={potential}
            savedIds={savedIds}
            conflictedIds={conflictedIds}
            onToggleSave={onToggleSave}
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
