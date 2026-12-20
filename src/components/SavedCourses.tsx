import { useTimeFormat } from "../context/TimeFormatContext";
import type { CourseOffering } from "../types/course";
import type { ScheduleConflict } from "../lib/saved";
import { CourseCard } from "./CourseCard";

interface SavedCoursesProps {
  offerings: CourseOffering[];
  conflicts: ScheduleConflict[];
  loading: boolean;
  onToggleSave: (offeringId: string) => void;
  onFindCourses: () => void;
}

export function SavedCourses({
  offerings,
  conflicts,
  loading,
  onToggleSave,
  onFindCourses,
}: SavedCoursesProps) {
  const { formatClock } = useTimeFormat();

  if (loading) {
    return <p className="text-sm text-muted">Loading saved courses…</p>;
  }

  const actualConflicts = conflicts.filter((conflict) => !conflict.uncertain);
  const uncertainNotes = conflicts.filter((conflict) => conflict.uncertain);
  const conflicted = new Set(actualConflicts.flatMap((conflict) => [conflict.leftId, conflict.rightId]));

  return (
    <section>
      <div className="mb-3 flex items-end justify-between gap-3">
        <h2 className="text-base font-semibold text-ink">Saved courses</h2>
        <p className="text-sm text-muted">
          {offerings.length} saved {offerings.length === 1 ? "course" : "courses"}
        </p>
      </div>

      {actualConflicts.length > 0 && (
        <div className="mb-3 rounded-xl border border-closed bg-closed-bg px-3 py-2 text-sm text-closed">
          <p className="font-medium">Schedule conflicts</p>
          <ul className="mt-1 list-disc pl-5">
            {actualConflicts.map((conflict) => (
              <li key={`${conflict.leftId}-${conflict.rightId}`}>
                {conflict.leftLabel} overlaps {conflict.rightLabel}
                {conflict.overlapStartMinutes !== undefined && conflict.overlapEndMinutes !== undefined
                  ? ` from ${formatClock(conflict.overlapStartMinutes)}–${formatClock(conflict.overlapEndMinutes)}`
                  : ""}
                .
              </li>
            ))}
          </ul>
        </div>
      )}

      {uncertainNotes.length > 0 && (
        <div className="mb-3 rounded-xl border border-line bg-unknown-bg px-3 py-2 text-sm text-unknown">
          <p className="font-medium">Unconfirmed meeting times</p>
          <ul className="mt-1 list-disc pl-5">
            {uncertainNotes.map((conflict) => (
              <li key={`${conflict.leftId}-${conflict.rightId}`}>
                {conflict.leftLabel} or {conflict.rightLabel} has an unknown meeting time.
              </li>
            ))}
          </ul>
        </div>
      )}

      {offerings.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-card p-6 text-center">
          <p className="text-sm text-muted">No saved courses for this semester.</p>
          <button
            type="button"
            className="mt-3 rounded-lg bg-williams px-3 py-2 text-sm font-medium text-white hover:bg-williams-secondary"
            onClick={onFindCourses}
          >
            Find courses
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          {offerings.map((offering) => (
            <CourseCard
              key={offering.id}
              result={{
                offering,
                course: offering.representative,
                status: "available",
                compatibleSecondaries: [],
                reasons: [],
              }}
              saved
              conflicted={conflicted.has(offering.id)}
              onToggleSave={() => onToggleSave(offering.id)}
            />
          ))}
        </div>
      )}
    </section>
  );
}
