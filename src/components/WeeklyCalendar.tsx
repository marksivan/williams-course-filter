import { useTimeFormat } from "../context/TimeFormatContext";
import { requiredMeetings } from "../lib/availability";
import { courseCode, offeringCode } from "../lib/format";
import type {
  AvailabilityRange,
  CourseOffering,
  DayCode,
  ScheduleCommitment,
} from "../types/course";
import { DAY_OPTIONS } from "../types/course";

export interface CalendarCourse {
  offering: CourseOffering;
  conflicted: boolean;
  preview?: boolean;
}

interface WeeklyCalendarProps {
  availability: AvailabilityRange[];
  commitments: ScheduleCommitment[];
  commitmentsAreConstraints?: boolean;
  courses: CalendarCourse[];
  compact?: boolean;
  onSelectCourse?: (offering: CourseOffering) => void;
  selectedOfferingId?: string | null;
}

const COURSE_COLORS = [
  { background: "#E4D5F7", color: "#552489" },
  { background: "#D0E0F6", color: "#24538B" },
  { background: "#C6EBDD", color: "#185C48" },
  { background: "#FDE8C8", color: "#92400E" },
];

function colorsFor(courses: CalendarCourse[]) {
  return new Map(
    courses.map((item, index) => [item.offering.id, COURSE_COLORS[index % COURSE_COLORS.length]]),
  );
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
  commitmentsAreConstraints = false,
  courses,
  compact = false,
  onSelectCourse,
  selectedOfferingId = null,
}: WeeklyCalendarProps) {
  const { formatClock, formatHourLabel } = useTimeFormat();
  const { start, end } = hourBounds(availability, commitments, courses);
  const span = end - start;
  const hours: number[] = [];
  for (let minute = start; minute <= end; minute += 60) {
    hours.push(minute);
  }
  const courseColors = colorsFor(courses);
  const height = compact ? 280 : 560;

  return (
    <div>
      <div className="max-w-full overflow-x-auto">
        <div
          className={`grid min-w-[52rem] grid-cols-[3.5rem_repeat(5,minmax(0,1fr))] ${compact ? "text-xs" : "text-sm"}`}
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
                  className="absolute inset-x-0 border-t border-line/70"
                  style={{ top: `${((minute - start) / span) * 100}%` }}
                />
              ))}
              {availability
                .filter((range) => range.days.includes(day.code))
                .map((range) => (
                  <div
                    key={`${range.id}-${day.code}`}
                    className="absolute inset-x-1 overflow-hidden rounded-md border border-dashed border-williams bg-williams-light/50 px-1 text-[11px] text-williams-text"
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
                    className="absolute inset-x-1 overflow-hidden rounded-md border border-line bg-commitment-bg px-1 text-[11px] text-commitment"
                    style={blockStyle(commitment.startMinutes, commitment.endMinutes, start, span)}
                    title={
                      commitmentsAreConstraints
                        ? `${commitment.title} · availability constraint`
                        : commitment.title
                    }
                  >
                    <span className="font-medium">{commitment.title}</span>
                    {commitmentsAreConstraints && (
                      <span className="block">Constraint</span>
                    )}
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
                const conflicted = blockConflicts(
                  item.offering.id,
                  day.code,
                  block.startMinutes,
                  block.endMinutes,
                  courses,
                );
                const palette = courseColors.get(item.offering.id) ?? COURSE_COLORS[0];
                const width = `calc((100% - 0.5rem) / ${block.columns})`;
                return (
                  <button
                    key={`${block.id}-${day.code}`}
                    type="button"
                    onClick={() => onSelectCourse?.(item.offering)}
                    title={`${offeringCode(item.offering)} · ${formatClock(block.startMinutes)}–${formatClock(block.endMinutes)}`}
                    className={`absolute overflow-hidden rounded-md px-1 text-left text-[11px] leading-tight ${
                      conflicted ? "ring-2 ring-closed" : ""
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
                    <span className="font-semibold">{courseCode(item.offering.representative)}</span>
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
          <span className="h-3 w-3 rounded-sm" style={{ background: "#E4D5F7" }} />
          Saved course
        </li>
        <li className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-sm border border-line bg-commitment-bg" />
          Imported commitment
        </li>
        <li className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-sm border border-dashed border-williams bg-williams-light" />
          Available time
        </li>
        <li className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-sm ring-2 ring-closed" />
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

function blockConflicts(
  offeringId: string,
  day: DayCode,
  startMinutes: number,
  endMinutes: number,
  courses: CalendarCourse[],
): boolean {
  return courses.some((other) => {
    if (other.offering.id === offeringId || other.preview) {
      return false;
    }
    return requiredMeetings(other.offering.representative.meetings).some(
      (meeting) =>
        meeting.days.includes(day) &&
        meeting.startMinutes !== null &&
        meeting.endMinutes !== null &&
        startMinutes < meeting.endMinutes &&
        meeting.startMinutes < endMinutes,
    );
  });
}

function blockStyle(startMinutes: number, endMinutes: number, dayStart: number, span: number) {
  const top = ((Math.max(startMinutes, dayStart) - dayStart) / span) * 100;
  const height = ((Math.min(endMinutes, dayStart + span) - Math.max(startMinutes, dayStart)) / span) * 100;
  return { top: `${top}%`, height: `${Math.max(height, 3)}%` };
}
