import type { DayCode, ScheduleCommitment } from "../../types/course";
import { parseDayTokens, weekdayFromDate } from "./days";
import { parseIcsDateTime } from "./timeParse";
import type { ScheduleParseResult, ScheduleParser } from "./types";

function unfoldIcs(contents: string): string[] {
  return contents
    .replace(/\r\n/g, "\n")
    .replace(/\n[ \t]/g, "")
    .split("\n")
    .map((line) => line.trimEnd())
    .filter(Boolean);
}

function propertyValue(line: string): { name: string; value: string } {
  const separator = line.indexOf(":");
  if (separator === -1) {
    return { name: line.toUpperCase(), value: "" };
  }
  const left = line.slice(0, separator);
  const name = left.split(";")[0].toUpperCase();
  return { name, value: line.slice(separator + 1) };
}

function daysFromRule(rule: string, fallback: DayCode | null): DayCode[] {
  const byDay = /BYDAY=([^;]+)/i.exec(rule);
  if (byDay) {
    return parseDayTokens(byDay[1].replace(/,/g, " "));
  }
  return fallback ? [fallback] : [];
}

export function parseIcsSchedule(contents: string): ScheduleParseResult {
  const lines = unfoldIcs(contents);
  const commitments: ScheduleCommitment[] = [];
  const warnings: string[] = [];
  let current: Record<string, string> | null = null;

  for (const line of lines) {
    const upper = line.toUpperCase();
    if (upper === "BEGIN:VEVENT") {
      current = {};
      continue;
    }
    if (upper === "END:VEVENT") {
      if (current) {
        const parsed = commitmentFromEvent(current, commitments.length);
        if (parsed.warning) {
          warnings.push(parsed.warning);
        }
        if (parsed.commitment) {
          commitments.push(parsed.commitment);
        }
      }
      current = null;
      continue;
    }
    if (!current) {
      continue;
    }
    const { name, value } = propertyValue(line);
    current[name] = value;
  }

  if (commitments.length === 0) {
    warnings.push("No timed weekly meetings were found in the calendar file.");
  }
  return { commitments: collapseCommitments(commitments), warnings };
}

function commitmentFromEvent(
  event: Record<string, string>,
  index: number,
): { commitment: ScheduleCommitment | null; warning?: string } {
  const title = (event.SUMMARY || "Imported commitment").replace(/\\,/g, ",").replace(/\\n/g, " ");
  const start = event.DTSTART ? parseIcsDateTime(event.DTSTART) : null;
  const end = event.DTEND ? parseIcsDateTime(event.DTEND) : null;
  if (!start || start.allDay || !end || end.allDay) {
    return { commitment: null, warning: `${title} was skipped because it has no start and end time.` };
  }
  if (end.minutes <= start.minutes) {
    return { commitment: null, warning: `${title} was skipped because its end time is not after its start.` };
  }
  const fallbackDay = start.date ? weekdayFromDate(start.date) : null;
  const days = event.RRULE ? daysFromRule(event.RRULE, fallbackDay) : fallbackDay ? [fallbackDay] : [];
  if (days.length === 0) {
    return { commitment: null, warning: `${title} was skipped because it does not meet on a weekday.` };
  }
  return {
    commitment: {
      id: `ics-${index}-${title}`,
      title,
      days,
      startMinutes: start.minutes,
      endMinutes: end.minutes,
      source: "ics",
    },
  };
}

function collapseCommitments(commitments: ScheduleCommitment[]): ScheduleCommitment[] {
  const merged = new Map<string, ScheduleCommitment>();
  for (const commitment of commitments) {
    const key = `${commitment.title}|${commitment.startMinutes}|${commitment.endMinutes}`;
    const existing = merged.get(key);
    if (!existing) {
      merged.set(key, { ...commitment, days: [...commitment.days] });
      continue;
    }
    existing.days = [...new Set([...existing.days, ...commitment.days])].sort() as DayCode[];
  }
  return [...merged.values()];
}

export const icsParser: ScheduleParser = {
  kind: "ics",
  canParse: (fileName, mimeType) =>
    fileName.toLowerCase().endsWith(".ics") || mimeType.includes("calendar"),
  parse: parseIcsSchedule,
};
