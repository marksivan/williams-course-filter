import ICAL from "ical.js";
import type { DayCode, ScheduleCommitment } from "../../types/course";
import { weekdayFromDate } from "./days";
import type { IcsImportMode, IcsImportOptions } from "./icsOptions";
import type { ScheduleParseResult, ScheduleParser } from "./types";

const DISPLAY_ZONE = "America/New_York";
const MAX_OCCURRENCES = 20000;

interface LocalStamp {
  date: string;
  minutes: number;
  weekday: DayCode | null;
}

interface Occurrence {
  title: string;
  start: LocalStamp;
  end: LocalStamp;
  recurring: boolean;
}

const DEFAULT_OPTIONS: IcsImportOptions = {
  mode: "entire",
  referenceWeekStart: "1970-01-05",
  excludeOneTime: false,
};

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function isoDate(year: number, month: number, day: number): string {
  return `${year}-${pad(month)}-${pad(day)}`;
}

function addDays(iso: string, days: number): string {
  const [year, month, day] = iso.split("-").map(Number);
  const next = new Date(Date.UTC(year, month - 1, day + days));
  return isoDate(next.getUTCFullYear(), next.getUTCMonth() + 1, next.getUTCDate());
}

function mondayOf(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  const weekday = date.getUTCDay();
  const offset = weekday === 0 ? -6 : 1 - weekday;
  return addDays(iso, offset);
}

function compareIso(left: string, right: string): number {
  return left.localeCompare(right);
}

function zonedStamp(date: Date): LocalStamp {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: DISPLAY_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value ?? "0");
  const year = value("year");
  const month = value("month");
  const day = value("day");
  const local = new Date(year, month - 1, day);
  return {
    date: isoDate(year, month, day),
    minutes: value("hour") * 60 + value("minute"),
    weekday: weekdayFromDate(local),
  };
}

function stampFromTime(time: ICAL.Time): LocalStamp {
  if (time.zone?.tzid === "UTC") {
    return zonedStamp(time.toJSDate());
  }
  const local = new Date(time.year, time.month - 1, time.day);
  return {
    date: isoDate(time.year, time.month, time.day),
    minutes: time.hour * 60 + time.minute,
    weekday: weekdayFromDate(local),
  };
}

function isCancelled(component: ICAL.Component): boolean {
  return String(component.getFirstPropertyValue("status") ?? "").toUpperCase() === "CANCELLED";
}

function eventTitle(event: ICAL.Event): string {
  return (event.summary || "Imported commitment").replace(/\s+/g, " ").trim();
}

function loadCalendar(contents: string): ICAL.Component {
  const root = new ICAL.Component(ICAL.parse(contents));
  for (const timezone of root.getAllSubcomponents("vtimezone")) {
    const tzid = timezone.getFirstPropertyValue("tzid");
    if (typeof tzid === "string" && !ICAL.TimezoneService.has(tzid)) {
      ICAL.TimezoneService.register(timezone);
    }
  }
  return root;
}

function groupedEvents(root: ICAL.Component): ICAL.Event[] {
  const masters = new Map<string, ICAL.Component>();
  const exceptions = new Map<string, ICAL.Component[]>();
  for (const component of root.getAllSubcomponents("vevent")) {
    const uid = String(component.getFirstPropertyValue("uid") ?? crypto.randomUUID());
    if (component.hasProperty("recurrence-id")) {
      const list = exceptions.get(uid) ?? [];
      list.push(component);
      exceptions.set(uid, list);
      continue;
    }
    masters.set(uid, component);
  }
  return [...masters.entries()].map(
    ([uid, component]) => new ICAL.Event(component, { exceptions: exceptions.get(uid) ?? [] }),
  );
}

function occurrenceList(event: ICAL.Event, stopAfter?: string): Occurrence[] {
  const title = eventTitle(event);
  const recurring = event.isRecurring();
  if (!recurring) {
    if (isCancelled(event.component) || event.startDate.isDate) {
      return [];
    }
    return [
      {
        title,
        start: stampFromTime(event.startDate),
        end: stampFromTime(event.endDate),
        recurring: false,
      },
    ];
  }

  const found: Occurrence[] = [];
  const iterator = event.iterator();
  let next = iterator.next();
  let seen = 0;
  while (next && seen < MAX_OCCURRENCES) {
    seen += 1;
    const details = event.getOccurrenceDetails(next);
    const start = stampFromTime(details.startDate);
    if (stopAfter && compareIso(start.date, stopAfter) >= 0) {
      break;
    }
    if (!isCancelled(details.item.component) && !details.startDate.isDate) {
      found.push({
        title: eventTitle(details.item) || title,
        start,
        end: stampFromTime(details.endDate),
        recurring: true,
      });
    }
    next = iterator.next();
  }
  return found;
}

function inWeek(stamp: LocalStamp, weekStart: string): boolean {
  const weekEnd = addDays(weekStart, 7);
  return compareIso(stamp.date, weekStart) >= 0 && compareIso(stamp.date, weekEnd) < 0;
}

function toCommitment(
  title: string,
  days: DayCode[],
  startMinutes: number,
  endMinutes: number,
  index: number,
): ScheduleCommitment | null {
  if (days.length === 0 || endMinutes <= startMinutes) {
    return null;
  }
  return {
    id: `ics-${index}-${title}`,
    title,
    days,
    startMinutes,
    endMinutes,
    source: "ics",
  };
}

function collapse(commitments: ScheduleCommitment[]): ScheduleCommitment[] {
  const merged = new Map<string, ScheduleCommitment>();
  for (const commitment of commitments) {
    const key = `${commitment.title}|${commitment.startMinutes}|${commitment.endMinutes}`;
    const existing = merged.get(key);
    if (!existing) {
      merged.set(key, { ...commitment, days: [...commitment.days] });
      continue;
    }
    const days = new Set([...existing.days, ...commitment.days]);
    existing.days = (["M", "T", "W", "R", "F"] as DayCode[]).filter((day) => days.has(day));
  }
  return [...merged.values()];
}

function seriesDays(event: ICAL.Event): DayCode[] {
  const rule = event.component.getFirstPropertyValue("rrule");
  const days = new Set<DayCode>();
  if (rule instanceof ICAL.Recur && rule.parts.BYDAY) {
    for (const token of rule.parts.BYDAY) {
      const code = String(token).slice(-2).toUpperCase();
      if (code === "MO") days.add("M");
      if (code === "TU") days.add("T");
      if (code === "WE") days.add("W");
      if (code === "TH") days.add("R");
      if (code === "FR") days.add("F");
    }
  }
  if (days.size === 0) {
    const weekday = stampFromTime(event.startDate).weekday;
    if (weekday) {
      days.add(weekday);
    }
  }
  return (["M", "T", "W", "R", "F"] as DayCode[]).filter((day) => days.has(day));
}

function seriesActiveInWeek(event: ICAL.Event, weekStart: string): boolean {
  return occurrenceList(event, addDays(weekStart, 7)).some((occurrence) => inWeek(occurrence.start, weekStart));
}

export function suggestReferenceWeekStart(contents: string, now = new Date()): string {
  try {
    const events = groupedEvents(loadCalendar(contents));
    const counts = new Map<string, number>();
    const today = isoDate(now.getFullYear(), now.getMonth() + 1, now.getDate());
    for (const event of events) {
      const stopAfter = addDays(today, 370);
      for (const occurrence of occurrenceList(event, stopAfter)) {
        if (!occurrence.start.weekday) {
          continue;
        }
        const week = mondayOf(occurrence.start.date);
        counts.set(week, (counts.get(week) ?? 0) + 1);
      }
    }
    const ranked = [...counts.entries()].sort((left, right) => {
      if (right[1] !== left[1]) {
        return right[1] - left[1];
      }
      return Math.abs(Date.parse(left[0]) - now.getTime()) - Math.abs(Date.parse(right[0]) - now.getTime());
    });
    return ranked[0]?.[0] ?? mondayOf(today);
  } catch {
    return mondayOf(isoDate(now.getFullYear(), now.getMonth() + 1, now.getDate()));
  }
}

export function parseIcsSchedule(contents: string, options: IcsImportOptions = DEFAULT_OPTIONS): ScheduleParseResult {
  const warnings: string[] = [];
  let events: ICAL.Event[];
  try {
    events = groupedEvents(loadCalendar(contents));
  } catch {
    return { commitments: [], warnings: ["The calendar file could not be read."] };
  }

  const mode: IcsImportMode = options.mode;
  const weekStart = options.referenceWeekStart;
  const commitments: ScheduleCommitment[] = [];

  for (const event of events) {
    if (isCancelled(event.component)) {
      continue;
    }
    const recurring = event.isRecurring();
    if (options.excludeOneTime && !recurring) {
      continue;
    }
    if (mode === "recurring" && !recurring) {
      continue;
    }

    if (mode === "reference-week") {
      const weekOccurrences = occurrenceList(event, addDays(weekStart, 7)).filter((occurrence) =>
        inWeek(occurrence.start, weekStart),
      );
      for (const occurrence of weekOccurrences) {
        const commitment = toCommitment(
          occurrence.title,
          occurrence.start.weekday ? [occurrence.start.weekday] : [],
          occurrence.start.minutes,
          occurrence.end.minutes,
          commitments.length,
        );
        if (!commitment) {
          warnings.push(`${occurrence.title} was skipped because it is missing a weekday meeting time.`);
          continue;
        }
        commitments.push(commitment);
      }
      continue;
    }

    if (mode === "recurring" && !seriesActiveInWeek(event, weekStart)) {
      continue;
    }

    if (recurring) {
      const start = stampFromTime(event.startDate);
      const end = stampFromTime(event.endDate);
      const commitment = toCommitment(eventTitle(event), seriesDays(event), start.minutes, end.minutes, commitments.length);
      if (commitment) {
        commitments.push(commitment);
      }
      continue;
    }

    if (event.startDate.isDate) {
      warnings.push(`${eventTitle(event)} was skipped because it has no start and end time.`);
      continue;
    }
    const start = stampFromTime(event.startDate);
    const end = stampFromTime(event.endDate);
    const commitment = toCommitment(
      eventTitle(event),
      start.weekday ? [start.weekday] : [],
      start.minutes,
      end.minutes,
      commitments.length,
    );
    if (commitment) {
      commitments.push(commitment);
    }
  }

  const collapsed = collapse(commitments);
  if (collapsed.length === 0) {
    warnings.push(
      mode === "reference-week"
        ? "No timed meetings occur during the selected reference week."
        : "No timed weekly meetings were found in the calendar file.",
    );
  }
  return { commitments: collapsed, warnings };
}

export const icsParser: ScheduleParser = {
  kind: "ics",
  canParse: (fileName, mimeType) =>
    fileName.toLowerCase().endsWith(".ics") || mimeType.includes("calendar"),
  parse: (contents) => parseIcsSchedule(contents),
};