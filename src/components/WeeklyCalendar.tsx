import { formatMinutes } from "../lib/time";
import { requiredMeetings } from "../lib/availability";
import { offeringCode } from "../lib/format";
import type {
  AvailabilityRange,
  CourseOffering,
  DayCode,
  ScheduleCommitment,
} from "../types/course";
import { DAY_OPTIONS } from "../types/course";
import type { ScheduleConflict } from "../lib/saved";

export interface CalendarCourse {
  offering: CourseOffering;
  conflicted: boolean;
}

interface WeeklyCalendarProps {
  availability: AvailabilityRange[];
  commitments: ScheduleCommitment[];
  courses: CalendarCourse[];
  conflicts: ScheduleConflict[];
  compact?: boolean;
  onSelectCourse?: (offering: CourseOffering) => void;
}

const COURSE_COLORS = ["#4f0083", "#0f5f8a", "#0f6b4c", "#8a3b12", "#6b2158", "#1f4d7a"];

function colorFor(id: string): string {
  let hash = 0;
  for (const char of id) {
    hash = (hash + char.charCodeAt(0)) % COURSE_COLORS.length;
  }
  return COURSE_COLORS[hash];
}

function hourBounds(
  availability: AvailabilityRange[],
  commitments: ScheduleCommitment[],
  courses: CalendarCourse[],
): { start: number; end: number } {
  const marks = [
    ...availability.flatMap((range) => [range.startMinutes, range.endMinutes]),
    ...commitments.flatMap((item) => [item.startMinutes, item.endMinutes]),
    ...courses.flatMap((item) =>
      requiredMeetings(item.offering.representative.meetings).flatMap((meeting) =>
        meeting.startMinutes !== null && meeting.endMinutes !== null
          ? [meeting.startMinutes, meeting.endMinutes]
          : [],
      ),
    ),
  ];
  if (marks.length === 0) {
    return { start: 8 * 60, end: 18 * 60 };
  }
  const start = Math.max(7 * 60, Math.floor(Math.min(...marks) / 60) * 60);
  const end = Math.min(22 * 60, Math.ceil(Math.max(...marks) / 60) * 60);
  return { start, end: Math.max(end, start + 4 * 60) };
}

export function WeeklyCalendar({
  availability,
  commitments,
  courses,
  conflicts,
  compact = false,
  onSelectCourse,
}: WeeklyCalendarProps) {
  const { start, end } = hourBounds(availability, commitments, courses);
  const span = end - start;
  const hours = [];
  for (let minute = start; minute <= end; minute += 60) {
    hours.push(minute);
  }
  const conflictedIds = new Set(conflicts.flatMap((conflict) => [conflict.leftId, conflict.rightId]));

  return (
    <div className="overflow-x-auto">
      <div
        className={`grid min-w-[36rem] grid-cols-[3rem_repeat(5,minmax(0,1fr))] ${compact ? "text-xs" : "text-sm"}`}
      >
        <div />
        {DAY_OPTIONS.map((day) => (
          <div key={day.code} className="border-b border-slate-200 px-1 py-1 text-center font-medium">
            {day.short}
          </div>
        ))}
        <div className="relative" style={{ height: compact ? 280 : 520 }}>
          {hours.map((minute) => (
            <div
              key={minute}
              className="absolute right-1 -translate-y-1/2 text-[11px] text-slate-500"
              style={{ top: `${((minute - start) / span) * 100}%` }}
            >
              {formatMinutes(minute).replace(":00 ", " ")}
            </div>
          ))}
        </div>
        {DAY_OPTIONS.map((day) => (
          <div
            key={day.code}
            className="relative border-l border-slate-200 bg-white"
            style={{ height: compact ? 280 : 520 }}
          >
            {availability
              .filter((range) => range.days.includes(day.code))
              .map((range) => (
                <div
                  key={`${range.id}-${day.code}`}
                  className="absolute inset-x-0 bg-purple-50"
                  style={blockStyle(range.startMinutes, range.endMinutes, start, span)}
                />
              ))}
            {commitments
              .filter((commitment) => commitment.days.includes(day.code))
              .map((commitment) => (
                <div
                  key={`${commitment.id}-${day.code}`}
                  className="absolute inset-x-1 overflow-hidden rounded border border-slate-400 bg-slate-200 px-1 text-[11px] text-slate-800"
                  style={blockStyle(commitment.startMinutes, commitment.endMinutes, start, span)}
                  title={commitment.title}
                >
                  {commitment.title}
                </div>
              ))}
            {courses.flatMap((item) =>
              requiredMeetings(item.offering.representative.meetings)
                .filter(
                  (meeting) =>
                    meeting.days.includes(day.code as DayCode) &&
                    meeting.startMinutes !== null &&
                    meeting.endMinutes !== null,
                )
                .map((meeting, index) => {
                  const conflicted = item.conflicted || conflictedIds.has(item.offering.id);
                  return (
                    <button
                      key={`${item.offering.id}-${day.code}-${index}`}
                      type="button"
                      onClick={() => onSelectCourse?.(item.offering)}
                      className={`absolute inset-x-1 overflow-hidden rounded px-1 text-left text-[11px] text-white ${
                        conflicted ? "ring-2 ring-red-600" : ""
                      }`}
                      style={{
                        ...blockStyle(meeting.startMinutes!, meeting.endMinutes!, start, span),
                        background: colorFor(item.offering.id),
                      }}
                    >
                      {offeringCode(item.offering)}
                    </button>
                  );
                }),
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function blockStyle(startMinutes: number, endMinutes: number, dayStart: number, span: number) {
  const top = ((Math.max(startMinutes, dayStart) - dayStart) / span) * 100;
  const height = ((Math.min(endMinutes, dayStart + span) - Math.max(startMinutes, dayStart)) / span) * 100;
  return { top: `${top}%`, height: `${Math.max(height, 3)}%` };
}
