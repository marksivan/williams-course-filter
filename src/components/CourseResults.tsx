import type { MatchResult } from "../types/course";
import { CourseCard } from "./CourseCard";

interface CourseResultsProps {
  results: MatchResult[];
  loading: boolean;
  error: string | null;
}

export function CourseResults({ results, loading, error }: CourseResultsProps) {
  const confirmed = results.filter((result) => result.status === "confirmed");
  const potential = results.filter((result) => result.status === "potential");

  if (loading) {
    return <p className="text-sm text-slate-600">Loading courses…</p>;
  }
  if (error) {
    return (
      <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
        {error}
      </p>
    );
  }

  return (
    <section aria-live="polite">
      <div className="mb-4 flex items-end justify-between gap-3">
        <h2 className="text-lg font-semibold text-slate-900">Results</h2>
        <p className="text-sm text-slate-600">
          {results.length} matching {results.length === 1 ? "course" : "courses"}
        </p>
      </div>

      {results.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-600">
          No courses match the current semester, availability, and filters. Try widening a time
          range or clearing a filter.
        </div>
      ) : (
        <div className="space-y-6">
          {confirmed.length > 0 && (
            <div className="space-y-3">
              {potential.length > 0 && (
                <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
                  Confirmed matches
                </h3>
              )}
              {confirmed.map((result) => (
                <CourseCard key={result.course.id} result={result} />
              ))}
            </div>
          )}
          {potential.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
                Potential matches
              </h3>
              {potential.map((result) => (
                <CourseCard key={result.course.id} result={result} />
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
