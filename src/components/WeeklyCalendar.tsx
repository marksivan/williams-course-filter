import { requiredMeetings } from "../lib/availability";
import { formatClock, formatHourLabel, offeringCode } from "../lib/format";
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
  preview?: boolean;
}

interface WeeklyCalendarProps {
  availability: AvailabilityRange[];
  commitments: ScheduleCommitment[];
  courses: CalendarCourse[];
  conflicts: ScheduleConflict[];
  compact?: boolean;
  onSelectCourse?: (offering: CourseOffering) => void;
  selectedOfferingId?: string | null;
}

const COURSE_COLORS = [
  { background: "#EDE9FE", color: "#580087" },
  { background: "#DBEAFE", color: "#1E3A8A" },
  { background: "#D1FAE5", color: "#065F46" },
  { background: "#FEF3C7", color: "#92400E" },
  { background: "#FCE7F3", color: "#9D174D" },
  { background: "#E0E7FF", color: "#3730A3" },
];

function colorFor(id: string) {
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

interface PlacedBlock {
  id: string;
  offeringId: string;
  startMinutes: number;
  endMinutes: number;
  column: number;
  columns: number;
}

function placeBlocks(
  blocks: { id: string; offeringId: string; startMinutes: number; endMinutes: number }[],
): PlacedBlock[] {
  const sorted = [...blocks].sort(
    (left, right) => left.startMinutes - right.startMinutes || left.endMinutes - right.endMinutes,
  );
  const placed: PlacedBlock[] = [];
  let cluster: PlacedBlock[] = [];
  let clusterEnd = -1;

  function flush() {
    const columns = Math.max(1, ...cluster.map((block) => block.column + 1));
    for (const block of cluster) {
      block.columns = columns;
      placed.push(block);
    }
    cluster = [];
    clusterEnd = -1;
  }

  for (const block of sorted) {
    if (cluster.length > 0 && block.startMinutes >= clusterEnd) {
      flush();
    }
    const used = new Set(
      cluster
        .filter((item) => item.endMinutes > block.startMinutes)
        .map((item) => item.column),
    );
    let column = 0;
    while (used.has(column)) {
      column += 1;
    }
    cluster.push({ ...block, column, columns: 1 });
    clusterEnd = Math.max(clusterEnd, block.endMinutes);
  }
  if (cluster.length > 0) {
    flush();
  }
  return placed;
}

export function WeeklyCalendar({
  availability,
  commitments,
  courses,
  conflicts,
  compact = false,
  onSelectCourse,
  selectedOfferingId = null,
}: WeeklyCalendarProps) {
  const { start, end } = hourBounds(availability, commitments, courses);
  const span = end - start;
  const hours: number[] = [];
  for (let minute = start; minute <= end; minute += 60) {
    hours.push(minute);
  }
  const conflictedIds = new Set(conflicts.flatMap((conflict) => [conflict.leftId, conflict.rightId]));
  const height = compact ? 280 : 560;

  return (
    <div>
      <div className="max-w-full overflow-x-auto">
        <div
          className={`grid min-w-[40rem] grid-cols-[3.5rem_repeat(5,minmax(0,1fr))] ${compact ? "text-xs" : "text-sm"}`}
        >
          <div />
          {DAY_OPTIONS.map((day) => (
            <div key={day.code} className="border-b border-line px-1 py-2 text-center font-medium text-ink">
              <span className="hidden sm:inline">{day.label}</span>
              <span className="sm:hidden">{day.short}</span>
            </div>
          ))}
          <div className="relative" style={{ height }}>
            {hours.map((minute) => (
              <div
                key={minute}
                className={`absolute right-2 text-[11px] text-muted ${
                  minute === end ? "-translate-y-full" : minute === start ? "" : "-translate-y-1/2"
                }`}
                style={{ top: `${((minute - start) / span) * 100}%` }}
              >
                {formatHourLabel(minute)}
              </div>
            ))}
          </div>
          {DAY_OPTIONS.map((day) => (
            <div
              key={day.code}
              className="relative border-l border-line bg-card"
              style={{ height }}
            >
              {hours.map((minute) => (
                <div
                  key={`${day.code}-${minute}`}
                  className="absolute inset-x-0 border-t border-line"
                  style={{ top: `${((minute - start) / span) * 100}%` }}
                />
              ))}
              {availability
                .filter((range) => range.days.includes(day.code))
                .map((range) => (
                  <div
                    key={`${range.id}-${day.code}`}
                    className="absolute inset-x-1 overflow-hidden rounded-md border border-dashed border-williams-secondary bg-williams-light/70 px-1 text-[11px] text-williams"
                    style={blockStyle(range.startMinutes, range.endMinutes, start, span)}
                  >
                    Available
                  </div>
                ))}
              {commitments
                .filter((commitment) => commitment.days.includes(day.code))
                .map((commitment) => (
                  <div
                    key={`${commitment.id}-${day.code}`}
                    className="absolute inset-x-1 overflow-hidden rounded-md border border-slate-300 bg-slate-100 px-1 text-[11px] text-slate-700"
                    style={blockStyle(commitment.startMinutes, commitment.endMinutes, start, span)}
                    title={commitment.title}
                  >
                    <span className="font-medium">{commitment.title}</span>
                    <span className="block">
                      {formatClock(commitment.startMinutes)}–{formatClock(commitment.endMinutes)}
                    </span>
                  </div>
                ))}
              {placeBlocks(
                courses.flatMap((item) =>
                  requiredMeetings(item.offering.representative.meetings)
                    .filter(
                      (meeting) =>
                        meeting.days.includes(day.code as DayCode) &&
                        meeting.startMinutes !== null &&
                        meeting.endMinutes !== null,
                    )
                    .map((meeting, index) => ({
                      id: `${item.offering.id}-${index}`,
                      offeringId: item.offering.id,
                      startMinutes: meeting.startMinutes!,
                      endMinutes: meeting.endMinutes!,
                    })),
                ),
              ).map((block) => {
                const item = courses.find((course) => course.offering.id === block.offeringId);
                if (!item) {
                  return null;
                }
                const conflicted = item.conflicted || conflictedIds.has(item.offering.id);
                const palette = colorFor(item.offering.id);
                const width = `calc((100% - 0.5rem) / ${block.columns})`;
                return (
                  <button
                    key={`${block.id}-${day.code}`}
                    type="button"
                    onClick={() => onSelectCourse?.(item.offering)}
                    className={`absolute overflow-hidden rounded-md px-1 text-left text-[11px] ${
                      conflicted ? "ring-2 ring-red-500" : ""
                    } ${item.preview ? "border border-dashed border-williams" : ""} ${
                      selectedOfferingId === item.offering.id ? "ring-2 ring-williams" : ""
                    }`}
                    style={{
                      ...blockStyle(block.startMinutes, block.endMinutes, start, span),
                      left: `calc(0.25rem + ${block.column} * ${width})`,
                      width,
                      background: palette.background,
                      color: palette.color,
                    }}
                  >
                    <span className="font-semibold">{offeringCode(item.offering)}</span>
                    <span className="block">
                      {formatClock(block.startMinutes)}–{formatClock(block.endMinutes)}
                    </span>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      <ul className="mt-3 flex flex-wrap gap-3 text-xs text-muted">
        <li className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-sm bg-williams-light" />
          Saved course
        </li>
        <li className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-sm border border-slate-300 bg-slate-100" />
          Imported commitment
        </li>
        <li className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-sm border border-dashed border-williams-secondary bg-williams-light" />
          Available time
        </li>
        <li className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-sm ring-2 ring-red-500" />
          Conflict
        </li>
        <li className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-sm border border-dashed border-williams bg-williams-light" />
          Preview
        </li>
      </ul>
    </div>
  );
}

function blockStyle(startMinutes: number, endMinutes: number, dayStart: number, span: number) {
  const top = ((Math.max(startMinutes, dayStart) - dayStart) / span) * 100;
  const height = ((Math.min(endMinutes, dayStart + span) - Math.max(startMinutes, dayStart)) / span) * 100;
  return { top: `${top}%`, height: `${Math.max(height, 3)}%` };
}
